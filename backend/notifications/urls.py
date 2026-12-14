from django.urls import path
from . import views

urlpatterns = [
    path(
        '',
        views.notification_list,
        name='notification_list'
    ),

    path(
        '<int:id>/',
        views.notification_detail,
        name='notification_detail'
    ),

    path(
        '<int:id>/read/',
        views.mark_notification_read,
        name='mark_notification_read'
    ),
]