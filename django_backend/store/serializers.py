from django.contrib.auth.models import User
from rest_framework import serializers
from .models import (
    Category,
    Product,
    CustomerProfile,
    Order,
    OrderItem,
    OrderPushNotification,
)


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ['id', 'slug', 'name']


class ProductSerializer(serializers.ModelSerializer):
    category_slug = serializers.CharField(source='category.slug', read_only=True)
    category_label = serializers.CharField(source='category.name', read_only=True)

    class Meta:
        model = Product
        fields = [
            'id', 'sku', 'title', 'short_title', 'author', 'publisher',
            'category', 'category_slug', 'category_label', 'price', 'prev_price',
            'discount_badge', 'stock', 'image_url', 'isbn', 'synopsis', 'is_popular',
        ]


class RegisterSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=160)
    email = serializers.EmailField()
    password = serializers.CharField(min_length=4, write_only=True)
    phone = serializers.CharField(required=False, allow_blank=True)
    document_number = serializers.CharField(required=False, allow_blank=True)
    department = serializers.CharField(required=False, default='Lima Metropolitana')
    district = serializers.CharField(required=False, allow_blank=True)
    address = serializers.CharField(required=False, allow_blank=True)
    avatar_url = serializers.URLField(required=False, allow_blank=True)

    def create(self, validated_data):
        email = validated_data['email'].lower()
        user = User.objects.create_user(
            username=email,
            email=email,
            password=validated_data['password'],
        )
        CustomerProfile.objects.create(
            user=user,
            full_name=validated_data['full_name'],
            phone=validated_data.get('phone', ''),
            document_number=validated_data.get('document_number', ''),
            department=validated_data.get('department', 'Lima Metropolitana'),
            district=validated_data.get('district', ''),
            address=validated_data.get('address', ''),
            avatar_url=validated_data.get('avatar_url', ''),
        )
        return user


class OrderItemSerializer(serializers.ModelSerializer):
    sku = serializers.CharField(source='product.sku', read_only=True)
    title = serializers.CharField(source='product.title', read_only=True)

    class Meta:
        model = OrderItem
        fields = ['sku', 'title', 'quantity', 'unit_price']


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)

    class Meta:
        model = Order
        fields = '__all__'


class OrderPushNotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderPushNotification
        fields = '__all__'
