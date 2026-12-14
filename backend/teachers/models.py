from django.db import models
from accounts.models import User
from academics.models import ClassRoom, Subject


class Teacher(models.Model):
    position = models.CharField(
    max_length=30,
    choices=[
        ('headteacher', 'Headteacher'),
        ('deputy_headteacher', 'Deputy Headteacher'),
        ('senior_teacher', 'Senior Teacher'),
        ('class_teacher', 'Class Teacher'),
        ('subject_teacher', 'Subject Teacher'),
    ],
    )
    teacher_reg = models.CharField(
        max_length=20,
        
        unique=True
    )

    user = models.OneToOneField(
        User,
        on_delete=models.CASCADE,
        related_name='teacher_profile'
    )

    first_name = models.CharField(
        max_length=100
    )

    last_name = models.CharField(
        max_length=100
    )

    phone = models.CharField(
        max_length=20,
        blank=True
    )

    address = models.TextField(
        blank=True
    )

    subjects = models.ManyToManyField(
        Subject,
        related_name='teachers',
        blank=True
    )
    led_subjects = models.ManyToManyField(
        Subject,
        related_name='subject_leaders',
        blank=True
    )

    class_teacher_of = models.OneToOneField(
        ClassRoom,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='class_teacher'
    )

    def __str__(self):
        return f"{self.first_name} {self.last_name}"


class TeacherSubjectAssignment(models.Model):
    teacher = models.ForeignKey(
        Teacher,
        on_delete=models.CASCADE,
        related_name="class_subject_assignments"
    )
    classroom = models.ForeignKey(
        ClassRoom,
        on_delete=models.CASCADE,
        related_name="teacher_subject_assignments"
    )
    subject = models.ForeignKey(
        Subject,
        on_delete=models.CASCADE,
        related_name="teacher_subject_assignments"
    )

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["teacher", "classroom", "subject"],
                name="unique_teacher_class_subject"
            )
        ]

    def __str__(self):
        return f"{self.teacher} - {self.classroom} - {self.subject}"
