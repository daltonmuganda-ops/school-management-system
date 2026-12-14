
from django.contrib import admin
from .models import Student


@admin.register(Student)
class StudentAdmin(admin.ModelAdmin):
    list_display = (
        'student_reg',
        'first_name',
        'last_name',
        'user',
        'classroom',
        'phone',
        'date_of_birth',
    )

    search_fields = (
        'student_reg',
        'first_name',
        'last_name',
        'phone',
        'user__username',
        'user__email',
    )

    list_filter = (
        'classroom',
        'date_of_birth',
    )
    ordering = (
        'first_name',
        'last_name',
    )
