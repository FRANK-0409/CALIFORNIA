from django.contrib import admin
from .models import (
    Category,
    Product,
    CustomerProfile,
    Order,
    OrderItem,
    OrderPushNotification,
)


def emit_push_for_queryset(queryset, status_code, title_suffix, message_template):
    for order in queryset:
        order.status = status_code
        order.save(update_fields=['status'])
        if order.user and getattr(getattr(order.user, 'profile', None), 'push_enabled', True):
            OrderPushNotification.objects.create(
                order=order,
                recipient_email=order.email,
                status=status_code,
                title=f'Pedido #{order.order_code} {title_suffix}',
                body=message_template.format(name=order.customer_name, code=order.order_code),
            )


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ('name', 'slug')
    prepopulated_fields = {'slug': ('name',)}


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ('sku', 'short_title', 'category', 'price', 'stock', 'is_popular')
    list_filter = ('category', 'is_popular')
    search_fields = ('sku', 'title', 'author', 'isbn')
    list_editable = ('price', 'stock')


@admin.register(CustomerProfile)
class CustomerProfileAdmin(admin.ModelAdmin):
    list_display = ('full_name', 'user', 'district', 'push_enabled')
    list_filter = ('push_enabled', 'department')
    search_fields = ('full_name', 'user__email', 'document_number')


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ('order_code', 'customer_name', 'email', 'total', 'status', 'created_at')
    list_filter = ('status', 'document_type', 'department')
    search_fields = ('order_code', 'customer_name', 'email')
    inlines = [OrderItemInline]
    actions = ['marcar_preparado', 'marcar_enviado', 'marcar_entregado']

    @admin.action(description='Marcar como Preparado y enviar notificación Push')
    def marcar_preparado(self, request, queryset):
        emit_push_for_queryset(
            queryset,
            'preparacion',
            'preparado',
            'Hola {name}, tu pedido #{code} ya fue empaquetado y está listo para despacho.',
        )

    @admin.action(description='Marcar como Enviado y enviar notificación Push')
    def marcar_enviado(self, request, queryset):
        emit_push_for_queryset(
            queryset,
            'enviado',
            'enviado',
            '{name}, tu pedido #{code} salió en ruta hacia tu destino.',
        )

    @admin.action(description='Marcar como Entregado y enviar notificación Push')
    def marcar_entregado(self, request, queryset):
        emit_push_for_queryset(
            queryset,
            'completado',
            'entregado',
            '¡Entrega confirmada para tu pedido #{code}! Gracias por comprar en CALIFORNIA.',
        )


@admin.register(OrderPushNotification)
class OrderPushNotificationAdmin(admin.ModelAdmin):
    list_display = ('title', 'recipient_email', 'status', 'is_read', 'created_at')
    list_filter = ('status', 'is_read')
