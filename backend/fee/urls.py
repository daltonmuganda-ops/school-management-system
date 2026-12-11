
from django.urls import path
from . import views

app_name = 'fee'

urlpatterns = [
    path('', views.fee_dashboard, name='fee_dashboard'),
    path('structures/', views.fee_structure_list, name='fee_structure_list'),
    path('structures/create/', views.fee_structure_create, name='fee_structure_create'),
    path('students/', views.student_fee_list, name='student_fee_list'),
    path('students/assign/', views.student_fee_create, name='student_fee_create'),
    path('payments/create/', views.payment_create, name='payment_create'),
    path('reports/', views.fee_report, name='fee_report'),
]
