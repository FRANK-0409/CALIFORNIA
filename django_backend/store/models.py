from django.db import models
from django.contrib.auth.models import User


class Category(models.Model):
    slug = models.SlugField(unique=True)
    name = models.CharField(max_length=80)

    class Meta:
        verbose_name = 'Categoría'
        verbose_name_plural = 'Categorías'

    def __str__(self):
        return self.name


class Product(models.Model):
    sku = models.CharField(max_length=24, unique=True)
    title = models.CharField(max_length=220)
    short_title = models.CharField(max_length=120)
    author = models.CharField(max_length=140)
    publisher = models.CharField(max_length=140)
    category = models.ForeignKey(Category, on_delete=models.CASCADE, related_name='products')
    price = models.DecimalField(max_digits=8, decimal_places=2)
    prev_price = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)
    discount_badge = models.CharField(max_length=20, blank=True)
    stock = models.PositiveIntegerField(default=0)
    image_url = models.URLField(max_length=500)
    isbn = models.CharField(max_length=40, blank=True)
    synopsis = models.TextField(blank=True)
    is_popular = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = 'Producto'
        verbose_name_plural = 'Productos'
        ordering = ['sku']

    def __str__(self):
        return f'{self.sku} — {self.short_title}'


class CustomerProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile')
    full_name = models.CharField(max_length=160)
    phone = models.CharField(max_length=30, blank=True)
    document_number = models.CharField(max_length=20, blank=True)
    department = models.CharField(max_length=80, default='Lima Metropolitana')
    district = models.CharField(max_length=80, blank=True)
    address = models.CharField(max_length=220, blank=True)
    avatar_url = models.URLField(max_length=500, blank=True)
    push_enabled = models.BooleanField(default=True)

    def __str__(self):
        return f'{self.full_name} ({self.user.email})'


class Order(models.Model):
    STATUS_CHOICES = [
        ('pendiente', 'Pendiente'),
        ('preparacion', 'Preparado'),
        ('enviado', 'Enviado'),
        ('completado', 'Entregado'),
    ]
    DOCUMENT_CHOICES = [
        ('boleta', 'Boleta Electrónica'),
        ('factura', 'Factura Electrónica'),
    ]

    order_code = models.CharField(max_length=30, unique=True)
    user = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='orders')
    customer_name = models.CharField(max_length=160)
    email = models.EmailField()
    phone = models.CharField(max_length=30)
    document_type = models.CharField(max_length=12, choices=DOCUMENT_CHOICES, default='boleta')
    document_number = models.CharField(max_length=20)
    department = models.CharField(max_length=80)
    district = models.CharField(max_length=80)
    address = models.CharField(max_length=220)
    payment_method = models.CharField(max_length=40, default='Demo Yape')
    subtotal = models.DecimalField(max_digits=9, decimal_places=2)
    shipping = models.DecimalField(max_digits=7, decimal_places=2, default=0)
    discount = models.DecimalField(max_digits=7, decimal_places=2, default=0)
    total = models.DecimalField(max_digits=9, decimal_places=2)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pendiente')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f'#{self.order_code} — {self.customer_name} ({self.get_status_display()})'


class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='items')
    product = models.ForeignKey(Product, on_delete=models.PROTECT)
    quantity = models.PositiveIntegerField(default=1)
    unit_price = models.DecimalField(max_digits=8, decimal_places=2)


class OrderPushNotification(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='push_notifications')
    recipient_email = models.EmailField()
    status = models.CharField(max_length=20)
    title = models.CharField(max_length=160)
    body = models.TextField()
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
