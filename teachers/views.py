
from django.shortcuts import render, get_object_or_404, redirect
from django.contrib.auth.decorators import login_required
from django.contrib.auth import get_user_model
from .models import Teacher
from .forms import TeacherForm, TeacherCreateForm

User = get_user_model()


# TEACHER DASHBOARD
@login_required
def teacher_dashboard(request):
    teacher = get_object_or_404(
        Teacher.objects.select_related(
            'user',
            'class_teacher_of'
        ).prefetch_related('subjects', 'led_subjects'),
        user=request.user
    )

    return render(
        request,
        'teachers/teacher_dashboard.html',
        {'teacher': teacher}
    )


# DISPLAY ALL TEACHERS
def teacher_list(request):
    teachers = Teacher.objects.all().order_by('first_name')

    return render(request, 'teachers/teacher_list.html', {
        'teachers': teachers
    })


# TEACHER DETAILS
def teacher_detail(request, pk):
    teacher = get_object_or_404(
        Teacher.objects.prefetch_related('subjects', 'led_subjects'),
        pk=pk
    )

    return render(request, 'teachers/teacher_detail.html', {
        'teacher': teacher
    })


# CLASS TEACHERS
def class_teachers(request):
    teachers = Teacher.objects.filter(
        class_teacher_of__isnull=False
    ).select_related('class_teacher_of')

    return render(request, 'teachers/class_teacher.html', {
        'teachers': teachers
    })


# REGISTER TEACHER
def teacher_create(request):
    if request.method == 'POST':
        form = TeacherCreateForm(request.POST)

        if form.is_valid():
            user = User.objects.create_user(
                username=form.cleaned_data['username'],
                password=form.cleaned_data['password'],
                role='teacher'
            )

            teacher = form.save(commit=False)
            teacher.user = user
            teacher.save()
            form.save_m2m()

            return redirect('teachers:teacher_list')
    else:
        form = TeacherCreateForm()

    return render(request, 'teachers/teacher_create.html', {
        'form': form
    })


# UPDATE TEACHER
def teacher_update(request, pk):
    teacher = get_object_or_404(Teacher, pk=pk)

    if request.method == 'POST':
        form = TeacherForm(request.POST, instance=teacher)

        if form.is_valid():
            form.save()
            return redirect('teachers:teacher_list')
    else:
        form = TeacherForm(instance=teacher)

    return render(request, 'teachers/teacher_update.html', {
        'form': form,
        'teacher': teacher
    })


# DELETE TEACHER
def teacher_delete(request, pk):
    teacher = get_object_or_404(Teacher, pk=pk)

    if request.method == 'POST':
        user = teacher.user
        teacher.delete()
        user.delete()

        return redirect('teachers:teacher_list')

    return render(request, 'teachers/teacher_confirm_delete.html', {
        'teacher': teacher
    })
