# CALIFORNIA Libros & Manga Perú — Backend Django + DRF (Semanas 6–8)

Arquitectura cliente-servidor desacoplada:

- **Backend (Django — Semanas 6, 7 y 8)**:
  - **Semana 6 (Plantillas y Administrador)**: `templates/store/index.html` y `store/admin.py` con acciones en pedidos (`Preparado`, `Enviado`, `Entregado`) que generan notificaciones Push.
  - **Semana 7 (ORM de Django)**: `store/models.py` (`Category`, `Product`, `CustomerProfile`, `Order`, `OrderItem`, `OrderPushNotification`).
  - **Semana 8 (Django REST Framework)**: `store/serializers.py` y `store/views.py` con endpoints `/api/auth/register/`, `/api/auth/login/`, `/api/products/`, `/api/orders/`, `/api/notifications/`.
- **Frontend (ReactJS — Semanas 9, 10 y 11)**:
  - **Semana 9 (ReactJS)**: SPA modular en Vite + TypeScript.
  - **Semana 10 (Componentes y Eventos)**: Formularios de creación de cuenta/login, carrito, checkout QR, filtros y campana Push.
  - **Semana 11 (Comunicación entre componentes)**: Estado centralizado en `App.tsx` comunicado vía props y callbacks hacia `AuthGateScreen`, `StoreHeader`, `CatalogPage`, `ProductCheckoutPage`, `PushNotificationsModal` y `AdminDashboardPage`.

## Ejecución local del backend Django
```bash
cd django_backend
python -m venv venv
source venv/bin/activate  # En Windows: venv\Scripts\activate
pip install -r requirements.txt
python manage.py makemigrations
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver 8000
```
