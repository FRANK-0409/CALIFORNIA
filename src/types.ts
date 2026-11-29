export type CategoryKey =
  | 'mangas'
  | 'novelas-ligeras'
  | 'libros'
  | 'comics'
  | 'accesorios';

export type PageRoute =
  | 'inicio'
  | 'catalogo'
  | 'detalle'
  | 'admin'
  | 'ofertas';

export interface Product {
  id: string;
  sku: string;
  title: string;
  shortTitle: string;
  author: string;
  publisher: string;
  category: CategoryKey;
  categoryLabel: string;
  price: number;
  prevPrice?: number;
  discountBadge?: string;
  stock: number;
  image: string;
  gallery?: string[];
  rating: number;
  reviews: number;
  synopsis: string;
  format: string;
  pages: string;
  language: string;
  dimensions: string;
  genre: string;
  isbn: string;
  isPopular?: boolean;
  isRecent?: boolean;
  promoTag?: string;
}

export interface CartItem {
  sku: string;
  title: string;
  author: string;
  price: number;
  qty: number;
  image: string;
}

export type OrderStatus = 'pendiente' | 'preparacion' | 'enviado' | 'completado';

export interface Order {
  id: string;
  customerName: string;
  documentType: 'boleta' | 'factura';
  documentNumber: string;
  businessName?: string;
  email: string;
  phone: string;
  department: string;
  district: string;
  address: string;
  itemsSummary: string;
  items: CartItem[];
  subtotal: number;
  shipping: number;
  discount: number;
  total: number;
  paymentMethod: 'Yape / Plin QR' | 'Demo Yape' | 'Contra entrega' | 'Tarjeta VISA';
  deliveryMode?: 'delivery' | 'retiro';
  pickupStore?: string;
  trackingCode?: string;
  courierName?: string;
  dateLabel: string;
  createdAt?: number;
  status: OrderStatus;
}

export interface ToastMessage {
  id: string;
  title: string;
  subtitle?: string;
  variant?: 'success' | 'info' | 'warning';
  isPush?: boolean;
}

export type UserRole = 'admin' | 'customer';

export interface UserAccount {
  isSignedIn: boolean;
  role?: UserRole;
  fullName: string;
  username: string;
  email: string;
  phone: string;
  documentNumber: string;
  department: string;
  district: string;
  address: string;
  avatarUrl: string;
  roleLabel: string;
}

export interface StoredUserAccount extends Omit<UserAccount, 'isSignedIn'> {
  password: string;
}

export interface ProductReview {
  id: string;
  sku: string;
  authorName: string;
  authorAvatar?: string;
  rating: number;
  comment: string;
  dateLabel: string;
  verifiedPurchase: boolean;
}

export interface SupportTicket {
  id: string;
  name: string;
  email: string;
  topic: 'Consulta' | 'Seguimiento de Pedido' | 'Garantía / Cambio' | 'Reclamo';
  message: string;
  createdAt: string;
  status: 'Recibido' | 'En atención';
}

export type PushNotificationStatus =
  | Exclude<OrderStatus, 'pendiente'>
  | 'pago_confirmado'
  | 'stock_disponible';

export interface OrderPushNotification {
  id: string;
  orderId?: string;
  sku?: string;
  recipientEmail: string;
  status: PushNotificationStatus;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
}
