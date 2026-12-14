
import json
from django.utils import timezone
from django.contrib.auth import authenticate, login, logout
from django.http import JsonResponse
from django.views.decorators.csrf import ensure_csrf_cookie, csrf_protect
from django.views.decorators.http import require_GET, require_POST
from django.db import transaction
from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated, SAFE_METHODS
from rest_framework.exceptions import ValidationError
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.parsers import JSONParser, MultiPartParser, FormParser
from students.models import Student
from teachers.models import Teacher, TeacherSubjectAssignment
from academics.models import (
    AcademicYear,
    Term,
    ClassRoom,
    Subject,
    ClassSubject,
    Attendance
)
from notifications.models import Notification
from examinations.models import Examination, ExamSubject, Result
from fee.models import FeeStructure, StudentFee, Payment
from .serializers import (
    StudentSerializer,
    StudentRegistrationSerializer,
    TeacherSerializer,
    TeacherRegistrationSerializer,
    TeacherSubjectAssignmentSerializer,
    AcademicYearSerializer,
    TermSerializer,
    ClassRoomSerializer,
    SubjectSerializer,
    ClassSubjectSerializer,
    AttendanceSerializer,
    NotificationSerializer,
    ExaminationSerializer,
    ExamSubjectSerializer,
    ResultSerializer,
    FeeStructureSerializer,
    StudentFeeSerializer,
    PaymentSerializer
)
from .permissions import IsAdmin, IsAdminOrTeacher, IsStudent


# STUDENTS
class StudentViewSet(viewsets.ModelViewSet):
    serializer_class = StudentSerializer

    def get_queryset(self):
        user = self.request.user

        if not user.is_authenticated:
            return Student.objects.none()

        queryset = Student.objects.select_related(
            'user',
            'classroom'
        )

        if user.role == 'student':
            return queryset.filter(user=user)

        if user.role in ['admin', 'teacher']:
            return queryset.all()

        return queryset.none()

    def get_serializer_class(self):
        if self.action == 'create':
            return StudentRegistrationSerializer

        return StudentSerializer

    def get_permissions(self):
        if self.request.method in SAFE_METHODS:
            if (
                self.request.user.is_authenticated
                and self.request.user.role == 'student'
            ):
                return [IsAuthenticated()]

            return [IsAdminOrTeacher()]

        return [IsAdmin()]

# TEACHERS
class TeacherViewSet(viewsets.ModelViewSet):
    queryset = Teacher.objects.all()
    serializer_class = TeacherSerializer

    def get_serializer_class(self):
        if self.action == 'create':
            return TeacherRegistrationSerializer

        return TeacherSerializer

    def get_permissions(self):
        return [IsAdmin()]


class TeacherSubjectAssignmentViewSet(viewsets.ModelViewSet):
    queryset = TeacherSubjectAssignment.objects.all()
    serializer_class = TeacherSubjectAssignmentSerializer

    def get_permissions(self):
        return [IsAdmin()]


# ACADEMIC YEARS
class AcademicYearViewSet(viewsets.ModelViewSet):
    queryset = AcademicYear.objects.all()
    serializer_class = AcademicYearSerializer

    def get_permissions(self):
        if self.request.method in SAFE_METHODS:
            return [IsAdminOrTeacher()]

        return [IsAdmin()]


# TERMS
class TermViewSet(viewsets.ModelViewSet):
    queryset = Term.objects.select_related(
        'academic_year'
    ).all()

    serializer_class = TermSerializer

    def get_permissions(self):
        if self.request.method in SAFE_METHODS:
            return [IsAdminOrTeacher()]

        return [IsAdmin()]


# CLASSROOMS
class ClassRoomViewSet(viewsets.ModelViewSet):
    queryset = ClassRoom.objects.all()
    serializer_class = ClassRoomSerializer

    def get_permissions(self):
        if self.request.method in SAFE_METHODS:
            return [IsAuthenticated()]

        return [IsAdmin()]



# SUBJECTS
class SubjectViewSet(viewsets.ModelViewSet):
    queryset = Subject.objects.all()
    serializer_class = SubjectSerializer

    def get_permissions(self):
        if self.request.method in SAFE_METHODS:
            return [IsAdminOrTeacher()]

        return [IsAdmin()]


# CLASS SUBJECT ASSIGNMENTS
class ClassSubjectViewSet(viewsets.ModelViewSet):
    queryset = ClassSubject.objects.select_related(
        'classroom',
        'subject'
    ).all()

    serializer_class = ClassSubjectSerializer

    def get_permissions(self):
        if self.request.method in SAFE_METHODS:
            return [IsAuthenticated()]

        return [IsAdmin()]

# ATTENDANCE
class AttendanceViewSet(viewsets.ModelViewSet):
    queryset = Attendance.objects.select_related(
        'student',
        'classroom'
    ).all()

    serializer_class = AttendanceSerializer

    def get_queryset(self):
        user = self.request.user

        if not user.is_authenticated:
            return Attendance.objects.none()

        queryset = super().get_queryset()

        if user.role == 'student':
            return queryset.filter(student__user=user)

        if user.role in ['admin', 'teacher']:
            return queryset

        return queryset.none()

    def get_permissions(self):
        if self.request.method in SAFE_METHODS:
            return [IsAuthenticated()]

        return [IsAdminOrTeacher()]


# NOTIFICATIONS


class NotificationViewSet(viewsets.ModelViewSet):
    serializer_class = NotificationSerializer

    def get_queryset(self):
        user = self.request.user

        if not user.is_authenticated:
            return Notification.objects.none()

        if user.role == 'admin':
            return Notification.objects.all()

        return Notification.objects.filter(
            recipient=user
        )

    def get_permissions(self):
        return [IsAuthenticated()]

    def perform_create(self, serializer):
        serializer.save(recipient=self.request.user)

    @action(detail=True, methods=['post'])
    def mark_read(self, request, pk=None):
        notification = self.get_object()

        notification.is_read = True
        notification.save(update_fields=['is_read'])

        return Response({
            'detail': 'Notification marked as read.'
        })
class ExaminationViewSet(viewsets.ModelViewSet):
    serializer_class = ExaminationSerializer

    def get_queryset(self):
        queryset = Examination.objects.all()

        if self.request.user.role == 'student':
            return queryset.filter(is_published=True)

        return queryset

    def get_permissions(self):
        if self.request.method in SAFE_METHODS:
            return [IsAuthenticated()]

        return [IsAdmin()]

# EXAM SUBJECTS
class ExamSubjectViewSet(viewsets.ModelViewSet):
    queryset = ExamSubject.objects.all()
    serializer_class = ExamSubjectSerializer

    def get_permissions(self):
        if self.request.method in SAFE_METHODS:
            return [IsAuthenticated()]

        return [IsAdmin()]

# STUDENT RESULTS
class ResultViewSet(viewsets.ModelViewSet):
    queryset = Result.objects.select_related(
        'student',
        'exam_subject'
    ).all()

    serializer_class = ResultSerializer

    def get_queryset(self):
        user = self.request.user

        if not user.is_authenticated:
            return Result.objects.none()

        queryset = super().get_queryset()

        if user.role == 'student':
            return queryset.filter(
                student=user,
                exam_subject__examination__is_published=True
            )

        if user.role in ['admin', 'teacher']:
            return queryset

        return queryset.none()

    def get_permissions(self):
        if self.request.method in SAFE_METHODS:
            if (
                self.request.user.is_authenticated
                and self.request.user.role == 'student'
            ):
                return [IsStudent()]

            return [IsAdminOrTeacher()]

        return [IsAdmin()]


# FEE STRUCTURES
class FeeStructureViewSet(viewsets.ModelViewSet):
    queryset = FeeStructure.objects.select_related(
        'academic_year',
        'term',
        'classroom'
    ).all()

    serializer_class = FeeStructureSerializer

    def get_permissions(self):
        return [IsAdmin()]



# STUDENT FEES
class StudentFeeViewSet(viewsets.ModelViewSet):
    serializer_class = StudentFeeSerializer

    def get_queryset(self):
        user = self.request.user

        queryset = StudentFee.objects.select_related(
            'student',
            'fee_structure',
            'fee_structure__academic_year',
            'fee_structure__term',
            'fee_structure__classroom'
        )

        if not user.is_authenticated:
            return queryset.none()

        if user.role == 'admin':
            return queryset

        if user.role == 'student':
            return queryset.filter(student=user)

        return queryset.none()

    def get_permissions(self):
        if self.request.method in SAFE_METHODS:
            return [IsAuthenticated()]

        return [IsAdmin()]



# PAYMENTS
class PaymentViewSet(viewsets.ModelViewSet):
    serializer_class = PaymentSerializer

    def get_queryset(self):
        user = self.request.user

        queryset = Payment.objects.select_related(
            'student_fee__student',
            'student_fee__fee_structure',
            'student_fee__fee_structure__academic_year',
            'student_fee__fee_structure__term'
        )

        if not user.is_authenticated:
            return queryset.none()

        if user.role == 'admin':
            return queryset

        if user.role == 'student':
            return queryset.filter(
                student_fee__student=user
            )

        return queryset.none()

    def get_permissions(self):
        if self.action == 'submit_mpesa':
            return [IsStudent()]

        if self.action == 'confirm':
            return [IsAdmin()]

        if self.request.method in SAFE_METHODS:
            if (
                self.request.user.is_authenticated
                and self.request.user.role == 'student'
            ):
                return [IsStudent()]

            return [IsAdmin()]

        return [IsAdmin()]

    @action(detail=False, methods=['post'], url_path='submit-mpesa')
    def submit_mpesa(self, request):
        """Student submits an M-Pesa transaction code for verification."""

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        student_fee = serializer.validated_data['student_fee']
        amount = serializer.validated_data['amount']
        reference = request.data.get('reference_number', '').strip()
        phone = request.data.get('phone_number', '').strip()

        # Students can only pay their own fees.
        if student_fee.student_id != request.user.id:
            return Response(
                {'error': 'You can only pay your own school fees.'},
                status=403
            )

        if not reference:
            return Response(
                {'error': 'Enter your M-Pesa transaction code.'},
                status=400
            )

        if not phone:
            return Response(
                {'error': 'Enter the phone number used for payment.'},
                status=400
            )

        if Payment.objects.filter(
            reference_number__iexact=reference
        ).exists():
            return Response(
                {'error': 'This M-Pesa transaction code has already been submitted.'},
                status=400
            )

        with transaction.atomic():
            student_fee = StudentFee.objects.select_for_update().get(
                pk=student_fee.pk
            )

            if amount > student_fee.balance:
                return Response(
                    {'error': 'Payment exceeds the outstanding fee balance.'},
                    status=400
                )

            payment = serializer.save(
                payment_method='M-Pesa',
                status='Pending',
                reference_number=reference,
                phone_number=phone
            )

        return Response(
            {
                'message': 'M-Pesa payment submitted. Awaiting admin verification.',
                'payment_id': payment.id,
                'amount': str(payment.amount),
                'reference_number': payment.reference_number,
                'status': payment.status
            },
            status=201
        )

    @action(detail=True, methods=['post'], url_path='confirm')
    def confirm(self, request, pk=None):
        """Admin verifies and confirms a pending payment."""

        with transaction.atomic():
            payment = Payment.objects.select_for_update().get(pk=pk)

            student_fee = StudentFee.objects.select_for_update().get(
                pk=payment.student_fee_id
            )

            if payment.status != 'Pending':
                return Response(
                    {'error': 'Only pending payments can be confirmed.'},
                    status=400
                )

            if payment.amount > student_fee.balance:
                return Response(
                    {'error': 'This payment would exceed the outstanding fee balance.'},
                    status=400
                )

            payment.status = 'Confirmed'
            payment.save(update_fields=['status'])

        return Response({
            'message': 'Payment confirmed successfully.',
            'payment_id': payment.id,
            'status': payment.status,
            'amount': str(payment.amount)
        })

    def perform_create(self, serializer):
        """Admin records a payment directly as confirmed."""

        with transaction.atomic():
            student_fee = StudentFee.objects.select_for_update().get(
                pk=serializer.validated_data['student_fee'].pk
            )

            amount = serializer.validated_data['amount']

            if amount > student_fee.balance:
                raise ValidationError({
                    'amount': 'Payment exceeds the outstanding fee balance.'
                })

            serializer.save(status='Confirmed')

    def perform_update(self, serializer):
        raise ValidationError("Payments cannot be edited.")

    def perform_destroy(self, instance):
        raise ValidationError("Payments cannot be deleted.")


# CSRF

@ensure_csrf_cookie
@require_GET
def api_csrf(request):
    return JsonResponse({
        "detail": "CSRF cookie set"
    })


# LOGIN
@csrf_protect
@require_POST
def api_login(request):
    try:
        data = json.loads(request.body)

        username = data.get("username", "").strip()
        password = data.get("password", "")

        user = authenticate(
            request,
            username=username,
            password=password
        )

        if user is None:
            return JsonResponse(
                {"detail": "Invalid username or password"},
                status=401
            )

        if not user.is_active:
            return JsonResponse(
                {"detail": "This account is inactive"},
                status=403
            )

        role = getattr(user, "role", None)

        if role not in ["admin", "teacher", "student"]:
            return JsonResponse(
                {"detail": "Your account has no valid role"},
                status=403
            )

        login(request, user)

        return JsonResponse({
            "id": user.id,
            "username": user.username,
            "role": role,
            "first_name": user.first_name,
            "last_name": user.last_name,
        })

    except json.JSONDecodeError:
        return JsonResponse(
            {"detail": "Invalid JSON"},
            status=400
        )


# CURRENT USER

@require_GET
def current_user(request):
    if not request.user.is_authenticated:
        return JsonResponse(
            {"detail": "Not authenticated"},
            status=401
        )

    user = request.user

    return JsonResponse({
        "id": user.id,
        "username": user.username,
        "role": getattr(user, "role", None),
        "first_name": user.first_name,
        "last_name": user.last_name,
    })


# LOGOUT
@csrf_protect
@require_POST
def api_logout(request):
    logout(request)

    return JsonResponse({
        "detail": "Logged out successfully"
    })


# USER PROFILE
@require_GET
def my_profile(request):
    if not request.user.is_authenticated:
        return JsonResponse(
            {"detail": "Please log in first."},
            status=401
        )

    user = request.user

    if user.role == "teacher":
        try:
            teacher = Teacher.objects.get(user=user)

            return JsonResponse({
                "role": "teacher",
                "id": teacher.id,
                "teacher_reg": teacher.teacher_reg,
                "first_name": teacher.first_name,
                "last_name": teacher.last_name,
                "position": teacher.position,
                "phone": teacher.phone,
                "address": teacher.address,
                "classroom": (
                    str(teacher.class_teacher_of)
                    if teacher.class_teacher_of else None
                ),
                "subjects": [
                    str(subject)
                    for subject in teacher.subjects.all()
                ],
                "led_subjects": [
                    str(subject)
                    for subject in teacher.led_subjects.all()
                ],
            })

        except Teacher.DoesNotExist:
            return JsonResponse(
                {"detail": "Teacher profile not found."},
                status=404
            )

    elif user.role == "student":
        try:
            student = Student.objects.get(user=user)

            return JsonResponse({
                "role": "student",
                "id": student.id,
                "student_reg": student.student_reg,
                "first_name": student.first_name,
                "last_name": student.last_name,
                "classroom": (
                    str(student.classroom)
                    if student.classroom else None
                ),
                "date_of_birth": (
                    student.date_of_birth.isoformat()
                    if student.date_of_birth else None
                ),
                "phone": student.phone,
                "address": student.address,
            })

        except Student.DoesNotExist:
            return JsonResponse(
                {"detail": "Student profile not found."},
                status=404
            )

    elif user.role == "admin":
        return JsonResponse({
            "role": "admin",
            "id": user.id,
            "username": user.username,
            "first_name": user.first_name,
            "last_name": user.last_name,
        })

    return JsonResponse(
        {"detail": "Invalid user role."},
        status=403
    )


# UPDATE TEACHER PROFILE
@csrf_protect
@require_POST
def update_my_profile(request):
    if not request.user.is_authenticated:
        return JsonResponse(
            {"detail": "Please log in first."},
            status=401
        )

    if request.user.role != "teacher":
        return JsonResponse(
            {"detail": "Only teachers can update this profile."},
            status=403
        )

    try:
        data = json.loads(request.body)

        if not isinstance(data, dict):
            return JsonResponse(
                {"detail": "Invalid profile data."},
                status=400
            )

        teacher = Teacher.objects.get(user=request.user)

        if "phone" in data:
            if not isinstance(data["phone"], str):
                return JsonResponse(
                    {"detail": "Phone must be text."},
                    status=400
                )

            teacher.phone = data["phone"].strip()

        if "address" in data:
            if not isinstance(data["address"], str):
                return JsonResponse(
                    {"detail": "Address must be text."},
                    status=400
                )

            teacher.address = data["address"].strip()

        teacher.save()

        return JsonResponse({
            "detail": "Profile updated successfully.",
            "phone": teacher.phone,
            "address": teacher.address
        })

    except Teacher.DoesNotExist:
        return JsonResponse(
            {"detail": "Teacher profile not found."},
            status=404
        )

    except json.JSONDecodeError:
        return JsonResponse(
            {"detail": "Invalid JSON data."},
            status=400
        )


# ADMIN DASHBOARD STATISTICS
@require_GET
def admin_dashboard_stats(request):
    if not request.user.is_authenticated:
        return JsonResponse(
            {"detail": "Please log in first."},
            status=401
        )

    if request.user.role != "admin":
        return JsonResponse(
            {"detail": "Only administrators can access this dashboard."},
            status=403
        )

    today = timezone.localdate()

    total_examinations = Examination.objects.count()

    upcoming_examinations = Examination.objects.filter(
        start_date__gt=today
    )

    ongoing_examinations = Examination.objects.filter(
        start_date__lte=today,
        end_date__gte=today
    )

    completed_examinations = Examination.objects.filter(
        end_date__lt=today
    )

    recent_examinations = Examination.objects.order_by(
        "-start_date"
    )[:5]

    examination_list = []

    for exam in recent_examinations:
        examination_list.append({
            "id": exam.id,
            "name": exam.name,
            "academic_year": str(exam.academic_year),
            "term": str(exam.term),
            "start_date": exam.start_date.isoformat(),
            "end_date": exam.end_date.isoformat(),
        })

    return JsonResponse({
        "total_students": Student.objects.count(),
        "total_teachers": Teacher.objects.count(),
        "total_classes": ClassRoom.objects.count(),

        "total_examinations": total_examinations,
        "upcoming_examinations": upcoming_examinations.count(),
        "ongoing_examinations": ongoing_examinations.count(),
        "completed_examinations": completed_examinations.count(),

        "total_results": Result.objects.count(),

        "recent_examinations": examination_list,
    })
