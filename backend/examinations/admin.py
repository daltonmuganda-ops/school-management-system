from django.contrib import admin

# Register your models here.
from django.contrib import admin
from .models import Examination, ExamSubject, Result


@admin.register(Examination)
class ExaminationAdmin(admin.ModelAdmin):
    list_display = (
        'name',
        'academic_year',
        'term',
        'start_date',
        'end_date',
    )

    search_fields = (
        'name',
    )

    list_filter = (
        'academic_year',
        'term',
    )


@admin.register(ExamSubject)
class ExamSubjectAdmin(admin.ModelAdmin):
    list_display = (
        'examination',
        'subject',
    )

    search_fields = (
        'examination__name',
        'subject__name',
        'subject__code',
    )

    list_filter = (
        'examination',
        'subject',
    )


@admin.register(Result)
class ResultAdmin(admin.ModelAdmin):
    list_display = (
        'student',
        'exam_subject',
        'marks',
        'grade',
    )

    search_fields = (
        'student__username',
        'exam_subject__subject__name',
        'exam_subject__subject__code',
    )

    list_filter = (
        'grade',
        'exam_subject__examination',
    )
