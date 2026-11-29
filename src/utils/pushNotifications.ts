import { Order, OrderStatus, Product, PushNotificationStatus } from '../types';

export type BrowserPushPermission = NotificationPermission | 'unsupported';

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pendiente: 'Pendiente',
  preparacion: 'Preparado',
  enviado: 'Enviado',
  completado: 'Entregado',
};

export const PUSH_STATUS_LABELS: Record<PushNotificationStatus, string> = {
  preparacion: 'Preparado',
  enviado: 'Enviado',
  completado: 'Entregado',
  pago_confirmado: 'Pago Confirmado',
  stock_disponible: '¡Stock Disponible!',
};

export function isBrowserPushSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getBrowserPushPermission(): BrowserPushPermission {
  if (!isBrowserPushSupported()) return 'unsupported';
  return Notification.permission;
}

export async function ensurePushServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    const existing = await navigator.serviceWorker.getRegistration('/sw.js');
    if (existing) return existing;
    return await navigator.serviceWorker.register('/sw.js');
  } catch {
    return null;
  }
}

export async function requestBrowserPushPermission(): Promise<BrowserPushPermission> {
  if (!isBrowserPushSupported()) return 'unsupported';
  try {
    await ensurePushServiceWorker();
    if (Notification.permission === 'granted') return 'granted';
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return Notification.permission;
  }
}

export async function showBrowserPushNotification(payload: {
  title: string;
  body: string;
  tag?: string;
}): Promise<boolean> {
  if (!isBrowserPushSupported() || Notification.permission !== 'granted') {
    return false;
  }

  const options = {
    body: payload.body,
    tag: payload.tag || `california-push-${Date.now()}`,
    badge: '/california-badge.png',
    icon: '/california-icon.png',
    vibrate: [180, 70, 180],
    renotify: true,
    data: { url: '/' },
  } as NotificationOptions;

  try {
    const reg = await ensurePushServiceWorker();
    if (reg && typeof reg.showNotification === 'function') {
      await reg.showNotification(payload.title, options);
      return true;
    }
  } catch {
    // Fallback to standard Notification API
  }

  try {
    new Notification(payload.title, options);
    return true;
  } catch {
    return false;
  }
}

export function buildOrderStatusPushPayload(
  order: Order,
  status: Exclude<OrderStatus, 'pendiente'>
): { title: string; body: string } {
  const firstName = order.customerName.trim().split(/\s+/)[0] || 'Lector';
  const deliveryHint =
    order.deliveryMode === 'retiro'
      ? `Sede: ${order.pickupStore || order.address}`
      : `${order.district}, ${order.department}`;

  if (status === 'preparacion') {
    return {
      title: `Pedido #${order.id} preparado`,
      body: `Hola ${firstName}, tu pedido (${order.itemsSummary}) ya fue empaquetado y está listo para despacho.`,
    };
  }
  if (status === 'enviado') {
    return {
      title: `Pedido #${order.id} enviado`,
      body:
        order.deliveryMode === 'retiro'
          ? `${firstName}, tu pedido ya está disponible para retiro en ${deliveryHint}.`
          : `${firstName}, tu pedido ya salió en ruta hacia ${deliveryHint}.`,
    };
  }
  return {
    title: `Pedido #${order.id} entregado`,
    body: `¡Entrega confirmada! Gracias por tu compra en CALIFORNIA. Ya puedes descargar tu comprobante PDF.`,
  };
}

export function buildPaymentConfirmedPushPayload(order: Order): {
  title: string;
  body: string;
} {
  const firstName = order.customerName.trim().split(/\s+/)[0] || 'Lector';
  return {
    title: `¡Pago confirmado! Orden #${order.id}`,
    body: `${firstName}, confirmamos tu pago de S/ ${order.total.toFixed(2)} (${order.paymentMethod}). Ya estamos preparando: ${order.itemsSummary}.`,
  };
}

export function buildBackInStockPushPayload(
  product: Product,
  newStock: number
): { title: string; body: string } {
  return {
    title: `¡Ya hay stock de ${product.shortTitle}!`,
    body: `El tomo que esperabas regresó a nuestro almacén de Lima (${newStock} u. disponibles a S/ ${product.price.toFixed(2)}). ¡Asegura tu copia!`,
  };
}
