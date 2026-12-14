from django.shortcuts import render
from django.contrib.auth.decorators import user_passes_test
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response


@api_view(['GET'])
@permission_classes([IsAdminUser])
def admin_dashboard(request):

    context = {
        'total_students': 0,
        'total_teachers': 0,
        'total_classes': 0,
        'fees_collected': 0,
        'recent_students': [],
    }

    return Response(context)