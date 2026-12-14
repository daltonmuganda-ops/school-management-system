from rest_framework.decorators import (
    api_view,
    permission_classes,
    parser_classes,
)
from rest_framework.permissions import IsAuthenticated
from rest_framework.parsers import JSONParser
from rest_framework.response import Response
from rest_framework import status
@api_view(["POST"])
@permission_classes([IsAuthenticated])
@parser_classes([JSONParser])
def confirm_word_questions(request):

    if not user_has_role(request.user, "admin"):
        return Response(
            {"error": "Only administrators can import questions."},
            status=status.HTTP_403_FORBIDDEN
        )

    exam_subject_id = request.data.get("exam_subject")
    questions = request.data.get("questions")

    if not exam_subject_id or not isinstance(questions, list):
        return Response(
            {"error": "Exam subject and questions are required."},
            status=status.HTTP_400_BAD_REQUEST
        )

    if not questions:
        return Response(
            {"error": "At least one question is required."},
            status=status.HTTP_400_BAD_REQUEST
        )

    try:
        with transaction.atomic():

            exam_subject = ExamSubject.objects.select_for_update().get(
                id=exam_subject_id
            )

            if ExaminationAttempt.objects.filter(
                exam_subject=exam_subject
            ).exists():
                return Response(
                    {
                        "error": (
                            "Questions cannot be imported after a student "
                            "has started this examination."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST
                )

            # Prevent accidental duplicate imports.
            if Question.objects.filter(
                exam_subject=exam_subject
            ).exists():
                return Response(
                    {
                        "error": (
                            "This examination subject already has questions. "
                            "Remove existing questions before importing again."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST
                )

            created_questions = []

            # Accept any number of questions.
            # Marks will be assigned later.
            for index, item in enumerate(questions, start=1):

                if not isinstance(item, dict):
                    raise ValueError(
                        f"Invalid question data at question {index}."
                    )

                question_text = str(
                    item.get("question_text", "")
                ).strip()

                if not question_text:
                    raise ValueError(
                        f"Question {index} has no text."
                    )

                question = Question.objects.create(
                    exam_subject=exam_subject,
                    question_text=question_text,
                    question_type="TEXT",
                    marks=None,
                    order=index
                )

                created_questions.append(question)

        return Response({
            "message": "Questions imported successfully. Marks can be assigned later.",
            "total_questions": len(created_questions),
            "questions": QuestionSerializer(
                created_questions,
                many=True
            ).data
        }, status=status.HTTP_201_CREATED)

    except ExamSubject.DoesNotExist:
        return Response(
            {"error": "Invalid examination subject."},
            status=status.HTTP_400_BAD_REQUEST
        )

    except (ValueError, TypeError) as error:
        return Response(
            {"error": str(error)},
            status=status.HTTP_400_BAD_REQUEST
        )