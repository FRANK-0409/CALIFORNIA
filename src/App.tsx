/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Component, ErrorInfo, lazy, ReactNode, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Analytics } from '@vercel/analytics/react';
import {
  initGoogleAnalytics,
  trackEcommerceEvent,
  trackPageView,
} from './utils/analytics';
import { ComplaintsBookModal } from './components/ComplaintsBookModal';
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
import { PRUNED_CATALOG_SKUS } from './data/prunedSkus';
import { INITIAL_REVIEWS } from './data/reviews';
import {
  DbOrderRow,
  DbProductRow,
  DbProfileRow,
  DbPushNotificationRow,
  DbReviewRow,
  DbSupportTicketRow,
  isSupabaseConfigured,
  mapDbNotifToNotif,
  mapDbOrderToOrder,
  mapDbProductToProduct,
  mapDbProfileToAccount,
  mapDbProfileToStoredUser,
  mapDbReviewToReview,
  mapDbTicketToTicket,
  mapProductToDbRow,
  supabase,
  translateSupabaseAuthError,
} from './lib/supabase';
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
import { SupportWidget, SupportTab } from './components/SupportWidget';
import { ToastContainer } from './components/ToastContainer';
import { HomePage } from './pages/HomePage';

const CatalogPage = lazy(() =>
  import('./pages/CatalogPage').then((m) => ({ default: m.CatalogPage }))
);
const ProductCheckoutPage = lazy(() =>
  import('./pages/ProductCheckoutPage').then((m) => ({ default: m.ProductCheckoutPage }))
);
const AdminDashboardPage = lazy(() =>
  import('./pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);
const MobileQrPayPage = lazy(() =>
  import('./pages/MobileQrPayPage').then((m) => ({ default: m.MobileQrPayPage }))
);

class RouteErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || 'Error al cargar la vista.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[RouteErrorBoundary]', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[60vh] flex flex-col items-center justify-center p-8 text-center space-y-4">
          <h2 className="text-[20px] font-extrabold text-[#0b041d] dark:text-white">
            No se pudo cargar esta sección
          </h2>
          <p className="text-[13px] text-[#49454d] dark:text-[#cec0e4] max-w-md">
            Verifica que el servidor esté activo y recarga la página para continuar.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-5 py-2.5 rounded-xl bg-[#6844c7] hover:bg-[#5028ad] text-white text-[13px] font-bold cursor-pointer"
          >
            Recargar página
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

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
  role: 'customer',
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

const REMOVED_DUPLICATE_SKUS = PRUNED_CATALOG_SKUS;

export default function App() {
  const [products, setProducts] = useState<Product[]>(() =>
    isSupabaseConfigured
      ? INITIAL_PRODUCTS.filter((p) => !REMOVED_DUPLICATE_SKUS.has(p.sku))
      : readStorage<Product[]>(STORAGE_KEYS.products, INITIAL_PRODUCTS).filter(
          (p) => !REMOVED_DUPLICATE_SKUS.has(p.sku)
        )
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
  const [registeredUsers, setRegisteredUsers] = useState<StoredUserAccount[]>(() => {
    if (isSupabaseConfigured) return [];
    const stored = readStorage<StoredUserAccount[]>(STORAGE_KEYS.users, []);
    return stored.map((u) => ({
      ...u,
      role: u.role || 'customer',
    }));
  });
  const [account, setAccount] = useState<UserAccount>(() => {
    if (isSupabaseConfigured) return GUEST_ACCOUNT;
    const stored = readStorage<UserAccount>(STORAGE_KEYS.account, GUEST_ACCOUNT);
    if (!stored.isSignedIn) return stored;
    return { ...stored, role: stored.role || 'customer' };
  });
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

  const [activeRoute, setActiveRoute] = useState<PageRoute>(() => {
    if (typeof window === 'undefined') return 'inicio';
    const path = window.location.pathname.toLowerCase();
    if (path.startsWith('/catalogo')) return 'catalogo';
    if (path.startsWith('/ofertas')) return 'ofertas';
    if (path.startsWith('/producto')) return 'detalle';
    if (path.startsWith('/admin')) return 'admin';
    return 'inicio';
  });
  const [selectedCategory, setSelectedCategory] = useState<CategoryKey | 'all'>(() => {
    if (typeof window === 'undefined') return 'all';
    const parts = window.location.pathname.toLowerCase().split('/').filter(Boolean);
    if (parts[0] === 'catalogo' && parts[1]) {
      const cat = parts[1] as CategoryKey;
      if (['mangas', 'novelas-ligeras', 'libros', 'comics', 'accesorios'].includes(cat)) {
        return cat;
      }
    }
    return 'all';
  });
  const [selectedProductSku, setSelectedProductSku] = useState<string>(() => {
    if (typeof window === 'undefined') return 'MNG-003';
    const parts = window.location.pathname.split('/').filter(Boolean);
    if (parts[0]?.toLowerCase() === 'producto' && parts[1]) {
      return decodeURIComponent(parts[1]);
    }
    return 'MNG-003';
  });
  const [recentlyViewedSkus, setRecentlyViewedSkus] = useState<string[]>(() =>
    readStorage<string[]>('california_recently_viewed_v1', [])
  );
  const [isComplaintsOpen, setIsComplaintsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isWishlistOpen, setIsWishlistOpen] = useState(false);
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [accountAuthMode, setAccountAuthMode] = useState<'login' | 'register'>('login');
  const [passwordRecoveryMode, setPasswordRecoveryMode] = useState(false);
  const [isSupportOpen, setIsSupportOpen] = useState(false);
  const [supportTab, setSupportTab] = useState<SupportTab>('chat');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const authUserIdRef = useRef<string | null>(null);
  const prefsHydratedRef = useRef<boolean>(false);
  const hydrationPromiseRef = useRef<{ userId: string; promise: Promise<UserAccount | null> } | null>(null);
  const cartRef = useRef<CartItem[]>(cart);
  const wishlistRef = useRef<string[]>(wishlist);
  const stockAlertsRef = useRef<string[]>(stockAlerts);
  cartRef.current = cart;
  wishlistRef.current = wishlist;
  stockAlertsRef.current = stockAlerts;

  const loadCatalogAndReviews = useCallback(async () => {
    const sb = supabase;
    if (!isSupabaseConfigured || !sb) return false;
    try {
      const loadedProducts: Product[] = [];
      let from = 0;
      const pageSize = 1000;
      while (true) {
        const { data, error } = await sb
          .from('products')
          .select('*')
          .order('sku')
          .range(from, from + pageSize - 1);
        if (error || !data || data.length === 0) break;
        loadedProducts.push(
          ...(data as DbProductRow[])
            .map(mapDbProductToProduct)
            .filter((p) => !REMOVED_DUPLICATE_SKUS.has(p.sku))
        );
        if (data.length < pageSize) break;
        from += pageSize;
      }
      if (loadedProducts.length > 0) {
        setProducts(loadedProducts);
      }

      const { data: revData } = await sb
        .from('reviews')
        .select('*')
        .order('created_at', { ascending: false });
      if (revData && revData.length > 0) {
        setReviews((revData as DbReviewRow[]).map(mapDbReviewToReview));
      }
      return true;
    } catch {
      return false;
    }
  }, []);

  const hydrateUserFromSupabase = useCallback(async (userId: string) => {
    if (!supabase) return null;
    if (hydrationPromiseRef.current?.userId === userId) {
      return hydrationPromiseRef.current.promise;
    }

    const runHydration = async (): Promise<UserAccount | null> => {
      if (!supabase) return null;
      const wasGuest = authUserIdRef.current === null;
      authUserIdRef.current = userId;
      prefsHydratedRef.current = false;

      const { data: profileRow } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      let resolvedAccount: UserAccount | null = null;
      if (profileRow) {
        resolvedAccount = mapDbProfileToAccount(profileRow as DbProfileRow);
        setAccount(resolvedAccount);
        setPushPrefs((prev) => ({
          ...prev,
          [resolvedAccount!.email.trim().toLowerCase()]: (profileRow as DbProfileRow).push_enabled,
        }));
      } else {
        const { data: authData } = await supabase.auth.getUser();
        const u = authData?.user;
        if (u && u.id === userId) {
          const email = u.email || '';
          const meta = (u.user_metadata || {}) as Record<string, string | undefined>;
          const fullName = meta.full_name || meta.name || email.split('@')[0] || 'Lector CALIFORNIA';
          const username =
            email.split('@')[0]?.replace(/[^a-zA-Z0-9_]/g, '').toLowerCase() || 'lector';
          resolvedAccount = {
            isSignedIn: true,
            role: 'customer',
            fullName,
            username,
            email,
            phone: '',
            documentNumber: '',
            department: 'Lima Metropolitana',
            district: '',
            address: '',
            avatarUrl: meta.avatar_url || meta.picture || '',
            roleLabel: 'Cliente',
          };
          setAccount(resolvedAccount);
          void supabase.from('profiles').upsert(
            {
              id: userId,
              email,
              full_name: fullName,
              username,
              avatar_url: resolvedAccount.avatarUrl || null,
              role: 'customer',
              role_label: 'Cliente',
            },
            { onConflict: 'id' }
          );
        }
      }

      const { data: prefsRow } = await supabase
        .from('user_preferences')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();
      const dbCart = prefsRow && Array.isArray(prefsRow.cart) ? (prefsRow.cart as CartItem[]) : [];
      const dbWishlist =
        prefsRow && Array.isArray(prefsRow.wishlist) ? (prefsRow.wishlist as string[]) : [];
      const dbAlerts =
        prefsRow && Array.isArray(prefsRow.stock_alerts) ? (prefsRow.stock_alerts as string[]) : [];

      if (wasGuest && (cartRef.current.length > 0 || wishlistRef.current.length > 0 || stockAlertsRef.current.length > 0)) {
        const mergedCart = [...dbCart];
        for (const guestItem of cartRef.current) {
          const existing = mergedCart.find((i) => i.sku === guestItem.sku);
          if (existing) existing.qty += guestItem.qty;
          else mergedCart.push(guestItem);
        }
        const mergedWishlist = Array.from(new Set([...dbWishlist, ...wishlistRef.current]));
        const mergedAlerts = Array.from(new Set([...dbAlerts, ...stockAlertsRef.current]));
        setCart(mergedCart);
        setWishlist(mergedWishlist);
        setStockAlerts(mergedAlerts);
      } else {
        setCart(dbCart);
        setWishlist(dbWishlist);
        setStockAlerts(dbAlerts);
      }
      prefsHydratedRef.current = true;

      const { data: orderRows } = await supabase
        .from('orders')
        .select('*')
        .order('created_at', { ascending: false });
      if (orderRows) {
        setOrders((orderRows as DbOrderRow[]).map(mapDbOrderToOrder));
      }

      const { data: notifRows } = await supabase
        .from('push_notifications')
        .select('*')
        .order('created_at', { ascending: false });
      if (notifRows) {
        setPushNotifications((notifRows as DbPushNotificationRow[]).map(mapDbNotifToNotif));
      }

      if (resolvedAccount?.role === 'admin') {
        const [{ data: allProfiles }, { data: allTickets }] = await Promise.all([
          supabase.from('profiles').select('*').order('created_at', { ascending: false }),
          supabase.from('support_tickets').select('*').order('created_at', { ascending: false }),
        ]);
        if (allProfiles) {
          setRegisteredUsers((allProfiles as DbProfileRow[]).map(mapDbProfileToStoredUser));
        }
        if (allTickets) {
          setTickets((allTickets as DbSupportTicketRow[]).map(mapDbTicketToTicket));
        }
      }

      return resolvedAccount;
    };

    const promise = runHydration().finally(() => {
      if (hydrationPromiseRef.current?.promise === promise) {
        hydrationPromiseRef.current = null;
      }
    });
    hydrationPromiseRef.current = { userId, promise };
    return promise;
  }, []);

  useEffect(() => {
    const sb = supabase;
    if (!isSupabaseConfigured || !sb) return;
    let active = true;

    void loadCatalogAndReviews();

    sb.auth.getSession().then(({ data }) => {
      if (!active) return;
      if (data.session?.user) {
        void hydrateUserFromSupabase(data.session.user.id);
      } else {
        authUserIdRef.current = null;
        setAccount(GUEST_ACCOUNT);
      }
    });

    const { data: authSub } = sb.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY') {
        if (session?.user) {
          void hydrateUserFromSupabase(session.user.id);
        }
        setPasswordRecoveryMode(true);
        setIsAccountOpen(true);
      } else if (event === 'SIGNED_OUT') {
        authUserIdRef.current = null;
        prefsHydratedRef.current = false;
        setPasswordRecoveryMode(false);
        setAccount(GUEST_ACCOUNT);
        setCart([]);
        setWishlist([]);
        setStockAlerts([]);
        setOrders([]);
        setPushNotifications([]);
        setActiveRoute((prev) => (prev === 'admin' ? 'inicio' : prev));
      } else if (!session?.user) {
        authUserIdRef.current = null;
        prefsHydratedRef.current = false;
        setAccount(GUEST_ACCOUNT);
      } else if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        if (authUserIdRef.current !== session.user.id) {
          void hydrateUserFromSupabase(session.user.id);
        }
      }
    });

    return () => {
      active = false;
      authSub.subscription.unsubscribe();
    };
  }, [hydrateUserFromSupabase, loadCatalogAndReviews]);

  useEffect(() => {
    const sb = supabase;
    if (!isSupabaseConfigured || !sb) return;
    const uid = authUserIdRef.current;
    if (!uid || !account.isSignedIn || !prefsHydratedRef.current) return;
    const timer = window.setTimeout(() => {
      void sb
        .from('user_preferences')
        .upsert(
          {
            user_id: uid,
            cart,
            wishlist,
            stock_alerts: stockAlerts,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id' }
        );
    }, 350);
    return () => window.clearTimeout(timer);
  }, [cart, wishlist, stockAlerts, account.isSignedIn]);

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
      if (isSupabaseConfigured) {
        window.localStorage.removeItem(STORAGE_KEYS.products);
        return;
      }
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

  const handleSaveAccount = async (nextAccount: UserAccount, toastMessage?: string) => {
    setAccount(nextAccount);
    if (isSupabaseConfigured && supabase && authUserIdRef.current) {
      await supabase
        .from('profiles')
        .update({
          full_name: nextAccount.fullName,
          username: nextAccount.username,
          phone: nextAccount.phone,
          document_number: nextAccount.documentNumber,
          department: nextAccount.department,
          district: nextAccount.district,
          address: nextAccount.address,
          avatar_url: nextAccount.avatarUrl,
        })
        .eq('id', authUserIdRef.current);
    }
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

  const handleLoginAccount = async (
    emailInput: string,
    passwordInput: string
  ): Promise<{ ok: boolean; error?: string; info?: string }> => {
    const normalizedEmail = emailInput.trim().toLowerCase();

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password: passwordInput,
      });
      if (error || !data.user) {
        return {
          ok: false,
          error: translateSupabaseAuthError(
            error?.message || 'No se pudo iniciar sesión.',
            error?.code
          ),
        };
      }
      const hydrated = await hydrateUserFromSupabase(data.user.id);
      const resolvedRole = hydrated?.role || 'customer';
      if (resolvedRole === 'admin') {
        setActiveRoute('admin');
        showToast(
          `Bienvenido, ${hydrated?.fullName || 'Administrador'}`,
          'Acceso total habilitado en el Portal Administrador.'
        );
      } else {
        showToast(
          `Bienvenido de nuevo, ${hydrated?.fullName || normalizedEmail}`,
          `@${hydrated?.username || 'lector'} · ${hydrated?.roleLabel || 'Cliente'}`
        );
      }
      return { ok: true };
    }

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
    const resolvedRole = publicUser.role || 'customer';
    const savedCart = readStorage<CartItem[]>(getUserCartKey(normalizedEmail), []);
    const savedWishlist = readStorage<string[]>(getUserWishlistKey(normalizedEmail), []);
    const savedAlerts = readStorage<string[]>(getUserStockAlertsKey(normalizedEmail), []);
    const mergedFallbackCart = [...savedCart];
    for (const guestItem of cartRef.current) {
      const existing = mergedFallbackCart.find((i) => i.sku === guestItem.sku);
      if (existing) existing.qty += guestItem.qty;
      else mergedFallbackCart.push(guestItem);
    }
    setCart(mergedFallbackCart);
    setWishlist(Array.from(new Set([...savedWishlist, ...wishlistRef.current])));
    setStockAlerts(Array.from(new Set([...savedAlerts, ...stockAlertsRef.current])));
    setAccount({ ...publicUser, role: resolvedRole, isSignedIn: true });
    if (resolvedRole === 'admin') {
      setActiveRoute('admin');
      showToast(
        `Bienvenido, ${publicUser.fullName}`,
        'Acceso total habilitado en el Portal Administrador.'
      );
    } else {
      showToast(
        `Bienvenido de nuevo, ${publicUser.fullName}`,
        `@${publicUser.username} · ${publicUser.roleLabel}`
      );
    }
    return { ok: true };
  };

  const handleRegisterAccount = async (
    newUser: StoredUserAccount
  ): Promise<{ ok: boolean; error?: string; info?: string }> => {
    const normalizedEmail = newUser.email.trim().toLowerCase();

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signUp({
        email: normalizedEmail,
        password: newUser.password,
        options: {
          data: {
            full_name: newUser.fullName,
            username: newUser.username,
            phone: newUser.phone,
            document_number: newUser.documentNumber,
            department: newUser.department,
            district: newUser.district,
            address: newUser.address,
            avatar_url: newUser.avatarUrl,
          },
        },
      });
      if (error) {
        return {
          ok: false,
          error: translateSupabaseAuthError(error.message, error.code),
        };
      }
      if (data.user && !data.session) {
        return {
          ok: true,
          info: '¡Cuenta creada! Revisa tu correo electrónico para confirmar tu cuenta y luego inicia sesión.',
        };
      }
      if (data.user && data.session) {
        await hydrateUserFromSupabase(data.user.id);
        showToast(`¡Cuenta creada con éxito!`, `Bienvenido, ${newUser.fullName}`);
        return { ok: true };
      }
      return { ok: false, error: 'No se pudo completar el registro.' };
    }

    const exists = registeredUsers.some(
      (u) => u.email.toLowerCase() === normalizedEmail
    );
    if (exists) {
      return {
        ok: false,
        error: 'Este correo ya está registrado. Inicia sesión con tu contraseña.',
      };
    }
    const customerRecord: StoredUserAccount = {
      ...newUser,
      role: 'customer',
    };
    setRegisteredUsers((prev) => [customerRecord, ...prev]);
    const { password: _pwd, ...publicUser } = customerRecord;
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
    setAccount({ ...publicUser, role: 'customer', isSignedIn: true });
    showToast(`¡Cuenta creada con éxito!`, `Bienvenido, ${publicUser.fullName}`);
    return { ok: true };
  };

  const handleResetPassword = async (
    emailInput: string
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!isSupabaseConfigured || !supabase) {
      return {
        ok: false,
        error: 'La recuperación de contraseña requiere estar conectado a Supabase Auth.',
      };
    }
    const { error } = await supabase.auth.resetPasswordForEmail(emailInput.trim(), {
      redirectTo: window.location.origin,
    });
    if (error) {
      return { ok: false, error: translateSupabaseAuthError(error.message, error.code) };
    }
    showToast('Correo de recuperación enviado', `Revisa la bandeja de ${emailInput.trim()}`);
    return { ok: true };
  };

  const handleUpdatePassword = async (
    newPassword: string
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!isSupabaseConfigured || !supabase) {
      return {
        ok: false,
        error: 'Actualizar contraseña requiere estar conectado a Supabase Auth.',
      };
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      return { ok: false, error: translateSupabaseAuthError(error.message, error.code) };
    }
    setPasswordRecoveryMode(false);
    showToast('Contraseña actualizada', 'Tu nueva clave ya está activa.');
    return { ok: true };
  };

  const handleGoogleSignIn = async (): Promise<{ ok: boolean; error?: string }> => {
    if (!isSupabaseConfigured || !supabase) {
      return {
        ok: false,
        error: 'El acceso con Google requiere estar conectado a Supabase Auth.',
      };
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
    if (error) {
      return { ok: false, error: translateSupabaseAuthError(error.message, error.code) };
    }
    return { ok: true };
  };

  const handleSignOut = async () => {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    }
    authUserIdRef.current = null;
    prefsHydratedRef.current = false;
    setAccount(GUEST_ACCOUNT);
    setCart([]);
    setWishlist([]);
    setStockAlerts([]);
    setActiveRoute((prev) => (prev === 'admin' ? 'inicio' : prev));
    showToast('Sesión cerrada', 'Puedes seguir explorando la tienda o iniciar sesión nuevamente.', 'info');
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
    if (!requireAuth('publicar una reseña')) return;
    const hasPurchasedSku = orders.some((o) =>
      o.items.some((item) => item.sku === input.sku)
    );
    const newRev: ProductReview = {
      id: `rev-${Date.now()}`,
      sku: input.sku,
      authorName: input.authorName,
      authorAvatar: account.isSignedIn ? account.avatarUrl : undefined,
      rating: input.rating,
      comment: input.comment,
      dateLabel: 'Hace un momento',
      verifiedPurchase: hasPurchasedSku,
    };
    setReviews((prev) => [newRev, ...prev]);
    if (isSupabaseConfigured && supabase) {
      void supabase.from('reviews').insert({
        id: newRev.id,
        sku: newRev.sku,
        user_id: authUserIdRef.current,
        author_name: newRev.authorName,
        author_avatar: newRev.authorAvatar ?? null,
        rating: newRev.rating,
        comment: newRev.comment,
        date_label: newRev.dateLabel,
        verified_purchase: newRev.verifiedPurchase,
      });
    }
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
      id: `ATN-2026-${String(101 + tickets.length)}`,
      createdAt: 'Hace unos segundos',
      status: 'Recibido',
    };
    setTickets((prev) => [created, ...prev]);
    if (isSupabaseConfigured && supabase) {
      void supabase.from('support_tickets').insert({
        id: created.id,
        user_id: authUserIdRef.current,
        name: created.name,
        email: created.email,
        topic: created.topic,
        message: created.message,
        created_at_label: created.createdAt,
        status: created.status,
      });
    }
    return created;
  };

  const isAdmin = account.isSignedIn && account.role === 'admin';

  const handleDeleteReview = (reviewId: string) => {
    setReviews((prev) => prev.filter((r) => r.id !== reviewId));
    if (isSupabaseConfigured && supabase) {
      void supabase.from('reviews').delete().eq('id', reviewId);
    }
    showToast('Reseña eliminada', 'Moderación aplicada al catálogo.', 'info');
  };

  const handleUpdateTicketStatus = (
    ticketId: string,
    status: SupportTicket['status']
  ) => {
    setTickets((prev) =>
      prev.map((t) => (t.id === ticketId ? { ...t, status } : t))
    );
    if (isSupabaseConfigured && supabase) {
      void supabase.from('support_tickets').update({ status }).eq('id', ticketId);
    }
    showToast('Ticket actualizado', `#${ticketId} → ${status}`);
  };

  useEffect(() => {
    initGoogleAnalytics();
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        'california_recently_viewed_v1',
        JSON.stringify(recentlyViewedSkus)
      );
    } catch {
      // ignore quota error
    }
  }, [recentlyViewedSkus]);

  useEffect(() => {
    const onPopState = () => {
      const parts = window.location.pathname.split('/').filter(Boolean);
      const head = (parts[0] || '').toLowerCase();
      if (head === 'catalogo') {
        setActiveRoute('catalogo');
        const cat = (parts[1] || 'all').toLowerCase() as CategoryKey | 'all';
        setSelectedCategory(
          ['mangas', 'novelas-ligeras', 'libros', 'comics', 'accesorios'].includes(cat)
            ? cat
            : 'all'
        );
      } else if (head === 'ofertas') {
        setActiveRoute('ofertas');
      } else if (head === 'producto' && parts[1]) {
        setSelectedProductSku(decodeURIComponent(parts[1]));
        setActiveRoute('detalle');
      } else if (head === 'admin') {
        setActiveRoute('admin');
      } else {
        setActiveRoute('inicio');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    trackPageView(window.location.pathname || '/');
  }, [activeRoute, selectedCategory, selectedProductSku]);

  const pushRouteUrl = (
    route: PageRoute,
    category?: CategoryKey | 'all',
    sku?: string
  ) => {
    if (typeof window === 'undefined') return;
    let nextPath = '/';
    if (route === 'catalogo') {
      const cat = category ?? selectedCategory;
      nextPath = cat && cat !== 'all' ? `/catalogo/${cat}` : '/catalogo';
    } else if (route === 'ofertas') {
      nextPath = '/ofertas';
    } else if (route === 'detalle') {
      const targetSku = sku || selectedProductSku;
      nextPath = targetSku ? `/producto/${encodeURIComponent(targetSku)}` : '/producto';
    } else if (route === 'admin') {
      nextPath = '/admin';
    }
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
  };

  const handleNavigate = (route: PageRoute, category?: CategoryKey | 'all') => {
    if (route === 'admin' && !isAdmin) {
      showToast(
        'Acceso exclusivo de Administrador',
        'Inicia sesión con una cuenta de administrador para ingresar al panel.',
        'warning'
      );
      handleOpenAccount('login');
      return;
    }
    setActiveRoute(route);
    if (category !== undefined) {
      setSelectedCategory(category);
    }
    pushRouteUrl(route, category);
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
    setRecentlyViewedSkus((prev) =>
      [product.sku, ...prev.filter((s) => s !== product.sku)].slice(0, 6)
    );
    pushRouteUrl('detalle', undefined, product.sku);
    trackEcommerceEvent('view_item', {
      item_id: product.sku,
      item_name: product.title,
      price: product.price,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const requireAuth = (actionLabel: string): boolean => {
    if (account.isSignedIn) return true;
    showToast(
      'Inicia sesión o crea tu cuenta',
      `Para ${actionLabel}, primero debes iniciar sesión o registrarte.`,
      'info'
    );
    handleOpenAccount('register');
    return false;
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
    const currentQty = cart.find((item) => item.sku === product.sku)?.qty || 0;
    const allowedAdd = Math.min(qty, Math.max(0, product.stock - currentQty));
    if (allowedAdd <= 0) {
      showToast(
        'Stock máximo alcanzado',
        `Solo quedan ${product.stock} unidades disponibles de ${product.shortTitle}.`,
        'warning'
      );
      return;
    }
    setCart((prev) => {
      const existing = prev.find((item) => item.sku === product.sku);
      if (existing) {
        return prev.map((item) =>
          item.sku === product.sku
            ? { ...item, qty: Math.min(product.stock, item.qty + allowedAdd) }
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
          qty: allowedAdd,
          image: product.image,
        },
      ];
    });
    trackEcommerceEvent('add_to_cart', {
      item_id: product.sku,
      item_name: product.title,
      price: product.price,
      quantity: allowedAdd,
    });
    showToast(
      'Agregado a tu bolsa',
      `${allowedAdd}x ${product.shortTitle} · S/ ${(product.price * allowedAdd).toFixed(2)}`
    );
  };

  const handleBuyNow = (product: Product) => {
    handleAddToCart(product, 1);
    setSelectedProductSku(product.sku);
    setActiveRoute('detalle');
    pushRouteUrl('detalle', undefined, product.sku);
    scrollToCheckoutPanel();
  };

  const handleUpdateCartQty = (sku: string, delta: number) => {
    const prod = products.find((p) => p.sku === sku);
    const maxStock = prod ? prod.stock : 99;
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.sku !== sku) return item;
          const nextQty = item.qty + delta;
          if (delta > 0 && nextQty > maxStock) {
            showToast(
              'Tope de stock disponible',
              `Solo hay ${maxStock} unidades en almacén.`,
              'warning'
            );
            return { ...item, qty: maxStock };
          }
          return { ...item, qty: nextQty };
        })
        .filter((item) => item.qty > 0)
    );
  };

  const handleUpdateOrderTracking = (
    orderId: string,
    courierName: string,
    trackingCode: string
  ) => {
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId ? { ...o, courierName, trackingCode } : o
      )
    );
    showToast(
      'Rastreo actualizado',
      `#${orderId} · ${courierName}: ${trackingCode}`
    );
  };

  const handleRemoveCartItem = (sku: string) => {
    setCart((prev) => prev.filter((item) => item.sku !== sku));
    showToast('Producto retirado del carrito', undefined, 'info');
  };

  const handlePlaceOrder = async (orderInput: {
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
    paymentMethod: 'Yape / Plin QR' | 'Demo Yape' | 'Contra entrega' | 'Tarjeta VISA';
    deliveryMode: 'delivery' | 'retiro';
    pickupStore?: string;
    couponCode?: string;
  }): Promise<Order> => {
    const orderId = `CAL-2026-${String(Date.now()).slice(-5)}`;
    const itemsSummary = cart.map((i) => `${i.qty}x ${i.title}`).join(' + ');

    let newOrder: Order = {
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
      createdAt: Date.now(),
      status: 'pendiente',
    };

    if (isSupabaseConfigured && supabase && authUserIdRef.current) {
      const rpcBaseParams = {
        p_order_id: orderId,
        p_customer_name: orderInput.customerName,
        p_document_type: orderInput.documentType,
        p_document_number: orderInput.documentNumber,
        p_business_name: orderInput.businessName ?? null,
        p_email: orderInput.email,
        p_phone: orderInput.phone,
        p_department: orderInput.department,
        p_district: orderInput.district,
        p_address: orderInput.address,
        p_items_summary: itemsSummary,
        p_items: cart,
        p_subtotal: orderInput.subtotal,
        p_shipping: orderInput.shipping,
        p_discount: orderInput.discount,
        p_total: orderInput.total,
        p_payment_method: orderInput.paymentMethod,
        p_delivery_mode: orderInput.deliveryMode,
        p_pickup_store: orderInput.pickupStore ?? null,
      };
      let { data, error } = await supabase.rpc('place_order_atomic', {
        ...rpcBaseParams,
        p_coupon_code: orderInput.couponCode || '',
      });
      if (error && (error.code === 'PGRST202' || error.message?.includes('p_coupon_code'))) {
        const retry = await supabase.rpc('place_order_atomic', rpcBaseParams);
        data = retry.data;
        error = retry.error;
      }
      if (error) {
        throw new Error(error.message);
      }
      if (data) {
        newOrder = mapDbOrderToOrder(data as DbOrderRow);
      }
    }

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
      if (isSupabaseConfigured && supabase && authUserIdRef.current) {
        void supabase.from('push_notifications').insert({
          id: payNotif.id,
          order_id: payNotif.orderId ?? null,
          recipient_user_id: authUserIdRef.current,
          recipient_email: payNotif.recipientEmail,
          status: payNotif.status,
          title: payNotif.title,
          body: payNotif.body,
          created_at_label: payNotif.createdAt,
          read: false,
        });
      }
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
    if (isSupabaseConfigured && supabase) {
      void supabase
        .from('products')
        .update({ stock: newStock, updated_at: new Date().toISOString() })
        .eq('sku', sku);
    }
    showToast('Stock actualizado', `${sku} ahora tiene ${newStock} unidades.`);
    if (existing) {
      dispatchStockArrivalAlerts({ ...existing, stock: newStock }, prevStock, newStock);
    }
  };

  const handleCreateProduct = (newProduct: Product) => {
    setProducts((prev) => [newProduct, ...prev]);
    if (isSupabaseConfigured && supabase) {
      void supabase.from('products').insert(mapProductToDbRow(newProduct));
    }
    showToast('Producto publicado', `${newProduct.sku} · ${newProduct.title}`);
  };

  const handleUpdateProduct = (updatedProduct: Product) => {
    const existing = products.find((p) => p.sku === updatedProduct.sku);
    const prevStock = existing ? existing.stock : 0;
    setProducts((prev) =>
      prev.map((p) => (p.sku === updatedProduct.sku ? updatedProduct : p))
    );
    if (isSupabaseConfigured && supabase) {
      void supabase
        .from('products')
        .update({
          ...mapProductToDbRow(updatedProduct),
          updated_at: new Date().toISOString(),
        })
        .eq('sku', updatedProduct.sku);
    }
    showToast('Producto actualizado', `${updatedProduct.sku} guardado correctamente.`);
    if (existing) {
      dispatchStockArrivalAlerts(updatedProduct, prevStock, updatedProduct.stock);
    }
  };

  const handleDeleteProduct = (sku: string) => {
    setProducts((prev) => prev.filter((p) => p.sku !== sku));
    if (isSupabaseConfigured && supabase) {
      void supabase.from('products').delete().eq('sku', sku);
    }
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
    if (isSupabaseConfigured && supabase) {
      void supabase.from('push_notifications').insert({
        id: newNotif.id,
        order_id: newNotif.orderId ?? null,
        recipient_email: newNotif.recipientEmail,
        status: newNotif.status,
        title: newNotif.title,
        body: newNotif.body,
        created_at_label: newNotif.createdAt,
        read: false,
      });
    }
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
    if (isSupabaseConfigured && supabase) {
      void supabase.from('orders').update({ status }).eq('id', orderId);
    }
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
    if (isSupabaseConfigured && supabase && authUserIdRef.current) {
      void supabase
        .from('profiles')
        .update({ push_enabled: enabled })
        .eq('id', authUserIdRef.current);
    }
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
    if (isSupabaseConfigured && supabase) {
      void supabase.from('push_notifications').update({ read: true }).eq('id', id);
    }
  };

  const handleMarkAllNotificationsRead = () => {
    if (!account.isSignedIn) return;
    const normalized = account.email.trim().toLowerCase();
    setPushNotifications((prev) =>
      prev.map((n) =>
        n.recipientEmail.toLowerCase() === normalized ? { ...n, read: true } : n
      )
    );
    if (isSupabaseConfigured && supabase) {
      void supabase
        .from('push_notifications')
        .update({ read: true })
        .ilike('recipient_email', normalized);
    }
  };

  const handleClearUserNotifications = () => {
    if (!account.isSignedIn) return;
    const normalized = account.email.trim().toLowerCase();
    setPushNotifications((prev) =>
      prev.filter((n) => n.recipientEmail.toLowerCase() !== normalized)
    );
    if (isSupabaseConfigured && supabase) {
      void supabase
        .from('push_notifications')
        .delete()
        .ilike('recipient_email', normalized);
    }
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

  const routeFallback = (
    <div className="min-h-[60vh] flex items-center justify-center p-12">
      <div className="flex items-center gap-3 text-[14px] font-bold text-[#6844c7] dark:text-[#c4b0ff]">
        <span className="w-5 h-5 rounded-full border-2 border-[#6844c7] border-t-transparent animate-spin" />
        <span>Cargando módulo CALIFORNIA...</span>
      </div>
    </div>
  );

  const mobileQrSessionId = useMemo(() => {
    if (typeof window === 'undefined') return null;
    const match = window.location.pathname.match(/^\/pago-movil\/([a-zA-Z0-9_-]+)/i);
    return match ? decodeURIComponent(match[1]) : null;
  }, []);

  if (mobileQrSessionId) {
    return (
      <RouteErrorBoundary>
        <Suspense fallback={routeFallback}>
          <MobileQrPayPage sessionId={mobileQrSessionId} />
        </Suspense>
      </RouteErrorBoundary>
    );
  }

  if (activeRoute === 'admin' && isAdmin) {
    return (
      <>
        <RouteErrorBoundary>
          <Suspense fallback={routeFallback}>
            <AdminDashboardPage
              products={products}
              orders={orders}
              registeredUsers={registeredUsers}
              registeredEmails={registeredEmails}
              reviews={reviews}
              tickets={tickets}
              onUpdateStock={handleUpdateStock}
              onCreateProduct={handleCreateProduct}
              onUpdateProduct={handleUpdateProduct}
              onDeleteProduct={handleDeleteProduct}
              onUpdateOrderStatus={handleUpdateOrderStatus}
              onUpdateOrderTracking={handleUpdateOrderTracking}
              onDeleteReview={handleDeleteReview}
              onUpdateTicketStatus={handleUpdateTicketStatus}
              onNavigate={handleNavigate}
              onSyncDatabase={async () => {
                const ok = await loadCatalogAndReviews();
                if (authUserIdRef.current) {
                  await hydrateUserFromSupabase(authUserIdRef.current);
                }
                return ok;
              }}
              onShowToast={showToast}
              theme={theme}
              onToggleTheme={handleToggleTheme}
              account={account}
              onOpenAccount={() => handleOpenAccount('login')}
            />
          </Suspense>
        </RouteErrorBoundary>
        <AccountModal
          isOpen={isAccountOpen}
          onClose={() => {
            setIsAccountOpen(false);
            setPasswordRecoveryMode(false);
          }}
          initialAuthTab={accountAuthMode}
          passwordRecoveryMode={passwordRecoveryMode}
          onCancelRecovery={() => setPasswordRecoveryMode(false)}
          account={account}
          registeredUsers={registeredUsers}
          orders={userOrders}
          products={products}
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
          onResetPassword={handleResetPassword}
          onUpdatePassword={handleUpdatePassword}
          onGoogleSignIn={handleGoogleSignIn}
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
        products={products}
        onSelectProduct={handleSelectProduct}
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
            recentlyViewed={recentlyViewedSkus
              .map((sku) => products.find((p) => p.sku === sku))
              .filter((p): p is Product => Boolean(p))}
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
          <RouteErrorBoundary>
            <Suspense fallback={routeFallback}>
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
            </Suspense>
          </RouteErrorBoundary>
        )}

        {activeRoute === 'detalle' && selectedProduct && (
          <RouteErrorBoundary>
            <Suspense fallback={routeFallback}>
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
            </Suspense>
          </RouteErrorBoundary>
        )}
      </main>

      <StoreFooter
        onNavigate={handleNavigate}
        onOpenSupport={handleOpenSupport}
        onOpenComplaintsBook={() => setIsComplaintsOpen(true)}
      />

      <MiniCartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cart={cart}
        products={products}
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
        stockAlerts={stockAlerts}
        onToggleStockAlert={handleToggleStockAlert}
        onToggleWishlist={handleToggleWishlist}
        onAddToCart={(p) => handleAddToCart(p, 1)}
        onSelectProduct={handleSelectProduct}
      />

      <AccountModal
        isOpen={isAccountOpen}
        onClose={() => {
          setIsAccountOpen(false);
          setPasswordRecoveryMode(false);
        }}
        initialAuthTab={accountAuthMode}
        passwordRecoveryMode={passwordRecoveryMode}
        onCancelRecovery={() => setPasswordRecoveryMode(false)}
        account={account}
        registeredUsers={registeredUsers}
        orders={userOrders}
        products={products}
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
        onResetPassword={handleResetPassword}
        onUpdatePassword={handleUpdatePassword}
        onGoogleSignIn={handleGoogleSignIn}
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

      <ComplaintsBookModal
        isOpen={isComplaintsOpen}
        onClose={() => setIsComplaintsOpen(false)}
        account={account}
        orders={userOrders}
        onCreateTicket={handleCreateTicket}
        onShowToast={showToast}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      <Analytics />
    </div>
  );
}
