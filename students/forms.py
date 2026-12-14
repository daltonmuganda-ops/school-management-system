
from django import forms
from .models import Student


class StudentForm(forms.ModelForm):

    class Meta:
        model = Student

        fields = [
            'student_reg',
            'user',
            'first_name',
            'last_name',
            'classroom',
            'date_of_birth',
            'phone',
            'address',
        ]

        widgets = {
            'date_of_birth': forms.DateInput(
                attrs={
                    'type': 'date',
                    'class': 'form-control'
                }
            ),

            'address': forms.Textarea(
                attrs={
                    'rows': 3,
                    'class': 'form-control'
                }
            ),

            'student_reg': forms.TextInput(
                attrs={
                    'placeholder': 'Enter student registration number',
                    'class': 'form-control'
                }
            ),

            'first_name': forms.TextInput(
                attrs={
                    'placeholder': 'Enter first name',
                    'class': 'form-control'
                }
            ),

            'last_name': forms.TextInput(
                attrs={
                    'placeholder': 'Enter last name',
                    'class': 'form-control'
                }
            ),

            'phone': forms.TextInput(
                attrs={
                    'placeholder': 'Enter phone number',
                    'class': 'form-control'
                }
            ),
        }
