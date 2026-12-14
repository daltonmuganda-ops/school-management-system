
from django.shortcuts import render, get_object_or_404, redirect
from django.contrib.auth import authenticate, login
from .models import User


# General user list
def user_list(request):
    users = User.objects.all().order_by('username')

    return render(request, 'accounts/user_list.html', {
        'users': users
    })


# Individual user details
def user_detail(request, id):
    user = get_object_or_404(User, id=id)

    return render(request, 'accounts/user_detail.html', {
        'user': user
    })


# Student list
def student_list(request):
    students = User.objects.filter(role='student').order_by('username')

    return render(request, 'accounts/student_list.html', {
        'students': students
    })


# Teacher list
def teacher_list(request):
    teachers = User.objects.filter(role='teacher').order_by('username')

    return render(request, 'teachers/teacher_list.html', {
        'teachers': teachers
    })


# Teacher login
def teacher_login(request):
    error = None

    if request.method == 'POST':
        username = request.POST.get('username')
        password = request.POST.get('password')

        user = authenticate(
            request,
            username=username,
            password=password
        )

        if user is not None and user.role == 'teacher':
            login(request, user)
            return redirect('/teachers/dashboard/')

        error = 'Invalid teacher username or password.'

    return render(request, 'accounts/teacher_login.html', {
        'error': error
    })


# Student login
def student_login(request):
    error = None

    if request.method == 'POST':
        username = request.POST.get('username')
        password = request.POST.get('password')

        user = authenticate(
            request,
            username=username,
            password=password
        )

        if user is not None and user.role == 'student':
            login(request, user)
            return redirect('/students/dashboard/')

        error = 'Invalid student username or password.'

    return render(request, 'accounts/student_login.html', {
        'error': error
    })
