
from django import forms
from django.contrib.auth import get_user_model
from .models import Teacher

User = get_user_model()


class TeacherForm(forms.ModelForm):
    class Meta:
        model = Teacher
        exclude = ['user']

        widgets = {
            'teacher_reg': forms.TextInput(attrs={
                'class': 'form-control',
                'placeholder': 'Enter teacher registration number',
            }),
            'first_name': forms.TextInput(attrs={
                'class': 'form-control',
                'placeholder': 'Enter first name',
            }),
            'last_name': forms.TextInput(attrs={
                'class': 'form-control',
                'placeholder': 'Enter last name',
            }),
            'phone': forms.TextInput(attrs={
                'class': 'form-control',
                'placeholder': 'Enter phone number',
            }),
            'address': forms.Textarea(attrs={
                'class': 'form-control',
                'rows': 3,
                'placeholder': 'Enter address',
            }),
            'subjects': forms.SelectMultiple(attrs={
                'class': 'form-control',
            }),
            'led_subjects': forms.SelectMultiple(attrs={
                'class': 'form-control',
            }),
            'class_teacher_of': forms.Select(attrs={
                'class': 'form-control',
            }),
            'position': forms.Select(attrs={
                'class': 'form-control',
            }),
        }


class TeacherCreateForm(TeacherForm):
    username = forms.CharField(
        max_length=150,
        widget=forms.TextInput(attrs={
            'class': 'form-control',
            'placeholder': 'Create teacher username',
        })
    )

    password = forms.CharField(
        min_length=8,
        widget=forms.PasswordInput(attrs={
            'class': 'form-control',
            'placeholder': 'Create teacher password',
        })
    )

    def clean_username(self):
        username = self.cleaned_data['username']

        if User.objects.filter(username=username).exists():
            raise forms.ValidationError(
                'This username already exists. Choose another one.'
            )

        return username
