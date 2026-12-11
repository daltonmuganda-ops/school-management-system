
from django.db import models
from django.core.validators import (
    FileExtensionValidator,
    MinValueValidator,
    MaxValueValidator,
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

    # Examination questions or instructions entered manually.
    instructions = models.TextField(blank=True)

    # Optional uploaded examination paper.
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

    # Students only see results after publication.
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
        max_digits=5,
        decimal_places=2,
        validators=[
            MinValueValidator(0),
            MaxValueValidator(100)
        ]
    )

    grade = models.CharField(
        max_length=2,
        blank=True
    )

    def __str__(self):
        return f"{self.student.username} - {self.exam_subject}"

    def save(self, *args, **kwargs):
        if self.marks >= 80:
            self.grade = 'A'
        elif self.marks >= 70:
            self.grade = 'B'
        elif self.marks >= 60:
            self.grade = 'C'
        elif self.marks >= 50:
            self.grade = 'D'
        else:
            self.grade = 'E'

        super().save(*args, **kwargs)
