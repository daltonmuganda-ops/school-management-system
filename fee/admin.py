
from django.contrib import admin
from .models import FeeStructure, StudentFee, Payment


@admin.register(FeeStructure)
class FeeStructureAdmin(admin.ModelAdmin):
    list_display = (
        'academic_year',
        'term',
        'classroom',
        'amount',
    )
    list_filter = ('academic_year', 'term', 'classroom')


@admin.register(StudentFee)
class StudentFeeAdmin(admin.ModelAdmin):
    list_display = (
        'student',
        'fee_structure',
    )
    search_fields = (
        'student__username',
        'student__first_name',
        'student__last_name',
    )


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = (
        'student_fee',
        'amount',
        'payment_method',
        'payment_date',
        'reference_number',
    )
    list_filter = ('payment_method', 'payment_date')
    search_fields = (
        'student_fee__student__username',
        'reference_number',
    )
