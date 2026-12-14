import os
import mimetypes
import subprocess
import tempfile
import shutil
from docx import Document
from html import escape
from django.http import FileResponse, HttpResponse
from datetime import timedelta
from decimal import Decimal, InvalidOperation
from io import BytesIO
import re
from teachers.models import Teacher, TeacherSubjectAssignment
from django.db import transaction, IntegrityError
from django.shortcuts import get_object_or_404
from django.utils import timezone
from students.models import Student
from rest_framework import status
from rest_framework.decorators import (
    api_view,
    permission_classes,
    parser_classes,
)
from rest_framework.permissions import IsAuthenticated
from rest_framework.parsers import (
    MultiPartParser,
    FormParser,
    JSONParser,
)
from rest_framework.response import Response

from .models import (
    Examination,
    ExamSubject,
    Result,
    Question,
    QuestionOption,
    ExaminationAttempt,
    StudentAnswer,
)


# ============================================================
# COMMON HELPERS
# ============================================================

def user_has_role(user, *roles):
    return (
        user.is_authenticated
        and getattr(user, 'role', None) in roles
    )


def parse_question_marks(raw_marks):
    """
    Return None when marks are omitted.
    Otherwise accept finite, non-negative decimal marks.
    Zero is allowed.
    """

    if raw_marks in (None, ''):
        return None

    try:
        marks = Decimal(str(raw_marks))
    except (ValueError, InvalidOperation, TypeError):
        raise ValueError('Enter valid question marks.')

    if not marks.is_finite() or marks < 0:
        raise ValueError('Marks cannot be negative.')

    return marks




def update_result_if_fully_marked(attempt):

    questions = Question.objects.filter(
        exam_subject=attempt.exam_subject
    )

    if not questions.exists():
        return

    if questions.filter(marks__isnull=True).exists():
        return

    total_possible = sum(
        questions.values_list('marks', flat=True),
        Decimal('0.00')
    )

    if total_possible <= 0:
        return

    answers = attempt.answers.all()

    if not answers.exists():
        return

    if answers.count() != questions.count():
        return

    if answers.filter(is_marked=False).exists():
        return

    total_awarded = sum(
        (answer.marks_awarded for answer in answers),
        Decimal('0.00')
    )

    if total_awarded > total_possible:
        return

    Result.objects.update_or_create(
        student=attempt.student,
        exam_subject=attempt.exam_subject,
        defaults={
            'marks': total_awarded,
            'total_marks': total_possible,
        }
    )




def expire_attempt_if_needed(attempt):
    """
    Check whether an examination attempt has exceeded
    its allocated duration.
    """

    duration = attempt.exam_subject.examination.duration_minutes

    expiry = attempt.started_at + timedelta(minutes=duration)

    if (
        attempt.status == 'IN_PROGRESS'
        and timezone.now() >= expiry
    ):
        attempt.status = 'EXPIRED'
        attempt.submitted_at = timezone.now()
        attempt.save(update_fields=['status', 'submitted_at'])

        return True

    return attempt.status == 'EXPIRED'


# ============================================================
# CREATE INDIVIDUAL QUESTION
# ============================================================


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_question(request):

    if not user_has_role(request.user, 'admin'):
        return Response(
            {'error': 'Only administrators can create questions.'},
            status=status.HTTP_403_FORBIDDEN
        )

    exam_subject_id = request.data.get('exam_subject')

    question_text = str(
        request.data.get('question_text', '')
    ).strip()

    question_type = request.data.get('question_type', 'TEXT')

    if not exam_subject_id or not question_text:
        return Response(
            {'error': 'Exam subject and question text are required.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    try:
        exam_subject = ExamSubject.objects.get(
            pk=exam_subject_id
        )

        # Prevent adding questions after students start.
        if ExaminationAttempt.objects.filter(
            exam_subject=exam_subject
        ).exists():
            return Response(
                {
                    'error': (
                        'Questions cannot be added after a student '
                        'has started this examination.'
                    )
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        question_marks = parse_question_marks(
            request.data.get('marks')
        )

        if question_type not in ['MCQ', 'TEXT', 'DRAWING', 'FILE']:
            raise ValueError('Invalid question type.')

        with transaction.atomic():
            question = Question.objects.create(
                exam_subject=exam_subject,
                question_text=question_text,
                question_type=question_type,
                marks=question_marks,
                question_image=request.FILES.get('question_image'),
                order=Question.objects.filter(
                    exam_subject=exam_subject
                ).count() + 1
            )

        return Response(
            {
                'message': 'Question created successfully.',
                'question_id': question.id
            },
            status=status.HTTP_201_CREATED
        )

    except ExamSubject.DoesNotExist:
        return Response(
            {'error': 'Invalid examination subject.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    except (ValueError, InvalidOperation, TypeError) as error:
        return Response(
            {'error': str(error)},
            status=status.HTTP_400_BAD_REQUEST
        )

    


# ============================================================
# PREVIEW QUESTIONS FROM THE ALREADY UPLOADED PAPER
# NO SECOND FILE UPLOAD REQUIRED
# ============================================================

@api_view(['POST'])
@permission_classes([IsAuthenticated])
@parser_classes([JSONParser])
def preview_word_questions(request):

    if not user_has_role(request.user, 'admin'):
        return Response(
            {'error': 'Only administrators can import questions.'},
            status=status.HTTP_403_FORBIDDEN
        )

    exam_subject_id = request.data.get('exam_subject')

    if not exam_subject_id:
        return Response(
            {'error': 'Please select an examination subject.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    try:
        exam_subject = ExamSubject.objects.select_related(
            'examination',
            'subject'
        ).get(pk=exam_subject_id)

    except (ExamSubject.DoesNotExist, ValueError, TypeError):
        return Response(
            {'error': 'Invalid examination subject.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    # Retrieve the existing examination document.
    examination_paper = exam_subject.examination.paper

    if not examination_paper:
        return Response(
            {
                'error': (
                    'No examination paper has been uploaded. '
                    'Upload the document in Examination Management first.'
                )
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    # Automatic extraction currently supports DOCX.
    if not examination_paper.name.lower().endswith('.docx'):
        return Response(
            {
                'error': (
                    'Automatic question extraction currently supports '
                    '.docx documents only. PDF and DOC files can still '
                    'be stored as original examination papers.'
                )
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    try:
        from docx import Document

        # Read the document already saved in Examination.paper.
        with examination_paper.open('rb') as source_file:
            document = Document(BytesIO(source_file.read()))

        paragraphs = [
            paragraph.text.strip()
            for paragraph in document.paragraphs
            if paragraph.text.strip()
        ]

        # Extract text from tables too.
        for table in document.tables:
            for row in table.rows:
                for cell in row.cells:

                    cell_text = cell.text.strip()

                    if cell_text:
                        paragraphs.append(cell_text)

        full_text = '\n'.join(paragraphs)

        if not full_text.strip():
            return Response(
                {
                    'error': (
                        'The uploaded examination paper '
                        'contains no readable text.'
                    )
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        # Recognize common question labels:
        # (a), a), a., (1), 1), 1., Question 1, etc.
        pattern = re.compile(
            r'(?im)^\s*'
            r'(?:'
            r'\([a-z]\)|[a-z][.)]|'
            r'\(\d+\)|\d+[.)]|'
            r'question\s+\d+'
            r')\s+'
        )

        matches = list(pattern.finditer(full_text))

        questions = []

        if matches:

            for index, match in enumerate(matches):

                start = match.start()

                end = (
                    matches[index + 1].start()
                    if index + 1 < len(matches)
                    else len(full_text)
                )

                question_text = full_text[start:end].strip()

                if question_text:
                    questions.append({
                        'order': len(questions) + 1,
                        'question_type': 'TEXT',
                        'question_text': question_text,
                        'marks': ''
                    })

        else:

            # If no question labels are found, use
            # non-empty paragraphs as individual questions.
            for paragraph in paragraphs:

                questions.append({
                    'order': len(questions) + 1,
                    'question_type': 'TEXT',
                    'question_text': paragraph,
                    'marks': ''
                })

        if not questions:
            return Response(
                {
                    'error': (
                        'No questions could be extracted from '
                        'the uploaded examination paper.'
                    )
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        return Response({
            'message': 'Uploaded examination paper read successfully.',
            'exam_subject': exam_subject.id,
            'exam_subject_id': exam_subject.id,
            'exam_name': exam_subject.examination.name,
            'exam_name_id': exam_subject.examination_id,
            'subject_name': str(exam_subject.subject),
            'subject_id': exam_subject.subject_id,
            'paper_name': examination_paper.name,
            'total_questions': len(questions),
            'questions': questions
        })

    except Exception as error:
        return Response(
            {
                'error': 'Unable to read the uploaded examination paper.',
                'details': str(error)
            },
            status=status.HTTP_400_BAD_REQUEST
        )


# ============================================================
# CONFIRM AND SAVE IMPORTED QUESTIONS
# MARKS ARE OPTIONAL
# ============================================================

@api_view(['POST'])
@permission_classes([IsAuthenticated])
@parser_classes([JSONParser])
def confirm_word_questions(request):

    if not user_has_role(request.user, 'admin'):
        return Response(
            {'error': 'Only administrators can import questions.'},
            status=status.HTTP_403_FORBIDDEN
        )

    exam_subject_id = request.data.get('exam_subject')
    questions = request.data.get('questions')

    if (
        not exam_subject_id
        or not isinstance(questions, list)
        or not questions
    ):
        return Response(
            {'error': 'Exam subject and questions are required.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    try:
        with transaction.atomic():

            exam_subject = ExamSubject.objects.select_for_update().get(
                pk=exam_subject_id
            )
            if ExaminationAttempt.objects.filter(
                exam_subject=exam_subject
            ).exists():
                return Response(
                    {
                        'error': (
                            'Questions cannot be imported after a student '
                            'has started this examination.'
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST
                )
            if Question.objects.filter(
                exam_subject=exam_subject
            ).exists():

                return Response(
                    {
                        'error': (
                            'This examination subject already has questions.'
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST
                )

            for index, item in enumerate(questions, start=1):

                if not isinstance(item, dict):
                    raise ValueError(
                        f'Invalid data for Question {index}.'
                    )

                question_text = str(
                    item.get('question_text', '')
                ).strip()

                if not question_text:
                    raise ValueError(
                        f'Question {index} cannot be empty.'
                    )

                question_marks = parse_question_marks(
                    item.get('marks')
                )

                Question.objects.create(
                    exam_subject=exam_subject,
                    question_text=question_text,
                    question_type='TEXT',
                    marks=question_marks,
                    order=index
                )

        return Response(
            {
                'message': 'Questions imported successfully.',
                'total_questions': len(questions)
            },
            status=status.HTTP_201_CREATED
        )

    except ExamSubject.DoesNotExist:
        return Response(
            {'error': 'Invalid examination subject.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    except (ValueError, InvalidOperation, TypeError, AttributeError) as error:
        return Response(
            {'error': str(error)},
            status=status.HTTP_400_BAD_REQUEST
        )


# EXAMINATION LIST
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def examination_list(request):

    examinations = Examination.objects.all()

    if request.user.role == 'student':

        examinations = examinations.filter(
            is_published=True
        )

    elif request.user.role not in ['admin', 'teacher']:

        return Response(
            {'error': 'Access denied.'},
            status=status.HTTP_403_FORBIDDEN
        )

    data = []

    for exam in examinations.select_related(
        'academic_year',
        'term'
    ):

        data.append({
            'id': exam.id,
            'name': exam.name,

            'academic_year': exam.academic_year_id,
            'academic_year_name': str(exam.academic_year),

            'term': exam.term_id,
            'term_name': str(exam.term),

            'start_date': exam.start_date,
            'end_date': exam.end_date,

            'duration_minutes': exam.duration_minutes,
            'instructions': exam.instructions,

            'is_published': exam.is_published,

            'paper': (
                request.build_absolute_uri(exam.paper.url)
                if exam.paper else None
            ),
        })

    return Response(data)


# EXAMINATION DETAILS
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def examination_detail(request, id):

    exam = get_object_or_404(
        Examination.objects.select_related(
            'academic_year',
            'term'
        ),
        pk=id
    )

    if request.user.role == 'student' and not exam.is_published:
        return Response(
            {'error': 'Examination is not available.'},
            status=status.HTTP_403_FORBIDDEN
        )

    if request.user.role not in ['admin', 'teacher', 'student']:
        return Response(
            {'error': 'Access denied.'},
            status=status.HTTP_403_FORBIDDEN
        )

    subjects = []

    for item in exam.subjects.select_related('subject'):

        subjects.append({
            'id': item.id,
            'subject': item.subject_id,
            'subject_name': str(item.subject),
            'question_count': item.questions.count(),
        })

    return Response({
        'id': exam.id,
        'name': exam.name,

        'academic_year': exam.academic_year_id,
        'term': exam.term_id,

        'start_date': exam.start_date,
        'end_date': exam.end_date,

        'duration_minutes': exam.duration_minutes,
        'instructions': exam.instructions,

        'is_published': exam.is_published,

        'paper': (
            request.build_absolute_uri(exam.paper.url)
            if exam.paper else None
        ),

        'subjects': subjects,
    })


# EXAM SUBJECT LIST
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def exam_subject_list(request):

    subjects = ExamSubject.objects.select_related(
        'examination',
        'subject'
    )

    if request.user.role == 'student':

        subjects = subjects.filter(
            examination__is_published=True
        )

    elif request.user.role not in ['admin', 'teacher']:

        return Response(
            {'error': 'Access denied.'},
            status=status.HTTP_403_FORBIDDEN
        )

    data = []

    for item in subjects:

        data.append({
            'id': item.id,

            'examination': item.examination_id,
            'examination_name': item.examination.name,

            'subject': item.subject_id,
            'subject_name': str(item.subject),
        })

    return Response(data)


# RESULT LIST
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def result_list(request):

    results = Result.objects.select_related(
        'student',
        'exam_subject',
        'exam_subject__examination',
        'exam_subject__subject'
    )

    if request.user.role == 'student':

        results = results.filter(
            student=request.user,
            exam_subject__examination__is_published=True
        )

    elif request.user.role == 'teacher':

        teacher = Teacher.objects.filter(
            user=request.user
        ).first()

        if not teacher:
            return Response(
                {'error': 'Teacher profile not found.'},
                status=status.HTTP_404_NOT_FOUND
            )

        subject_ids = set(
            teacher.subjects.values_list('id', flat=True)
        )

        subject_ids.update(
            TeacherSubjectAssignment.objects.filter(
                teacher=teacher
            ).values_list('subject_id', flat=True)
        )

        results = results.filter(
            exam_subject__subject_id__in=subject_ids
        )

    elif request.user.role != 'admin':

        return Response(
            {'error': 'Access denied.'},
            status=status.HTTP_403_FORBIDDEN
        )

    data = []

    for result in results.order_by(
        'exam_subject__examination__name',
        'exam_subject__subject__name',
        'student__username'
    ):

        data.append({
                'id': result.id,
                'student': result.student_id,
                'student_name': (
                    result.student.get_full_name()
                    or result.student.username
                ),
                'exam_subject': result.exam_subject_id,
                'exam_name': result.exam_subject.examination.name,
                'subject_name': str(result.exam_subject.subject),
                'marks': result.marks,
                'total_marks': result.total_marks,
                'percentage': result.percentage,
                'grade': result.grade,
        })

    return Response(data)


# RESULT DETAILS
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def result_detail(request, id):

    result = get_object_or_404(
        Result.objects.select_related(
            'student',
            'exam_subject',
            'exam_subject__examination',
            'exam_subject__subject'
        ),
        pk=id
    )

    if request.user.role == 'student':

        if result.student_id != request.user.id:
            return Response(
                {'error': 'Access denied.'},
                status=status.HTTP_403_FORBIDDEN
            )

        if not result.exam_subject.examination.is_published:
            return Response(
                {'error': 'Results are not available.'},
                status=status.HTTP_403_FORBIDDEN
            )

    elif request.user.role == 'teacher':

        teacher = Teacher.objects.filter(
            user=request.user
        ).first()

        if not teacher:
            return Response(
                {'error': 'Teacher profile not found.'},
                status=status.HTTP_404_NOT_FOUND
            )

        assigned_ids = set(
            teacher.subjects.values_list('id', flat=True)
        )

        assigned_ids.update(
            TeacherSubjectAssignment.objects.filter(
                teacher=teacher
            ).values_list('subject_id', flat=True)
        )

        if result.exam_subject.subject_id not in assigned_ids:
            return Response(
                {'error': 'You are not assigned to this subject.'},
                status=status.HTTP_403_FORBIDDEN
            )

    elif request.user.role != 'admin':

        return Response(
            {'error': 'Access denied.'},
            status=status.HTTP_403_FORBIDDEN
        )

    return Response({
        'id': result.id,
        'student': result.student_id,
        'student_name': (
            result.student.get_full_name()
            or result.student.username
        ),
        'exam_subject': result.exam_subject_id,
        'exam_name': result.exam_subject.examination.name,
        'subject_name': str(result.exam_subject.subject),
        'marks': result.marks,
        'total_marks': result.total_marks,
        'percentage': result.percentage,
        'grade': result.grade,
    })



# RESULTS FOR AN INDIVIDUAL STUDENT
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def student_results(request, student_id):

    if request.user.role == 'student':

        if request.user.id != student_id:
            return Response(
                {'error': 'Access denied.'},
                status=status.HTTP_403_FORBIDDEN
            )

    elif request.user.role == 'teacher':

        teacher = Teacher.objects.filter(
            user=request.user
        ).first()

        if not teacher:
            return Response(
                {'error': 'Teacher profile not found.'},
                status=status.HTTP_404_NOT_FOUND
            )

        assigned_ids = set(
            teacher.subjects.values_list('id', flat=True)
        )

        assigned_ids.update(
            TeacherSubjectAssignment.objects.filter(
                teacher=teacher
            ).values_list('subject_id', flat=True)
        )

    elif request.user.role != 'admin':

        return Response(
            {'error': 'Access denied.'},
            status=status.HTTP_403_FORBIDDEN
        )

    results = Result.objects.filter(
        student_id=student_id
    ).select_related(
        'student',
        'exam_subject',
        'exam_subject__examination',
        'exam_subject__subject'
    )

    if request.user.role == 'student':

        results = results.filter(
            exam_subject__examination__is_published=True
        )

    elif request.user.role == 'teacher':

        results = results.filter(
            exam_subject__subject_id__in=assigned_ids
        )

    data = []

    for result in results:

        data.append({
            'id': result.id,
            'student': result.student_id,
            'exam_subject': result.exam_subject_id,
            'exam_name': result.exam_subject.examination.name,
            'subject_name': str(result.exam_subject.subject),
            'marks': result.marks,
            'total_marks': result.total_marks,
            'percentage': result.percentage,
            'grade': result.grade,
        })

    return Response(data)



# STUDENT EXAMINATIONS
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def student_examinations(request):

    if request.user.role != 'student':
        return Response(
            {'error': 'Only students can access this page.'},
            status=status.HTTP_403_FORBIDDEN
        )

    today = timezone.localdate()

    subjects = ExamSubject.objects.filter(
        examination__is_published=True,
        examination__start_date__lte=today,
        examination__end_date__gte=today
    ).select_related(
        'examination',
        'subject'
    )

    data = []

    for item in subjects:

        attempt = ExaminationAttempt.objects.filter(
            student=request.user,
            exam_subject=item
        ).first()

        data.append({
            'exam_subject': item.id,
            'exam_subject_id': item.id,

            'examination': item.examination.name,
            'examination_name': item.examination.name,

            'subject': str(item.subject),
            'subject_name': str(item.subject),

            'duration_minutes': item.examination.duration_minutes,
            'instructions': item.examination.instructions,

            'start_date': item.examination.start_date,
            'end_date': item.examination.end_date,

            'attempt_status': (
                attempt.status if attempt else None
            ),
        })

    return Response(data)


# START OR CONTINUE EXAMINATION
@api_view(['POST'])
@permission_classes([IsAuthenticated])
@parser_classes([JSONParser])
def start_examination(request):

    if request.user.role != 'student':
        return Response(
            {'error': 'Only students can start examinations.'},
            status=status.HTTP_403_FORBIDDEN
        )

    exam_subject_id = request.data.get('exam_subject')

    if not exam_subject_id:
        return Response(
            {'error': 'Exam subject is required.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    exam_subject = get_object_or_404(
        ExamSubject.objects.select_related(
            'examination'
        ),
        pk=exam_subject_id
    )

    exam = exam_subject.examination

    today = timezone.localdate()

    if not exam.is_published:
        return Response(
            {'error': 'This examination is not published.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    if today < exam.start_date or today > exam.end_date:
        return Response(
            {'error': 'This examination is not currently available.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    questions = Question.objects.filter(
        exam_subject=exam_subject
    )

    if not questions.exists():
        return Response(
            {'error': 'No questions have been added to this examination.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    if questions.filter(marks__isnull=True).exists():
        return Response(
            {
                'error': (
                    'Please assign marks to all examination '
                    'questions before students start.'
                )
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    attempt = ExaminationAttempt.objects.filter(
        student=request.user,
        exam_subject=exam_subject
    ).first()

    created = False

    if attempt:

        if attempt.status != 'IN_PROGRESS':

            return Response(
                {
                    'error': (
                        'You have already submitted or closed '
                        'this examination attempt.'
                    )
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        if expire_attempt_if_needed(attempt):

            return Response(
                {'error': 'Your examination time has expired.'},
                status=status.HTTP_400_BAD_REQUEST
            )

    else:

        try:
            with transaction.atomic():

                attempt = ExaminationAttempt.objects.create(
                    student=request.user,
                    exam_subject=exam_subject
                )

                created = True

        except IntegrityError:

            attempt = ExaminationAttempt.objects.filter(
                student=request.user,
                exam_subject=exam_subject
            ).first()

            if not attempt:
                return Response(
                    {'error': 'Unable to start examination.'},
                    status=status.HTTP_400_BAD_REQUEST
                )

    return Response(
        {
            'message': (
                'Examination started.'
                if created
                else 'Continuing existing examination.'
            ),

            'attempt_id': attempt.id,
            'duration_minutes': exam.duration_minutes,
            'started_at': attempt.started_at,
        },
        status=(
            status.HTTP_201_CREATED
            if created
            else status.HTTP_200_OK
        )
    )

# LOAD QUESTIONS FOR AN EXAMINATION ATTEMPT
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def attempt_questions(request, attempt_id):

    attempt = get_object_or_404(
        ExaminationAttempt.objects.select_related(
            'exam_subject__examination'
        ),
        pk=attempt_id
    )

    if (
        request.user.role != 'student'
        or attempt.student_id != request.user.id
    ):

        return Response(
            {'error': 'Access denied.'},
            status=status.HTTP_403_FORBIDDEN
        )

    if expire_attempt_if_needed(attempt):

        return Response(
            {'error': 'Your examination time has expired.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    data = []

    questions = Question.objects.filter(
        exam_subject=attempt.exam_subject
    ).prefetch_related(
        'options'
    )

    for question in questions:

        answer = StudentAnswer.objects.filter(
            attempt=attempt,
            question=question
        ).first()

        question_image = (
            request.build_absolute_uri(question.question_image.url)
            if question.question_image else None
        )

        data.append({
            'id': question.id,
            'question_text': question.question_text,
            'question_type': question.question_type,
            'marks': question.marks,
            'order': question.order,
            'question_image': question_image,

            'options': [
                {
                    'id': option.id,
                    'option_text': option.option_text,
                }
                for option in question.options.all()
            ],

            'answer': {
                'text_answer': (
                    answer.text_answer if answer else ''
                ),

                'selected_option': (
                    answer.selected_option_id if answer else None
                ),
            } if answer else None,
        })

    return Response(data)


# SAVE STUDENT ANSWER
@api_view(['POST'])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser, JSONParser])
def save_student_answer(request, attempt_id):

    attempt = get_object_or_404(
        ExaminationAttempt.objects.select_related(
            'exam_subject__examination'
        ),
        pk=attempt_id
    )

    if (
        request.user.role != 'student'
        or attempt.student_id != request.user.id
    ):

        return Response(
            {'error': 'Access denied.'},
            status=status.HTTP_403_FORBIDDEN
        )

    if attempt.status != 'IN_PROGRESS':
        return Response(
            {'error': 'This attempt is no longer active.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    if expire_attempt_if_needed(attempt):
        return Response(
            {'error': 'Your examination time has expired.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    question_id = request.data.get('question')

    if not question_id:
        return Response(
            {'error': 'Question is required.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    question = get_object_or_404(
        Question,
        pk=question_id,
        exam_subject=attempt.exam_subject
    )

    answer, created = StudentAnswer.objects.get_or_create(
        attempt=attempt,
        question=question
    )

    if 'text_answer' in request.data:
        answer.text_answer = request.data.get('text_answer', '')

    if 'selected_option' in request.data:

        selected_option_id = request.data.get('selected_option')

        if selected_option_id in (None, ''):

            answer.selected_option = None

        else:

            try:
                option = QuestionOption.objects.get(
                    pk=selected_option_id,
                    question=question
                )

                answer.selected_option = option

            except (QuestionOption.DoesNotExist, ValueError, TypeError):
                return Response(
                    {'error': 'Invalid answer option.'},
                    status=status.HTTP_400_BAD_REQUEST
                )

    if 'drawing_answer' in request.FILES:
        answer.drawing_answer = request.FILES['drawing_answer']

    if 'answer_file' in request.FILES:
        answer.answer_file = request.FILES['answer_file']

    answer.save()

    return Response({
        'message': 'Answer saved successfully.',
        'answer_id': answer.id,
    })

# SUBMIT EXAMINATION
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def submit_examination(request, attempt_id):

    attempt = get_object_or_404(
        ExaminationAttempt.objects.select_related(
            'exam_subject__examination'
        ),
        pk=attempt_id
    )

    if (
        request.user.role != 'student'
        or attempt.student_id != request.user.id
    ):

        return Response(
            {'error': 'Access denied.'},
            status=status.HTTP_403_FORBIDDEN
        )

    if attempt.status != 'IN_PROGRESS':

        return Response(
            {'error': 'This attempt has already been submitted or closed.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    if expire_attempt_if_needed(attempt):

        return Response(
            {'error': 'Your examination time has expired.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    questions = Question.objects.filter(
        exam_subject=attempt.exam_subject
    )

    if not questions.exists():
        return Response(
            {'error': 'There are no examination questions to submit.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    if questions.filter(marks__isnull=True).exists():
        return Response(
            {
                'error': (
                    'Some questions do not have marks assigned. '
                    'Contact your teacher.'
                )
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    # Create an answer record for every question.
    # Automatically mark multiple-choice questions.
    for question in questions:

        answer, created = StudentAnswer.objects.get_or_create(
            attempt=attempt,
            question=question
        )

        if question.question_type == 'MCQ':

            if (
                answer.selected_option
                and answer.selected_option.is_correct
            ):

                answer.marks_awarded = question.marks

            else:

                answer.marks_awarded = Decimal('0')

            answer.is_marked = True

            answer.save(update_fields=[
                'marks_awarded',
                'is_marked'
            ])

    attempt.status = 'SUBMITTED'
    attempt.submitted_at = timezone.now()

    attempt.save(update_fields=[
        'status',
        'submitted_at'
    ])

    # If every answer was automatically marked,
    # calculate and save the result immediately.
    update_result_if_fully_marked(attempt)

    return Response({
        'message': 'Examination submitted successfully.'
    })


# TEACHER / ADMIN MARKING OF STUDENT ANSWERS
@api_view(['POST'])
@permission_classes([IsAuthenticated])
@parser_classes([JSONParser])
def mark_student_answer(request, answer_id):

    if request.user.role not in ['admin', 'teacher']:
        return Response(
            {
                'error': (
                    'Only teachers and administrators can mark answers.'
                )
            },
            status=status.HTTP_403_FORBIDDEN
        )

    answer = get_object_or_404(
        StudentAnswer.objects.select_related(
            'question',
            'attempt',
            'attempt__exam_subject'
        ),
        pk=answer_id
    )

    # Verify that the teacher is assigned to this subject.
    if request.user.role == 'teacher':

        teacher = Teacher.objects.filter(
            user=request.user
        ).first()

        if not teacher:
            return Response(
                {'error': 'Your teacher profile was not found.'},
                status=status.HTTP_404_NOT_FOUND
            )

        assigned_subject_ids = set(
            teacher.subjects.values_list('id', flat=True)
        )

        assigned_subject_ids.update(
            TeacherSubjectAssignment.objects.filter(
                teacher=teacher
            ).values_list('subject_id', flat=True)
        )

        if answer.attempt.exam_subject.subject_id not in assigned_subject_ids:
            return Response(
                {'error': 'You are not assigned to mark this subject.'},
                status=status.HTTP_403_FORBIDDEN
            )

    if answer.attempt.status != 'SUBMITTED':
        return Response(
            {
                'error': (
                    'The student must submit the examination first.'
                )
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    if answer.question.marks is None:
        return Response(
            {'error': 'Assign marks to this question first.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    raw_marks = request.data.get('marks_awarded')

    try:
        awarded = Decimal(str(raw_marks))

        if (
            not awarded.is_finite()
            or awarded < 0
            or awarded > answer.question.marks
        ):
            raise ValueError

    except (ValueError, InvalidOperation, TypeError):
        return Response(
            {
                'error': (
                    f'Marks must be between 0 and '
                    f'{answer.question.marks}.'
                )
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    answer.marks_awarded = awarded

    answer.teacher_comment = str(
        request.data.get('teacher_comment', '')
    )

    answer.is_marked = True

    answer.save()

    update_result_if_fully_marked(answer.attempt)

    return Response({
        'message': 'Answer marked successfully.',
        'marks_awarded': str(answer.marks_awarded),
        'is_marked': answer.is_marked,
    })


# ADMIN: LOAD AND ASSIGN QUESTION MARKS
@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
@parser_classes([JSONParser])
def manage_question_marks(request):

    if not user_has_role(request.user, 'admin'):
        return Response(
            {'error': 'Only administrators can assign question marks.'},
            status=status.HTTP_403_FORBIDDEN
        )

    exam_subject_id = (
        request.query_params.get('exam_subject')
        if request.method == 'GET'
        else request.data.get('exam_subject')
    )

    if not exam_subject_id:
        return Response(
            {'error': 'Please select an examination subject.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    try:
        exam_subject = ExamSubject.objects.get(
            pk=exam_subject_id
        )

    except (ExamSubject.DoesNotExist, ValueError, TypeError):
        return Response(
            {'error': 'Invalid examination subject.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    # LOAD QUESTIONS AND THEIR CURRENT MARKS
    if request.method == 'GET':

        questions = Question.objects.filter(
            exam_subject=exam_subject
        ).order_by('order', 'id')

        return Response([
            {
                'id': question.id,
                'order': question.order,
                'question_text': question.question_text,
                'marks': (
                    str(question.marks)
                    if question.marks is not None
                    else ''
                )
            }
            for question in questions
        ])

    # PREVENT CHANGING MARKS AFTER STUDENTS START
    if ExaminationAttempt.objects.filter(
        exam_subject=exam_subject
    ).exists():
        return Response(
            {
                'error': (
                    'Question marks cannot be changed after a student '
                    'has started this examination.'
                )
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    # SAVE QUESTION MARKS
    submitted_questions = request.data.get('questions')

    if (
        not isinstance(submitted_questions, list)
        or not submitted_questions
    ):

        return Response(
            {'error': 'Please provide marks for the examination questions.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    try:
        updates = {}
        submitted_ids = []

        for item in submitted_questions:

            if not isinstance(item, dict):
                raise ValueError('Invalid question marks data.')

            question_id = int(item.get('id'))

            if question_id in submitted_ids:
                raise ValueError('A question was submitted more than once.')

            submitted_ids.append(question_id)

            raw_marks = item.get('marks')

            if raw_marks in (None, ''):
                raise ValueError(
                    f'Please assign marks to Question {question_id}.'
                )

            marks = Decimal(str(raw_marks))

            if not marks.is_finite() or marks < 0:
                raise ValueError(
                    f'Invalid marks for Question {question_id}.'
                )

            updates[question_id] = marks

        with transaction.atomic():

            existing_questions = list(
                Question.objects.select_for_update().filter(
                    exam_subject=exam_subject
                )
            )

            existing_ids = {
                question.id
                for question in existing_questions
            }

            if set(submitted_ids) != existing_ids:
                raise ValueError(
                    'Please submit marks for every question belonging '
                    'to this examination subject.'
                )

            for question in existing_questions:

                question.marks = updates[question.id]

                question.save(update_fields=['marks'])

        return Response({
            'message': 'Question marks assigned successfully.',
            'total_questions': len(updates)
        })

    except Question.DoesNotExist:
        return Response(
            {'error': 'One or more questions do not exist.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    except (ValueError, InvalidOperation, TypeError, AttributeError) as error:
        return Response(
            {'error': str(error)},
            status=status.HTTP_400_BAD_REQUEST
        )



@api_view(['GET'])
@permission_classes([IsAuthenticated])
def teacher_examinations(request):

    if request.user.role != 'teacher':
        return Response(
            {'error': 'Only teachers can access assigned examinations.'},
            status=status.HTTP_403_FORBIDDEN
        )

    teacher = Teacher.objects.filter(
        user=request.user
    ).first()

    if not teacher:
        return Response(
            {'error': 'Your teacher profile was not found.'},
            status=status.HTTP_404_NOT_FOUND
        )

    # Include subjects assigned through either relationship.
    subject_ids = set(
        teacher.subjects.values_list('id', flat=True)
    )

    assigned_subject_ids = TeacherSubjectAssignment.objects.filter(
        teacher=teacher
    ).values_list('subject_id', flat=True)

    subject_ids.update(assigned_subject_ids)

    exam_subjects = ExamSubject.objects.filter(
        subject_id__in=subject_ids
    ).select_related(
        'examination',
        'subject'
    ).distinct().order_by(
        'examination__start_date',
        'subject__name'
    )

    data = []

    for item in exam_subjects:

    

        data.append({
            'exam_subject_id': item.id,
            'examination_id': item.examination_id,
            'examination_name': item.examination.name,
            'subject_id': item.subject_id,
            'subject_name': str(item.subject),
            'start_date': item.examination.start_date,
            'end_date': item.examination.end_date,
            'duration_minutes': item.examination.duration_minutes,
            'instructions': item.examination.instructions,
            'is_published': item.examination.is_published,
            'question_count': item.questions.count(),

            'paper_url': (
                request.build_absolute_uri(item.examination.paper.url)
                if item.examination.paper else None
            ),
        })

    return Response(data)

# TEACHER: VIEW STUDENT EXAMINATION SUBMISSIONS
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def teacher_exam_submissions(request, exam_subject_id):

    if request.user.role not in ['teacher', 'admin']:
        return Response(
            {'error': 'Only teachers and administrators can view submissions.'},
            status=status.HTTP_403_FORBIDDEN
        )

    subject_ids = set()

    if request.user.role == 'teacher':

        teacher = Teacher.objects.filter(
            user=request.user
        ).first()

        if not teacher:
            return Response(
                {'error': 'Your teacher profile was not found.'},
                status=status.HTTP_404_NOT_FOUND
            )

        subject_ids = set(
            teacher.subjects.values_list('id', flat=True)
        )

        assigned_ids = TeacherSubjectAssignment.objects.filter(
            teacher=teacher
        ).values_list('subject_id', flat=True)

        subject_ids.update(assigned_ids)

    # Confirm that the examination subject exists
    # and that the teacher is assigned to it.
    exam_subject = ExamSubject.objects.filter(
        pk=exam_subject_id
    )

    if request.user.role == 'teacher':
        exam_subject = exam_subject.filter(
            subject_id__in=subject_ids
        )

    exam_subject = exam_subject.first()

    if not exam_subject:
        return Response(
            {
                'error': 'Examination subject not found or not assigned to you.'
            },
            status=status.HTTP_404_NOT_FOUND
        )

    attempts = ExaminationAttempt.objects.filter(
        exam_subject=exam_subject,
        status='SUBMITTED'
    ).select_related(
        'student',
        'exam_subject__examination',
        'exam_subject__subject'
    ).prefetch_related(
        'answers__question',
        'answers__selected_option'
    ).order_by('-submitted_at')

    data = []

    for attempt in attempts:

        answers_data = []

        answers = attempt.answers.all()

        for answer in answers:

            drawing_url = (
                request.build_absolute_uri(answer.drawing_answer.url)
                if answer.drawing_answer else None
            )

            file_url = (
                request.build_absolute_uri(answer.answer_file.url)
                if answer.answer_file else None
            )

            answers_data.append({
                'answer_id': answer.id,
                'question_id': answer.question_id,
                'question_text': answer.question.question_text,
                'question_type': answer.question.question_type,

                'question_marks': (
                    str(answer.question.marks)
                    if answer.question.marks is not None
                    else None
                ),

                'text_answer': answer.text_answer,

                'selected_option': (
                    answer.selected_option_id
                    if answer.selected_option else None
                ),

                'selected_option_text': (
                    answer.selected_option.option_text
                    if answer.selected_option else None
                ),

                'drawing_answer': drawing_url,
                'answer_file': file_url,

                'marks_awarded': (
                    str(answer.marks_awarded)
                    if answer.marks_awarded is not None
                    else '0'
                ),

                'is_marked': answer.is_marked,
                'teacher_comment': answer.teacher_comment,
            })

        total_awarded = sum(
            (
                answer.marks_awarded or Decimal('0')
                for answer in answers
            ),
            Decimal('0')
        )

        data.append({
            'attempt_id': attempt.id,

            'student_id': attempt.student_id,

            'student_name': (
                attempt.student.get_full_name()
                or attempt.student.username
            ),

            'exam_subject_id': attempt.exam_subject_id,

            'examination_id': attempt.exam_subject.examination_id,
            'examination_name': attempt.exam_subject.examination.name,

            'subject_id': attempt.exam_subject.subject_id,
            'subject_name': str(attempt.exam_subject.subject),

            'started_at': attempt.started_at,
            'submitted_at': attempt.submitted_at,

            'status': attempt.status,

            'total_questions': len(answers_data),

            'marked_questions': sum(
                1 for answer in answers_data
                if answer['is_marked']
            ),

            'total_marks_awarded': str(total_awarded),

            'answers': answers_data,
        })

    return Response(data)






@api_view(['GET'])
@permission_classes([IsAuthenticated])
def view_examination_paper(request, exam_subject_id):
    if request.user.role not in ['teacher', 'admin']:
        return Response(
            {'error': 'You are not authorized to view this paper.'},
            status=status.HTTP_403_FORBIDDEN
        )
    exam_subject = get_object_or_404(
        ExamSubject.objects.select_related(
            'examination',
            'subject'
        ),
        pk=exam_subject_id
    )
    if request.user.role == 'teacher':

        teacher = Teacher.objects.filter(
            user=request.user
        ).first()

        if not teacher:
            return Response(
                {'error': 'Teacher profile not found.'},
                status=status.HTTP_404_NOT_FOUND
            )

        assigned_ids = set(
            teacher.subjects.values_list('id', flat=True)
        )

        assigned_ids.update(
            TeacherSubjectAssignment.objects.filter(
                teacher=teacher
            ).values_list('subject_id', flat=True)
        )

        if exam_subject.subject_id not in assigned_ids:
            return Response(
                {'error': 'You are not assigned to this subject.'},
                status=status.HTTP_403_FORBIDDEN
            )

    paper = exam_subject.examination.paper

    if not paper:
        return Response(
            {'error': 'No examination paper uploaded.'},
            status=status.HTTP_404_NOT_FOUND
        )

    filename = os.path.basename(paper.name)

    extension = os.path.splitext(filename)[1].lower()
    # 5. DISPLAY PDF DOCUMENTS DIRECTLY IN THE BROWSER

    if extension == '.pdf':

        try:
            response = FileResponse(
                paper.open('rb'),
                as_attachment=False,
                filename=filename,
                content_type='application/pdf'
            )

            response['Content-Disposition'] = (
                f'inline; filename="{filename}"'
            )

            response['X-Content-Type-Options'] = 'nosniff'

            return response

        except FileNotFoundError:
            return Response(
                {'error': 'Examination paper file not found.'},
                status=status.HTTP_404_NOT_FOUND
            )


    if extension == '.docx':

        try:

            with paper.open('rb') as document_file:

                document = Document(document_file)

            html_content = f"""
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="UTF-8">

                <meta name="viewport"
                      content="width=device-width, initial-scale=1.0">

                <title>{escape(filename)}</title>

                <style>

                    * {{
                        box-sizing: border-box;
                    }}

                    body {{
                        font-family: Arial, sans-serif;
                        background: #f1f3f5;
                        margin: 0;
                        padding: 30px 15px;
                        color: #222;
                    }}

                    .document {{
                        background: white;
                        max-width: 900px;
                        margin: auto;
                        padding: 50px;
                        min-height: 100vh;
                        box-shadow: 0 2px 12px rgba(0,0,0,0.08);
                        line-height: 1.7;
                        overflow-wrap: break-word;
                    }}

                    h2 {{
                        text-align: center;
                        margin-bottom: 30px;
                    }}

                    p {{
                        margin-bottom: 12px;
                        white-space: pre-wrap;
                    }}

                    table {{
                        width: 100%;
                        border-collapse: collapse;
                        margin: 20px 0;
                    }}

                    td, th {{
                        border: 1px solid #ccc;
                        padding: 10px;
                        text-align: left;
                    }}

                    @media (max-width: 600px) {{
                        body {{
                            padding: 10px;
                        }}

                        .document {{
                            padding: 20px;
                        }}
                    }}

                    @media print {{
                        body {{
                            background: white;
                            padding: 0;
                        }}

                        .document {{
                            box-shadow: none;
                            max-width: 100%;
                            padding: 20px;
                        }}
                    }}

                </style>

            </head>

            <body>

                <div class="document">

                    <h2>{escape(filename)}</h2>
            """

            # Display document paragraphs.
            for paragraph in document.paragraphs:

                if paragraph.text.strip():

                    html_content += (
                        f"<p>{escape(paragraph.text)}</p>"
                    )

            # Display document tables.
            for table in document.tables:

                html_content += "<table>"

                for row in table.rows:

                    html_content += "<tr>"

                    for cell in row.cells:

                        html_content += (
                            f"<td>{escape(cell.text)}</td>"
                        )

                    html_content += "</tr>"

                html_content += "</table>"

            html_content += """
                </div>

            </body>
            </html>
            """

            return HttpResponse(
                html_content,
                content_type='text/html; charset=utf-8'
            )

        except Exception as error:

            return Response(
                {
                    'error': 'Could not display the Word document.',
                    'details': str(error)
                },
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


    return Response(
        {
            'error': (
                'Unsupported examination paper format. '
                'Please upload a PDF or DOCX document.'
            )
        },
        status=status.HTTP_400_BAD_REQUEST
    )
