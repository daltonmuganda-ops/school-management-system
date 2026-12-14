
from django.contrib import admin
from .models import (
    AcademicYear,
    Term,
    ClassRoom,
    Subject,
    ClassSubject,
    Attendance
)


@admin.register(AcademicYear)
class AcademicYearAdmin(admin.ModelAdmin):
    list_display = ('year', 'is_current')
    list_filter = ('is_current',)


@admin.register(Term)
class TermAdmin(admin.ModelAdmin):
    list_display = ('name', 'academic_year', 'start_date', 'end_date')
    list_filter = ('academic_year', 'name')


@admin.register(ClassRoom)
class ClassRoomAdmin(admin.ModelAdmin):
    list_display = ('name', 'form', 'capacity')
    list_filter = ('form',)
    search_fields = ('name', 'form')


@admin.register(Subject)
class SubjectAdmin(admin.ModelAdmin):
    list_display = ('name', 'code')
    search_fields = ('name', 'code')


@admin.register(ClassSubject)
class ClassSubjectAdmin(admin.ModelAdmin):
    list_display = ('classroom', 'subject')
    list_filter = ('classroom', 'subject')


@admin.register(Attendance)
class AttendanceAdmin(admin.ModelAdmin):
    list_display = (
        'student',
        'classroom',
        'date',
        'status'
    )
    list_filter = ('status', 'date', 'classroom')
    search_fields = (
        'student__first_name',
        'student__last_name',
        'student__student_reg'
    )
    ordering = ('-date',)
