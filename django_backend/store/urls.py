from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    CategoryViewSet,
    ProductViewSet,
    OrderViewSet,
    OrderPushNotificationViewSet,
    register_account,
    login_account,
)

router = DefaultRouter()
router.register(r'categories', CategoryViewSet)
router.register(r'products', ProductViewSet)
router.register(r'orders', OrderViewSet)
router.register(r'notifications', OrderPushNotificationViewSet)

urlpatterns = [
    path('auth/register/', register_account, name='api_register'),
    path('auth/login/', login_account, name='api_login'),
    path('', include(router.urls)),
]
