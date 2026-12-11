
from django.shortcuts import get_object_or_404

from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework import status

from .models import Student
from .serializers import StudentSerializer


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def student_dashboard(request):

    if request.user.role != 'student':
        return Response(
            {'error': 'Access denied'},
            status=status.HTTP_403_FORBIDDEN
        )

    student = get_object_or_404(
        Student,
        user=request.user
    )

    serializer = StudentSerializer(student)

    return Response(serializer.data)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def student_list(request):

    students = Student.objects.all().order_by('first_name')

    serializer = StudentSerializer(students, many=True)

    return Response(serializer.data)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def student_detail(request, pk):

    student = get_object_or_404(Student, id=pk)

    serializer = StudentSerializer(student)

    return Response(serializer.data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def student_create(request):

    serializer = StudentSerializer(data=request.data)

    if serializer.is_valid():
        serializer.save()

        return Response(
            serializer.data,
            status=status.HTTP_201_CREATED
        )

    return Response(
        serializer.errors,
        status=status.HTTP_400_BAD_REQUEST
    )


@api_view(['PUT', 'PATCH'])
@permission_classes([IsAuthenticated])
def student_update(request, pk):

    student = get_object_or_404(Student, id=pk)

    serializer = StudentSerializer(
        student,
        data=request.data,
        partial=request.method == 'PATCH'
    )

    if serializer.is_valid():
        serializer.save()
        return Response(serializer.data)

    return Response(
        serializer.errors,
        status=status.HTTP_400_BAD_REQUEST
    )
@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def student_delete(request, pk):

    student = get_object_or_404(Student, id=pk)

    student.delete()

    return Response(
        {'message': 'Student deleted successfully'},
        status=status.HTTP_200_OK
    )