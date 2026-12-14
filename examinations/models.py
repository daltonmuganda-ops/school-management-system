from django.db import models
from decimal import Decimal
from django.core.validators import (
    FileExtensionValidator,
    MinValueValidator,
)

from accounts.models import User
from academics.models import AcademicYear, Term, Subject

class Examination(models.Model):

    name = models.CharField(max_length=100)

    academic_year = models.ForeignKey(
        AcademicYear,
        on_delete=models.CASCADE,
        related_name='examinations'
    )

    term = models.ForeignKey(
        Term,
        on_delete=models.CASCADE,
        related_name='examinations'
    )

    start_date = models.DateField()
    end_date = models.DateField()

    duration_minutes = models.PositiveIntegerField(default=60)

    instructions = models.TextField(blank=True)

    paper = models.FileField(
        upload_to='examination_papers/',
        blank=True,
        null=True,
        validators=[
            FileExtensionValidator(
                allowed_extensions=['pdf', 'doc', 'docx']
            )
        ]
    )

    is_published = models.BooleanField(default=False)

    def __str__(self):
        return self.name


class ExamSubject(models.Model):

    examination = models.ForeignKey(
        Examination,
        on_delete=models.CASCADE,
        related_name='subjects'
    )

    subject = models.ForeignKey(
        Subject,
        on_delete=models.CASCADE,
        related_name='exam_subjects'
    )

    def __str__(self):
        return f"{self.examination} - {self.subject}"




class Result(models.Model):

    student = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='results',
        limit_choices_to={'role': 'student'}
    )

    exam_subject = models.ForeignKey(
        ExamSubject,
        on_delete=models.CASCADE,
        related_name='results'
    )

    marks = models.DecimalField(
        max_digits=7,
        decimal_places=2,
        validators=[MinValueValidator(0)],
        blank=True,
        null=True
    )

    total_marks = models.DecimalField(
        max_digits=7,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(0)]
    )

    grade = models.CharField(max_length=2, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['student', 'exam_subject'],
                name='unique_student_exam_subject_result'
            )
        ]

    @property
    def percentage(self):
        if self.marks is None or self.total_marks <= 0:
            return None

        return (
            self.marks * Decimal('100') / self.total_marks
        ).quantize(Decimal('0.01'))

    def calculate_grade(self):
        percentage = self.percentage

        if percentage is None:
            return ''

        if percentage > 100:
            return ''

        if percentage >= 80:
            return 'A'
        elif percentage >= 70:
            return 'B'
        elif percentage >= 60:
            return 'C'
        elif percentage >= 50:
            return 'D'
        return 'E'

    def save(self, *args, **kwargs):
        self.grade = self.calculate_grade()
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.student.username} - {self.exam_subject}"

# EXAMINATION QUESTIONS

class Question(models.Model):

    QUESTION_TYPES = [
        ('MCQ', 'Multiple Choice'),
        ('TEXT', 'Written Explanation'),
        ('DRAWING', 'Drawing / Diagram'),
        ('FILE', 'File Attachment'),
    ]

    exam_subject = models.ForeignKey(
        ExamSubject,
        on_delete=models.CASCADE,
        related_name='questions'
    )

    question_text = models.TextField()

    question_type = models.CharField(
        max_length=10,
        choices=QUESTION_TYPES,
        default='TEXT'
    )

    marks = models.DecimalField(
        max_digits=6,
        decimal_places=2,
        validators=[MinValueValidator(0)],
        blank=True,
        null=True
    )

    question_image = models.FileField(
        upload_to='examination_questions/',
        blank=True,
        null=True
    )

    order = models.PositiveIntegerField(default=1)

    class Meta:
        ordering = ['order', 'id']

    def __str__(self):
        return f"{self.exam_subject} - Question {self.order}"


# MULTIPLE CHOICE OPTIONS
class QuestionOption(models.Model):

    question = models.ForeignKey(
        Question,
        on_delete=models.CASCADE,
        related_name='options'
    )

    option_text = models.CharField(max_length=500)

    is_correct = models.BooleanField(default=False)

    def __str__(self):
        return self.option_text


# STUDENT EXAMINATION ATTEMPTS

class ExaminationAttempt(models.Model):

    STATUS_CHOICES = [
        ('IN_PROGRESS', 'In Progress'),
        ('SUBMITTED', 'Submitted'),
        ('EXPIRED', 'Expired'),
    ]

    student = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='examination_attempts',
        limit_choices_to={'role': 'student'}
    )

    exam_subject = models.ForeignKey(
        ExamSubject,
        on_delete=models.CASCADE,
        related_name='attempts'
    )

    started_at = models.DateTimeField(auto_now_add=True)

    submitted_at = models.DateTimeField(
        blank=True,
        null=True
    )

    status = models.CharField(
        max_length=15,
        choices=STATUS_CHOICES,
        default='IN_PROGRESS'
    )

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['student', 'exam_subject'],
                name='unique_student_exam_subject_attempt'
            )
        ]

    def __str__(self):
        return f"{self.student.username} - {self.exam_subject}"


# STUDENT ANSWERS

class StudentAnswer(models.Model):

    attempt = models.ForeignKey(
        ExaminationAttempt,
        on_delete=models.CASCADE,
        related_name='answers'
    )

    question = models.ForeignKey(
        Question,
        on_delete=models.CASCADE,
        related_name='student_answers'
    )

    text_answer = models.TextField(blank=True)

    selected_option = models.ForeignKey(
        QuestionOption,
        on_delete=models.SET_NULL,
        blank=True,
        null=True,
        related_name='student_answers'
    )

    drawing_answer = models.FileField(
        upload_to='examination_answers/drawings/',
        blank=True,
        null=True
    )

    answer_file = models.FileField(
        upload_to='examination_answers/files/',
        blank=True,
        null=True
    )

    submitted_at = models.DateTimeField(auto_now=True)

    marks_awarded = models.DecimalField(
        max_digits=6,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(0)]
    )

    teacher_comment = models.TextField(blank=True)

    is_marked = models.BooleanField(default=False)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['attempt', 'question'],
                name='unique_answer_per_attempt_question'
            )
        ]

    def __str__(self):
        return f"{self.attempt.student.username} - {self.question}"

