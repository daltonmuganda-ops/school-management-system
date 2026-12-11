from django.shortcuts import render

from django.shortcuts import render, get_object_or_404

from .models import (
    Examination,
    ExamSubject,
    Result
)


def examination_list(request):
    examinations = Examination.objects.select_related(
        'academic_year',
        'term'
    ).all()

    return render(request, 'examinations/examination_list.html', {
        'examinations': examinations
    })


def examination_detail(request, id):
    examination = get_object_or_404(
        Examination,
        id=id
    )

    exam_subjects = examination.subjects.select_related(
        'subject'
    )

    return render(
        request,
        'examinations/examination_detail.html',
        {
            'examination': examination,
            'exam_subjects': exam_subjects
        }
    )


def exam_subject_list(request):
    exam_subjects = ExamSubject.objects.select_related(
        'examination',
        'subject'
    ).all()

    return render(
        request,
        'examinations/exam_subject_list.html',
        {
            'exam_subjects': exam_subjects
        }
    )


def result_list(request):
    results = Result.objects.select_related(
        'student',
        'exam_subject__examination',
        'exam_subject__subject'
    ).all()

    return render(
        request,
        'examinations/result_list.html',
        {
            'results': results
        }
    )


def result_detail(request, id):
    result = get_object_or_404(
        Result,
        id=id
    )

    return render(
        request,
        'examinations/result_detail.html',
        {
            'result': result
        }
    )


def student_results(request, student_id):
    results = Result.objects.filter(
        student_id=student_id
    ).select_related(
        'exam_subject__examination',
        'exam_subject__subject'
    )

    return render(
        request,
        'examinations/student_results.html',
        {
            'results': results
        }
    )
