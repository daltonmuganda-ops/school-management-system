
from django.urls import path
from . import views

urlpatterns = [
    # All users
    path('users/', views.user_list, name='user_list'),
    path('users/<int:id>/', views.user_detail, name='user_detail'),

    # Student management
    path('students/', views.student_list, name='student_list'),

    # Teacher management
    path('teachers/', views.teacher_list, name='teacher_list'),

    # Separate login portals
    path('teacher-login/', views.teacher_login, name='teacher_login'),
    path('student-login/', views.student_login, name='student_login'),
]
