from django.contrib import admin
from django.urls import path, include
from store.views import portal_home

admin.site.site_header = 'CALIFORNIA — Administrador Editorial'
admin.site.site_title = 'CALIFORNIA Admin'
admin.site.index_title = 'Gestión de Catálogo, Pedidos y Notificaciones Push'

urlpatterns = [
    path('', portal_home, name='portal_home'),
    path('admin/', admin.site.urls),
    path('api/', include('store.urls')),
]
