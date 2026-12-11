
from rest_framework import serializers
from .models import (
    AcademicYear,
    Term,
    ClassRoom,
    Subject,
    ClassSubject,
    Attendance,
)
from students.models import Student


class AcademicYearSerializer(serializers.ModelSerializer):
    class Meta:
        model = AcademicYear
        fields = "__all__"


class TermSerializer(serializers.ModelSerializer):
    academic_year_year = serializers.ReadOnlyField(
        source="academic_year.year"
    )

    class Meta:
        model = Term
        fields = "__all__"


class ClassRoomSerializer(serializers.ModelSerializer):
    class Meta:
        model = ClassRoom
        fields = "__all__"


class SubjectSerializer(serializers.ModelSerializer):
    class Meta:
        model = Subject
        fields = "__all__"


class ClassSubjectSerializer(serializers.ModelSerializer):
    classroom_name = serializers.ReadOnlyField(
        source="classroom.name"
    )
    subject_name = serializers.ReadOnlyField(
        source="subject.name"
    )
    subject_code = serializers.ReadOnlyField(
        source="subject.code"
    )

    class Meta:
        model = ClassSubject
        fields = "__all__"


class AttendanceSerializer(serializers.ModelSerializer):
    student_name = serializers.StringRelatedField(
        source="student",
        read_only=True
    )
    classroom_name = serializers.ReadOnlyField(
        source="classroom.name"
    )

    class Meta:
        model = Attendance
        fields = "__all__"

    def validate(self, data):
        start_date = data.get(
            "date",
            getattr(self.instance, "date", None)
        )
        student = data.get(
            "student",
            getattr(self.instance, "student", None)
        )

        if student and start_date:
            existing = Attendance.objects.filter(
                student=student,
                date=start_date
            )

            if self.instance:
                existing = existing.exclude(
                    pk=self.instance.pk
                )

            if existing.exists():
                raise serializers.ValidationError(
                    "Attendance for this student has already been "
                    "recorded on this date."
                )

        return data
