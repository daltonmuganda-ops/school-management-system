
from rest_framework import serializers

from .models import (
    Examination,
    ExamSubject,
    Result,
    Question,
    QuestionOption,
    ExaminationAttempt,
    StudentAnswer,
)



# EXAMINATION SERIALIZER


class ExaminationSerializer(serializers.ModelSerializer):

    class Meta:
        model = Examination
        fields = '__all__'


# EXAM SUBJECT SERIALIZER

class ExamSubjectSerializer(serializers.ModelSerializer):

    class Meta:
        model = ExamSubject
        fields = '__all__'


# RESULT SERIALIZER

class ResultSerializer(serializers.ModelSerializer):

    class Meta:
        model = Result
        fields = '__all__'


# QUESTION OPTION SERIALIZER

class QuestionOptionSerializer(serializers.ModelSerializer):

    class Meta:
        model = QuestionOption
        fields = [
            'id',
            'question',
            'option_text',
        ]

        read_only_fields = [
            'id',
            'question',
            'option_text',
        ]


# QUESTION SERIALIZER

class QuestionSerializer(serializers.ModelSerializer):

    options = QuestionOptionSerializer(
        many=True,
        read_only=True
    )

    class Meta:
        model = Question

        fields = [
            'id',
            'exam_subject',
            'question_text',
            'question_type',
            'marks',
            'question_image',
            'order',
            'options',
        ]

        read_only_fields = fields



# EXAMINATION ATTEMPT SERIALIZER


class ExaminationAttemptSerializer(serializers.ModelSerializer):

    class Meta:
        model = ExaminationAttempt

        fields = [
            'id',
            'student',
            'exam_subject',
            'started_at',
            'submitted_at',
            'status',
        ]

        read_only_fields = fields


# STUDENT ANSWER SERIALIZER


class StudentAnswerSerializer(serializers.ModelSerializer):

    class Meta:
        model = StudentAnswer

        fields = [
            'id',
            'text_answer',
            'selected_option',
            'drawing_answer',
            'answer_file',
            'submitted_at',
        ]

        read_only_fields = [
            'id',
            'submitted_at',
        ]

    def validate_selected_option(self, value):

        if value is None:
            return value

        if self.instance is None:
            raise serializers.ValidationError(
                "An existing answer is required."
            )

        if value.question_id != self.instance.question_id:
            raise serializers.ValidationError(
                "The selected option does not belong to this question."
            )

        return value


# TEACHER MARKING SERIALIZER

class StudentAnswerMarkingSerializer(serializers.ModelSerializer):

    class Meta:
        model = StudentAnswer

        fields = [
            'id',
            'attempt',
            'question',
            'text_answer',
            'selected_option',
            'drawing_answer',
            'answer_file',
            'marks_awarded',
            'teacher_comment',
            'is_marked',
        ]

        read_only_fields = [
            'id',
            'attempt',
            'question',
            'text_answer',
            'selected_option',
            'drawing_answer',
            'answer_file',
            'is_marked',
        ]

    def validate_marks_awarded(self, value):

        if value < 0:
            raise serializers.ValidationError(
                "Marks cannot be negative."
            )

        if self.instance and value > self.instance.question.marks:
            raise serializers.ValidationError(
                "Marks cannot exceed the question's maximum marks."
            )

        return value
