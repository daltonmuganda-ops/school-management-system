from django.contrib import admin
from .models import Attendance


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