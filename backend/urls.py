
from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static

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
    path('api/examinations/', include('examinations.urls')),
]
if settings.DEBUG:
    urlpatterns += static(
        settings.MEDIA_URL,
        document_root=settings.MEDIA_ROOT
    )
