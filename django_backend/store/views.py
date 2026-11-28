from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from django.shortcuts import render
from rest_framework import status, viewsets
from rest_framework.authtoken.models import Token
from rest_framework.decorators import action, api_view
from rest_framework.response import Response

from .models import Category, Product, Order, OrderPushNotification
from .serializers import (
    CategorySerializer,
    ProductSerializer,
    RegisterSerializer,
    OrderSerializer,
    OrderPushNotificationSerializer,
)


def portal_home(request):
    context = {
        'total_products': Product.objects.count(),
        'total_orders': Order.objects.count(),
        'categories': Category.objects.all(),
    }
    return render(request, 'store/index.html', context)


@api_view(['POST'])
def register_account(request):
    email = (request.data.get('email') or '').strip().lower()
    if User.objects.filter(email=email).exists():
        return Response({'detail': 'Este correo ya está registrado.'}, status=status.HTTP_400_BAD_REQUEST)
    serializer = RegisterSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    user = serializer.save()
    token, _ = Token.objects.get_or_create(user=user)
    profile = user.profile
    return Response(
        {
            'token': token.key,
            'user': {
                'email': user.email,
                'fullName': profile.full_name,
                'phone': profile.phone,
                'district': profile.district,
                'address': profile.address,
                'avatarUrl': profile.avatar_url,
            },
        },
        status=status.HTTP_201_CREATED,
    )


@api_view(['POST'])
def login_account(request):
    email = (request.data.get('email') or '').strip().lower()
    password = request.data.get('password') or ''
    user = authenticate(username=email, password=password)
    if not user:
        return Response({'detail': 'Credenciales inválidas.'}, status=status.HTTP_401_UNAUTHORIZED)
    token, _ = Token.objects.get_or_create(user=user)
    profile = getattr(user, 'profile', None)
    return Response(
        {
            'token': token.key,
            'user': {
                'email': user.email,
                'fullName': profile.full_name if profile else user.username,
                'phone': profile.phone if profile else '',
                'district': profile.district if profile else '',
                'address': profile.address if profile else '',
                'avatarUrl': profile.avatar_url if profile else '',
            },
        }
    )


class CategoryViewSet(viewsets.ModelViewSet):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer


class ProductViewSet(viewsets.ModelViewSet):
    queryset = Product.objects.select_related('category').all()
    serializer_class = ProductSerializer


class OrderViewSet(viewsets.ModelViewSet):
    queryset = Order.objects.prefetch_related('items').all()
    serializer_class = OrderSerializer

    @action(detail=True, methods=['patch'])
    def update_status(self, request, pk=None):
        order = self.get_object()
        new_status = request.data.get('status')
        valid = dict(Order.STATUS_CHOICES)
        if new_status not in valid:
            return Response({'detail': 'Estado inválido.'}, status=status.HTTP_400_BAD_REQUEST)
        order.status = new_status
        order.save(update_fields=['status'])

        if new_status != 'pendiente' and order.user:
            OrderPushNotification.objects.create(
                order=order,
                recipient_email=order.email,
                status=new_status,
                title=f'Pedido #{order.order_code} {valid[new_status].lower()}',
                body=f'Hola {order.customer_name}, tu orden #{order.order_code} pasó a estado {valid[new_status]}.',
            )

        return Response(OrderSerializer(order).data)


class OrderPushNotificationViewSet(viewsets.ModelViewSet):
    queryset = OrderPushNotification.objects.all()
    serializer_class = OrderPushNotificationSerializer
