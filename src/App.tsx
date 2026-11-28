/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import {
  CartItem,
  CategoryKey,
  Order,
  OrderPushNotification,
  OrderStatus,
  PageRoute,
  Product,
  StoredUserAccount,
  ToastMessage,
  UserAccount,
  ProductReview,
  SupportTicket,
} from './types';
import {
  INITIAL_PRODUCTS,
} from './data/catalog';
import { INITIAL_REVIEWS } from './data/reviews';
import {
  ORDER_STATUS_LABELS,
  buildBackInStockPushPayload,
  buildOrderStatusPushPayload,
  buildPaymentConfirmedPushPayload,
  ensurePushServiceWorker,
  getBrowserPushPermission,
  requestBrowserPushPermission,
  showBrowserPushNotification,
} from './utils/pushNotifications';
import { StoreHeader } from './components/StoreHeader';
import { StoreFooter } from './components/StoreFooter';
import { MiniCartDrawer } from './components/MiniCartDrawer';
import { WishlistModal } from './components/WishlistModal';
import { AccountModal } from './components/AccountModal';
import { PushNotificationsModal } from './components/PushNotificationsModal';
import { AuthGateScreen } from './components/AuthGateScreen';
import { SupportWidget, SupportTab } from './components/SupportWidget';
import { ToastContainer } from './components/ToastContainer';
import { HomePage } from './pages/HomePage';
import { CatalogPage } from './pages/CatalogPage';
import { ProductCheckoutPage } from './pages/ProductCheckoutPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';

const STORAGE_KEYS = {
  products: 'california_products_v10',
  cart: 'california_cart_v3',
  orders: 'california_orders_v3',
  wishlist: 'california_wishlist_v3',
  stockAlerts: 'california_stock_alerts_v1',
  theme: 'california_theme_v1',
  account: 'california_account_v3',
  users: 'california_users_v2',
  reviews: 'california_reviews_v5',
  tickets: 'california_tickets_v1',
  pushNotifications: 'california_push_notifications_v2',
  pushPrefs: 'california_push_prefs_v1',
  guestAccess: 'california_guest_access_v2',
};

function getUserCartKey(email: string): string {
  return `california_user_cart_${email.trim().toLowerCase()}`;
}

function getUserWishlistKey(email: string): string {
  return `california_user_wishlist_${email.trim().toLowerCase()}`;
}

function getUserStockAlertsKey(email: string): string {
  return `california_user_stock_alerts_${email.trim().toLowerCase()}`;
}

const GUEST_ACCOUNT: UserAccount = {
  isSignedIn: false,
  fullName: '',
  username: '',
  email: '',
  phone: '',
  documentNumber: '',
  department: 'Lima Metropolitana',
  district: '',
  address: '',
  avatarUrl: '',
  roleLabel: 'Cliente Nuevo',
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [products, setProducts] = useState<Product[]>(() =>
    readStorage<Product[]>(STORAGE_KEYS.products, INITIAL_PRODUCTS)
  );
  const [cart, setCart] = useState<CartItem[]>(() =>
    readStorage<CartItem[]>(STORAGE_KEYS.cart, [])
  );
  const [orders, setOrders] = useState<Order[]>(() =>
    readStorage<Order[]>(STORAGE_KEYS.orders, [])
  );
  const [wishlist, setWishlist] = useState<string[]>(() =>
    readStorage<string[]>(STORAGE_KEYS.wishlist, [])
  );
  const [stockAlerts, setStockAlerts] = useState<string[]>(() =>
    readStorage<string[]>(STORAGE_KEYS.stockAlerts, [])
  );
  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    readStorage<'light' | 'dark'>(STORAGE_KEYS.theme, 'light')
  );
  const [registeredUsers, setRegisteredUsers] = useState<StoredUserAccount[]>(() =>
    readStorage<StoredUserAccount[]>(STORAGE_KEYS.users, [])
  );
  const [account, setAccount] = useState<UserAccount>(() =>
    readStorage<UserAccount>(STORAGE_KEYS.account, GUEST_ACCOUNT)
  );
  const [reviews, setReviews] = useState<ProductReview[]>(() =>
    readStorage<ProductReview[]>(STORAGE_KEYS.reviews, INITIAL_REVIEWS)
  );
  const [tickets, setTickets] = useState<SupportTicket[]>(() =>
    readStorage<SupportTicket[]>(STORAGE_KEYS.tickets, [])
  );
  const [pushNotifications, setPushNotifications] = useState<OrderPushNotification[]>(() =>
    readStorage<OrderPushNotification[]>(STORAGE_KEYS.pushNotifications, [])
  );
  const [pushPrefs, setPushPrefs] = useState<Record<string, boolean>>(() =>
    readStorage<Record<string, boolean>>(STORAGE_KEYS.pushPrefs, {})
  );
  const [activeCouponCode, setActiveCouponCode] = useState<string>('');

  const [activeRoute, setActiveRoute] = useState<PageRoute>('inicio');
  const [selectedCategory, setSelectedCategory] = useState<CategoryKey | 'all'>('all');
  const [selectedProductSku, setSelectedProductSku] = useState<string>('MNG-003');
  const [searchQuery, setSearchQuery] = useState('');
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isWishlistOpen, setIsWishlistOpen] = useState(false);
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [guestAccess, setGuestAccess] = useState<boolean>(() =>
    readStorage<boolean>(STORAGE_KEYS.guestAccess, false)
  );
  const [accountAuthMode, setAccountAuthMode] = useState<'login' | 'register'>('login');
  const [isSupportOpen, setIsSupportOpen] = useState(false);
  const [supportTab, setSupportTab] = useState<SupportTab>('chat');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem(STORAGE_KEYS.theme, JSON.stringify(theme));
      [
        'california_products_v4',
        'california_products_v5',
        'california_products_v6',
        'california_products_v7',
        'california_products_v8',
        'california_products_v9',
        'california_cart_v2',
        'california_orders_v2',
        'california_wishlist_v2',
        'california_account_v2',
        'california_users_v1',
        'california_push_notifications_v1',
        'california_guest_access_v1',
      ].forEach((oldKey) => window.localStorage.removeItem(oldKey));
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.users, JSON.stringify(registeredUsers));
    } catch {
      // ignore
    }
  }, [registeredUsers]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.account, JSON.stringify(account));
    } catch {
      // ignore
    }
  }, [account]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.reviews, JSON.stringify(reviews));
    } catch {
      // ignore
    }
  }, [reviews]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.tickets, JSON.stringify(tickets));
    } catch {
      // ignore
    }
  }, [tickets]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.products, JSON.stringify(products));
    } catch {
      // ignore storage quota errors
    }
  }, [products]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.cart, JSON.stringify(cart));
      if (account.isSignedIn && account.email) {
        window.localStorage.setItem(getUserCartKey(account.email), JSON.stringify(cart));
      }
    } catch {
      // ignore
    }
  }, [cart, account.isSignedIn, account.email]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.orders, JSON.stringify(orders));
    } catch {
      // ignore
    }
  }, [orders]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.wishlist, JSON.stringify(wishlist));
      if (account.isSignedIn && account.email) {
        window.localStorage.setItem(getUserWishlistKey(account.email), JSON.stringify(wishlist));
      }
    } catch {
      // ignore
    }
  }, [wishlist, account.isSignedIn, account.email]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.stockAlerts, JSON.stringify(stockAlerts));
      if (account.isSignedIn && account.email) {
        window.localStorage.setItem(getUserStockAlertsKey(account.email), JSON.stringify(stockAlerts));
      }
    } catch {
      // ignore
    }
  }, [stockAlerts, account.isSignedIn, account.email]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.pushNotifications, JSON.stringify(pushNotifications));
    } catch {
      // ignore
    }
  }, [pushNotifications]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.pushPrefs, JSON.stringify(pushPrefs));
    } catch {
      // ignore
    }
  }, [pushPrefs]);

  useEffect(() => {
    void ensurePushServiceWorker();
  }, []);

  const showToast = (
    title: string,
    subtitle?: string,
    variant: 'success' | 'info' | 'warning' = 'success',
    isPush = false
  ) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, title, subtitle, variant, isPush }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, isPush ? 5200 : 3400);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const handleToggleTheme = () => {
    setTheme((prev) => {
      const next = prev === 'light' ? 'dark' : 'light';
      showToast(
        next === 'dark' ? 'Modo Oscuro activado' : 'Modo Claro activado',
        'Tema visual guardado en tu navegador',
        'info'
      );
      return next;
    });
  };

  const handleOpenAccount = (mode: 'login' | 'register' = 'login') => {
    setAccountAuthMode(mode);
    setIsAccountOpen(true);
  };

  const handleSaveAccount = (nextAccount: UserAccount, toastMessage?: string) => {
    setAccount(nextAccount);
    setRegisteredUsers((prev) =>
      prev.map((u) =>
        u.email.toLowerCase() === nextAccount.email.toLowerCase()
          ? {
              ...u,
              fullName: nextAccount.fullName,
              username: nextAccount.username,
              phone: nextAccount.phone,
              documentNumber: nextAccount.documentNumber,
              department: nextAccount.department,
              district: nextAccount.district,
              address: nextAccount.address,
              avatarUrl: nextAccount.avatarUrl,
              roleLabel: nextAccount.roleLabel,
            }
          : u
      )
    );
    if (toastMessage) {
      showToast(toastMessage, `@${nextAccount.username} · ${nextAccount.roleLabel}`);
    }
  };

  const handleLoginAccount = (
    emailInput: string,
    passwordInput: string
  ): { ok: boolean; error?: string } => {
    const normalizedEmail = emailInput.trim().toLowerCase();
    const matched = registeredUsers.find(
      (u) => u.email.toLowerCase() === normalizedEmail
    );
    if (!matched) {
      return {
        ok: false,
        error: 'No encontramos una cuenta registrada con ese correo. Crea una cuenta nueva para empezar.',
      };
    }
    if (matched.password !== passwordInput) {
      return {
        ok: false,
        error: 'Contraseña incorrecta. Verifica tus datos e inténtalo nuevamente.',
      };
    }
    const { password: _pwd, ...publicUser } = matched;
    const savedCart = readStorage<CartItem[]>(getUserCartKey(normalizedEmail), []);
    const savedWishlist = readStorage<string[]>(getUserWishlistKey(normalizedEmail), []);
    const savedAlerts = readStorage<string[]>(getUserStockAlertsKey(normalizedEmail), []);
    setCart(savedCart);
    setWishlist(savedWishlist);
    setStockAlerts(savedAlerts);
    setAccount({ ...publicUser, isSignedIn: true });
    showToast(`Bienvenido de nuevo, ${publicUser.fullName}`, `@${publicUser.username} · ${publicUser.roleLabel}`);
    return { ok: true };
  };

  const handleRegisterAccount = (
    newUser: StoredUserAccount
  ): { ok: boolean; error?: string } => {
    const normalizedEmail = newUser.email.trim().toLowerCase();
    const exists = registeredUsers.some(
      (u) => u.email.toLowerCase() === normalizedEmail
    );
    if (exists) {
      return {
        ok: false,
        error: 'Este correo ya está registrado. Inicia sesión con tu contraseña.',
      };
    }
    setRegisteredUsers((prev) => [newUser, ...prev]);
    const { password: _pwd, ...publicUser } = newUser;
    try {
      window.localStorage.setItem(getUserCartKey(normalizedEmail), JSON.stringify([]));
      window.localStorage.setItem(getUserWishlistKey(normalizedEmail), JSON.stringify([]));
      window.localStorage.setItem(getUserStockAlertsKey(normalizedEmail), JSON.stringify([]));
    } catch {
      // ignore
    }
    setCart([]);
    setWishlist([]);
    setStockAlerts([]);
    setAccount({ ...publicUser, isSignedIn: true });
    showToast(`¡Cuenta creada con éxito!`, `Bienvenido, ${publicUser.fullName}`);
    return { ok: true };
  };

  const handleSignOut = () => {
    setAccount(GUEST_ACCOUNT);
    setCart([]);
    setWishlist([]);
    setStockAlerts([]);
    setGuestAccess(false);
    try {
      window.localStorage.setItem(STORAGE_KEYS.guestAccess, JSON.stringify(false));
    } catch {
      // ignore
    }
    showToast('Sesión cerrada', 'Puedes iniciar sesión, crear otra cuenta o continuar como invitado.', 'info');
  };

  const handleContinueAsGuest = () => {
    setGuestAccess(true);
    try {
      window.localStorage.setItem(STORAGE_KEYS.guestAccess, JSON.stringify(true));
    } catch {
      // ignore
    }
  };

  const handleOpenSupport = (tab: SupportTab = 'chat') => {
    setSupportTab(tab);
    setIsSupportOpen(true);
  };

  const handleAddReview = (input: {
    sku: string;
    authorName: string;
    rating: number;
    comment: string;
  }) => {
    const newRev: ProductReview = {
      id: `rev-${Date.now()}`,
      sku: input.sku,
      authorName: input.authorName,
      authorAvatar: account.isSignedIn ? account.avatarUrl : undefined,
      rating: input.rating,
      comment: input.comment,
      dateLabel: 'Hace un momento',
      verifiedPurchase: account.isSignedIn,
    };
    setReviews((prev) => [newRev, ...prev]);
    setProducts((prev) =>
      prev.map((p) => {
        if (p.sku !== input.sku) return p;
        const nextReviews = p.reviews + 1;
        const nextRating = Number(
          (((p.rating * p.reviews) + input.rating) / nextReviews).toFixed(1)
        );
        return { ...p, reviews: nextReviews, rating: nextRating };
      })
    );
    showToast('¡Comentario publicado!', 'Gracias por compartir tu reseña con la comunidad.');
  };

  const handleCreateTicket = (
    input: Omit<SupportTicket, 'id' | 'createdAt' | 'status'>
  ): SupportTicket => {
    const created: SupportTicket = {
      ...input,
      id: `ATN-2025-${String(101 + tickets.length)}`,
      createdAt: 'Hace unos segundos',
      status: 'Recibido',
    };
    setTickets((prev) => [created, ...prev]);
    return created;
  };

  const handleNavigate = (route: PageRoute, category?: CategoryKey | 'all') => {
    setActiveRoute(route);
    if (category !== undefined) {
      setSelectedCategory(category);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scrollToCheckoutPanel = () => {
    setTimeout(() => {
      const el = document.getElementById('checkout-form-panel');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 100);
  };

  const handleSelectProduct = (product: Product) => {
    setSelectedProductSku(product.sku);
    setActiveRoute('detalle');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleWishlist = (sku: string) => {
    setWishlist((prev) => {
      const exists = prev.includes(sku);
      if (exists) {
        showToast('Eliminado de favoritos', undefined, 'info');
        return prev.filter((item) => item !== sku);
      }
      showToast('Guardado en favoritos', 'Disponible en tu lista de deseos');
      return [...prev, sku];
    });
  };

  const handleToggleStockAlert = (product: Product) => {
    const alreadyWatching = stockAlerts.includes(product.sku);
    if (!alreadyWatching && getBrowserPushPermission() === 'default') {
      void requestBrowserPushPermission();
    }
    setStockAlerts((prev) => {
      if (prev.includes(product.sku)) {
        showToast(
          'Alerta de stock cancelada',
          `Dejaste de seguir reposición de ${product.shortTitle}.`,
          'info'
        );
        return prev.filter((item) => item !== product.sku);
      }
      showToast(
        '🔔 Alerta de stock activada',
        `Te avisaremos apenas llegue nuevo stock de ${product.shortTitle}.`,
        'success',
        true
      );
      return [...prev, product.sku];
    });
  };

  const handleAddToCart = (product: Product, qty = 1) => {
    if (product.stock === 0) {
      showToast('Producto sin stock', 'Pronto tendremos reposición en Lima.', 'warning');
      return;
    }
    setCart((prev) => {
      const existing = prev.find((item) => item.sku === product.sku);
      if (existing) {
        return prev.map((item) =>
          item.sku === product.sku
            ? { ...item, qty: item.qty + qty }
            : item
        );
      }
      return [
        ...prev,
        {
          sku: product.sku,
          title: product.title,
          author: product.author,
          price: product.price,
          qty,
          image: product.image,
        },
      ];
    });
    showToast(
      'Agregado a tu bolsa',
      `${qty}x ${product.shortTitle} · S/ ${(product.price * qty).toFixed(2)}`
    );
  };

  const handleBuyNow = (product: Product) => {
    handleAddToCart(product, 1);
    setSelectedProductSku(product.sku);
    setActiveRoute('detalle');
    scrollToCheckoutPanel();
  };

  const handleUpdateCartQty = (sku: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.sku === sku ? { ...item, qty: item.qty + delta } : item
        )
        .filter((item) => item.qty > 0)
    );
  };

  const handleRemoveCartItem = (sku: string) => {
    setCart((prev) => prev.filter((item) => item.sku !== sku));
    showToast('Producto retirado del carrito', undefined, 'info');
  };

  const handlePlaceOrder = (orderInput: {
    customerName: string;
    documentType: 'boleta' | 'factura';
    documentNumber: string;
    businessName?: string;
    email: string;
    phone: string;
    department: string;
    district: string;
    address: string;
    subtotal: number;
    shipping: number;
    discount: number;
    total: number;
    paymentMethod: 'Demo Yape' | 'Contra entrega' | 'Tarjeta VISA';
    deliveryMode: 'delivery' | 'retiro';
    pickupStore?: string;
  }): Order => {
    const nextNumber = 90 + orders.length;
    const orderId = `CAL-2025-0${nextNumber}`;
    const itemsSummary = cart.map((i) => `${i.qty}x ${i.title}`).join(' + ');

    const newOrder: Order = {
      id: orderId,
      customerName: orderInput.customerName,
      documentType: orderInput.documentType,
      documentNumber: orderInput.documentNumber,
      businessName: orderInput.businessName,
      email: orderInput.email,
      phone: orderInput.phone,
      department: orderInput.department,
      district: orderInput.district,
      address: orderInput.address,
      itemsSummary,
      items: [...cart],
      subtotal: orderInput.subtotal,
      shipping: orderInput.shipping,
      discount: orderInput.discount,
      total: orderInput.total,
      paymentMethod: orderInput.paymentMethod,
      deliveryMode: orderInput.deliveryMode,
      pickupStore: orderInput.pickupStore,
      dateLabel: 'Hace unos segundos',
      status: 'pendiente',
    };

    setProducts((prev) =>
      prev.map((prod) => {
        const bought = cart.find((c) => c.sku === prod.sku);
        if (!bought) return prod;
        return { ...prod, stock: Math.max(0, prod.stock - bought.qty) };
      })
    );

    setOrders((prev) => [newOrder, ...prev]);
    setCart([]);

    // Instant Payment Push Notification (mobile banner + Service Worker + registered inbox)
    const payPayload = buildPaymentConfirmedPushPayload(newOrder);
    const recipientEmail = newOrder.email.trim().toLowerCase();
    const isRegisteredRecipient =
      account.isSignedIn ||
      registeredUsers.some((u) => u.email.toLowerCase() === recipientEmail);
    const targetInboxEmail =
      account.isSignedIn && account.email
        ? account.email.trim().toLowerCase()
        : recipientEmail;

    if (isRegisteredRecipient && pushPrefs[targetInboxEmail] !== false) {
      const payNotif: OrderPushNotification = {
        id: `push-pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        orderId: newOrder.id,
        recipientEmail: targetInboxEmail,
        status: 'pago_confirmado',
        title: payPayload.title,
        body: payPayload.body,
        createdAt: new Date().toLocaleTimeString('es-PE', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        read: false,
      };
      setPushNotifications((prev) => [payNotif, ...prev]);
    }

    void showBrowserPushNotification({
      title: `CALIFORNIA · ${payPayload.title}`,
      body: payPayload.body,
      tag: `payment-${newOrder.id}`,
    });

    showToast(payPayload.title, payPayload.body, 'success', true);
    return newOrder;
  };

  const dispatchStockArrivalAlerts = (
    product: Product,
    prevStock: number,
    newStock: number,
    forceNotifyCurrentUser = false
  ) => {
    if (prevStock > 0 || newStock <= 0) return;
    const payload = buildBackInStockPushPayload(product, newStock);
    const nowTime = new Date().toLocaleTimeString('es-PE', {
      hour: '2-digit',
      minute: '2-digit',
    });
    const newAlerts: OrderPushNotification[] = [];
    const currentEmail = account.isSignedIn ? account.email.trim().toLowerCase() : '';
    let currentUserNotified = false;

    for (const u of registeredUsers) {
      const uEmail = u.email.trim().toLowerCase();
      if (pushPrefs[uEmail] === false) continue;
      const uAlerts = readStorage<string[]>(getUserStockAlertsKey(uEmail), []);
      const uWish = readStorage<string[]>(getUserWishlistKey(uEmail), []);
      const isWatching =
        uAlerts.includes(product.sku) ||
        uWish.includes(product.sku) ||
        (forceNotifyCurrentUser && uEmail === currentEmail);
      if (isWatching) {
        newAlerts.push({
          id: `push-stk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          sku: product.sku,
          recipientEmail: uEmail,
          status: 'stock_disponible',
          title: payload.title,
          body: payload.body,
          createdAt: nowTime,
          read: false,
        });
        if (uEmail === currentEmail) currentUserNotified = true;
      }
    }

    if (newAlerts.length > 0) {
      setPushNotifications((prev) => [...newAlerts, ...prev]);
    }

    const activeGuestOrCurrentWatching =
      stockAlerts.includes(product.sku) || wishlist.includes(product.sku) || forceNotifyCurrentUser;

    if (currentUserNotified || activeGuestOrCurrentWatching) {
      void showBrowserPushNotification({
        title: `CALIFORNIA · ${payload.title}`,
        body: payload.body,
        tag: `stock-${product.sku}-${Date.now()}`,
      });
      showToast(payload.title, payload.body, 'success', true);
    } else if (newAlerts.length > 0) {
      showToast(
        `Reposición enviada (${newAlerts.length} lector${newAlerts.length > 1 ? 'es' : ''})`,
        `${product.shortTitle} ya tiene ${newStock} u.`,
        'info',
        true
      );
    }
  };

  const handleUpdateStock = (sku: string, newStock: number) => {
    const existing = products.find((p) => p.sku === sku);
    const prevStock = existing ? existing.stock : 0;
    setProducts((prev) =>
      prev.map((p) => (p.sku === sku ? { ...p, stock: newStock } : p))
    );
    showToast('Stock actualizado', `${sku} ahora tiene ${newStock} unidades.`);
    if (existing) {
      dispatchStockArrivalAlerts({ ...existing, stock: newStock }, prevStock, newStock);
    }
  };

  const handleCreateProduct = (newProduct: Product) => {
    setProducts((prev) => [newProduct, ...prev]);
    showToast('Producto publicado', `${newProduct.sku} · ${newProduct.title}`);
  };

  const handleUpdateProduct = (updatedProduct: Product) => {
    const existing = products.find((p) => p.sku === updatedProduct.sku);
    const prevStock = existing ? existing.stock : 0;
    setProducts((prev) =>
      prev.map((p) => (p.sku === updatedProduct.sku ? updatedProduct : p))
    );
    showToast('Producto actualizado', `${updatedProduct.sku} guardado correctamente.`);
    if (existing) {
      dispatchStockArrivalAlerts(updatedProduct, prevStock, updatedProduct.stock);
    }
  };

  const handleDeleteProduct = (sku: string) => {
    setProducts((prev) => prev.filter((p) => p.sku !== sku));
    showToast('Producto eliminado del catálogo', sku, 'warning');
  };

  const dispatchPushForOrder = (targetOrder: Order, status: OrderStatus) => {
    const recipientEmail = targetOrder.email.trim().toLowerCase();
    const isRegisteredUser = registeredUsers.some(
      (u) => u.email.toLowerCase() === recipientEmail
    );
    const isCurrentUser =
      account.isSignedIn && account.email.toLowerCase() === recipientEmail;

    if (status === 'pendiente') {
      showToast(
        `Estado de orden #${targetOrder.id}`,
        `Actualizado a: ${ORDER_STATUS_LABELS[status]}`,
        'info'
      );
      return;
    }

    if (!isRegisteredUser) {
      showToast(
        `Estado #${targetOrder.id}: ${ORDER_STATUS_LABELS[status]}`,
        'Cliente invitado sin cuenta registrada (sin notificación push).',
        'info'
      );
      return;
    }

    const userPushEnabled = pushPrefs[recipientEmail] !== false;
    if (!userPushEnabled) {
      showToast(
        `Estado #${targetOrder.id}: ${ORDER_STATUS_LABELS[status]}`,
        'El usuario pausó sus alertas Push en su perfil.',
        'info'
      );
      return;
    }

    const payload = buildOrderStatusPushPayload(targetOrder, status);
    const newNotif: OrderPushNotification = {
      id: `push-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      orderId: targetOrder.id,
      recipientEmail,
      status,
      title: payload.title,
      body: payload.body,
      createdAt: new Date().toLocaleTimeString('es-PE', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      read: false,
    };

    setPushNotifications((prev) => [newNotif, ...prev]);
    void showBrowserPushNotification({
      title: `CALIFORNIA · ${payload.title}`,
      body: payload.body,
      tag: `order-${targetOrder.id}-${status}`,
    });

    if (isCurrentUser) {
      showToast(`🔔 ${payload.title}`, payload.body, 'success');
    } else {
      showToast(
        `Orden #${targetOrder.id}: ${ORDER_STATUS_LABELS[status]}`,
        `Push enviado a ${targetOrder.email}`,
        'success'
      );
    }
  };

  const handleUpdateOrderStatus = (orderId: string, status: OrderStatus) => {
    const targetOrder = orders.find((o) => o.id === orderId);
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status } : o))
    );
    if (targetOrder) {
      dispatchPushForOrder(targetOrder, status);
    } else {
      showToast(`Estado de orden #${orderId}`, `Actualizado a: ${ORDER_STATUS_LABELS[status]}`);
    }
  };

  const userOrders = useMemo(() => {
    if (!account.isSignedIn) return [];
    const normalized = account.email.trim().toLowerCase();
    return orders.filter(
      (o) => o.email.trim().toLowerCase() === normalized
    );
  }, [orders, account]);

  const userNotifications = useMemo(() => {
    if (!account.isSignedIn) return [];
    const normalized = account.email.trim().toLowerCase();
    return pushNotifications.filter(
      (n) => n.recipientEmail.toLowerCase() === normalized
    );
  }, [pushNotifications, account]);

  const unreadPushCount = useMemo(
    () => userNotifications.filter((n) => !n.read).length,
    [userNotifications]
  );

  const currentUserPushEnabled = account.isSignedIn
    ? pushPrefs[account.email.trim().toLowerCase()] !== false
    : false;

  const handleToggleCurrentUserPush = (enabled: boolean) => {
    if (!account.isSignedIn) return;
    const normalized = account.email.trim().toLowerCase();
    setPushPrefs((prev) => ({ ...prev, [normalized]: enabled }));
    showToast(
      enabled ? 'Notificaciones Push activadas' : 'Notificaciones Push pausadas',
      enabled
        ? 'Recibirás alertas cuando tu pedido esté preparado, enviado o entregado.'
        : 'Puedes reactivar las alertas cuando desees.',
      'info'
    );
  };

  const handleMarkNotificationRead = (id: string) => {
    setPushNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  };

  const handleMarkAllNotificationsRead = () => {
    if (!account.isSignedIn) return;
    const normalized = account.email.trim().toLowerCase();
    setPushNotifications((prev) =>
      prev.map((n) =>
        n.recipientEmail.toLowerCase() === normalized ? { ...n, read: true } : n
      )
    );
  };

  const handleClearUserNotifications = () => {
    if (!account.isSignedIn) return;
    const normalized = account.email.trim().toLowerCase();
    setPushNotifications((prev) =>
      prev.filter((n) => n.recipientEmail.toLowerCase() !== normalized)
    );
    showToast('Bandeja de notificaciones limpiada', undefined, 'info');
  };

  const handleTestPushNotification = () => {
    if (!account.isSignedIn) return;
    const normalized = account.email.trim().toLowerCase();
    const userOrder =
      orders.find((o) => o.email.toLowerCase() === normalized) || orders[0];
    if (!userOrder) {
      showToast('Realiza un pedido para probar alertas Push', undefined, 'info');
      return;
    }
    const nextStatus: Exclude<OrderStatus, 'pendiente'> =
      userOrder.status === 'pendiente'
        ? 'preparacion'
        : userOrder.status === 'preparacion'
        ? 'enviado'
        : 'completado';
    const payload = buildOrderStatusPushPayload(
      { ...userOrder, customerName: account.fullName },
      nextStatus
    );
    const notif: OrderPushNotification = {
      id: `push-test-${Date.now()}`,
      orderId: userOrder.id,
      recipientEmail: normalized,
      status: nextStatus,
      title: payload.title,
      body: payload.body,
      createdAt: 'Ahora mismo',
      read: false,
    };
    setPushNotifications((prev) => [notif, ...prev]);
    void showBrowserPushNotification({
      title: `CALIFORNIA · ${payload.title}`,
      body: payload.body,
      tag: `test-${Date.now()}`,
    });
    showToast(payload.title, payload.body, 'success', true);
  };

  const handleTestStockPush = () => {
    const target =
      products.find((p) => stockAlerts.includes(p.sku) && p.stock === 0) ||
      products.find((p) => p.stock === 0) ||
      products[0];
    if (!target) return;
    const simulatedStock = target.stock === 0 ? 6 : target.stock;
    if (target.stock === 0) {
      setProducts((prev) =>
        prev.map((p) => (p.sku === target.sku ? { ...p, stock: simulatedStock } : p))
      );
    }
    if (!stockAlerts.includes(target.sku)) {
      setStockAlerts((prev) => [...prev, target.sku]);
    }
    dispatchStockArrivalAlerts(
      { ...target, stock: simulatedStock },
      0,
      simulatedStock,
      true
    );
  };

  const registeredEmails = useMemo(
    () => registeredUsers.map((u) => u.email.toLowerCase()),
    [registeredUsers]
  );

  const cartCount = useMemo(
    () => cart.reduce((acc, item) => acc + item.qty, 0),
    [cart]
  );
  const cartTotal = useMemo(
    () => cart.reduce((acc, item) => acc + item.price * item.qty, 0),
    [cart]
  );

  const selectedProduct = useMemo(
    () =>
      products.find((p) => p.sku === selectedProductSku) ||
      products.find((p) => p.sku === 'MNG-003') ||
      products[0],
    [products, selectedProductSku]
  );

  if (!account.isSignedIn && !guestAccess) {
    return (
      <>
        <AuthGateScreen
          onLogin={handleLoginAccount}
          onRegister={handleRegisterAccount}
          onContinueAsGuest={handleContinueAsGuest}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          totalProductsCount={products.length}
          onShowToast={showToast}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  if (activeRoute === 'admin') {
    return (
      <>
        <AdminDashboardPage
          products={products}
          orders={orders}
          registeredEmails={registeredEmails}
          onUpdateStock={handleUpdateStock}
          onCreateProduct={handleCreateProduct}
          onUpdateProduct={handleUpdateProduct}
          onDeleteProduct={handleDeleteProduct}
          onUpdateOrderStatus={handleUpdateOrderStatus}
          onNavigate={handleNavigate}
          onShowToast={showToast}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          account={account}
          onOpenAccount={() => handleOpenAccount('login')}
        />
        <AccountModal
          isOpen={isAccountOpen}
          onClose={() => setIsAccountOpen(false)}
          initialAuthTab={accountAuthMode}
          account={account}
          registeredUsers={registeredUsers}
          orders={userOrders}
          wishlistCount={wishlist.length}
          pushEnabled={currentUserPushEnabled}
          unreadPushCount={unreadPushCount}
          onTogglePushEnabled={handleToggleCurrentUserPush}
          onOpenNotifications={() => {
            setIsAccountOpen(false);
            setIsNotificationsOpen(true);
          }}
          onSaveAccount={handleSaveAccount}
          onLogin={handleLoginAccount}
          onRegister={handleRegisterAccount}
          onSignOut={handleSignOut}
          onOpenWishlist={() => setIsWishlistOpen(true)}
          onNavigate={handleNavigate}
          onShowToast={showToast}
        />
        <PushNotificationsModal
          isOpen={isNotificationsOpen}
          onClose={() => setIsNotificationsOpen(false)}
          account={account}
          notifications={userNotifications}
          orders={userOrders}
          products={products}
          stockAlerts={stockAlerts}
          pushEnabled={currentUserPushEnabled}
          onTogglePushEnabled={handleToggleCurrentUserPush}
          onToggleStockAlert={handleToggleStockAlert}
          onMarkAsRead={handleMarkNotificationRead}
          onMarkAllAsRead={handleMarkAllNotificationsRead}
          onClearNotifications={handleClearUserNotifications}
          onTestPush={handleTestPushNotification}
          onTestStockPush={handleTestStockPush}
          onOpenProductSku={(sku) => {
            const p = products.find((item) => item.sku === sku);
            if (p) handleSelectProduct(p);
          }}
          onOpenAuth={(mode) => handleOpenAccount(mode)}
          onShowToast={showToast}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#fbf9f5] dark:bg-[#0b041d] text-[#1b1c1a] dark:text-[#f5f3ef] transition-colors">
      <StoreHeader
        activeRoute={activeRoute}
        activeCategory={selectedCategory}
        onNavigate={handleNavigate}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSearchSubmit={() => handleNavigate('catalogo')}
        wishlistCount={wishlist.length}
        unreadPushCount={unreadPushCount}
        cartCount={cartCount}
        cartTotal={cartTotal}
        onOpenCart={() => setIsCartOpen(true)}
        onOpenWishlist={() => setIsWishlistOpen(true)}
        onOpenNotifications={() => setIsNotificationsOpen(true)}
        account={account}
        onOpenAccount={handleOpenAccount}
        theme={theme}
        onToggleTheme={handleToggleTheme}
      />

      <main className="flex-1 pt-[120px] sm:pt-[124px]">
        {activeRoute === 'inicio' && (
          <HomePage
            products={products}
            cart={cart}
            wishlist={wishlist}
            stockAlerts={stockAlerts}
            cartCount={cartCount}
            onToggleWishlist={handleToggleWishlist}
            onToggleStockAlert={handleToggleStockAlert}
            onAddToCart={(p) => handleAddToCart(p, 1)}
            onBuyNow={handleBuyNow}
            onSelectProduct={handleSelectProduct}
            onNavigate={handleNavigate}
            onOpenCart={() => setIsCartOpen(true)}
            onApplyCoupon={(code) => setActiveCouponCode(code)}
            onOpenSupport={handleOpenSupport}
            onShowToast={showToast}
          />
        )}

        {(activeRoute === 'catalogo' || activeRoute === 'ofertas') && (
          <CatalogPage
            products={products}
            selectedCategory={selectedCategory}
            onCategoryChange={setSelectedCategory}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            offersOnly={activeRoute === 'ofertas'}
            stockAlerts={stockAlerts}
            onToggleStockAlert={handleToggleStockAlert}
            onAddToCart={(p) => handleAddToCart(p, 1)}
            onSelectProduct={handleSelectProduct}
            onNavigate={handleNavigate}
          />
        )}

        {activeRoute === 'detalle' && selectedProduct && (
          <ProductCheckoutPage
            product={selectedProduct}
            allProducts={products}
            cart={cart}
            stockAlerts={stockAlerts}
            onToggleStockAlert={handleToggleStockAlert}
            onSelectProduct={handleSelectProduct}
            onUpdateCartQty={handleUpdateCartQty}
            onRemoveCartItem={handleRemoveCartItem}
            onAddToCart={handleAddToCart}
            onPlaceOrder={handlePlaceOrder}
            onNavigate={handleNavigate}
            onShowToast={showToast}
            account={account}
            onOpenAccount={handleOpenAccount}
            reviews={reviews}
            onAddReview={handleAddReview}
            activeCouponCode={activeCouponCode}
            onChangeCouponCode={setActiveCouponCode}
          />
        )}
      </main>

      <StoreFooter onNavigate={handleNavigate} onOpenSupport={handleOpenSupport} />

      <MiniCartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cart={cart}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onNavigate={(route, scrollToCheckout) => {
          handleNavigate(route);
          if (scrollToCheckout) {
            scrollToCheckoutPanel();
          }
        }}
      />

      <WishlistModal
        isOpen={isWishlistOpen}
        onClose={() => setIsWishlistOpen(false)}
        products={products}
        wishlist={wishlist}
        onToggleWishlist={handleToggleWishlist}
        onAddToCart={(p) => handleAddToCart(p, 1)}
        onSelectProduct={handleSelectProduct}
      />

      <AccountModal
        isOpen={isAccountOpen}
        onClose={() => setIsAccountOpen(false)}
        initialAuthTab={accountAuthMode}
        account={account}
        registeredUsers={registeredUsers}
        orders={userOrders}
        wishlistCount={wishlist.length}
        pushEnabled={currentUserPushEnabled}
        unreadPushCount={unreadPushCount}
        onTogglePushEnabled={handleToggleCurrentUserPush}
        onOpenNotifications={() => {
          setIsAccountOpen(false);
          setIsNotificationsOpen(true);
        }}
        onSaveAccount={handleSaveAccount}
        onLogin={handleLoginAccount}
        onRegister={handleRegisterAccount}
        onSignOut={handleSignOut}
        onOpenWishlist={() => setIsWishlistOpen(true)}
        onNavigate={handleNavigate}
        onShowToast={showToast}
      />

      <PushNotificationsModal
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
        account={account}
        notifications={userNotifications}
        orders={userOrders}
        products={products}
        stockAlerts={stockAlerts}
        pushEnabled={currentUserPushEnabled}
        onTogglePushEnabled={handleToggleCurrentUserPush}
        onToggleStockAlert={handleToggleStockAlert}
        onMarkAsRead={handleMarkNotificationRead}
        onMarkAllAsRead={handleMarkAllNotificationsRead}
        onClearNotifications={handleClearUserNotifications}
        onTestPush={handleTestPushNotification}
        onTestStockPush={handleTestStockPush}
        onOpenProductSku={(sku) => {
          const p = products.find((item) => item.sku === sku);
          if (p) handleSelectProduct(p);
        }}
        onOpenAuth={(mode) => handleOpenAccount(mode)}
        onShowToast={showToast}
      />

      <SupportWidget
        isOpen={isSupportOpen}
        initialTab={supportTab}
        onOpen={handleOpenSupport}
        onClose={() => setIsSupportOpen(false)}
        orders={orders}
        account={account}
        tickets={tickets}
        onCreateTicket={handleCreateTicket}
        onShowToast={showToast}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
