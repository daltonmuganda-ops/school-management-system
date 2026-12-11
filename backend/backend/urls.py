
from django.contrib import admin
from django.urls import path, include

urlpatterns = [
    path('admin/', admin.site.urls),

    # Application URLs (keep temporarily if other backend pages use them)
    path('accounts/', include('accounts.urls')),
    path('academics/', include('academics.urls')),
    path('fees/', include('fee.urls')),
    path('students/', include('students.urls')),
    path('teachers/', include('teachers.urls')),
    path('notifications/', include('notifications.urls')),
    path('api/', include('api.urls')),
]
