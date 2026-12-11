
from django.db import models
from django.core.validators import MinValueValidator
from django.core.exceptions import ValidationError
from django.db.models import Sum
from accounts.models import User
from academics.models import AcademicYear, Term, ClassRoom


class FeeStructure(models.Model):
    academic_year = models.ForeignKey(
        AcademicYear,
        on_delete=models.CASCADE,
        related_name='fee_structures'
    )
    term = models.ForeignKey(
        Term,
        on_delete=models.CASCADE,
        related_name='fee_structures'
    )
    classroom = models.ForeignKey(
        ClassRoom,
        on_delete=models.CASCADE,
        related_name='fee_structures',
        null=True,
        blank=True
    )
    amount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(0.01)]
    )

    def __str__(self):
        return f"{self.academic_year} - {self.term} - KSh {self.amount}"


class StudentFee(models.Model):
    student = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='student_fees',
        limit_choices_to={'role': 'student'}
    )
    fee_structure = models.ForeignKey(
        FeeStructure,
        on_delete=models.CASCADE,
        related_name='student_fees'
    )

    @property
    def amount_required(self):
        return self.fee_structure.amount

    @property
    def amount_paid(self):
        return self.payments.aggregate(
            total=Sum('amount')
        )['total'] or 0

    @property
    def balance(self):
        return self.amount_required - self.amount_paid

    @property
    def payment_status(self):
        if self.balance <= 0:
            return "Paid"
        elif self.amount_paid > 0:
            return "Partially Paid"
        return "Unpaid"

    def __str__(self):
        return f"{self.student.username} - {self.fee_structure}"


class Payment(models.Model):
    PAYMENT_METHODS = [
        ('Cash', 'Cash'),
        ('M-Pesa', 'M-Pesa'),
        ('Bank', 'Bank'),
    ]

    student_fee = models.ForeignKey(
        StudentFee,
        on_delete=models.CASCADE,
        related_name='payments'
    )
    amount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(0.01)]
    )
    payment_date = models.DateField(auto_now_add=True)
    payment_method = models.CharField(
        max_length=50,
        choices=PAYMENT_METHODS
    )
    reference_number = models.CharField(
        max_length=100,
        blank=True
    )

    def clean(self):
        if self.student_fee_id and self.amount:
            already_paid = self.student_fee.amount_paid
            if self.pk:
                old = Payment.objects.get(pk=self.pk)
                already_paid -= old.amount

            if already_paid + self.amount > self.student_fee.amount_required:
                raise ValidationError(
                    "Payment exceeds the outstanding fee balance."
                )

    def __str__(self):
        return (
            f"{self.student_fee.student.username} "
            f"- KSh {self.amount}"
        )

from django.db import models
from django.core.validators import MinValueValidator
from django.core.exceptions import ValidationError
from django.db.models import Sum
from accounts.models import User
from academics.models import AcademicYear, Term, ClassRoom


class FeeStructure(models.Model):
    academic_year = models.ForeignKey(
        AcademicYear,
        on_delete=models.CASCADE,
        related_name='fee_structures'
    )
    term = models.ForeignKey(
        Term,
        on_delete=models.CASCADE,
        related_name='fee_structures'
    )
    classroom = models.ForeignKey(
        ClassRoom,
        on_delete=models.CASCADE,
        related_name='fee_structures',
        null=True,
        blank=True
    )
    amount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(0.01)]
    )

    def __str__(self):
        return f"{self.academic_year} - {self.term} - KSh {self.amount}"


class StudentFee(models.Model):
    student = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='student_fees',
        limit_choices_to={'role': 'student'}
    )
    fee_structure = models.ForeignKey(
        FeeStructure,
        on_delete=models.CASCADE,
        related_name='student_fees'
    )

    @property
    def amount_required(self):
        return self.fee_structure.amount

    @property
    def amount_paid(self):
        return self.payments.filter(
            status='Confirmed'
        ).aggregate(
            total=Sum('amount')
        )['total'] or 0

    @property
    def balance(self):
        return self.amount_required - self.amount_paid

    @property
    def payment_status(self):
        if self.balance <= 0:
            return "Paid"
        elif self.amount_paid > 0:
            return "Partially Paid"
        return "Unpaid"

    def __str__(self):
        return f"{self.student.username} - {self.fee_structure}"


class Payment(models.Model):

    PAYMENT_METHODS = [
        ('Cash', 'Cash'),
        ('M-Pesa', 'M-Pesa'),
        ('Bank', 'Bank'),
    ]

    PAYMENT_STATUSES = [
        ('Pending', 'Pending'),
        ('Confirmed', 'Confirmed'),
        ('Failed', 'Failed'),
    ]

    student_fee = models.ForeignKey(
        StudentFee,
        on_delete=models.CASCADE,
        related_name='payments'
    )

    amount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(0.01)]
    )

    payment_date = models.DateField(auto_now_add=True)

    payment_method = models.CharField(
        max_length=50,
        choices=PAYMENT_METHODS
    )

    reference_number = models.CharField(
        max_length=100,
        blank=True
    )

    status = models.CharField(
        max_length=20,
        choices=PAYMENT_STATUSES,
        default='Pending'
    )

    phone_number = models.CharField(
        max_length=20,
        blank=True
    )

    checkout_request_id = models.CharField(
        max_length=100,
        null=True,
        blank=True,
        unique=True
    )

    merchant_request_id = models.CharField(
        max_length=100,
        blank=True
    )

    result_description = models.TextField(
        blank=True
    )

    def clean(self):
        if self.student_fee_id and self.amount:
            already_paid = self.student_fee.amount_paid

            if self.pk:
                old = Payment.objects.get(pk=self.pk)

                if old.status == 'Confirmed':
                    already_paid -= old.amount

            if self.status == 'Confirmed':
                if already_paid + self.amount > self.student_fee.amount_required:
                    raise ValidationError(
                        "Payment exceeds the outstanding fee balance."
                    )

    def __str__(self):
        return (
            f"{self.student_fee.student.username} "
            f"- KSh {self.amount} - {self.status}"
        )
