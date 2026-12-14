
from examinations import views as examination_views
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

    path(
        'examinations/questions/create/',
        examination_views.create_question,
        name='api_create_question'
    ),

    path(
        'examinations/questions/import/preview/',
        examination_views.preview_word_questions,
        name='api_preview_word_questions'
    ),

   
    path(
        'examinations/questions/import/confirm/',
        examination_views.confirm_word_questions,
        name='api_confirm_word_questions'
    ),
    path(
        'examinations/questions/marks/',
        examination_views.manage_question_marks,
        name='api_manage_question_marks'
    ),

    path(
        'examinations/student/examinations/',
        examination_views.student_examinations,
        name='api_student_examinations'
    ),

    path(
        'examinations/start/',
        examination_views.start_examination,
        name='api_start_examination'
    ),

    path(
        'examinations/attempts/<int:attempt_id>/questions/',
        examination_views.attempt_questions,
        name='api_attempt_questions'
    ),

    path(
        'examinations/attempts/<int:attempt_id>/save-answer/',
        examination_views.save_student_answer,
        name='api_save_student_answer'
    ),

    path(
        'examinations/attempts/<int:attempt_id>/submit/',
        examination_views.submit_examination,
        name='api_submit_examination'
    ),

    path(
        'examinations/answers/<int:answer_id>/mark/',
        examination_views.mark_student_answer,
        name='api_mark_student_answer'
    ),

    path(
        'examinations/student/<int:student_id>/results/',
        examination_views.student_results,
        name='api_student_results'
    ),

    path(
        'examinations/results/',
        examination_views.result_list,
        name='api_teacher_results'
    ),
    
    path(
        'examinations/teacher/examinations/',
        examination_views.teacher_examinations,
        name='api_teacher_examinations'
    ),
    path(
        'examinations/teacher/examinations/<int:exam_subject_id>/submissions/',
        examination_views.teacher_exam_submissions,
        name='api_teacher_exam_submissions'
    ),
    path(
        'examinations/teacher/examinations/<int:exam_subject_id>/paper/',
        examination_views.view_examination_paper,
        name='api_view_examination_paper'
    ),

    path('', include(router.urls)),
]
