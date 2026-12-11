
from django.contrib import admin
from .models import Teacher, TeacherSubjectAssignment


@admin.register(Teacher)
class TeacherAdmin(admin.ModelAdmin):
    list_display = (
        'teacher_reg',
        'first_name',
        'last_name',
        'phone',
        'class_teacher_of',
    )

    search_fields = (
        'teacher_reg',
        'first_name',
        'last_name',
        'position',
        'class_teacher_of__name',
        'phone',
    )

    list_filter = (
        'position',
        'class_teacher_of',
    )

    filter_horizontal = (
        'subjects',
        'led_subjects',
    )

    list_select_related = (
        'user',
        'class_teacher_of',
    )


@admin.register(TeacherSubjectAssignment)
class TeacherSubjectAssignmentAdmin(admin.ModelAdmin):
    list_display = (
        'teacher',
        'classroom',
        'subject',
    )

    list_filter = (
        'classroom',
        'subject',
    )

    search_fields = (
        'teacher__first_name',
        'teacher__last_name',
        'classroom__name',
        'subject__name',
    )
