
from rest_framework import generics
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.decorators import api_view, permission_classes
from rest_framework import status

from .models import (
    AcademicYear,
    Term,
    ClassRoom,
    Subject,
    ClassSubject,
    Attendance,
)

from .serializers import (
    AcademicYearSerializer,
    TermSerializer,
    ClassRoomSerializer,
    SubjectSerializer,
    ClassSubjectSerializer,
    AttendanceSerializer,
)


class AcademicYearListCreateView(generics.ListCreateAPIView):
    queryset = AcademicYear.objects.all().order_by("-year")
    serializer_class = AcademicYearSerializer
    permission_classes = [IsAuthenticated]


class AcademicYearDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = AcademicYear.objects.all()
    serializer_class = AcademicYearSerializer
    permission_classes = [IsAuthenticated]


class TermListCreateView(generics.ListCreateAPIView):
    queryset = Term.objects.select_related(
        "academic_year"
    ).all().order_by("-academic_year__year")
    serializer_class = TermSerializer
    permission_classes = [IsAuthenticated]


class TermDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = Term.objects.all()
    serializer_class = TermSerializer
    permission_classes = [IsAuthenticated]


class ClassroomListCreateView(generics.ListCreateAPIView):
    queryset = ClassRoom.objects.all().order_by("form", "name")
    serializer_class = ClassRoomSerializer
    permission_classes = [IsAuthenticated]


class ClassroomDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = ClassRoom.objects.all()
    serializer_class = ClassRoomSerializer
    permission_classes = [IsAuthenticated]


class SubjectListCreateView(generics.ListCreateAPIView):
    queryset = Subject.objects.all().order_by("name")
    serializer_class = SubjectSerializer
    permission_classes = [IsAuthenticated]


class SubjectDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = Subject.objects.all()
    serializer_class = SubjectSerializer
    permission_classes = [IsAuthenticated]


class ClassSubjectListCreateView(generics.ListCreateAPIView):
    queryset = ClassSubject.objects.select_related(
        "classroom", "subject"
    ).all()
    serializer_class = ClassSubjectSerializer
    permission_classes = [IsAuthenticated]


class ClassSubjectDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = ClassSubject.objects.all()
    serializer_class = ClassSubjectSerializer
    permission_classes = [IsAuthenticated]


class AttendanceListCreateView(generics.ListCreateAPIView):
    queryset = Attendance.objects.select_related(
        "student", "classroom"
    ).all()
    serializer_class = AttendanceSerializer
    permission_classes = [IsAuthenticated]


class AttendanceDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = Attendance.objects.select_related(
        "student", "classroom"
    ).all()
    serializer_class = AttendanceSerializer
    permission_classes = [IsAuthenticated]


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def attendance_report(request):
    records = Attendance.objects.all()

    return Response({
        "total": records.count(),
        "present": records.filter(status="Present").count(),
        "absent": records.filter(status="Absent").count(),
        "late": records.filter(status="Late").count(),
    })
