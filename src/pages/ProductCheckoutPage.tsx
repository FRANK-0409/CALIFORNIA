import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronRight,
  ZoomIn,
  BadgeCheck,
  BookOpen,
  PackageCheck,
  Star,
  Smartphone,
  Banknote,
  Minus,
  Plus,
  ShoppingCart,
  Zap,
  Clock,
  ShoppingBag,
  Truck,
  Trash2,
  Tag,
  QrCode,
  ShieldCheck,
  CheckCircle2,
  X,
  ArrowLeft,
  ArrowRight,
  MapPin,
  Store,
  CreditCard,
  Lock,
  Loader2,
  FileDown,
  FileText,
  Receipt,
  MessageSquare,
  Send,
  Sparkles,
  Maximize2,
  RefreshCw,
  Copy,
  Bell,
  BellRing,
  Layers,
  Search,
} from 'lucide-react';
import { CartItem, CategoryKey, Order, PageRoute, Product, ProductReview, UserAccount } from '../types';
import { CoverImage, AvatarImage } from '../components/BrandLogo';
import {
  downloadDigitalEditionPdf,
  downloadOrderReceiptPdf,
} from '../utils/pdfReceipt';
import {
  PROMO_COUPONS,
  evaluateCoupon,
  getRecommendedForProduct,
} from '../utils/recommendations';
import { getSeriesForProduct } from '../utils/seriesGrouping';
import {
  generatePaymentQrDataUrl,
  generatePaymentUrlQrDataUrl,
  WalletBrand,
} from '../utils/qrGenerator';
import { CommunityReviewsSummary } from '../components/CommunityReviewsSummary';
import {
  getBrowserPushPermission,
  requestBrowserPushPermission,
} from '../utils/pushNotifications';

interface ProductCheckoutPageProps {
  product: Product;
  allProducts: Product[];
  cart: CartItem[];
  stockAlerts?: string[];
  onToggleStockAlert?: (product: Product) => void;
  onSelectProduct: (product: Product) => void;
  onUpdateCartQty: (sku: string, delta: number) => void;
  onRemoveCartItem: (sku: string) => void;
  onAddToCart: (product: Product, qty?: number) => void;
  onPlaceOrder: (orderInput: {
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
  }) => Order | Promise<Order>;
  onNavigate: (route: PageRoute, category?: CategoryKey | 'all') => void;
  onShowToast: (title: string, subtitle?: string, variant?: 'success' | 'info' | 'warning', isPush?: boolean) => void;
  account: UserAccount;
  onOpenAccount: (mode?: 'login' | 'register') => void;
  reviews: ProductReview[];
  onAddReview: (review: { sku: string; authorName: string; rating: number; comment: string }) => void;
  activeCouponCode: string;
  onChangeCouponCode: (code: string) => void;
}

const SHIPPING_REGIONS = [
  { id: 'lima', label: 'Lima Metropolitana (Express 24h)', rate: 10, dept: 'Lima Metropolitana' },
  { id: 'callao', label: 'Callao (Express 24h)', rate: 10, dept: 'Callao' },
  { id: 'arequipa', label: 'Arequipa (Olva Courier 48h)', rate: 18, dept: 'Arequipa' },
  { id: 'cusco', label: 'Cusco (Olva Courier 72h)', rate: 18, dept: 'Cusco' },
  { id: 'trujillo', label: 'La Libertad — Trujillo (48h)', rate: 18, dept: 'La Libertad (Trujillo)' },
];

const PICKUP_STORES = [
  { id: 'miraflores', name: 'Tienda Miraflores — Av. Larco 840', hours: 'Hoy en 2 horas (10:00 – 21:00)' },
  { id: 'sanborja', name: 'Tienda San Borja — Av. Aviación 2650', hours: 'Hoy en 2 horas (10:00 – 20:30)' },
  { id: 'surco', name: 'Tienda Surco — Av. Caminos del Inca 490', hours: 'Lunes a Sábado (10:00 – 20:30)' },
];

export const ProductCheckoutPage: React.FC<ProductCheckoutPageProps> = ({
  product,
  allProducts,
  cart,
  stockAlerts = [],
  onToggleStockAlert,
  onSelectProduct,
  onUpdateCartQty,
  onRemoveCartItem,
  onAddToCart,
  onPlaceOrder,
  onNavigate,
  onShowToast,
  account,
  onOpenAccount,
  reviews,
  onAddReview,
  activeCouponCode,
  onChangeCouponCode,
}) => {
  const [selectedThumbIdx, setSelectedThumbIdx] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [detailQty, setDetailQty] = useState(1);
  const [volumeSearch, setVolumeSearch] = useState('');

  const seriesGroup = useMemo(
    () => getSeriesForProduct(product, allProducts),
    [product, allProducts]
  );

  const visibleSeriesVolumes = useMemo(() => {
    const q = volumeSearch.trim().toLowerCase();
    if (!q) return seriesGroup.volumes;
    return seriesGroup.volumes.filter(
      (v) =>
        v.volumeLabel.toLowerCase().includes(q) ||
        v.product.title.toLowerCase().includes(q) ||
        v.product.sku.toLowerCase().includes(q)
    );
  }, [seriesGroup.volumes, volumeSearch]);

  // Checkout Wizard Step & Delivery / Digital PDF Mode
  const [checkoutStep, setCheckoutStep] = useState<1 | 2 | 3>(1);
  const [fulfillmentMode, setFulfillmentMode] = useState<'delivery' | 'retiro' | 'digital'>('delivery');
  const deliveryMode: 'delivery' | 'retiro' = fulfillmentMode === 'delivery' ? 'delivery' : 'retiro';
  const [pickupStoreId, setPickupStoreId] = useState(PICKUP_STORES[0].id);

  // Checkout state (synced with active account)
  const [documentType, setDocumentType] = useState<'boleta' | 'factura'>('boleta');
  const [customerName, setCustomerName] = useState(account.isSignedIn ? account.fullName : '');
  const [documentNumber, setDocumentNumber] = useState(account.isSignedIn ? account.documentNumber : '');
  const [businessName, setBusinessName] = useState('');
  const [phone, setPhone] = useState(account.isSignedIn ? account.phone : '');
  const [email, setEmail] = useState(account.isSignedIn ? account.email : '');
  const [regionId, setRegionId] = useState(() => {
    const found = SHIPPING_REGIONS.find((r) => r.dept === account.department);
    return found ? found.id : 'lima';
  });
  const [district, setDistrict] = useState(account.isSignedIn ? account.district : '');
  const [address, setAddress] = useState(account.isSignedIn ? account.address : '');

  // Payment Gateway state
  const [paymentMethod, setPaymentMethod] = useState<'Tarjeta VISA' | 'Yape / Plin QR' | 'Contra entrega'>('Yape / Plin QR');
  const [cardNumber, setCardNumber] = useState('');
  const [cardHolder, setCardHolder] = useState(account.isSignedIn && account.fullName ? account.fullName.toUpperCase() : '');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [installments, setInstallments] = useState('1');
  const [yapeCode, setYapeCode] = useState('');
  const [walletBrand, setWalletBrand] = useState<WalletBrand>('Yape');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrZoomOpen, setQrZoomOpen] = useState(false);
  const [qrRefCode, setQrRefCode] = useState(() =>
    `CAL-${Math.floor(1000 + Math.random() * 9000)}`
  );
  const [qrSecondsLeft, setQrSecondsLeft] = useState(600);
  const [qrSessionId, setQrSessionId] = useState('');
  const [qrPayUrl, setQrPayUrl] = useState('');
  const [qrSessionStatus, setQrSessionStatus] = useState<'idle' | 'pending' | 'paid' | 'expired'>(
    'idle'
  );
  const [qrLanOrigin, setQrLanOrigin] = useState<string | null>(null);
  const autoSubmittedSessionRef = useRef<string>('');

  const [couponCode, setCouponCode] = useState(activeCouponCode || 'BIENVENIDA');
  const [couponApplied, setCouponApplied] = useState(Boolean(activeCouponCode));
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  // Reviews / Comments form state
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewAuthor, setReviewAuthor] = useState(account.isSignedIn ? account.fullName : '');
  const [reviewText, setReviewText] = useState('');

  useEffect(() => {
    if (activeCouponCode) {
      setCouponCode(activeCouponCode);
      setCouponApplied(true);
    }
  }, [activeCouponCode]);

  useEffect(() => {
    if (account.isSignedIn) {
      setCustomerName(account.fullName);
      setDocumentNumber(account.documentNumber);
      setPhone(account.phone);
      setEmail(account.email);
      setDistrict(account.district);
      setAddress(account.address);
      setCardHolder(account.fullName ? account.fullName.toUpperCase() : '');
      setReviewAuthor(account.fullName);
      const found = SHIPPING_REGIONS.find((r) => r.dept === account.department);
      if (found) setRegionId(found.id);
    } else {
      setCustomerName('');
      setDocumentNumber('');
      setPhone('');
      setEmail('');
      setDistrict('');
      setAddress('');
      setCardHolder('');
      setReviewAuthor('');
    }
  }, [account]);

  useEffect(() => {
    setSelectedThumbIdx(0);
    setDetailQty(1);
  }, [product.sku]);

  const galleryItems = useMemo(() => {
    const labels = ['Portada', 'Lomo', 'Dorso', 'Interior'];
    if (product.gallery && product.gallery.length >= 2) {
      return product.gallery.slice(0, 4).map((src, idx) => ({
        label: labels[idx] || `Vista ${idx + 1}`,
        src,
      }));
    }
    return [{ label: 'Portada', src: product.image }];
  }, [product]);

  const activeImage = galleryItems[selectedThumbIdx]?.src || product.image;

  const demoProducts = useMemo(() => {
    const preferredSkus = ['MNG-003', 'LIB-002', 'COM-002', 'LNV-001', 'ACC-ANM-PL01'];
    const found = preferredSkus
      .map((s) => allProducts.find((p) => p.sku === s))
      .filter((p): p is Product => Boolean(p));
    if (!found.some((p) => p.sku === product.sku)) {
      return [product, ...found];
    }
    return found;
  }, [allProducts, product]);

  const subtotal = useMemo(
    () => cart.reduce((acc, item) => acc + item.price * item.qty, 0),
    [cart]
  );
  const cartHasAccessories = useMemo(
    () =>
      cart.some((item) => {
        const matched = allProducts.find((p) => p.sku === item.sku);
        return matched?.category === 'accesorios' || item.sku.startsWith('ACC-');
      }),
    [cart, allProducts]
  );
  const totalCartUnits = useMemo(
    () => cart.reduce((acc, item) => acc + item.qty, 0),
    [cart]
  );
  const selectedRegion = SHIPPING_REGIONS.find((r) => r.id === regionId) || SHIPPING_REGIONS[0];
  const selectedStore = PICKUP_STORES.find((s) => s.id === pickupStoreId) || PICKUP_STORES[0];
  const freeShippingThreshold = 150;
  const freeShippingRemaining = Math.max(0, freeShippingThreshold - subtotal);
  const freeShippingProgress = Math.min(100, (subtotal / freeShippingThreshold) * 100);
  const shippingCost =
    cart.length === 0 ||
    fulfillmentMode !== 'delivery' ||
    subtotal >= freeShippingThreshold
      ? 0
      : selectedRegion.rate;

  useEffect(() => {
    if (cart.length === 0 && checkoutStep > 1) {
      setCheckoutStep(1);
    }
  }, [cart.length, checkoutStep]);

  useEffect(() => {
    if (cartHasAccessories && fulfillmentMode === 'digital') {
      setFulfillmentMode('delivery');
      if (checkoutStep === 3) setCheckoutStep(1);
      onShowToast(
        'Modo físico requerido',
        'Tu carrito incluye accesorios físicos, por lo que no aplica entrega digital PDF.',
        'info'
      );
    }
  }, [cartHasAccessories, fulfillmentMode]);

  useEffect(() => {
    if (fulfillmentMode === 'digital' && paymentMethod === 'Contra entrega') {
      setPaymentMethod('Yape / Plin QR');
    }
  }, [fulfillmentMode, paymentMethod]);
  const couponEval = useMemo(
    () =>
      couponApplied
        ? evaluateCoupon(couponCode, subtotal)
        : { valid: false, discount: 0, message: 'Sin cupón aplicado' },
    [couponApplied, couponCode, subtotal]
  );
  const discountAmount = cart.length > 0 && couponEval.valid ? couponEval.discount : 0;
  const grandTotal = Math.max(0, subtotal + shippingCost - discountAmount);
  const taxableProducts = Math.max(0, subtotal - discountAmount);
  const baseImponible = taxableProducts / 1.18;
  const igvAmount = taxableProducts - baseImponible;

  const productReviews = useMemo(() => {
    const exact = reviews.filter((r) => r.sku === product.sku);
    return exact;
  }, [reviews, product.sku]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const host = window.location.hostname;
    const isNonRoutableHost =
      host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0' || host === '::1';
    if (!isNonRoutableHost) return;

    let active = true;
    fetch('/api/qr-pay/network')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { originHint?: string | null } | null) => {
        if (active && data?.originHint) {
          setQrLanOrigin(data.originHint);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (checkoutStep !== 3 || paymentMethod !== 'Yape / Plin QR' || grandTotal <= 0) return;

    let cancelled = false;
    const host = typeof window !== 'undefined' ? window.location.hostname : '';
    const isNonRoutableHost =
      host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0' || host === '::1';

    const itemsSummary =
      cart.map((i) => `${i.qty}x ${i.title}`).join(' + ') ||
      'Compra en CALIFORNIA Libros & Manga';

    const fallbackStaticQr = () => {
      generatePaymentQrDataUrl({
        wallet: walletBrand,
        amount: grandTotal,
        reference: qrRefCode,
      })
        .then((url) => {
          if (!cancelled) setQrDataUrl(url);
        })
        .catch(() => {
          if (!cancelled) setQrDataUrl('');
        });
    };

    const resolveOrigin = async (): Promise<string> => {
      if (!isNonRoutableHost) return window.location.origin;
      if (qrLanOrigin) return qrLanOrigin;
      try {
        const netRes = await fetch('/api/qr-pay/network');
        if (netRes.ok) {
          const netData = (await netRes.json()) as { originHint?: string | null };
          if (netData?.originHint) {
            if (!cancelled) setQrLanOrigin(netData.originHint);
            return netData.originHint;
          }
        }
      } catch {
        // ignore
      }
      return window.location.origin;
    };

    Promise.all([
      resolveOrigin(),
      fetch('/api/qr-pay/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          wallet: walletBrand,
          amount: grandTotal,
          refCode: qrRefCode,
          itemsSummary,
          customerName: customerName.trim() || 'Cliente CALIFORNIA',
        }),
      }).then(async (res) => {
        if (!res.ok) throw new Error('QR session error');
        return (await res.json()) as { sessionId: string };
      }),
    ])
      .then(async ([baseOrigin, { sessionId }]) => {
        if (cancelled) return;
        const payUrl = `${baseOrigin}/pago-movil/${sessionId}`;
        setQrSessionId(sessionId);
        setQrPayUrl(payUrl);
        setQrSessionStatus('pending');
        const qrImg = await generatePaymentUrlQrDataUrl(payUrl, walletBrand);
        if (!cancelled) setQrDataUrl(qrImg);
      })
      .catch(() => {
        if (!cancelled) {
          setQrSessionId('');
          setQrPayUrl('');
          setQrSessionStatus('idle');
          fallbackStaticQr();
        }
      });

    return () => {
      cancelled = true;
    };
  }, [paymentMethod, walletBrand, grandTotal, qrRefCode, qrLanOrigin]);

  useEffect(() => {
    if (paymentMethod !== 'Yape / Plin QR') return;
    const id = window.setInterval(() => {
      setQrSecondsLeft((prev) => (prev > 0 ? prev - 1 : 600));
    }, 1000);
    return () => window.clearInterval(id);
  }, [paymentMethod]);

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const dynamicRecommendations = useMemo(
    () => getRecommendedForProduct(product, allProducts, 3),
    [product, allProducts]
  );

  const installment3 = (product.price / 3).toFixed(2);
  const hasRealDiscount = Boolean(product.prevPrice && product.prevPrice > product.price);
  const discountPct = hasRealDiscount
    ? Math.round((((product.prevPrice as number) - product.price) / (product.prevPrice as number)) * 100)
    : 0;

  const formatCardInput = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 16);
    return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
  };

  const applySpecificCoupon = (rawCode: string) => {
    const code = rawCode.trim().toUpperCase();
    setCouponCode(code);
    if (!code) {
      setCouponApplied(false);
      onChangeCouponCode('');
      onShowToast('Cupón removido', undefined, 'info');
      return;
    }
    const res = evaluateCoupon(code, subtotal);
    if (res.valid) {
      setCouponApplied(true);
      onChangeCouponCode(code);
      onShowToast(`Cupón ${code} aplicado`, res.message);
    } else {
      setCouponApplied(false);
      onShowToast('No se pudo aplicar el cupón', res.message, 'warning');
    }
  };

  const handleApplyCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    applySpecificCoupon(couponCode);
  };

  const handleSubmitReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!account.isSignedIn) {
      onShowToast(
        'Inicia sesión para reseñar',
        'Debes ingresar a tu cuenta para publicar una reseña en la comunidad.',
        'info'
      );
      onOpenAccount('login');
      return;
    }
    if (!reviewAuthor.trim() || !reviewText.trim()) {
      onShowToast('Completa tu nombre y comentario', undefined, 'warning');
      return;
    }
    onAddReview({
      sku: product.sku,
      authorName: reviewAuthor.trim(),
      rating: reviewRating,
      comment: reviewText.trim(),
    });
    setReviewText('');
    setReviewRating(5);
  };

  const validateStep2 = (showFeedback: boolean): boolean => {
    if (!account.isSignedIn) {
      if (showFeedback) {
        onShowToast(
          'Inicia sesión para continuar',
          'Tus libros en el carrito se mantendrán guardados al entrar o crear tu cuenta.',
          'info'
        );
        onOpenAccount('login');
      }
      return false;
    }
    if (cart.length === 0) {
      if (showFeedback) {
        onShowToast('Tu carrito está vacío', 'Agrega al menos un título para continuar.', 'warning');
      }
      return false;
    }
    if (!customerName.trim() || !documentNumber.trim() || !email.trim() || !phone.trim()) {
      if (showFeedback) {
        onShowToast(
          'Completa tus datos',
          'Nombres, documento, teléfono y correo electrónico son obligatorios.',
          'warning'
        );
      }
      return false;
    }
    if (documentType === 'boleta' && !/^\d{8}$/.test(documentNumber.trim())) {
      if (showFeedback) {
        onShowToast('DNI inválido', 'Para Boleta Electrónica ingresa un DNI de 8 dígitos.', 'warning');
      }
      return false;
    }
    if (documentType === 'factura' && !/^\d{11}$/.test(documentNumber.trim())) {
      if (showFeedback) {
        onShowToast('RUC inválido', 'Para Factura Electrónica ingresa un RUC de 11 dígitos.', 'warning');
      }
      return false;
    }
    if (documentType === 'factura' && !businessName.trim()) {
      if (showFeedback) {
        onShowToast('Falta Razón Social', 'Ingresa la razón social de la empresa para la factura.', 'warning');
      }
      return false;
    }
    if (!/^\d{9}$/.test(phone.replace(/\s+/g, ''))) {
      if (showFeedback) {
        onShowToast('Teléfono inválido', 'Ingresa un número celular peruano de 9 dígitos.', 'warning');
      }
      return false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      if (showFeedback) {
        onShowToast('Correo inválido', 'Ingresa un correo electrónico válido para tu comprobante.', 'warning');
      }
      return false;
    }
    if (fulfillmentMode === 'delivery') {
      if (district.trim().length < 2) {
        if (showFeedback) {
          onShowToast('Falta el distrito', 'Ingresa tu distrito de entrega para continuar.', 'warning');
        }
        return false;
      }
      if (address.trim().length < 5) {
        if (showFeedback) {
          onShowToast('Falta la dirección', 'Ingresa la dirección exacta de entrega.', 'warning');
        }
        return false;
      }
    }
    return true;
  };

  const handleStep1Continue = () => {
    if (cart.length === 0) {
      onShowToast(
        'Tu carrito está vacío',
        'Agrega al menos un libro, manga o accesorio antes de continuar.',
        'warning'
      );
      return;
    }
    if (fulfillmentMode === 'digital' && cartHasAccessories) {
      onShowToast(
        'Modalidad no disponible',
        'Tu pedido incluye accesorios físicos. Elige Envío a Domicilio o Retiro en Tienda.',
        'warning'
      );
      return;
    }
    setCheckoutStep(2);
  };

  const handleStep2Continue = () => {
    if (!validateStep2(true)) return;
    setQrRefCode(`CAL-${Math.floor(1000 + Math.random() * 9000)}`);
    setQrSecondsLeft(600);
    setQrSessionStatus('idle');
    setYapeCode('');
    setCheckoutStep(3);
  };

  const submitOrderToStore = async () => {
    setIsProcessingPayment(true);
    try {
      const isDigital = fulfillmentMode === 'digital';
      const created = await onPlaceOrder({
        customerName: customerName.trim(),
        documentType,
        documentNumber: documentNumber.trim(),
        businessName: documentType === 'factura' ? businessName.trim() : undefined,
        email: email.trim(),
        phone: phone.replace(/\s+/g, ''),
        department: isDigital
          ? 'Entrega Digital (PDF)'
          : deliveryMode === 'retiro'
            ? 'Retiro en Tienda Lima'
            : selectedRegion.dept,
        district: isDigital
          ? 'Descarga inmediata'
          : deliveryMode === 'retiro'
            ? selectedStore.name.split('—')[0].trim()
            : district.trim(),
        address: isDigital
          ? `Envío PDF digital a ${email.trim()}`
          : deliveryMode === 'retiro'
            ? selectedStore.name
            : address.trim(),
        subtotal,
        shipping: shippingCost,
        discount: discountAmount,
        total: grandTotal,
        paymentMethod,
        deliveryMode,
        pickupStore: isDigital
          ? 'Entrega Digital PDF (Descarga inmediata)'
          : deliveryMode === 'retiro'
            ? selectedStore.name
            : undefined,
        couponCode: couponApplied ? couponCode.trim().toUpperCase() : '',
      });
      setConfirmedOrder(created);
      setCheckoutStep(1);
      setQrSessionStatus('idle');
      setQrSessionId('');
      setYapeCode('');
    } catch (err) {
      onShowToast(
        'No se pudo procesar el pedido',
        err instanceof Error ? err.message : 'Verifica el stock disponible.',
        'warning'
      );
    } finally {
      setIsProcessingPayment(false);
    }
  };

  useEffect(() => {
    if (
      checkoutStep !== 3 ||
      paymentMethod !== 'Yape / Plin QR' ||
      !qrSessionId ||
      qrSessionStatus !== 'pending'
    ) {
      return;
    }

    const pollId = window.setInterval(async () => {
      try {
        const res = await fetch(`/api/qr-pay/sessions/${encodeURIComponent(qrSessionId)}`);
        if (!res.ok) return;
        const data = (await res.json()) as {
          status?: 'pending' | 'paid' | 'expired';
          operationCode?: string;
          wallet?: WalletBrand;
        };

        if (data.status === 'expired') {
          setQrSessionStatus('expired');
          return;
        }

        if (data.status === 'paid') {
          setQrSessionStatus('paid');
          if (data.operationCode) setYapeCode(data.operationCode);
          if (data.wallet) setWalletBrand(data.wallet);
          setQrZoomOpen(false);

          if (validateStep2(false) && autoSubmittedSessionRef.current !== qrSessionId) {
            autoSubmittedSessionRef.current = qrSessionId;
            onShowToast(
              'Pago QR confirmado desde tu celular',
              `Operación ${data.operationCode || ''} recibida. Generando tu comprobante...`,
              'success'
            );
            await submitOrderToStore();
          } else {
            onShowToast(
              'Pago QR autorizado en el celular',
              `Código ${data.operationCode || ''} recibido. Completa tus datos y presiona Pagar y Confirmar.`,
              'success'
            );
          }
        }
      } catch {
        // Ignore transient network errors while polling
      }
    }, 1500);

    return () => window.clearInterval(pollId);
  }, [
    checkoutStep,
    paymentMethod,
    qrSessionId,
    qrSessionStatus,
    account.isSignedIn,
    cart.length,
    fulfillmentMode,
    customerName,
    documentNumber,
    email,
    phone,
    documentType,
    businessName,
    district,
    address,
  ]);

  const handleSubmitOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateStep2(true)) {
      setCheckoutStep(2);
      return;
    }
    if (paymentMethod === 'Tarjeta VISA') {
      if (cardNumber.replace(/\s/g, '').length < 15) {
        onShowToast('Número de tarjeta inválido', 'Ingresa los 16 dígitos de la tarjeta.', 'warning');
        return;
      }
      if (!/^\d{2}\/\d{2}$/.test(cardExpiry.trim())) {
        onShowToast('Fecha de vencimiento inválida', 'Ingresa el mes y año en formato MM/AA.', 'warning');
        return;
      }
      if (!/^\d{3,4}$/.test(cardCvv.trim())) {
        onShowToast('CVV inválido', 'Ingresa el código de seguridad de 3 o 4 dígitos.', 'warning');
        return;
      }
    }
    if (paymentMethod === 'Yape / Plin QR' && yapeCode.trim().length < 4) {
      onShowToast(
        'Falta código de operación',
        `Escanea el QR con tu celular o ingresa el número de operación ${walletBrand} (mín. 4 dígitos).`,
        'warning'
      );
      return;
    }

    setIsProcessingPayment(true);
    setTimeout(() => {
      void submitOrderToStore();
    }, 650);
  };

  return (
    <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-12 py-6 space-y-10">
      {/* Top Breadcrumb + Demo Title Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-[12px] font-semibold text-[#49454d] dark:text-[#cec0e4] flex-wrap">
          <button
            type="button"
            onClick={() => onNavigate('inicio')}
            className="hover:text-[#0b041d] dark:hover:text-white transition-colors cursor-pointer"
          >
            Inicio
          </button>
          <ChevronRight className="w-3.5 h-3.5" />
          <button
            type="button"
            onClick={() => onNavigate('catalogo', product.category)}
            className="hover:text-[#0b041d] dark:hover:text-white transition-colors cursor-pointer"
          >
            {product.categoryLabel}
          </button>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-[#0b041d] dark:text-white font-bold truncate max-w-xs sm:max-w-md">
            {product.title}
          </span>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <span className="text-[12px] font-semibold text-[#49454d] dark:text-[#cec0e4] whitespace-nowrap">
            Cambiar obra rápida:
          </span>
          <select
            value={product.sku}
            onChange={(e) => {
              const found = allProducts.find((p) => p.sku === e.target.value);
              if (found) onSelectProduct(found);
            }}
            className="bg-white dark:bg-[#170e2e] border border-[#e4e2de] dark:border-[#2d214a] text-[#0b041d] dark:text-white text-[12px] font-bold px-3 py-1.5 rounded-lg shadow-xs focus:outline-none focus:ring-2 focus:ring-[#6844c7]/30 cursor-pointer"
          >
            {demoProducts.map((p) => (
              <option key={p.sku} value={p.sku}>
                {p.shortTitle}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main 12-Col Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT COLUMN */}
        <div className="lg:col-span-7 space-y-8">
          {/* Gallery Section */}
          <div className="bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] rounded-2xl p-5 sm:p-6 shadow-sm">
            <div className="flex flex-col-reverse sm:flex-row gap-4 sm:gap-6 items-start">
              {/* Vertical Thumbnails (only when multiple distinct images exist) */}
              {galleryItems.length > 1 && (
                <div className="flex sm:flex-col gap-3 w-full sm:w-20 overflow-x-auto no-scrollbar shrink-0">
                  {galleryItems.map((thumb, idx) => {
                    const active = selectedThumbIdx === idx;
                    return (
                      <button
                        key={thumb.label}
                        type="button"
                        onClick={() => setSelectedThumbIdx(idx)}
                        className={`relative w-16 sm:w-full aspect-[3/4] rounded-xl overflow-hidden border-2 transition-all shrink-0 cursor-pointer bg-[#efeeea] dark:bg-[#241b36] ${
                          active
                            ? 'border-[#6844c7] shadow-md'
                            : 'border-transparent hover:border-[#cac4cd] dark:hover:border-[#493b69]'
                        }`}
                      >
                        <CoverImage
                          src={thumb.src}
                          alt={`${product.title} — ${thumb.label}`}
                          title={thumb.label}
                        />
                        <span className="absolute bottom-1 right-1 bg-[#0b041d]/80 text-white text-[9px] font-bold px-1.5 py-0.5 rounded">
                          {thumb.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Main Stage Image */}
              <div className="flex-1 w-full flex flex-col items-center">
                <div
                  onClick={() => setZoomOpen(true)}
                  className="relative w-full max-w-sm aspect-[2/3] rounded-2xl overflow-hidden bg-[#241b36] shadow-xl cursor-zoom-in group"
                >
                  <CoverImage
                    src={activeImage}
                    alt={product.title}
                    title={product.title}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                  <div className="absolute top-3 left-3 flex flex-col gap-1.5 items-start">
                    <span className="bg-[#241b36]/90 backdrop-blur-sm text-white text-[11px] font-bold px-2.5 py-1 rounded-full inline-flex items-center gap-1 shadow">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#e1596f]" />
                      {product.promoTag || 'Coleccionista'}
                    </span>
                    {product.stock === 0 ? (
                      <span className="bg-[#e4e2de] text-[#1b1c1a] text-[10px] font-extrabold px-2.5 py-0.5 rounded-full shadow">
                        Agotado
                      </span>
                    ) : product.stock <= 4 ? (
                      <span className="bg-[#ba1a1a] text-white text-[10px] font-extrabold px-2.5 py-0.5 rounded-full shadow">
                        Últimas {product.stock} unidades
                      </span>
                    ) : (
                      <span className="bg-emerald-600 text-white text-[10px] font-extrabold px-2.5 py-0.5 rounded-full shadow">
                        En stock ({product.stock} u.)
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    aria-label="Ampliar portada"
                    className="absolute bottom-3 right-3 w-9 h-9 rounded-full bg-white/90 dark:bg-[#140b29]/90 text-[#0b041d] dark:text-white flex items-center justify-center shadow-lg group-hover:bg-[#6844c7] group-hover:text-white transition-colors"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>
                </div>

                {/* Editorial Trust Line */}
                <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[11px] font-semibold text-[#49454d] dark:text-[#cec0e4]">
                  <span className="inline-flex items-center gap-1">
                    <BadgeCheck className="w-3.5 h-3.5 text-[#6844c7] dark:text-[#c4b0ff]" />
                    {product.publisher.split('/')[0].trim()} Oficial
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <BookOpen className="w-3.5 h-3.5 text-[#6844c7] dark:text-[#c4b0ff]" />
                    {product.format}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <PackageCheck className="w-3.5 h-3.5 text-[#6844c7] dark:text-[#c4b0ff]" />
                    En almacén Lima
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Product Details, Price, Synopsis & Specs */}
          <div className="bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-bold text-[#49454d] dark:text-[#e8ddff] bg-[#efeeea] dark:bg-[#241b36] px-2.5 py-1 rounded-md">
                  SKU: {product.sku}-PE
                </span>
                <div className="flex items-center gap-1.5 text-[12px] font-bold text-[#0b041d] dark:text-white">
                  <Star className="w-4 h-4 fill-[#6844c7] text-[#6844c7]" />
                  <span className="tabular-nums">{product.rating.toFixed(1)}</span>
                  <span className="text-[#49454d] dark:text-[#cec0e4] font-medium">
                    ({product.reviews} valoraciones)
                  </span>
                </div>
              </div>

              <h1 className="text-[26px] sm:text-[32px] font-extrabold text-[#0b041d] dark:text-white leading-tight tracking-tight">
                {product.title}
              </h1>
              <p className="text-[14px] text-[#49454d] dark:text-[#cec0e4]">
                Por <strong className="text-[#0b041d] dark:text-white">{product.author}</strong> | Editorial{' '}
                <strong className="text-[#0b041d] dark:text-white">{product.publisher}</strong>
              </p>
            </div>

            {/* Volume / Series Picker when work has multiple volumes */}
            {seriesGroup.volumes.length > 1 && (
              <div className="bg-[#f5f3ef] dark:bg-[#0b041d] border border-[#e4e2de] dark:border-[#2d214a] rounded-2xl p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Layers className="w-4 h-4 text-[#6844c7] dark:text-[#c4b0ff]" />
                    <div>
                      <span className="text-[13px] font-extrabold text-[#0b041d] dark:text-white block">
                        Tomos de {seriesGroup.name} ({seriesGroup.volumes.length} volúmenes)
                      </span>
                      <span className="text-[11px] text-[#49454d] dark:text-[#cec0e4]">
                        Selecciona el volumen que deseas ver o agregar · Stock total: {seriesGroup.totalStock} u.
                      </span>
                    </div>
                  </div>
                  {seriesGroup.volumes.length > 12 && (
                    <div className="flex items-center gap-1.5 bg-white dark:bg-[#170e2e] border border-[#e4e2de] dark:border-[#2d214a] rounded-lg px-2.5 py-1.5 w-full sm:w-44">
                      <Search className="w-3.5 h-3.5 text-[#7a757d]" />
                      <input
                        type="text"
                        value={volumeSearch}
                        onChange={(e) => setVolumeSearch(e.target.value)}
                        placeholder="Buscar tomo (ej. 12)..."
                        className="w-full bg-transparent text-[12px] text-[#0b041d] dark:text-white focus:outline-none"
                      />
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2 max-h-48 overflow-y-auto pr-1">
                  {visibleSeriesVolumes.map(({ product: vol, volumeLabel }) => {
                    const isActive = vol.sku === product.sku;
                    const volOut = vol.stock === 0;
                    return (
                      <button
                        key={vol.sku}
                        type="button"
                        onClick={() => onSelectProduct(vol)}
                        className={`p-2 rounded-xl border text-left transition-all cursor-pointer ${
                          isActive
                            ? 'bg-[#6844c7] border-[#6844c7] text-white shadow-sm'
                            : volOut
                            ? 'bg-[#eae8e4]/60 dark:bg-[#1a112f] border-transparent text-[#7a757d] dark:text-[#8e82a3] opacity-75 hover:opacity-100'
                            : 'bg-white dark:bg-[#170e2e] border-[#e4e2de] dark:border-[#2d214a] text-[#0b041d] dark:text-white hover:border-[#6844c7]'
                        }`}
                      >
                        <span className="text-[11px] font-extrabold block truncate">
                          {volumeLabel}
                        </span>
                        <span
                          className={`text-[10px] font-semibold block tabular-nums ${
                            isActive
                              ? 'text-[#e8ddff]'
                              : volOut
                              ? 'text-[#ba1a1a] dark:text-[#ff8a9b]'
                              : 'text-[#49454d] dark:text-[#cec0e4]'
                          }`}
                        >
                          {volOut ? 'Agotado' : `S/ ${vol.price.toFixed(0)} · ${vol.stock}u`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Pricing Box */}
            <div className="bg-[#f5f3ef] dark:bg-[#0b041d] border border-transparent dark:border-[#2d214a] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="text-[36px] font-black text-[#0b041d] dark:text-white leading-none tabular-nums">
                    S/ {product.price.toFixed(2)}
                  </span>
                  {product.prevPrice && (
                    <span className="text-[15px] text-[#7a757d] dark:text-[#8e82a3] line-through tabular-nums">
                      S/ {product.prevPrice.toFixed(2)}
                    </span>
                  )}
                  {hasRealDiscount && discountPct > 0 && (
                    <span className="bg-[#ffdadc] text-[#400010] text-[10px] font-black px-2 py-0.5 rounded-md uppercase tracking-wide">
                      -{discountPct}% DCTO
                    </span>
                  )}
                </div>
                <p className="text-[11px] font-medium text-[#49454d] dark:text-[#cec0e4] tabular-nums">
                  Hasta 3 cuotas sin intereses de S/ {installment3} con tarjetas BBVA y BCP
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <span className="bg-white dark:bg-[#1b1133] px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-[#0b041d] dark:text-white inline-flex items-center gap-1.5 shadow-xs">
                  <Smartphone className="w-3.5 h-3.5 text-[#6844c7] dark:text-[#c4b0ff]" />
                  Yape / Plin
                </span>
                <span className="bg-white dark:bg-[#1b1133] px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-[#0b041d] dark:text-white inline-flex items-center gap-1.5 shadow-xs">
                  <Store className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  Retiro en Tienda
                </span>
              </div>
            </div>

            {/* Action Row */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              {product.stock === 0 && onToggleStockAlert ? (
                <button
                  type="button"
                  onClick={() => onToggleStockAlert(product)}
                  className={`flex-1 py-3.5 px-5 rounded-xl text-[14px] font-bold flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer ${
                    stockAlerts?.includes(product.sku)
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      : 'bg-amber-500 hover:bg-amber-600 text-white'
                  }`}
                >
                  {stockAlerts?.includes(product.sku) ? (
                    <>
                      <BellRing className="w-4 h-4" />
                      <span>Alerta de stock activada (te avisaremos)</span>
                    </>
                  ) : (
                    <>
                      <Bell className="w-4 h-4" />
                      <span>Avísame cuando haya stock</span>
                    </>
                  )}
                </button>
              ) : (
                <>
                  <div className="flex items-center justify-between sm:justify-center bg-[#f5f3ef] dark:bg-[#0b041d] rounded-xl px-2 py-1.5 border border-[#e4e2de] dark:border-[#2d214a]">
                    <button
                      type="button"
                      onClick={() => setDetailQty((q) => Math.max(1, q - 1))}
                      aria-label="Reducir cantidad"
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-[#0b041d] dark:text-white hover:bg-white dark:hover:bg-[#241b36] transition-colors cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-10 text-center text-[15px] font-extrabold text-[#0b041d] dark:text-white tabular-nums">
                      {detailQty}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setDetailQty((q) =>
                          product.stock > 0 ? Math.min(product.stock, q + 1) : q
                        )
                      }
                      aria-label="Aumentar cantidad"
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-[#0b041d] dark:text-white hover:bg-white dark:hover:bg-[#241b36] transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={product.stock === 0}
                    onClick={() => onAddToCart(product, detailQty)}
                    className="flex-1 py-3.5 px-5 rounded-xl bg-[#6844c7] hover:bg-[#5028ad] text-white text-[14px] font-bold flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <ShoppingCart className="w-4 h-4" />
                    <span>{product.stock === 0 ? 'Sin Stock' : 'Agregar al Carrito'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={product.stock === 0}
                    onClick={() => {
                      onAddToCart(product, detailQty);
                      const el = document.getElementById('checkout-form-panel');
                      el?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="py-3.5 px-5 rounded-xl bg-[#0b041d] dark:bg-[#241b36] hover:bg-[#6844c7] text-white text-[14px] font-bold flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Zap className="w-4 h-4 text-[#ffdadc]" />
                    <span>Comprar Ahora</span>
                  </button>
                </>
              )}
            </div>

            {/* Stock & Dispatch Line */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] pt-1">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#0b041d] dark:text-white">
                <span
                  className={`w-2 h-2 rounded-full ${
                    product.stock === 0
                      ? 'bg-[#ba1a1a]'
                      : product.stock <= 4
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                  }`}
                />
                {product.stock === 0
                  ? 'Actualmente sin unidades en el stock de Lima'
                  : `Quedan ${product.stock} unidades en el stock de Lima`}
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#49454d] dark:text-[#cec0e4] font-medium">
                <Clock className="w-3.5 h-3.5 text-[#6844c7] dark:text-[#c4b0ff]" />
                Despacho el mismo día si pides antes de las 14:00
              </span>
            </div>

            <div className="border-t border-[#efeeea] dark:border-[#2d214a] pt-6 space-y-3">
              <h2 className="text-[18px] font-bold text-[#0b041d] dark:text-white">
                Sinopsis Oficial
              </h2>
              <p className="text-[14px] text-[#49454d] dark:text-[#cec0e4] leading-relaxed">
                {product.synopsis}
              </p>
            </div>

            {/* 6-Cell Ficha Técnica */}
            <div className="space-y-3 pt-2">
              <h2 className="text-[18px] font-bold text-[#0b041d] dark:text-white">
                Ficha Técnica &amp; Edición
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { label: 'Formato', value: product.format },
                  { label: 'Páginas', value: product.pages },
                  { label: 'Idioma', value: product.language },
                  { label: 'Dimensiones', value: product.dimensions },
                  { label: 'Géneros', value: product.genre },
                  { label: 'ISBN', value: product.isbn, mono: true },
                ].map((spec) => (
                  <div
                    key={spec.label}
                    className="bg-[#f5f3ef] dark:bg-[#0b041d] border border-transparent dark:border-[#2d214a] rounded-xl p-3.5 space-y-1"
                  >
                    <span className="text-[11px] font-semibold text-[#49454d] dark:text-[#cec0e4] block">
                      {spec.label}
                    </span>
                    <span
                      className={`text-[13px] font-bold text-[#0b041d] dark:text-white block ${
                        spec.mono ? 'font-mono' : ''
                      }`}
                    >
                      {spec.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Dynamic Product Recommendation System */}
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <div className="flex items-center gap-1.5 text-[#6844c7] dark:text-[#c4b0ff]">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span className="text-[10px] font-black uppercase tracking-wider">
                    Sistema de Recomendación
                  </span>
                </div>
                <h2 className="text-[20px] font-bold text-[#0b041d] dark:text-white">
                  Recomendados según esta obra
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('catalogo', product.category)}
                className="text-[12px] font-bold text-[#6844c7] dark:text-[#c4b0ff] hover:underline cursor-pointer"
              >
                Ver más en {product.categoryLabel}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              {dynamicRecommendations.map(({ product: rel, reason }) => (
                <article
                  key={rel.sku}
                  className="bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] rounded-2xl p-3.5 shadow-sm hover:shadow-lg transition-all flex flex-col justify-between group"
                >
                  <div>
                    <div
                      onClick={() => onSelectProduct(rel)}
                      className="relative w-full aspect-[3/4] rounded-xl overflow-hidden bg-[#efeeea] dark:bg-[#241b36] mb-3 cursor-pointer"
                    >
                      <CoverImage
                        src={rel.image}
                        alt={rel.title}
                        title={rel.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <span className="absolute top-2 left-2 bg-white/95 dark:bg-[#140b29]/95 text-[#6844c7] dark:text-[#c4b0ff] text-[10px] font-bold px-2 py-0.5 rounded-full shadow-xs">
                        {reason}
                      </span>
                    </div>
                    <span className="text-[11px] font-semibold text-[#49454d] dark:text-[#cec0e4] block truncate">
                      {rel.author}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectProduct(rel)}
                      className="text-left text-[15px] font-bold text-[#0b041d] dark:text-white hover:text-[#6844c7] dark:hover:text-[#c4b0ff] transition-colors line-clamp-1 cursor-pointer w-full"
                    >
                      {rel.shortTitle}
                    </button>
                  </div>

                  <div className="pt-3 mt-2 border-t border-[#efeeea] dark:border-[#2d214a] flex items-center justify-between">
                    <span className="text-[16px] font-extrabold text-[#0b041d] dark:text-white tabular-nums">
                      S/ {rel.price.toFixed(2)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onAddToCart(rel, 1)}
                      aria-label={`Agregar ${rel.title}`}
                      className="w-8 h-8 rounded-lg bg-[#e8ddff] dark:bg-[#311f5e] text-[#6844c7] dark:text-[#e8ddff] hover:bg-[#6844c7] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <ShoppingCart className="w-4 h-4" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>

          {/* Verified Reader Comments & Reviews */}
          <div className="bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#efeeea] dark:border-[#2d214a] pb-4">
              <div>
                <div className="flex items-center gap-2 text-[#6844c7] dark:text-[#c4b0ff]">
                  <MessageSquare className="w-4 h-4" />
                  <span className="text-[11px] font-black uppercase tracking-wider">
                    Comunidad de Lectores
                  </span>
                </div>
                <h2 className="text-[20px] font-bold text-[#0b041d] dark:text-white mt-0.5">
                  Comentarios Escritos ({productReviews.length})
                </h2>
              </div>
              <div className="flex items-center gap-2 bg-[#f5f3ef] dark:bg-[#0b041d] px-3.5 py-2 rounded-xl">
                <Star className="w-4 h-4 fill-[#6844c7] text-[#6844c7]" />
                <span className="text-[15px] font-black text-[#0b041d] dark:text-white tabular-nums">
                  {product.rating.toFixed(1)} / 5.0
                </span>
                <span className="text-[11px] text-[#49454d] dark:text-[#cec0e4]">
                  ({product.reviews} valoraciones)
                </span>
              </div>
            </div>

            {/* AI Community Review Summary & Sentiment Analysis */}
            <CommunityReviewsSummary product={product} reviews={productReviews} />

            {/* Add New Review Form */}
            <form
              onSubmit={handleSubmitReview}
              className="p-4 rounded-2xl bg-[#f5f3ef] dark:bg-[#0b041d] border border-[#e4e2de]/70 dark:border-[#2d214a] space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[13px] font-bold text-[#0b041d] dark:text-white">
                  Deja tu opinión sobre esta obra
                </span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setReviewRating(star)}
                      aria-label={`${star} estrellas`}
                      className="p-1 cursor-pointer"
                    >
                      <Star
                        className={`w-4 h-4 transition-colors ${
                          star <= reviewRating
                            ? 'fill-[#6844c7] text-[#6844c7]'
                            : 'text-[#cac4cd] dark:text-[#493b69]'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={reviewAuthor}
                  onChange={(e) => setReviewAuthor(e.target.value)}
                  placeholder="Tu nombre completo..."
                  className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#170e2e] border border-[#e4e2de] dark:border-[#2d214a] text-[13px] text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
                />
                <input
                  type="text"
                  required
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  placeholder="¿Qué te pareció la edición, historia o envío?"
                  className="sm:col-span-2 px-3.5 py-2 rounded-xl bg-white dark:bg-[#170e2e] border border-[#e4e2de] dark:border-[#2d214a] text-[13px] text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#6844c7] hover:bg-[#5028ad] text-white text-[12px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Publicar Comentario</span>
                </button>
              </div>
            </form>

            {/* Reviews List */}
            {productReviews.length === 0 ? (
              <p className="text-[13px] text-[#49454d] dark:text-[#cec0e4] text-center py-4">
                Sé el primero en dejar una reseña sobre este título.
              </p>
            ) : (
              <div className="space-y-3">
                {productReviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="p-4 rounded-xl bg-[#fbf9f5] dark:bg-[#120926] border border-[#efeeea] dark:border-[#2d214a] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2.5">
                        <AvatarImage
                          src={rev.authorAvatar}
                          name={rev.authorName}
                          className="w-8 h-8 rounded-full"
                          textClassName="text-[10px]"
                        />
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-[13px] font-bold text-[#0b041d] dark:text-white">
                              {rev.authorName}
                            </span>
                            {rev.verifiedPurchase && (
                              <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full">
                                Compra verificada
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-[#7a757d] dark:text-[#a89bc2] block">
                            {rev.dateLabel}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`w-3.5 h-3.5 ${
                              s <= rev.rating
                                ? 'fill-[#6844c7] text-[#6844c7]'
                                : 'text-[#cac4cd] dark:text-[#493b69]'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    <p className="text-[13px] text-[#49454d] dark:text-[#cec0e4] leading-relaxed">
                      {rev.comment}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Sticky Cart + Store-style Checkout */}
        <aside className="lg:col-span-5 space-y-6 lg:sticky lg:top-36">
          {/* Card 1: Tu Pedido Actual */}
          <div className="bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] rounded-2xl p-6 shadow-sm space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-[#6844c7] dark:text-[#c4b0ff]" />
                <h2 className="text-[18px] font-bold text-[#0b041d] dark:text-white">
                  Tu Pedido Actual
                </h2>
              </div>
              <span className="bg-[#e8ddff] dark:bg-[#311f5e] text-[#21005e] dark:text-[#e8ddff] text-[11px] font-bold px-2.5 py-0.5 rounded-full tabular-nums">
                {totalCartUnits} {totalCartUnits === 1 ? 'artículo' : 'artículos'}
              </span>
            </div>

            {/* Free Shipping Progress Tracker */}
            <div className="bg-[#f5f3ef] dark:bg-[#0b041d] rounded-xl p-3.5 space-y-2 border border-transparent dark:border-[#2d214a]">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span className="text-[#49454d] dark:text-[#cec0e4] inline-flex items-center gap-1.5">
                  {fulfillmentMode === 'digital' ? (
                    <FileText className="w-3.5 h-3.5 text-[#6844c7] dark:text-[#c4b0ff]" />
                  ) : (
                    <Truck className="w-3.5 h-3.5 text-[#6844c7] dark:text-[#c4b0ff]" />
                  )}
                  {fulfillmentMode === 'digital'
                    ? 'Entrega Digital PDF: ¡Sin envío!'
                    : fulfillmentMode === 'retiro'
                      ? 'Retiro en tienda: ¡Gratis hoy!'
                      : 'Envío gratis desde S/ 150.00'}
                </span>
                <span className="text-[#6844c7] dark:text-[#c4b0ff] tabular-nums">
                  {fulfillmentMode !== 'delivery' ||
                  (freeShippingRemaining === 0 && subtotal > 0)
                    ? '¡Desbloqueado!'
                    : `Faltan S/ ${freeShippingRemaining.toFixed(2)}`}
                </span>
              </div>
              <div className="w-full h-1.5 bg-[#e4e2de] dark:bg-[#241b36] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#6844c7] rounded-full transition-all duration-300"
                  style={{
                    width: `${fulfillmentMode !== 'delivery' ? 100 : freeShippingProgress}%`,
                  }}
                />
              </div>
            </div>

            {/* Cart Items List */}
            {cart.length === 0 ? (
              <div className="py-8 text-center bg-[#f5f3ef] dark:bg-[#0b041d] rounded-xl space-y-2">
                <ShoppingBag className="w-8 h-8 mx-auto text-[#7a757d]" />
                <p className="text-[13px] font-semibold text-[#49454d] dark:text-[#cec0e4]">
                  No tienes títulos en tu bolsa aún.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('catalogo', 'all')}
                  className="text-[12px] font-bold text-[#6844c7] dark:text-[#c4b0ff] hover:underline cursor-pointer"
                >
                  Explorar catálogo
                </button>
              </div>
            ) : (
              <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                {cart.map((item) => (
                  <div
                    key={item.sku}
                    className="flex items-center gap-3 p-3 rounded-xl bg-[#f5f3ef] dark:bg-[#0b041d] border border-transparent dark:border-[#2d214a]"
                  >
                    <div className="w-11 h-14 rounded-lg overflow-hidden bg-[#eae8e4] dark:bg-[#241b36] shrink-0">
                      <CoverImage
                        src={item.image}
                        alt={item.title}
                        title={item.title}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="text-[13px] font-bold text-[#0b041d] dark:text-white truncate">
                        {item.title}
                      </h4>
                      <span className="text-[11px] font-medium text-[#49454d] dark:text-[#cec0e4] block tabular-nums">
                        SKU: {item.sku} • S/ {item.price.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <div className="flex items-center bg-white dark:bg-[#170e2e] rounded-lg border border-[#e4e2de] dark:border-[#2d214a]">
                        <button
                          type="button"
                          onClick={() => onUpdateCartQty(item.sku, -1)}
                          aria-label="Disminuir"
                          className="w-6 h-6 flex items-center justify-center text-[#1b1c1a] dark:text-white hover:text-[#6844c7] cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="px-2 text-[12px] font-bold text-[#0b041d] dark:text-white tabular-nums">
                          {item.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateCartQty(item.sku, 1)}
                          aria-label="Aumentar"
                          className="w-6 h-6 flex items-center justify-center text-[#1b1c1a] dark:text-white hover:text-[#6844c7] cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveCartItem(item.sku)}
                        aria-label="Quitar"
                        className="p-1 text-[#7a757d] hover:text-[#ba1a1a] dark:hover:text-[#ff8a9b] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Coupon Input + Quick Coupon Chips */}
            <div className="space-y-2">
              <form onSubmit={handleApplyCoupon} className="flex items-center gap-2">
                <div className="flex-1 flex items-center bg-[#f5f3ef] dark:bg-[#0b041d] rounded-xl px-3 py-2 border border-[#e4e2de] dark:border-[#2d214a]">
                  <Tag className="w-3.5 h-3.5 text-[#6844c7] dark:text-[#c4b0ff] mr-2 shrink-0" />
                  <input
                    type="text"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value)}
                    placeholder="Código promocional (BIENVENIDA)"
                    className="w-full bg-transparent text-[12px] font-semibold text-[#0b041d] dark:text-white focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-xl bg-[#efeeea] dark:bg-[#241b36] hover:bg-[#e4e2de] dark:hover:bg-[#31244a] text-[12px] font-bold text-[#0b041d] dark:text-white transition-colors cursor-pointer"
                >
                  Aplicar
                </button>
              </form>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[10px] font-semibold text-[#7a757d] dark:text-[#a89bc2]">
                  Cupones:
                </span>
                {PROMO_COUPONS.map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => applySpecificCoupon(c.code)}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors cursor-pointer ${
                      couponApplied && couponCode.trim().toUpperCase() === c.code
                        ? 'bg-[#6844c7] text-white'
                        : 'bg-[#f5f3ef] dark:bg-[#241b36] text-[#49454d] dark:text-[#cec0e4] hover:text-[#6844c7]'
                    }`}
                  >
                    {c.code} ({c.label})
                  </button>
                ))}
              </div>
            </div>

            {/* Totals Breakdown + SUNAT IGV */}
            <div className="border-t border-[#efeeea] dark:border-[#2d214a] pt-4 space-y-2 text-[13px]">
              <div className="flex items-center justify-between text-[#49454d] dark:text-[#cec0e4]">
                <span>Subtotal productos</span>
                <span className="font-bold text-[#0b041d] dark:text-white tabular-nums">
                  S/ {subtotal.toFixed(2)}
                </span>
              </div>
              <div className="flex items-center justify-between text-[#49454d] dark:text-[#cec0e4]">
                <span className="inline-flex items-center gap-1.5">
                  {deliveryMode === 'retiro' ? 'Retiro en tienda' : 'Costo de envío'}
                  <span className="text-[10px] font-bold bg-[#efeeea] dark:bg-[#241b36] text-[#0b041d] dark:text-[#e8ddff] px-1.5 py-0.5 rounded">
                    {deliveryMode === 'retiro'
                      ? 'Sede Lima'
                      : selectedRegion.id === 'lima'
                      ? 'Lima Met.'
                      : selectedRegion.dept}
                  </span>
                </span>
                <span className="font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {shippingCost === 0 ? 'Gratis' : `S/ ${shippingCost.toFixed(2)}`}
                </span>
              </div>
              {discountAmount > 0 && (
                <div className="flex items-center justify-between text-[#6844c7] dark:text-[#c4b0ff] font-semibold">
                  <span className="inline-flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5" />
                    Cupón aplicado ({couponCode.trim().toUpperCase() || 'BIENVENIDA'})
                  </span>
                  <span className="tabular-nums">- S/ {discountAmount.toFixed(2)}</span>
                </div>
              )}

              <div className="border-t border-[#efeeea] dark:border-[#2d214a] pt-3 mt-2 flex items-baseline justify-between">
                <div>
                  <span className="text-[16px] font-extrabold text-[#0b041d] dark:text-white block">
                    Total a Pagar
                  </span>
                  <span className="text-[11px] text-[#49454d] dark:text-[#cec0e4] tabular-nums">
                    Op. Gravada: S/ {baseImponible.toFixed(2)} • IGV (18%): S/ {igvAmount.toFixed(2)}
                  </span>
                </div>
                <span className="text-[28px] font-black text-[#0b041d] dark:text-white tabular-nums">
                  S/ {grandTotal.toFixed(2)}
                </span>
              </div>
            </div>
          </div>

          {/* Card 2: Store Checkout (Delivery/Pickup + SUNAT + Pasarela de Pago) */}
          <form
            id="checkout-form-panel"
            onSubmit={handleSubmitOrder}
            className="bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] rounded-2xl p-6 shadow-sm space-y-5"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#6844c7] dark:text-[#c4b0ff]" />
                <h2 className="text-[18px] font-bold text-[#0b041d] dark:text-white">
                  Finalizar Compra en Tienda
                </h2>
              </div>
              <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 px-2.5 py-0.5 rounded-full">
                Pago Seguro SSL
              </span>
            </div>

            {/* Active Account Shortcut Bar */}
            <div className="p-3 rounded-xl bg-[#fbf9f5] dark:bg-[#120926] border border-[#e4e2de] dark:border-[#2d214a] flex flex-wrap items-center justify-between gap-2.5">
              {account.isSignedIn ? (
                <>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AvatarImage
                      src={account.avatarUrl}
                      name={account.fullName}
                      className="w-8 h-8 rounded-full"
                      textClassName="text-[11px]"
                    />
                    <div className="min-w-0">
                      <span className="text-[12px] font-bold text-[#0b041d] dark:text-white block truncate">
                        {account.fullName}
                      </span>
                      <span className="text-[10px] text-[#49454d] dark:text-[#cec0e4] block truncate">
                        Datos sincronizados desde tu cuenta
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenAccount('login')}
                    className="px-3 py-1.5 rounded-lg bg-[#eae8e4] dark:bg-[#241b36] hover:bg-[#dedbd5] dark:hover:bg-[#31244a] text-[11px] font-bold text-[#6844c7] dark:text-[#c4b0ff] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Editar cuenta
                  </button>
                </>
              ) : (
                <>
                  <span className="text-[12px] font-semibold text-[#49454d] dark:text-[#cec0e4]">
                    Inicia sesión o regístrate al confirmar tu pago
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenAccount('login')}
                      className="px-3 py-1.5 rounded-lg bg-[#eae8e4] dark:bg-[#241b36] hover:bg-[#dedbd5] dark:hover:bg-[#31244a] text-[11px] font-bold text-[#0b041d] dark:text-white whitespace-nowrap cursor-pointer"
                    >
                      Iniciar sesión
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenAccount('register')}
                      className="px-3 py-1.5 rounded-lg bg-[#6844c7] hover:bg-[#5028ad] text-[11px] font-bold text-white whitespace-nowrap cursor-pointer"
                    >
                      Crear cuenta
                    </button>
                  </div>
                </>
              )}
            </div>

            {/* Wizard Stepper Progress */}
            <div className="grid grid-cols-3 gap-1.5 bg-[#f5f3ef] dark:bg-[#0b041d] p-1.5 rounded-xl border border-[#e4e2de]/70 dark:border-[#2d214a]">
              {[
                { step: 1 as const, label: '1. Modalidad' },
                { step: 2 as const, label: '2. Tus Datos' },
                { step: 3 as const, label: '3. Pago' },
              ].map((item) => {
                const isActive = checkoutStep === item.step;
                const isDone = checkoutStep > item.step;
                const canClickBack = item.step < checkoutStep;
                return (
                  <button
                    key={item.step}
                    type="button"
                    disabled={!canClickBack && !isActive}
                    onClick={() => {
                      if (canClickBack) setCheckoutStep(item.step);
                    }}
                    className={`py-2 px-2 rounded-lg text-[11px] font-extrabold transition-all flex items-center justify-center gap-1 ${
                      isActive
                        ? 'bg-[#6844c7] text-white shadow-xs'
                        : isDone
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 cursor-pointer hover:bg-emerald-500/25'
                          : 'text-[#7a757d] dark:text-[#7f7499] cursor-not-allowed opacity-70'
                    }`}
                  >
                    {isDone && <CheckCircle2 className="w-3 h-3 shrink-0" />}
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Step 1: Delivery / Digital Mode */}
            {checkoutStep === 1 && (
              <div className="space-y-3">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#6844c7] dark:text-[#c4b0ff] block">
                  Paso 1 de 3 · Elige tu modalidad
                </span>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => setFulfillmentMode('delivery')}
                    className={`w-full p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      fulfillmentMode === 'delivery'
                        ? 'bg-[#e8ddff]/40 dark:bg-[#2a1b4e] border-[#6844c7] shadow-xs'
                        : 'bg-[#f5f3ef] dark:bg-[#0b041d] border-[#e4e2de] dark:border-[#2d214a]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Truck className="w-5 h-5 text-[#6844c7] dark:text-[#c4b0ff] shrink-0" />
                      <div>
                        <span className="text-[13px] font-bold text-[#0b041d] dark:text-white block leading-tight">
                          Envío a Domicilio (Físico)
                        </span>
                        <span className="text-[11px] text-[#49454d] dark:text-[#cec0e4] block">
                          Lima 24h / Provincias · Gratis desde S/ 150
                        </span>
                      </div>
                    </div>
                    <span className="text-[11px] font-bold text-[#6844c7] dark:text-[#c4b0ff] shrink-0">
                      {subtotal >= 150 ? 'Gratis' : `S/ ${selectedRegion.rate}`}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFulfillmentMode('retiro')}
                    className={`w-full p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      fulfillmentMode === 'retiro'
                        ? 'bg-[#e8ddff]/40 dark:bg-[#2a1b4e] border-[#6844c7] shadow-xs'
                        : 'bg-[#f5f3ef] dark:bg-[#0b041d] border-[#e4e2de] dark:border-[#2d214a]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Store className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <div>
                        <span className="text-[13px] font-bold text-[#0b041d] dark:text-white block leading-tight">
                          Retiro en Tienda (Físico)
                        </span>
                        <span className="text-[11px] text-[#49454d] dark:text-[#cec0e4] block">
                          Miraflores, San Borja o Surco · Listo en 2h
                        </span>
                      </div>
                    </div>
                    <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
                      Gratis
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={cartHasAccessories}
                    onClick={() => {
                      if (!cartHasAccessories) setFulfillmentMode('digital');
                    }}
                    className={`w-full p-3.5 rounded-xl border text-left transition-all flex items-center justify-between gap-3 ${
                      cartHasAccessories
                        ? 'bg-[#f5f3ef]/60 dark:bg-[#0b041d]/50 border-[#e4e2de] dark:border-[#2d214a] opacity-55 cursor-not-allowed'
                        : fulfillmentMode === 'digital'
                          ? 'bg-[#e8ddff]/40 dark:bg-[#2a1b4e] border-[#6844c7] shadow-xs cursor-pointer'
                          : 'bg-[#f5f3ef] dark:bg-[#0b041d] border-[#e4e2de] dark:border-[#2d214a] cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <FileText className="w-5 h-5 text-[#6844c7] dark:text-[#c4b0ff] shrink-0" />
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[13px] font-bold text-[#0b041d] dark:text-white leading-tight">
                            Entrega Digital (PDF)
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-[#6844c7]/15 text-[#6844c7] dark:text-[#c4b0ff] text-[9px] font-extrabold uppercase">
                            Lectura inmediata
                          </span>
                        </div>
                        <span className="text-[11px] text-[#49454d] dark:text-[#cec0e4] block">
                          {cartHasAccessories
                            ? 'Deshabilitado: tu carrito incluye accesorios físicos'
                            : 'Para libros, mangas, novelas y cómics · Descarga en PDF'}
                        </span>
                      </div>
                    </div>
                    <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
                      Sin envío
                    </span>
                  </button>
                </div>

                {cart.length === 0 && (
                  <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-300/60 dark:border-amber-700/50 rounded-xl px-3 py-2">
                    Tu bolsa está vacía. Agrega al menos un producto arriba para continuar.
                  </p>
                )}

                <button
                  type="button"
                  disabled={cart.length === 0}
                  onClick={handleStep1Continue}
                  className="w-full py-3.5 px-5 rounded-xl bg-[#0b041d] dark:bg-[#6844c7] hover:bg-[#6844c7] dark:hover:bg-[#5028ad] text-white text-[14px] font-bold flex items-center justify-center gap-2 shadow-lg transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <span>Continuar a Tus Datos</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Step 2: Comprobante SUNAT + Customer Data */}
            {checkoutStep === 2 && (
              <div className="space-y-3.5">
                <div className="flex items-center justify-between gap-2 bg-[#e8ddff]/35 dark:bg-[#231545] border border-[#6844c7]/40 rounded-xl px-3.5 py-2 text-[11px]">
                  <span className="font-bold text-[#0b041d] dark:text-white truncate">
                    Modalidad:{' '}
                    {fulfillmentMode === 'digital'
                      ? 'Entrega Digital (PDF)'
                      : fulfillmentMode === 'retiro'
                        ? 'Retiro en Tienda'
                        : 'Envío a Domicilio'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCheckoutStep(1)}
                    className="font-extrabold text-[#6844c7] dark:text-[#c4b0ff] hover:underline shrink-0 cursor-pointer"
                  >
                    Cambiar
                  </button>
                </div>

                <div className="bg-[#f5f3ef] dark:bg-[#0b041d] rounded-2xl p-4 space-y-3.5 border border-[#e4e2de]/70 dark:border-[#2d214a]">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#6844c7] dark:text-[#c4b0ff] block">
                    Paso 2 de 3 · Datos del Cliente y Comprobante (SUNAT)
                  </span>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setDocumentType('boleta')}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                    documentType === 'boleta'
                      ? 'bg-white dark:bg-[#1b1133] border-[#6844c7] shadow-xs'
                      : 'bg-[#fbf9f5] dark:bg-[#140b29] border-[#e4e2de] dark:border-[#2d214a]'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                      documentType === 'boleta'
                        ? 'border-[#6844c7]'
                        : 'border-[#7a757d]'
                    }`}
                  >
                    {documentType === 'boleta' && (
                      <span className="w-2 h-2 rounded-full bg-[#6844c7]" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <span className="text-[12px] font-bold text-[#0b041d] dark:text-white block leading-tight">
                      Boleta de Venta
                    </span>
                    <span className="text-[10px] text-[#49454d] dark:text-[#cec0e4] block truncate">
                      Persona Natural
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setDocumentType('factura')}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                    documentType === 'factura'
                      ? 'bg-white dark:bg-[#1b1133] border-[#6844c7] shadow-xs'
                      : 'bg-[#fbf9f5] dark:bg-[#140b29] border-[#e4e2de] dark:border-[#2d214a]'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                      documentType === 'factura'
                        ? 'border-[#6844c7]'
                        : 'border-[#7a757d]'
                    }`}
                  >
                    {documentType === 'factura' && (
                      <span className="w-2 h-2 rounded-full bg-[#6844c7]" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <span className="text-[12px] font-bold text-[#0b041d] dark:text-white block leading-tight">
                      Factura con RUC
                    </span>
                    <span className="text-[10px] text-[#49454d] dark:text-[#cec0e4] block truncate">
                      Empresas / Jurídica
                    </span>
                  </div>
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="text-[11px] font-bold text-[#49454d] dark:text-[#cec0e4] block mb-1">
                    Nombres y Apellidos *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Ej. Valeria Quispe Torres"
                    className="w-full bg-white dark:bg-[#170e2e] rounded-xl px-3.5 py-2.5 text-[13px] text-[#0b041d] dark:text-white border border-[#e4e2de] dark:border-[#2d214a] focus:outline-none focus:ring-2 focus:ring-[#6844c7]/30"
                  />
                </div>

                {documentType === 'factura' && (
                  <div>
                    <label className="text-[11px] font-bold text-[#49454d] dark:text-[#cec0e4] block mb-1">
                      Razón Social (Empresa) *
                    </label>
                    <input
                      type="text"
                      required
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      placeholder="Ej. Ediciones Andinas S.A.C."
                      className="w-full bg-white dark:bg-[#170e2e] rounded-xl px-3.5 py-2.5 text-[13px] text-[#0b041d] dark:text-white border border-[#e4e2de] dark:border-[#2d214a] focus:outline-none focus:ring-2 focus:ring-[#6844c7]/30"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-[#49454d] dark:text-[#cec0e4] block mb-1">
                      {documentType === 'factura' ? 'RUC (11 dígitos) *' : 'DNI (8 dígitos) *'}
                    </label>
                    <input
                      type="text"
                      required
                      value={documentNumber}
                      onChange={(e) => setDocumentNumber(e.target.value)}
                      placeholder={documentType === 'factura' ? '20601234567' : '72849102'}
                      className="w-full bg-white dark:bg-[#170e2e] rounded-xl px-3.5 py-2.5 text-[13px] text-[#0b041d] dark:text-white border border-[#e4e2de] dark:border-[#2d214a] font-mono focus:outline-none focus:ring-2 focus:ring-[#6844c7]/30"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-[#49454d] dark:text-[#cec0e4] block mb-1">
                      Teléfono Móvil (WhatsApp) *
                    </label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="987 654 321"
                      className="w-full bg-white dark:bg-[#170e2e] rounded-xl px-3.5 py-2.5 text-[13px] text-[#0b041d] dark:text-white border border-[#e4e2de] dark:border-[#2d214a] font-mono focus:outline-none focus:ring-2 focus:ring-[#6844c7]/30"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-[#49454d] dark:text-[#cec0e4] block mb-1">
                    Correo Electrónico (Boleta digital) *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="tu-correo@ejemplo.com"
                    className="w-full bg-white dark:bg-[#170e2e] rounded-xl px-3.5 py-2.5 text-[13px] text-[#0b041d] dark:text-white border border-[#e4e2de] dark:border-[#2d214a] focus:outline-none focus:ring-2 focus:ring-[#6844c7]/30"
                  />
                </div>

                {fulfillmentMode === 'digital' ? (
                  <div className="rounded-xl bg-[#e8ddff]/45 dark:bg-[#1d1238] border border-[#6844c7]/40 p-3 text-[11px] text-[#21005e] dark:text-[#e8ddff] flex items-start gap-2.5">
                    <FileText className="w-4 h-4 text-[#6844c7] dark:text-[#c4b0ff] shrink-0 mt-0.5" />
                    <div>
                      <strong className="block">Entrega Digital Inmediata (PDF)</strong>
                      <span className="text-[#49454d] dark:text-[#cec0e4]">
                        No necesitas dirección física. Al finalizar el pago podrás descargar tu PDF al instante y recibirás la boleta en <strong>{email || 'tu correo'}</strong>.
                      </span>
                    </div>
                  </div>
                ) : fulfillmentMode === 'retiro' ? (
                  <div>
                    <label className="text-[11px] font-bold text-[#49454d] dark:text-[#cec0e4] block mb-1">
                      Selecciona la Sede de Retiro (Gratis)
                    </label>
                    <select
                      value={pickupStoreId}
                      onChange={(e) => setPickupStoreId(e.target.value)}
                      className="w-full bg-white dark:bg-[#170e2e] rounded-xl px-3 py-2.5 text-[12px] font-semibold text-[#0b041d] dark:text-white border border-[#e4e2de] dark:border-[#2d214a] focus:outline-none cursor-pointer"
                    >
                      {PICKUP_STORES.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.name}
                        </option>
                      ))}
                    </select>
                    <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold mt-1 inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {selectedStore.hours}
                    </span>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] font-bold text-[#49454d] dark:text-[#cec0e4] block mb-1">
                          Departamento / Cobertura
                        </label>
                        <select
                          value={regionId}
                          onChange={(e) => setRegionId(e.target.value)}
                          className="w-full bg-white dark:bg-[#170e2e] rounded-xl px-3 py-2.5 text-[12px] font-semibold text-[#0b041d] dark:text-white border border-[#e4e2de] dark:border-[#2d214a] focus:outline-none cursor-pointer"
                        >
                          {SHIPPING_REGIONS.map((reg) => (
                            <option key={reg.id} value={reg.id}>
                              {reg.label} — S/ {reg.rate}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-[#49454d] dark:text-[#cec0e4] block mb-1">
                          Distrito *
                        </label>
                        <input
                          type="text"
                          required
                          value={district}
                          onChange={(e) => setDistrict(e.target.value)}
                          placeholder="San Borja / Miraflores"
                          className="w-full bg-white dark:bg-[#170e2e] rounded-xl px-3.5 py-2.5 text-[13px] text-[#0b041d] dark:text-white border border-[#e4e2de] dark:border-[#2d214a] focus:outline-none focus:ring-2 focus:ring-[#6844c7]/30"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-[#49454d] dark:text-[#cec0e4] block mb-1">
                        Dirección de Entrega *
                      </label>
                      <div className="relative flex items-center">
                        <MapPin className="w-4 h-4 text-[#6844c7] dark:text-[#c4b0ff] absolute left-3 pointer-events-none" />
                        <input
                          type="text"
                          required
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          placeholder="Av. Javier Prado Este 2140"
                          className="w-full bg-white dark:bg-[#170e2e] rounded-xl pl-9 pr-3.5 py-2.5 text-[13px] text-[#0b041d] dark:text-white border border-[#e4e2de] dark:border-[#2d214a] focus:outline-none focus:ring-2 focus:ring-[#6844c7]/30"
                        />
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setCheckoutStep(1)}
                    className="px-4 py-3.5 rounded-xl bg-[#efeeea] dark:bg-[#241b36] hover:bg-[#e4e2de] dark:hover:bg-[#31244a] text-[#0b041d] dark:text-white text-[13px] font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Atrás</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleStep2Continue}
                    className="flex-1 py-3.5 px-5 rounded-xl bg-[#0b041d] dark:bg-[#6844c7] hover:bg-[#6844c7] dark:hover:bg-[#5028ad] text-white text-[14px] font-bold flex items-center justify-center gap-2 shadow-lg transition-all cursor-pointer"
                  >
                    <span>Continuar a Pasarela de Pago</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Step 3: Store Payment Gateway Methods */}
            {checkoutStep === 3 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 bg-[#e8ddff]/35 dark:bg-[#231545] border border-[#6844c7]/40 rounded-xl px-3.5 py-2 text-[11px]">
                <div className="min-w-0">
                  <span className="font-bold text-[#0b041d] dark:text-white block truncate">
                    {customerName} · {documentType === 'factura' ? 'RUC' : 'DNI'} {documentNumber}
                  </span>
                  <span className="text-[#49454d] dark:text-[#cec0e4] block truncate">
                    {fulfillmentMode === 'digital'
                      ? `PDF digital a ${email}`
                      : fulfillmentMode === 'retiro'
                        ? selectedStore.name
                        : `${address}, ${district}`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setCheckoutStep(2)}
                  className="font-extrabold text-[#6844c7] dark:text-[#c4b0ff] hover:underline shrink-0 cursor-pointer"
                >
                  Editar
                </button>
              </div>

            <div className="space-y-2.5">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#6844c7] dark:text-[#c4b0ff] block">
                Paso 3 de 3 · Pasarela de Pago (Elige cómo pagar)
              </span>

              {/* Option A: Tarjeta VISA / Mastercard */}
              <div
                className={`rounded-xl border transition-all overflow-hidden ${
                  paymentMethod === 'Tarjeta VISA'
                    ? 'bg-[#e8ddff]/35 dark:bg-[#231545] border-[#6844c7]'
                    : 'bg-[#f5f3ef] dark:bg-[#0b041d] border-[#e4e2de] dark:border-[#2d214a]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setPaymentMethod('Tarjeta VISA')}
                  className="w-full p-3.5 text-left flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                        paymentMethod === 'Tarjeta VISA' ? 'border-[#6844c7]' : 'border-[#7a757d]'
                      }`}
                    >
                      {paymentMethod === 'Tarjeta VISA' && (
                        <span className="w-2 h-2 rounded-full bg-[#6844c7]" />
                      )}
                    </span>
                    <div>
                      <span className="text-[13px] font-bold text-[#0b041d] dark:text-white block">
                        Tarjeta de Crédito o Débito (VISA / Mastercard)
                      </span>
                      <span className="text-[11px] text-[#49454d] dark:text-[#cec0e4] block">
                        Hasta 3 cuotas sin intereses con BBVA, BCP e Interbank
                      </span>
                    </div>
                  </div>
                  <CreditCard className="w-5 h-5 text-[#6844c7] dark:text-[#c4b0ff] shrink-0" />
                </button>

                {paymentMethod === 'Tarjeta VISA' && (
                  <div className="px-4 pb-4 pt-1 space-y-2.5 border-t border-[#e4e2de]/60 dark:border-[#36255d]">
                    <div>
                      <label className="text-[10px] font-bold text-[#49454d] dark:text-[#cec0e4] block mb-1">
                        Número de Tarjeta
                      </label>
                      <input
                        type="text"
                        value={cardNumber}
                        onChange={(e) => setCardNumber(formatCardInput(e.target.value))}
                        placeholder="4557 8801 2345 6789"
                        className="w-full bg-white dark:bg-[#140b29] rounded-lg px-3 py-2 text-[12px] font-mono text-[#0b041d] dark:text-white border border-[#e4e2de] dark:border-[#2d214a] focus:outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={cardExpiry}
                        onChange={(e) => setCardExpiry(e.target.value.slice(0, 5))}
                        placeholder="MM/AA"
                        className="bg-white dark:bg-[#140b29] rounded-lg px-3 py-2 text-[12px] font-mono text-[#0b041d] dark:text-white border border-[#e4e2de] dark:border-[#2d214a] focus:outline-none"
                      />
                      <input
                        type="password"
                        value={cardCvv}
                        onChange={(e) => setCardCvv(e.target.value.slice(0, 4))}
                        placeholder="CVV"
                        className="bg-white dark:bg-[#140b29] rounded-lg px-3 py-2 text-[12px] font-mono text-[#0b041d] dark:text-white border border-[#e4e2de] dark:border-[#2d214a] focus:outline-none"
                      />
                      <select
                        value={installments}
                        onChange={(e) => setInstallments(e.target.value)}
                        className="bg-white dark:bg-[#140b29] rounded-lg px-2 py-2 text-[11px] font-bold text-[#0b041d] dark:text-white border border-[#e4e2de] dark:border-[#2d214a] focus:outline-none cursor-pointer"
                      >
                        <option value="1">1 cuota</option>
                        <option value="3">3 cuotas s/i</option>
                        <option value="6">6 cuotas</option>
                      </select>
                    </div>
                    <input
                      type="text"
                      value={cardHolder}
                      onChange={(e) => setCardHolder(e.target.value.toUpperCase())}
                      placeholder="Nombre impreso en la tarjeta"
                      className="w-full bg-white dark:bg-[#140b29] rounded-lg px-3 py-2 text-[11px] font-semibold text-[#0b041d] dark:text-white border border-[#e4e2de] dark:border-[#2d214a] focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {/* Option B: Billetera Digital Yape / Plin QR */}
              <div
                className={`rounded-xl border transition-all overflow-hidden ${
                  paymentMethod === 'Yape / Plin QR'
                    ? 'bg-[#e8ddff]/35 dark:bg-[#231545] border-[#6844c7]'
                    : 'bg-[#f5f3ef] dark:bg-[#0b041d] border-[#e4e2de] dark:border-[#2d214a]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setPaymentMethod('Yape / Plin QR')}
                  className="w-full p-3.5 text-left flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                        paymentMethod === 'Yape / Plin QR' ? 'border-[#6844c7]' : 'border-[#7a757d]'
                      }`}
                    >
                      {paymentMethod === 'Yape / Plin QR' && (
                        <span className="w-2 h-2 rounded-full bg-[#6844c7]" />
                      )}
                    </span>
                    <div>
                      <span className="text-[13px] font-bold text-[#0b041d] dark:text-white block">
                        Billetera Digital (Yape / Plin / QR)
                      </span>
                      <span className="text-[11px] text-[#49454d] dark:text-[#cec0e4] block">
                        Escanea el QR oficial e ingresa tu código de operación
                      </span>
                    </div>
                  </div>
                  <QrCode className="w-5 h-5 text-[#6844c7] dark:text-[#c4b0ff] shrink-0" />
                </button>

                {paymentMethod === 'Yape / Plin QR' && (
                  <div className="px-4 pb-4 pt-3 border-t border-[#e4e2de]/60 dark:border-[#36255d] space-y-3">
                    {/* Wallet selector + live QR expiration */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 bg-white dark:bg-[#140b29] p-1 rounded-lg border border-[#e4e2de] dark:border-[#2d214a]">
                        <button
                          type="button"
                          onClick={() => setWalletBrand('Yape')}
                          className={`px-3 py-1 rounded-md text-[11px] font-extrabold transition-colors cursor-pointer ${
                            walletBrand === 'Yape'
                              ? 'bg-[#742284] text-white'
                              : 'text-[#49454d] dark:text-[#cec0e4] hover:text-[#0b041d]'
                          }`}
                        >
                          Yape
                        </button>
                        <button
                          type="button"
                          onClick={() => setWalletBrand('Plin')}
                          className={`px-3 py-1 rounded-md text-[11px] font-extrabold transition-colors cursor-pointer ${
                            walletBrand === 'Plin'
                              ? 'bg-[#00A5B5] text-white'
                              : 'text-[#49454d] dark:text-[#cec0e4] hover:text-[#0b041d]'
                          }`}
                        >
                          Plin
                        </button>
                      </div>
                      <span className="text-[11px] font-mono font-bold text-[#49454d] dark:text-[#cec0e4] flex items-center gap-1 tabular-nums">
                        <Clock className="w-3.5 h-3.5 text-[#6844c7] dark:text-[#c4b0ff]" />
                        Expira en {formatTimer(qrSecondsLeft)}
                      </span>
                    </div>

                    {/* Authentic Scannable QR Card */}
                    <div className="bg-white dark:bg-[#140b29] rounded-xl p-3.5 border border-[#e4e2de] dark:border-[#2d214a] flex flex-col sm:flex-row items-center gap-4">
                      <div className="relative shrink-0 flex flex-col items-center gap-1.5">
                        <div
                          onClick={() => setQrZoomOpen(true)}
                          title="Clic para ampliar QR"
                          className={`relative w-36 h-36 bg-white p-2 rounded-xl border-2 cursor-pointer shadow-sm transition-transform hover:scale-[1.02] ${
                            walletBrand === 'Yape' ? 'border-[#742284]' : 'border-[#00A5B5]'
                          }`}
                        >
                          {qrDataUrl ? (
                            <img
                              src={qrDataUrl}
                              alt={`Código QR ${walletBrand} CALIFORNIA`}
                              className="w-full h-full object-contain"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <QrCode className="w-16 h-16 text-[#241b36]" />
                            </div>
                          )}
                          {/* Authentic center brand badge (safe inside ECC-H quiet zone) */}
                          <span
                            className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-lg text-white text-[11px] font-black flex items-center justify-center shadow-md ring-2 ring-white ${
                              walletBrand === 'Yape' ? 'bg-[#742284]' : 'bg-[#00A5B5]'
                            }`}
                          >
                            {walletBrand === 'Yape' ? 'Y' : 'P'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setQrZoomOpen(true)}
                          className="text-[11px] font-bold text-[#6844c7] dark:text-[#c4b0ff] hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <Maximize2 className="w-3 h-3" />
                          <span>Ampliar QR</span>
                        </button>
                      </div>

                      <div className="flex-1 min-w-0 w-full space-y-2">
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#7a757d] dark:text-[#a89bc2] block">
                            Titular verificado ({walletBrand})
                          </span>
                          <p className="text-[12px] font-extrabold text-[#0b041d] dark:text-white truncate">
                            CALIFORNIA LIBROS &amp; MANGA S.A.C.
                          </p>
                        </div>

                        <div className="flex items-center justify-between gap-2 bg-[#f5f3ef] dark:bg-[#1d1338] rounded-lg px-2.5 py-1.5 text-[11px]">
                          <div>
                            <span className="text-[#49454d] dark:text-[#cec0e4] block text-[10px]">
                              Celular {walletBrand}
                            </span>
                            <span className="font-mono font-bold text-[#0b041d] dark:text-white">
                              987 654 321
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText('987654321').catch(() => {});
                              onShowToast('Número copiado', '987 654 321 copiado al portapapeles', 'info');
                            }}
                            className="p-1.5 rounded-md bg-white dark:bg-[#140b29] text-[#6844c7] dark:text-[#c4b0ff] hover:bg-[#e8ddff]/50 cursor-pointer"
                            title="Copiar número"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums flex-wrap">
                          <span className="text-[#49454d] dark:text-[#cec0e4]">
                            Monto exacto: <strong className="text-[#0b041d] dark:text-white">S/ {grandTotal.toFixed(2)}</strong>
                          </span>
                          <div className="flex items-center gap-2.5">
                            {qrSessionId && (
                              <button
                                type="button"
                                onClick={() => {
                                  window.open(
                                    `${window.location.origin}/pago-movil/${qrSessionId}`,
                                    '_blank',
                                    'noopener,noreferrer'
                                  );
                                }}
                                className="text-[#49454d] dark:text-[#cec0e4] font-semibold hover:text-[#6844c7] dark:hover:text-[#c4b0ff] hover:underline cursor-pointer"
                              >
                                Probar en pestaña
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setQrRefCode(`CAL-${Math.floor(1000 + Math.random() * 9000)}`);
                                setQrSecondsLeft(600);
                                setYapeCode('');
                              }}
                              className="text-[#6844c7] dark:text-[#c4b0ff] font-bold hover:underline inline-flex items-center gap-1 cursor-pointer"
                            >
                              <RefreshCw className="w-3 h-3" />
                              <span>Renovar QR</span>
                            </button>
                          </div>
                        </div>

                        {qrSessionId && (
                          <div
                            className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold flex items-center gap-2 ${
                              qrSessionStatus === 'paid'
                                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-300/60 dark:border-emerald-700/50'
                                : 'bg-[#f5f3ef] dark:bg-[#1d1338] text-[#49454d] dark:text-[#cec0e4] border border-[#e4e2de] dark:border-[#2d214a]'
                            }`}
                          >
                            {qrSessionStatus === 'paid' ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                <span>¡Pago autorizado desde el celular! (Op. {yapeCode})</span>
                              </>
                            ) : (
                              <>
                                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse shrink-0" />
                                <span className="min-w-0 truncate">
                                  Escanea con tu celular ({qrPayUrl.replace(/^https?:\/\//, '').split('/')[0] || 'red local'})
                                </span>
                              </>
                            )}
                          </div>
                        )}

                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-[#49454d] dark:text-[#cec0e4] block">
                            N° de operación de tu constancia {walletBrand} (Ref. {qrRefCode}) *
                          </label>
                          <input
                            type="text"
                            value={yapeCode}
                            onChange={(e) => setYapeCode(e.target.value.replace(/[^a-zA-Z0-9-]/g, '').slice(0, 12))}
                            placeholder="Ingresa los 6+ dígitos (ej. 482910)"
                            className="w-full bg-[#f5f3ef] dark:bg-[#0b041d] rounded-lg px-2.5 py-1.5 text-[12px] font-mono text-[#0b041d] dark:text-white border border-[#e4e2de] dark:border-[#2d214a] focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Option C: Pago Contra Entrega (solo físico) */}
              {fulfillmentMode !== 'digital' && (
                <button
                  type="button"
                  onClick={() => setPaymentMethod('Contra entrega')}
                  className={`w-full p-3.5 rounded-xl border text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${
                    paymentMethod === 'Contra entrega'
                      ? 'bg-[#e8ddff]/35 dark:bg-[#231545] border-[#6844c7]'
                      : 'bg-[#f5f3ef] dark:bg-[#0b041d] border-[#e4e2de] dark:border-[#2d214a]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                        paymentMethod === 'Contra entrega'
                          ? 'border-[#6844c7]'
                          : 'border-[#7a757d]'
                      }`}
                    >
                      {paymentMethod === 'Contra entrega' && (
                        <span className="w-2 h-2 rounded-full bg-[#6844c7]" />
                      )}
                    </span>
                    <div>
                      <span className="text-[13px] font-bold text-[#0b041d] dark:text-white block">
                        Pago Contra Entrega / En Caja
                      </span>
                      <span className="text-[11px] text-[#49454d] dark:text-[#cec0e4] block">
                        Efectivo o POS móvil al recibir tu pedido o al recoger en tienda
                      </span>
                    </div>
                  </div>
                  <Banknote className="w-5 h-5 text-[#0b041d] dark:text-white shrink-0" />
                </button>
              )}
            </div>

            {/* Security Notice */}
            <div className="bg-[#f5f3ef] dark:bg-[#0b041d] rounded-xl p-3 flex items-start gap-2.5 text-[11px] text-[#49454d] dark:text-[#cec0e4]">
              <ShieldCheck className="w-4 h-4 text-[#6844c7] dark:text-[#c4b0ff] shrink-0 mt-0.5" />
              <span>
                {fulfillmentMode === 'digital'
                  ? 'Entrega Digital PDF: Al confirmar tu pago podrás descargar tus títulos en PDF al instante junto a tu comprobante SUNAT.'
                  : 'Tienda Virtual CALIFORNIA Perú: Se emitirá un comprobante electrónico y recibirás una notificación Push al confirmar tu pago y en cada cambio de envío.'}
              </span>
            </div>

            {getBrowserPushPermission() === 'default' && (
              <button
                type="button"
                onClick={async () => {
                  const res = await requestBrowserPushPermission();
                  if (res === 'granted') {
                    onShowToast(
                      'Avisos Push activados en este dispositivo',
                      'Apenas confirmes tu pago te avisaremos en pantalla y notificación móvil.',
                      'success',
                      true
                    );
                  }
                }}
                className="w-full py-2.5 px-3 rounded-xl bg-[#e8ddff]/70 dark:bg-[#241b36] hover:bg-[#e8ddff] dark:hover:bg-[#31244a] text-[#21005e] dark:text-[#e8ddff] text-[12px] font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <BellRing className="w-3.5 h-3.5 text-[#6844c7] dark:text-[#c4b0ff]" />
                <span>Activar notificación móvil al confirmar pago</span>
              </button>
            )}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setCheckoutStep(2)}
                className="px-4 py-3.5 rounded-xl bg-[#efeeea] dark:bg-[#241b36] hover:bg-[#e4e2de] dark:hover:bg-[#31244a] text-[#0b041d] dark:text-white text-[13px] font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Atrás</span>
              </button>
              <button
                type="submit"
                disabled={cart.length === 0 || isProcessingPayment}
                className="flex-1 py-3.5 px-5 rounded-xl bg-[#0b041d] dark:bg-[#6844c7] hover:bg-[#6844c7] dark:hover:bg-[#5028ad] text-white text-[14px] font-bold flex items-center justify-center gap-2 shadow-lg transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed tabular-nums"
              >
                {isProcessingPayment ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Procesando Pago Seguro...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-[#e8ddff]" />
                    <span>Pagar y Confirmar • S/ {grandTotal.toFixed(2)}</span>
                  </>
                )}
              </button>
            </div>
            </div>
            )}
          </form>
        </aside>
      </div>

      {/* Image Zoom Lightbox Modal */}
      {zoomOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0b041d]/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setZoomOpen(false)}
        >
          <div
            className="relative max-w-lg w-full bg-white dark:bg-[#170e2e] rounded-2xl p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomOpen(false)}
              aria-label="Cerrar zoom"
              className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-[#0b041d] text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="w-full aspect-[2/3] rounded-xl overflow-hidden bg-[#241b36]">
              <CoverImage
                src={activeImage}
                alt={product.title}
                title={product.title}
                className="w-full h-full object-contain"
              />
            </div>
            <p className="text-center text-[13px] font-bold text-[#0b041d] dark:text-white mt-3">
              {product.title} — Vista {galleryItems[selectedThumbIdx]?.label}
            </p>
          </div>
        </div>
      )}

      {/* Store-style SUNAT Receipt Confirmation Modal */}
      {confirmedOrder && (
        <div
          className="fixed inset-0 z-50 bg-[#0b041d]/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setConfirmedOrder(null)}
        >
          <div
            className="bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] rounded-2xl max-w-lg w-full p-6 sm:p-7 shadow-2xl space-y-5 relative max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setConfirmedOrder(null)}
              aria-label="Cerrar"
              className="absolute top-4 right-4 text-[#49454d] dark:text-[#cec0e4] hover:text-[#0b041d] dark:hover:text-white p-1 rounded-full hover:bg-[#efeeea] dark:hover:bg-[#241b36] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div>
                <span className="text-[11px] font-black uppercase tracking-wider text-[#6844c7] dark:text-[#c4b0ff] block">
                  Compra Exitosa • CALIFORNIA Perú
                </span>
                <h3 className="text-[20px] font-extrabold text-[#0b041d] dark:text-white">
                  ¡Gracias por tu compra!
                </h3>
                <p className="text-[12px] text-[#49454d] dark:text-[#cec0e4]">
                  Comprobante enviado a <strong className="text-[#0b041d] dark:text-white">{confirmedOrder.email}</strong>
                </p>
              </div>
            </div>

            {/* Electronic Receipt Ticket */}
            <div className="bg-[#f5f3ef] dark:bg-[#0b041d] rounded-2xl p-4 sm:p-5 border border-dashed border-[#cac4cd] dark:border-[#3a2b5c] space-y-3 text-[12px]">
              <div className="flex items-center justify-between border-b border-[#e4e2de] dark:border-[#241b36] pb-2.5">
                <div className="flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-[#6844c7] dark:text-[#c4b0ff]" />
                  <div>
                    <span className="font-black text-[#0b041d] dark:text-white block uppercase">
                      {confirmedOrder.documentType === 'factura'
                        ? `FACTURA ELECTRÓNICA F001-${confirmedOrder.id.replace(/\D/g, '').slice(-5).padStart(5, '0')}`
                        : `BOLETA DE VENTA ELECTRÓNICA B001-${confirmedOrder.id.replace(/\D/g, '').slice(-5).padStart(5, '0')}`}
                    </span>
                    <span className="text-[10px] text-[#49454d] dark:text-[#cec0e4] font-mono">
                      RUC Emisor: 20609912341 • CALIFORNIA LIBROS S.A.C.
                    </span>
                  </div>
                </div>
                <span className="font-mono font-bold text-[#6844c7] dark:text-[#c4b0ff]">
                  #{confirmedOrder.id}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div>
                  <span className="text-[#49454d] dark:text-[#cec0e4] block">Cliente:</span>
                  <strong className="text-[#0b041d] dark:text-white">{confirmedOrder.customerName}</strong>
                </div>
                <div>
                  <span className="text-[#49454d] dark:text-[#cec0e4] block">
                    {confirmedOrder.documentType === 'factura' ? 'RUC:' : 'DNI:'}
                  </span>
                  <strong className="font-mono text-[#0b041d] dark:text-white">
                    {confirmedOrder.documentNumber}
                  </strong>
                </div>
                <div className="col-span-2">
                  <span className="text-[#49454d] dark:text-[#cec0e4] block">
                    {confirmedOrder.deliveryMode === 'retiro' ? 'Punto de Retiro:' : 'Entrega:'}
                  </span>
                  <strong className="text-[#0b041d] dark:text-white">
                    {confirmedOrder.address} ({confirmedOrder.district})
                  </strong>
                </div>
              </div>

              <div className="border-t border-[#e4e2de] dark:border-[#241b36] pt-2.5 space-y-1.5">
                {confirmedOrder.items.map((it) => (
                  <div key={it.sku} className="flex justify-between">
                    <span className="text-[#1b1c1a] dark:text-[#e8ddff] truncate pr-2">
                      {it.qty}x {it.title}
                    </span>
                    <span className="font-bold text-[#0b041d] dark:text-white tabular-nums shrink-0">
                      S/ {(it.price * it.qty).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="border-t border-[#e4e2de] dark:border-[#241b36] pt-2.5 flex items-center justify-between">
                <div className="space-y-0.5 text-[11px] text-[#49454d] dark:text-[#cec0e4] tabular-nums">
                  <span className="block">
                    Op. Gravada (Prod.): S/ {(Math.max(0, confirmedOrder.subtotal - confirmedOrder.discount) / 1.18).toFixed(2)}
                  </span>
                  <span className="block">
                    IGV (18%): S/ {(Math.max(0, confirmedOrder.subtotal - confirmedOrder.discount) - Math.max(0, confirmedOrder.subtotal - confirmedOrder.discount) / 1.18).toFixed(2)}
                  </span>
                  <span className="block font-bold text-[#6844c7] dark:text-[#c4b0ff]">
                    Pagado con {confirmedOrder.paymentMethod}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-bold text-[#49454d] dark:text-[#cec0e4] block">
                    IMPORTE TOTAL
                  </span>
                  <span className="text-[22px] font-black text-[#0b041d] dark:text-white tabular-nums">
                    S/ {confirmedOrder.total.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>

            {(confirmedOrder.department === 'Entrega Digital (PDF)' ||
              confirmedOrder.pickupStore?.includes('Digital PDF')) && (
              <div className="rounded-2xl bg-[#e8ddff]/50 dark:bg-[#231545] border border-[#6844c7]/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#6844c7] dark:text-[#c4b0ff] block">
                    Edición Digital Lista
                  </span>
                  <p className="text-[12px] font-bold text-[#0b041d] dark:text-white">
                    Descarga tu ejemplar digital en PDF ahora mismo
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void downloadDigitalEditionPdf(confirmedOrder, allProducts);
                    onShowToast(
                      'Edición Digital descargada',
                      `Edicion-Digital-${confirmedOrder.id}.pdf`,
                      'success'
                    );
                  }}
                  className="py-2.5 px-4 rounded-xl bg-[#6844c7] hover:bg-[#5028ad] text-white text-[12px] font-bold flex items-center justify-center gap-1.5 shadow cursor-pointer shrink-0"
                >
                  <FileText className="w-4 h-4" />
                  <span>Descargar Libro PDF</span>
                </button>
              </div>
            )}

            <div
              className={`grid grid-cols-1 ${
                account.isSignedIn && account.role === 'admin'
                  ? 'sm:grid-cols-3'
                  : 'sm:grid-cols-2'
              } gap-2.5 pt-1`}
            >
              <button
                type="button"
                onClick={() => {
                  downloadOrderReceiptPdf(confirmedOrder);
                  onShowToast(
                    'PDF descargado',
                    `${confirmedOrder.documentType === 'factura' ? 'Factura' : 'Boleta'}-${confirmedOrder.id}.pdf`
                  );
                }}
                className="py-2.5 px-3 rounded-xl bg-[#0b041d] dark:bg-[#241b36] hover:bg-[#6844c7] text-white text-[12px] font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>Comprobante PDF</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmedOrder(null);
                  onNavigate('catalogo', 'all');
                }}
                className="py-2.5 px-3 rounded-xl bg-[#efeeea] dark:bg-[#241b36] hover:bg-[#e4e2de] dark:hover:bg-[#31244a] text-[#0b041d] dark:text-white text-[12px] font-bold transition-colors cursor-pointer"
              >
                Seguir Comprando
              </button>
              {account.isSignedIn && account.role === 'admin' && (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmedOrder(null);
                    onNavigate('admin');
                  }}
                  className="py-2.5 px-3 rounded-xl bg-[#6844c7] hover:bg-[#5028ad] text-white text-[12px] font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>Panel Admin</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Expanded Realistic QR Modal */}
      {qrZoomOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0b041d]/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setQrZoomOpen(false)}
        >
          <div
            className="bg-white dark:bg-[#170e2e] border border-[#efeeea] dark:border-[#2d214a] rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4 relative text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setQrZoomOpen(false)}
              aria-label="Cerrar QR"
              className="absolute top-4 right-4 text-[#49454d] dark:text-[#cec0e4] hover:text-[#0b041d] dark:hover:text-white p-1 rounded-full hover:bg-[#efeeea] dark:hover:bg-[#241b36] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="space-y-1">
              <span
                className={`inline-block px-3 py-1 rounded-full text-[11px] font-black text-white ${
                  walletBrand === 'Yape' ? 'bg-[#742284]' : 'bg-[#00A5B5]'
                }`}
              >
                Pago QR Oficial {walletBrand}
              </span>
              <h3 className="text-[18px] font-extrabold text-[#0b041d] dark:text-white">
                CALIFORNIA LIBROS &amp; MANGA
              </h3>
              <p className="text-[12px] text-[#49454d] dark:text-[#cec0e4]">
                Ref. {qrRefCode} · Expira en {formatTimer(qrSecondsLeft)}
              </p>
            </div>

            <div
              className={`mx-auto w-60 h-60 bg-white p-3 rounded-2xl border-4 shadow-md relative flex items-center justify-center ${
                walletBrand === 'Yape' ? 'border-[#742284]' : 'border-[#00A5B5]'
              }`}
            >
              {qrDataUrl && (
                <img
                  src={qrDataUrl}
                  alt={`QR ampliado ${walletBrand}`}
                  className="w-full h-full object-contain"
                />
              )}
              <span
                className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-xl text-white text-[16px] font-black flex items-center justify-center shadow-lg ring-4 ring-white ${
                  walletBrand === 'Yape' ? 'bg-[#742284]' : 'bg-[#00A5B5]'
                }`}
              >
                {walletBrand === 'Yape' ? 'Y' : 'P'}
              </span>
            </div>

            <div className="bg-[#f5f3ef] dark:bg-[#0b041d] rounded-xl p-3 text-left text-[12px] space-y-1">
              <p className="font-bold text-[#0b041d] dark:text-white flex items-center justify-between">
                <span>Monto a pagar:</span>
                <span className="text-[16px] text-[#6844c7] dark:text-[#c4b0ff] tabular-nums">
                  S/ {grandTotal.toFixed(2)}
                </span>
              </p>
              <p className="text-[#49454d] dark:text-[#cec0e4] text-[11px]">
                1. Abre tu app <strong>{walletBrand}</strong> y toca <strong>Escanear QR</strong>.
              </p>
              <p className="text-[#49454d] dark:text-[#cec0e4] text-[11px]">
                2. Verifica el monto exacto y confirma tu pago al <strong>987 654 321</strong>.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setQrZoomOpen(false)}
              className="w-full py-2.5 rounded-xl bg-[#0b041d] dark:bg-[#6844c7] text-white text-[13px] font-bold hover:bg-[#6844c7] dark:hover:bg-[#5028ad] transition-colors cursor-pointer"
            >
              Listo, continuar con el pedido
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
