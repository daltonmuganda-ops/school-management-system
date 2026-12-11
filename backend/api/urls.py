
from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import (
    StudentViewSet,
    TeacherViewSet,
    TeacherSubjectAssignmentViewSet,
    AcademicYearViewSet,
    TermViewSet,
    ClassRoomViewSet,
    SubjectViewSet,
    NotificationViewSet,
    ExaminationViewSet,
    ExamSubjectViewSet,
    ResultViewSet,
    FeeStructureViewSet,
    StudentFeeViewSet,
    PaymentViewSet,
    api_csrf,
    api_login,
    current_user,
    api_logout,
    my_profile,
    admin_dashboard_stats,
    ClassSubjectViewSet,
    AttendanceViewSet,
)

router = DefaultRouter()

router.register(
    'students',
    StudentViewSet,
    basename='student'
)

router.register(
    'teachers',
    TeacherViewSet,
    basename='teacher'
)

router.register(
    'teacher-assignments',
    TeacherSubjectAssignmentViewSet,
    basename='teacher-assignment'
)

router.register(
    'academic-years',
    AcademicYearViewSet,
    basename='academic-year'
)

router.register(
    'terms',
    TermViewSet,
    basename='term'
)

router.register(
    'classrooms',
    ClassRoomViewSet,
    basename='classroom'
)

router.register(
    'subjects',
    SubjectViewSet,
    basename='subject'
)

router.register(
    'notifications',
    NotificationViewSet,
    basename='notification'
)

router.register(
    'class-subjects',
    ClassSubjectViewSet,
    basename='class-subject'
)

router.register(
    'attendance',
    AttendanceViewSet,
    basename='attendance'
)

# Examination management
router.register(
    'examinations',
    ExaminationViewSet,
    basename='examination'
)

# Exam subjects
router.register(
    'exam-subjects',
    ExamSubjectViewSet,
    basename='exam-subject'
)

# Student results
router.register(
    'results',
    ResultViewSet,
    basename='result'
)

router.register(
    'fee-structures',
    FeeStructureViewSet,
    basename='fee-structure'
)

router.register(
    'student-fees',
    StudentFeeViewSet,
    basename='student-fee'
)

router.register(
    'payments',
    PaymentViewSet,
    basename='payment'
)

urlpatterns = [
    path('my-profile/', my_profile, name='my_profile'),
    path('csrf/', api_csrf, name='api_csrf'),
    path('login/', api_login, name='api_login'),
    path('me/', current_user, name='current_user'),
    path('logout/', api_logout, name='api_logout'),
    path('dashboard/', admin_dashboard_stats, name='admin_dashboard_stats'),

    path('', include(router.urls)),
]
