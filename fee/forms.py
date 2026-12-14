
from django import forms
from .models import FeeStructure, StudentFee, Payment


class FeeStructureForm(forms.ModelForm):
    class Meta:
        model = FeeStructure
        fields = [
            'academic_year',
            'term',
            'classroom',
            'amount',
        ]
        widgets = {
            'academic_year': forms.Select(attrs={
                'class': 'form-control'
            }),
            'term': forms.Select(attrs={
                'class': 'form-control'
            }),
            'classroom': forms.Select(attrs={
                'class': 'form-control'
            }),
            'amount': forms.NumberInput(attrs={
                'class': 'form-control',
                'placeholder': 'Enter fee amount'
            }),
        }


class StudentFeeForm(forms.ModelForm):
    class Meta:
        model = StudentFee
        fields = [
            'student',
            'fee_structure',
        ]
        widgets = {
            'student': forms.Select(attrs={
                'class': 'form-control'
            }),
            'fee_structure': forms.Select(attrs={
                'class': 'form-control'
            }),
        }


class PaymentForm(forms.ModelForm):
    class Meta:
        model = Payment
        fields = [
            'student_fee',
            'amount',
            'payment_method',
            'reference_number',
        ]
        widgets = {
            'student_fee': forms.Select(attrs={
                'class': 'form-control'
            }),
            'amount': forms.NumberInput(attrs={
                'class': 'form-control',
                'placeholder': 'Enter payment amount',
                'step': '0.01',
                'min': '0.01',
            }),
            'payment_method': forms.Select(attrs={
                'class': 'form-control'
            }),
            'reference_number': forms.TextInput(attrs={
                'class': 'form-control',
                'placeholder': 'Enter transaction reference'
            }),
        }

    def clean(self):
        cleaned_data = super().clean()

        student_fee = cleaned_data.get('student_fee')
        amount = cleaned_data.get('amount')

        # Prevent zero or negative payments.
        if amount is not None and amount <= 0:
            self.add_error(
                'amount',
                'Payment amount must be greater than zero.'
            )

        # Prevent payments exceeding the outstanding balance.
        if student_fee and amount is not None:
            if amount > student_fee.balance:
                self.add_error(
                    'amount',
                    'Payment cannot exceed the outstanding fee balance.'
                )

        return cleaned_data