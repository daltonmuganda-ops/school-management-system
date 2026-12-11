from django.urls import path
from . import views


urlpatterns = [

    # Examinations
    path(
        '',
        views.examination_list,
        name='examination_list'
    ),

    path(
        '<int:id>/',
        views.examination_detail,
        name='examination_detail'
    ),

    # Exam subjects
    path(
        'subjects/',
        views.exam_subject_list,
        name='exam_subject_list'
    ),

    # Results
    path(
        'results/',
        views.result_list,
        name='result_list'
    ),

    path(
        'results/<int:id>/',
        views.result_detail,
        name='result_detail'
    ),

    # Student results
    path(
        'student/<int:student_id>/results/',
        views.student_results,
        name='student_results'
    ),
]