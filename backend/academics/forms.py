
from django import forms
from .models import ClassRoom
from .models import Attendance


class ClassRoomForm(forms.ModelForm):
    class Meta:
        model = ClassRoom
        fields = ['name', 'capacity']

        widgets = {
            'name': forms.TextInput(attrs={
                'class': 'form-control',
                'placeholder': 'Enter class name'
            }),

            'capacity': forms.NumberInput(attrs={
                'class': 'form-control',
                'placeholder': 'Enter class capacity'
            }),
        }



class AttendanceForm(forms.ModelForm):
    class Meta:
        model = Attendance
        fields = [
            'student',
            'classroom',
            'date',
            'status',
            'remarks'
        ]

        widgets = {
            'date': forms.DateInput(attrs={'type': 'date'}),
            'remarks': forms.Textarea(attrs={'rows': 3}),
        }