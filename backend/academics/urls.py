
from django.urls import path
from . import views

urlpatterns = [
    path("years/", views.AcademicYearListCreateView.as_view()),
    path("years/<int:pk>/", views.AcademicYearDetailView.as_view()),

    path("terms/", views.TermListCreateView.as_view()),
    path("terms/<int:pk>/", views.TermDetailView.as_view()),

    path("classrooms/", views.ClassroomListCreateView.as_view()),
    path("classrooms/<int:pk>/", views.ClassroomDetailView.as_view()),

    path("subjects/", views.SubjectListCreateView.as_view()),
    path("subjects/<int:pk>/", views.SubjectDetailView.as_view()),

    path("class-subjects/", views.ClassSubjectListCreateView.as_view()),
    path("class-subjects/<int:pk>/", views.ClassSubjectDetailView.as_view()),

    path("attendance/", views.AttendanceListCreateView.as_view()),
    path("attendance/<int:pk>/", views.AttendanceDetailView.as_view()),
    path("attendance/report/", views.attendance_report),
]
