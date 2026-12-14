
from django.urls import path
from . import views


urlpatterns = [

    # Examination pages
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

    path(
        'student/<int:student_id>/results/',
        views.student_results,
        name='student_results'
    ),

    # Administrator creates questions
    path(
        'questions/create/',
        views.create_question,
        name='create_question'
    ),

    # Student views available examinations
    path(
        'student/examinations/',
        views.student_examinations,
        name='student_examinations'
    ),

    # Student starts an examination
    path(
        'start/',
        views.start_examination,
        name='start_examination'
    ),

    # Student loads examination questions
    path(
        'attempts/<int:attempt_id>/questions/',
        views.attempt_questions,
        name='attempt_questions'
    ),

    # Student saves answers
    path(
        'attempts/<int:attempt_id>/save-answer/',
        views.save_student_answer,
        name='save_student_answer'
    ),

    # Student submits examination
    path(
        'attempts/<int:attempt_id>/submit/',
        views.submit_examination,
        name='submit_examination'
    ),

    # Teacher marks student answers
    path(
        'answers/<int:answer_id>/mark/',
        views.mark_student_answer,
        name='mark_student_answer'
    ),
]
