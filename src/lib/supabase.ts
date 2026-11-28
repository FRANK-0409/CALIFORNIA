import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  CartItem,
  CategoryKey,
  Order,
  OrderPushNotification,
  OrderStatus,
  Product,
  ProductReview,
  StoredUserAccount,
  SupportTicket,
  UserAccount,
  UserRole,
} from '../types';

const supabaseUrl = (import.meta.env?.VITE_SUPABASE_URL || '').trim();
const supabaseKey = (
  import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env?.VITE_SUPABASE_ANON_KEY ||
  ''
).trim();

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export interface DbProfileRow {
  id: string;
  email: string;
  full_name: string;
  username: string;
  phone: string;
  document_number: string;
  department: string;
  district: string;
  address: string;
  avatar_url: string;
  role: UserRole;
  role_label: string;
  push_enabled: boolean;
}

export interface DbProductRow {
  id: string;
  sku: string;
  title: string;
  short_title: string;
  author: string;
  publisher: string;
  category: CategoryKey;
  category_label: string;
  price: number | string;
  prev_price: number | string | null;
  discount_badge: string | null;
  stock: number;
  image: string;
  gallery: string[] | null;
  rating: number | string;
  reviews: number;
  synopsis: string;
  format: string;
  pages: string;
  language: string;
  dimensions: string;
  genre: string;
  isbn: string;
  is_popular: boolean;
  is_recent: boolean;
  promo_tag: string | null;
}

export interface DbOrderRow {
  id: string;
  user_id: string | null;
  customer_name: string;
  document_type: 'boleta' | 'factura';
  document_number: string;
  business_name: string | null;
  email: string;
  phone: string;
  department: string;
  district: string;
  address: string;
  items_summary: string;
  items: CartItem[];
  subtotal: number | string;
  shipping: number | string;
  discount: number | string;
  total: number | string;
  payment_method: Order['paymentMethod'];
  delivery_mode: 'delivery' | 'retiro';
  pickup_store: string | null;
  date_label: string;
  status: OrderStatus;
  created_at: string;
}

export interface DbReviewRow {
  id: string;
  sku: string;
  user_id: string | null;
  author_name: string;
  author_avatar: string | null;
  rating: number;
  comment: string;
  date_label: string;
  verified_purchase: boolean;
}

export interface DbSupportTicketRow {
  id: string;
  user_id: string | null;
  name: string;
  email: string;
  topic: SupportTicket['topic'];
  message: string;
  created_at_label: string;
  status: SupportTicket['status'];
}

export interface DbPushNotificationRow {
  id: string;
  order_id: string | null;
  sku: string | null;
  recipient_user_id: string | null;
  recipient_email: string;
  status: OrderPushNotification['status'];
  title: string;
  body: string;
  created_at_label: string;
  read: boolean;
}

export function mapDbProfileToAccount(row: DbProfileRow): UserAccount {
  return {
    isSignedIn: true,
    role: row.role,
    fullName: row.full_name,
    username: row.username,
    email: row.email,
    phone: row.phone,
    documentNumber: row.document_number,
    department: row.department,
    district: row.district,
    address: row.address,
    avatarUrl: row.avatar_url,
    roleLabel: row.role_label,
  };
}

export function mapDbProfileToStoredUser(row: DbProfileRow): StoredUserAccount {
  return {
    role: row.role,
    fullName: row.full_name,
    username: row.username,
    email: row.email,
    phone: row.phone,
    documentNumber: row.document_number,
    department: row.department,
    district: row.district,
    address: row.address,
    avatarUrl: row.avatar_url,
    roleLabel: row.role_label,
    password: '',
  };
}

export function mapDbProductToProduct(row: DbProductRow): Product {
  return {
    id: row.id,
    sku: row.sku,
    title: row.title,
    shortTitle: row.short_title,
    author: row.author,
    publisher: row.publisher,
    category: row.category,
    categoryLabel: row.category_label,
    price: Number(row.price),
    prevPrice: row.prev_price !== null ? Number(row.prev_price) : undefined,
    discountBadge: row.discount_badge || undefined,
    stock: Number(row.stock),
    image: row.image,
    gallery: row.gallery || undefined,
    rating: Number(row.rating),
    reviews: Number(row.reviews),
    synopsis: row.synopsis,
    format: row.format,
    pages: row.pages,
    language: row.language,
    dimensions: row.dimensions,
    genre: row.genre,
    isbn: row.isbn,
    isPopular: row.is_popular,
    isRecent: row.is_recent,
    promoTag: row.promo_tag || undefined,
  };
}

export function mapProductToDbRow(product: Product): DbProductRow {
  return {
    id: product.id,
    sku: product.sku,
    title: product.title,
    short_title: product.shortTitle,
    author: product.author,
    publisher: product.publisher,
    category: product.category,
    category_label: product.categoryLabel,
    price: product.price,
    prev_price: product.prevPrice ?? null,
    discount_badge: product.discountBadge ?? null,
    stock: product.stock,
    image: product.image,
    gallery: product.gallery ?? null,
    rating: product.rating,
    reviews: product.reviews,
    synopsis: product.synopsis,
    format: product.format,
    pages: product.pages,
    language: product.language,
    dimensions: product.dimensions,
    genre: product.genre,
    isbn: product.isbn,
    is_popular: Boolean(product.isPopular),
    is_recent: Boolean(product.isRecent),
    promo_tag: product.promoTag ?? null,
  };
}

export function mapDbOrderToOrder(row: DbOrderRow): Order {
  return {
    id: row.id,
    customerName: row.customer_name,
    documentType: row.document_type,
    documentNumber: row.document_number,
    businessName: row.business_name || undefined,
    email: row.email,
    phone: row.phone,
    department: row.department,
    district: row.district,
    address: row.address,
    itemsSummary: row.items_summary,
    items: Array.isArray(row.items) ? row.items : [],
    subtotal: Number(row.subtotal),
    shipping: Number(row.shipping),
    discount: Number(row.discount),
    total: Number(row.total),
    paymentMethod: row.payment_method,
    deliveryMode: row.delivery_mode,
    pickupStore: row.pickup_store || undefined,
    dateLabel: row.date_label,
    createdAt: new Date(row.created_at).getTime(),
    status: row.status,
  };
}

export function mapDbReviewToReview(row: DbReviewRow): ProductReview {
  return {
    id: row.id,
    sku: row.sku,
    authorName: row.author_name,
    authorAvatar: row.author_avatar || undefined,
    rating: row.rating,
    comment: row.comment,
    dateLabel: row.date_label,
    verifiedPurchase: row.verified_purchase,
  };
}

export function mapDbTicketToTicket(row: DbSupportTicketRow): SupportTicket {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    topic: row.topic,
    message: row.message,
    createdAt: row.created_at_label,
    status: row.status,
  };
}

export function mapDbNotifToNotif(row: DbPushNotificationRow): OrderPushNotification {
  return {
    id: row.id,
    orderId: row.order_id || undefined,
    sku: row.sku || undefined,
    recipientEmail: row.recipient_email,
    status: row.status,
    title: row.title,
    body: row.body,
    createdAt: row.created_at_label,
    read: row.read,
  };
}

export function translateSupabaseAuthError(message: string, code?: string): string {
  const lower = (message || '').toLowerCase();
  const c = (code || '').toLowerCase();

  if (c === 'invalid_credentials' || lower.includes('invalid login credentials')) {
    return 'Correo o contraseña incorrectos. Verifica tus datos o usa "¿Olvidaste tu contraseña?".';
  }
  if (c === 'email_not_confirmed' || lower.includes('email not confirmed')) {
    return 'Tu cuenta aún no está confirmada. Revisa tu bandeja de entrada (o spam) y haz clic en el enlace de verificación.';
  }
  if (
    c === 'user_already_exists' ||
    c === 'email_exists' ||
    lower.includes('already registered') ||
    lower.includes('user already exists')
  ) {
    return 'Este correo ya tiene una cuenta registrada. Inicia sesión o recupera tu contraseña.';
  }
  if (c === 'email_address_not_authorized' || lower.includes('not authorized')) {
    return 'El correo de prueba de Supabase solo permite enviar confirmaciones a miembros del equipo. Configura un SMTP propio o desactiva "Confirm email" en Supabase.';
  }
  if (c === 'email_address_invalid' || (lower.includes('email address') && lower.includes('invalid'))) {
    return 'El dominio de este correo no es válido o es de ejemplo. Usa un correo real (ej. @gmail.com, @outlook.com).';
  }
  if (c === 'over_email_send_rate_limit' || lower.includes('email rate limit exceeded')) {
    return 'Se alcanzó el límite de envío de correos de Supabase (2 correos/hora sin SMTP propio). Espera un momento o desactiva "Confirm email" en Supabase.';
  }
  if (lower.includes('for security purposes, you can only request this after')) {
    const secMatch = message.match(/(\d+)\s*second/i);
    const secs = secMatch ? secMatch[1] : '60';
    return `Por seguridad, debes esperar ${secs} segundos antes de volver a intentarlo con ese correo.`;
  }
  if (
    c === 'over_request_rate_limit' ||
    lower.includes('rate limit') ||
    lower.includes('too many requests')
  ) {
    return 'Demasiados intentos seguidos desde tu conexión. Espera 1 minuto antes de volver a intentar.';
  }
  if (c === 'weak_password' || lower.includes('password should be at least') || lower.includes('weak')) {
    return 'La contraseña es muy débil. Usa al menos 8 caracteres combinando mayúsculas, minúsculas y números.';
  }
  if (c === 'same_password' || lower.includes('different from the old password')) {
    return 'La nueva contraseña debe ser diferente a tu contraseña actual.';
  }
  if (c === 'signup_disabled' || lower.includes('signups not allowed')) {
    return 'El registro de cuentas nuevas está deshabilitado temporalmente.';
  }
  if (c === 'validation_failed' && lower.includes('provider')) {
    return 'El inicio de sesión con Google aún no está activado en tu proyecto de Supabase.';
  }
  if (lower.includes('unsupported provider') || lower.includes('provider is not enabled')) {
    return 'El proveedor Google OAuth aún no está habilitado en Authentication → Providers de Supabase.';
  }
  if (lower.includes('failed to fetch') || lower.includes('network')) {
    return 'No se pudo conectar con Supabase. Revisa tu conexión a internet e inténtalo nuevamente.';
  }
  return message || 'Ocurrió un error inesperado al autenticar. Inténtalo de nuevo.';
}
