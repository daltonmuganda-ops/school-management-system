
from django.db import models


class AcademicYear(models.Model):
    year = models.PositiveIntegerField(unique=True)
    is_current = models.BooleanField(default=False)

    def __str__(self):
        return str(self.year)


class Term(models.Model):
    TERM_CHOICES = [
        ("Term 1", "Term 1"),
        ("Term 2", "Term 2"),
        ("Term 3", "Term 3"),
    ]

    academic_year = models.ForeignKey(
        AcademicYear,
        on_delete=models.CASCADE,
        related_name="terms"
    )

    name = models.CharField(
        max_length=20,
        choices=TERM_CHOICES
    )

    start_date = models.DateField()
    end_date = models.DateField()

    def __str__(self):
        return f"{self.academic_year.year} - {self.name}"


class ClassRoom(models.Model):
    FORM_CHOICES = [
        ("Form 1", "Form 1"),
        ("Form 2", "Form 2"),
        ("Form 3", "Form 3"),
        ("Form 4", "Form 4"),
    ]

    name = models.CharField(max_length=50)

    form = models.CharField(
        max_length=10,
        choices=FORM_CHOICES,
        default="Form 1"
    )

    capacity = models.PositiveIntegerField(default=40)

    class Meta:
        unique_together = ("name", "form")
        ordering = ["form", "name"]

    def __str__(self):
        return f"{self.form} {self.name}"


class Subject(models.Model):
    name = models.CharField(max_length=100)
    code = models.CharField(max_length=20, unique=True)
    description = models.TextField(blank=True)

    def __str__(self):
        return f"{self.code} - {self.name}"


class ClassSubject(models.Model):
    classroom = models.ForeignKey(
        ClassRoom,
        on_delete=models.CASCADE,
        related_name="subjects"
    )

    subject = models.ForeignKey(
        Subject,
        on_delete=models.CASCADE,
        related_name="classes"
    )

    def __str__(self):
        return f"{self.classroom} - {self.subject}"


class Attendance(models.Model):
    STATUS_CHOICES = [
        ("Present", "Present"),
        ("Absent", "Absent"),
        ("Late", "Late"),
    ]

    student = models.ForeignKey(
        "students.Student",
        on_delete=models.CASCADE,
        related_name="attendance_records"
    )

    classroom = models.ForeignKey(
        ClassRoom,
        on_delete=models.CASCADE,
        related_name="attendance_records"
    )

    date = models.DateField()

    status = models.CharField(
        max_length=10,
        choices=STATUS_CHOICES,
        default="Present"
    )

    remarks = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("student", "date")
        ordering = ["-date"]

    def __str__(self):
        return f"{self.student} - {self.date} - {self.status}"
