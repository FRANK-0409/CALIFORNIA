import React, { useMemo, useState } from 'react';
import {
  Package,
  ShoppingBag,
  BarChart3,
  Store,
  RefreshCw,
  Plus,
  Search,
  Edit3,
  Sliders,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Clock,
  DollarSign,
  Layers,
  X,
  Eye,
  Trash2,
  Sun,
  Moon,
  FileDown,
  Bell,
  Users,
  MessageSquare,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Upload,
} from 'lucide-react';
import {
  CategoryKey,
  Order,
  OrderStatus,
  PageRoute,
  Product,
  ProductReview,
  StoredUserAccount,
  SupportTicket,
  UserAccount,
} from '../types';
import { BrandLogo, CoverImage, AvatarImage } from '../components/BrandLogo';
import { AdminAnalyticsSection } from '../components/AdminAnalyticsSection';
import {
  AdminCustomersSection,
  AdminSupportReviewsSection,
} from '../components/AdminCommunitySection';
import { groupProductsBySeries } from '../utils/seriesGrouping';
import { downloadAdminInventoryPdf, downloadOrderReceiptPdf } from '../utils/pdfReceipt';

interface AdminDashboardPageProps {
  products: Product[];
  orders: Order[];
  registeredUsers?: StoredUserAccount[];
  registeredEmails?: string[];
  reviews?: ProductReview[];
  tickets?: SupportTicket[];
  onUpdateStock: (sku: string, newStock: number) => void;
  onCreateProduct: (product: Product) => void;
  onUpdateProduct: (product: Product) => void;
  onDeleteProduct: (sku: string) => void;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => void;
  onUpdateOrderTracking?: (orderId: string, courierName: string, trackingCode: string) => void;
  onDeleteReview?: (reviewId: string) => void;
  onUpdateTicketStatus?: (ticketId: string, status: SupportTicket['status']) => void;
  onNavigate: (route: PageRoute, category?: CategoryKey | 'all') => void;
  onSyncDatabase?: () => Promise<boolean>;
  onShowToast: (title: string, subtitle?: string, variant?: 'success' | 'info' | 'warning') => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  account: UserAccount;
  onOpenAccount: () => void;
}

type AdminTab = 'inventory' | 'orders' | 'analytics' | 'customers' | 'support';

const CATEGORY_LABELS: Record<CategoryKey, string> = {
  mangas: 'Manga',
  'novelas-ligeras': 'Novela Ligera',
  libros: 'Literatura',
  comics: 'Cómic',
  accesorios: 'Accesorio',
};

function compressCoverImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagen no compatible.'));
      img.onload = () => {
        const maxWidth = 480;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result || ''));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

const STATUS_BADGE: Record<OrderStatus, { label: string; classes: string }> = {
  pendiente: { label: 'Pendiente', classes: 'bg-amber-100 text-amber-900' },
  preparacion: { label: 'Preparado', classes: 'bg-[#e8ddff] text-[#310082]' },
  enviado: { label: 'Enviado', classes: 'bg-sky-100 text-sky-900' },
  completado: { label: 'Entregado', classes: 'bg-emerald-100 text-emerald-800' },
};

export const AdminDashboardPage: React.FC<AdminDashboardPageProps> = ({
  products,
  orders,
  registeredUsers = [],
  registeredEmails = [],
  reviews = [],
  tickets = [],
  onUpdateStock,
  onCreateProduct,
  onUpdateProduct,
  onDeleteProduct,
  onUpdateOrderStatus,
  onUpdateOrderTracking,
  onDeleteReview,
  onUpdateTicketStatus,
  onNavigate,
  onSyncDatabase,
  onShowToast,
  theme,
  onToggleTheme,
  account,
  onOpenAccount,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('analytics');
  const [adminSearch, setAdminSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryKey | 'all'>('all');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out' | 'promo'>('all');
  const [orderStatusFilter, setOrderStatusFilter] = useState<OrderStatus | 'all'>('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [inventoryPage, setInventoryPage] = useState(1);
  const [expandedSeriesKeys, setExpandedSeriesKeys] = useState<Record<string, boolean>>({});
  const [isSyncing, setIsSyncing] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [trackingCourier, setTrackingCourier] = useState('Olva Courier');
  const [trackingCodeInput, setTrackingCodeInput] = useState('');
  const INVENTORY_PAGE_SIZE = 25;

  const [stockTarget, setStockTarget] = useState<Product | null>(null);
  const [stockValue, setStockValue] = useState(0);

  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingSku, setEditingSku] = useState<string | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formAuthor, setFormAuthor] = useState('');
  const [formPublisher, setFormPublisher] = useState('');
  const [formCategory, setFormCategory] = useState<CategoryKey>('mangas');
  const [formPrice, setFormPrice] = useState('42.00');
  const [formPrevPrice, setFormPrevPrice] = useState('');
  const [formStock, setFormStock] = useState('10');
  const [formIsbn, setFormIsbn] = useState('');
  const [formLanguage, setFormLanguage] = useState('Español');
  const [formFormat, setFormFormat] = useState('Rústica Editorial');
  const [formSynopsis, setFormSynopsis] = useState('');
  const [formImage, setFormImage] = useState('');
  const [isUploadingCover, setIsUploadingCover] = useState(false);

  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const totalRevenue = useMemo(
    () => orders.reduce((acc, o) => acc + o.total, 0),
    [orders]
  );
  const totalStockUnits = useMemo(
    () => products.reduce((acc, p) => acc + p.stock, 0),
    [products]
  );
  const lowStockCount = useMemo(
    () => products.filter((p) => p.stock > 0 && p.stock <= 4).length,
    [products]
  );
  const outOfStockCount = useMemo(
    () => products.filter((p) => p.stock === 0).length,
    [products]
  );
  const pendingOrdersCount = useMemo(
    () => orders.filter((o) => o.status === 'pendiente' || o.status === 'preparacion').length,
    [orders]
  );

  const filteredProducts = useMemo(() => {
    const q = adminSearch.trim().toLowerCase();
    return products.filter((p) => {
      const matchCat = categoryFilter === 'all' || p.category === categoryFilter;
      const matchStock =
        stockFilter === 'all' ||
        (stockFilter === 'low' && p.stock > 0 && p.stock <= 4) ||
        (stockFilter === 'out' && p.stock === 0) ||
        (stockFilter === 'promo' && Boolean(p.discountBadge || p.prevPrice));
      const matchQ =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.author.toLowerCase().includes(q);
      return matchCat && matchStock && matchQ;
    });
  }, [products, adminSearch, categoryFilter, stockFilter]);

  const groupedInventory = useMemo(
    () => groupProductsBySeries(filteredProducts),
    [filteredProducts]
  );

  const inventoryTotalPages = Math.max(
    1,
    Math.ceil(groupedInventory.length / INVENTORY_PAGE_SIZE)
  );
  const safeInventoryPage = Math.min(inventoryPage, inventoryTotalPages);
  const paginatedInventory = useMemo(() => {
    const start = (safeInventoryPage - 1) * INVENTORY_PAGE_SIZE;
    return groupedInventory.slice(start, start + INVENTORY_PAGE_SIZE);
  }, [groupedInventory, safeInventoryPage]);

  const toggleSeriesExpand = (seriesKey: string) => {
    setExpandedSeriesKeys((prev) => ({ ...prev, [seriesKey]: !prev[seriesKey] }));
  };

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      const matchStatus = orderStatusFilter === 'all' || o.status === orderStatusFilter;
      const matchQ =
        !q ||
        o.id.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.documentNumber.toLowerCase().includes(q) ||
        o.email.toLowerCase().includes(q) ||
        o.paymentMethod.toLowerCase().includes(q);
      return matchStatus && matchQ;
    });
  }, [orders, orderStatusFilter, orderSearch]);

  const filteredOrdersRevenue = useMemo(
    () => filteredOrders.reduce((acc, o) => acc + o.total, 0),
    [filteredOrders]
  );

  const adminNavItems: {
    id: AdminTab;
    label: string;
    shortLabel: string;
    icon: React.FC<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: 'analytics', label: 'Estadísticas & Ingresos', shortLabel: 'Métricas', icon: BarChart3 },
    { id: 'inventory', label: 'Inventario & Stock', shortLabel: 'Inventario', icon: Package },
    {
      id: 'orders',
      label: 'Pedidos & Ventas',
      shortLabel: 'Pedidos',
      icon: ShoppingBag,
      badge: orders.length,
    },
    {
      id: 'customers',
      label: 'Clientes & Usuarios',
      shortLabel: 'Clientes',
      icon: Users,
      badge: registeredUsers.length,
    },
    {
      id: 'support',
      label: 'Soporte & Reseñas',
      shortLabel: 'Soporte',
      icon: MessageSquare,
      badge: tickets.length,
    },
  ];

  const categoryBreakdown = useMemo(() => {
    const keys: CategoryKey[] = ['mangas', 'novelas-ligeras', 'libros', 'comics', 'accesorios'];
    return keys.map((key) => {
      const items = products.filter((p) => p.category === key);
      const units = items.reduce((acc, p) => acc + p.stock, 0);
      const value = items.reduce((acc, p) => acc + p.price * p.stock, 0);
      return {
        key,
        label: CATEGORY_LABELS[key],
        skus: items.length,
        units,
        value,
      };
    });
  }, [products]);

  const handleSyncDatabase = async () => {
    setIsSyncing(true);
    try {
      if (onSyncDatabase) {
        await onSyncDatabase();
      }
      onShowToast('Base de datos CALIFORNIA sincronizada', 'Catálogo, reseñas y pedidos actualizados desde Supabase.');
    } finally {
      setIsSyncing(false);
    }
  };

  const openNewProductModal = () => {
    setEditingSku(null);
    setFormTitle('');
    setFormAuthor('');
    setFormPublisher('');
    setFormCategory('mangas');
    setFormPrice('42.00');
    setFormPrevPrice('');
    setFormStock('10');
    setFormIsbn('');
    setFormLanguage('Español');
    setFormFormat('Rústica Editorial');
    setFormSynopsis('');
    setFormImage('');
    setProductModalOpen(true);
  };

  const openEditProductModal = (product: Product) => {
    setEditingSku(product.sku);
    setFormTitle(product.title);
    setFormAuthor(product.author);
    setFormPublisher(product.publisher);
    setFormCategory(product.category);
    setFormPrice(product.price.toFixed(2));
    setFormPrevPrice(product.prevPrice ? product.prevPrice.toFixed(2) : '');
    setFormStock(String(product.stock));
    setFormIsbn(product.isbn);
    setFormLanguage(product.language || 'Español');
    setFormFormat(product.format || 'Rústica Editorial');
    setFormSynopsis(product.synopsis || '');
    setFormImage(product.image);
    setProductModalOpen(true);
  };

  const handleCoverFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onShowToast('Archivo no válido', 'Selecciona una imagen JPG, PNG o WebP.', 'warning');
      return;
    }
    setIsUploadingCover(true);
    try {
      const dataUrl = await compressCoverImageFile(file);
      setFormImage(dataUrl);
      onShowToast('Portada cargada', 'La imagen quedó lista para publicar.');
    } catch (err) {
      onShowToast(
        'Error al cargar portada',
        err instanceof Error ? err.message : 'Intenta con otra imagen.',
        'warning'
      );
    } finally {
      setIsUploadingCover(false);
    }
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedPrice = Math.max(1, Number(formPrice) || 35);
    const parsedPrevRaw = Number(formPrevPrice);
    const validPrevPrice =
      Number.isFinite(parsedPrevRaw) && parsedPrevRaw > parsedPrice
        ? Number(parsedPrevRaw.toFixed(2))
        : undefined;
    const computedDiscount = validPrevPrice
      ? `-${Math.round(((validPrevPrice - parsedPrice) / validPrevPrice) * 100)}%`
      : undefined;
    const parsedStock = Math.max(0, Math.floor(Number(formStock) || 0));

    if (!formTitle.trim() || !formAuthor.trim()) {
      onShowToast('Completa título y autor', undefined, 'warning');
      return;
    }

    if (editingSku) {
      const existing = products.find((p) => p.sku === editingSku);
      if (existing) {
        onUpdateProduct({
          ...existing,
          title: formTitle.trim(),
          shortTitle: formTitle.trim().slice(0, 32),
          author: formAuthor.trim(),
          publisher: formPublisher.trim() || existing.publisher,
          category: formCategory,
          categoryLabel: CATEGORY_LABELS[formCategory],
          price: parsedPrice,
          prevPrice: validPrevPrice,
          discountBadge: computedDiscount,
          stock: parsedStock,
          isbn: formIsbn.trim() || existing.isbn,
          language: formLanguage,
          format: formFormat,
          synopsis: formSynopsis.trim() || existing.synopsis,
          image: formImage.trim(),
        });
      }
    } else {
      const prefixMap: Record<CategoryKey, string> = {
        mangas: 'MNG',
        'novelas-ligeras': 'LNV',
        libros: 'LIB',
        comics: 'COM',
        accesorios: 'ACC',
      };
      const existingSkus = new Set(products.map((p) => p.sku));
      let counter = products.length + 1;
      let sku = `${prefixMap[formCategory]}-${String(counter).padStart(3, '0')}`;
      while (existingSkus.has(sku)) {
        counter += 1;
        sku = `${prefixMap[formCategory]}-${String(counter).padStart(3, '0')}`;
      }
      const newProduct: Product = {
        id: sku.toLowerCase(),
        sku,
        title: formTitle.trim(),
        shortTitle: formTitle.trim().slice(0, 32),
        author: formAuthor.trim(),
        publisher: formPublisher.trim() || 'CALIFORNIA Ediciones',
        category: formCategory,
        categoryLabel: CATEGORY_LABELS[formCategory],
        price: parsedPrice,
        prevPrice: validPrevPrice,
        discountBadge: computedDiscount,
        stock: parsedStock,
        image: formImage.trim(),
        rating: 4.9,
        reviews: 0,
        synopsis:
          formSynopsis.trim() ||
          `Edición oficial disponible en almacén central Lima de ${formTitle.trim()} por ${formAuthor.trim()}.`,
        format: formFormat,
        pages: formCategory === 'accesorios' ? 'Edición estándar' : '200 págs',
        language: formLanguage,
        dimensions: '13.5 x 20.0 cm',
        genre: CATEGORY_LABELS[formCategory],
        isbn: formIsbn.trim() || `978-612-${String(counter).padStart(6, '0')}-0`,
        isRecent: true,
      };
      onCreateProduct(newProduct);
    }

    setProductModalOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#fbf9f5] dark:bg-[#0b041d] flex transition-colors">
      {/* Left Fixed Sidebar */}
      <aside className="hidden lg:flex flex-col justify-between w-64 shrink-0 bg-white dark:bg-[#140b29] border-r border-[#efeeea] dark:border-[#2d214a] fixed inset-y-0 left-0 z-30 p-5">
        <div className="space-y-6">
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => onNavigate('inicio')}
              className="text-left cursor-pointer block"
            >
              <BrandLogo variant="portal" className="h-11 w-auto" />
            </button>
            <div className="bg-[#f5f3ef] dark:bg-[#1d1338] rounded-xl p-3 space-y-1 border border-transparent dark:border-[#2d214a]">
              <span className="text-[11px] font-extrabold text-[#0b041d] dark:text-white block">
                Portal Admin | CALIFORNIA
              </span>
              <span className="text-[10px] font-bold text-[#6844c7] dark:text-[#c4b0ff] block">
                CALIFORNIA Libros &amp; Manga Perú
              </span>
            </div>
          </div>

          <nav className="space-y-1.5">
            {adminNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-[13px] font-bold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#0b041d] dark:bg-[#6844c7] text-white shadow-sm'
                      : 'text-[#49454d] dark:text-[#cec0e4] hover:bg-[#efeeea] dark:hover:bg-[#241b36] hover:text-[#0b041d] dark:hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && (
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full tabular-nums ${
                        isActive
                          ? 'bg-[#6844c7] dark:bg-[#241b36] text-white'
                          : 'bg-[#e8ddff] dark:bg-[#311f5e] text-[#310082] dark:text-[#e8ddff]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}

            <div className="pt-3 border-t border-[#efeeea] dark:border-[#2d214a]">
              <button
                type="button"
                onClick={() => onNavigate('inicio')}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] font-bold text-[#6844c7] dark:text-[#c4b0ff] hover:bg-[#e8ddff]/50 dark:hover:bg-[#241b36] transition-all cursor-pointer"
              >
                <Store className="w-4 h-4" />
                <span>Vista Previa Tienda</span>
              </button>
            </div>
          </nav>
        </div>

        {/* Bottom Profile Card */}
        <button
          type="button"
          onClick={onOpenAccount}
          className="w-full text-left bg-[#f5f3ef] dark:bg-[#1d1338] hover:bg-[#eae8e4] dark:hover:bg-[#271b48] rounded-xl p-3 flex items-center gap-3 border border-transparent dark:border-[#2d214a] transition-colors cursor-pointer"
          title="Editar foto y nombre de cuenta"
        >
          <AvatarImage
            src={account.avatarUrl}
            name={account.isSignedIn ? account.fullName : 'Administrador CALIFORNIA'}
            className="w-9 h-9 rounded-full"
            textClassName="text-[12px]"
          />
          <div className="min-w-0 flex-1">
            <span className="text-[12px] font-bold text-[#0b041d] dark:text-white block truncate">
              {account.isSignedIn ? account.fullName : 'Administrador CALIFORNIA'}
            </span>
            <span className="text-[10px] font-semibold text-[#6844c7] dark:text-[#c4b0ff] block truncate">
              {account.isSignedIn ? `${account.roleLabel} · Editar perfil` : 'Iniciar sesión'}
            </span>
          </div>
        </button>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Admin Header */}
        <header className="sticky top-0 z-20 bg-white/95 dark:bg-[#140b29]/95 backdrop-blur-md border-b border-[#efeeea] dark:border-[#2d214a] px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <h1 className="text-[18px] sm:text-[20px] font-extrabold text-[#0b041d] dark:text-white truncate">
              Panel de Control CALIFORNIA
            </h1>
            <span className="hidden sm:inline-flex items-center gap-1.5 bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 text-[11px] font-bold px-2.5 py-0.5 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
              En línea · Supabase
            </span>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              className="p-2 rounded-lg bg-[#f5f3ef] dark:bg-[#241b36] text-[#1b1c1a] dark:text-[#ffdadc] hover:bg-[#efeeea] dark:hover:bg-[#31244a] transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-300" />
              ) : (
                <Moon className="w-4 h-4 text-[#6844c7]" />
              )}
              <span className="hidden md:inline text-[11px] font-bold">
                {theme === 'dark' ? 'Modo Claro' : 'Modo Oscuro'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('inicio')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0b041d] dark:bg-[#6844c7] hover:bg-[#6844c7] dark:hover:bg-[#5028ad] text-white text-[12px] font-bold transition-colors cursor-pointer"
            >
              <Store className="w-3.5 h-3.5" />
              <span>Ir al Storefront</span>
            </button>
          </div>
        </header>

        {/* Mobile Admin Tab Switcher */}
        <div className="lg:hidden bg-white dark:bg-[#140b29] border-b border-[#efeeea] dark:border-[#2d214a] px-4 py-2 flex items-center gap-2 overflow-x-auto no-scrollbar">
          {adminNavItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`px-3 py-1.5 rounded-lg text-[12px] font-bold whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                  activeTab === item.id
                    ? 'bg-[#0b041d] dark:bg-[#6844c7] text-white'
                    : 'bg-[#f5f3ef] dark:bg-[#1d1338] text-[#49454d] dark:text-[#cec0e4]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>
                  {item.shortLabel}
                  {item.badge !== undefined ? ` (${item.badge})` : ''}
                </span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={onOpenAccount}
            className="ml-auto px-2.5 py-1.5 rounded-lg bg-[#f5f3ef] dark:bg-[#1d1338] text-[#6844c7] dark:text-[#c4b0ff] text-[11px] font-bold whitespace-nowrap flex items-center gap-1.5 cursor-pointer"
          >
            <AvatarImage
              src={account.avatarUrl}
              name={account.isSignedIn ? account.fullName : 'Admin'}
              className="w-4 h-4 rounded-full"
              textClassName="text-[8px]"
            />
            <span>Cuenta</span>
          </button>
        </div>

        <main className="p-4 sm:p-8 space-y-6 max-w-screen-2xl w-full mx-auto">
          {/* CALIFORNIA Admin Gradient Banner */}
          <section className="rounded-2xl bg-gradient-to-r from-[#241b36] via-[#311f5e] to-[#6844c7] text-white p-6 sm:p-7 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="space-y-1.5">
              <span className="inline-block bg-white/15 text-[#e8ddff] text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full">
                CALIFORNIA • LIBROS &amp; MANGA PERÚ
              </span>
              <h2 className="text-[22px] sm:text-[26px] font-extrabold tracking-tight">
                Gestión Centralizada CALIFORNIA Perú
              </h2>
              <p className="text-[13px] text-[#cec0e4] max-w-2xl">
                Control en tiempo real del catálogo maestro en Soles (S/.), ajuste de existencias y seguimiento de órdenes con comprobantes SUNAT.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => {
                  downloadAdminInventoryPdf(filteredProducts, orders);
                  onShowToast('Reporte PDF descargado', `Reporte-CALIFORNIA-Peru.pdf (${filteredProducts.length} SKUs)`);
                }}
                className="px-4 py-2.5 rounded-xl bg-white text-[#0b041d] hover:bg-[#e8ddff] text-[13px] font-bold flex items-center gap-2 transition-colors cursor-pointer shadow-sm"
              >
                <FileDown className="w-4 h-4 text-[#6844c7]" />
                <span>Exportar PDF</span>
              </button>
              <button
                type="button"
                onClick={handleSyncDatabase}
                className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-[13px] font-bold flex items-center gap-2 transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>Sincronizar Base</span>
              </button>
              <button
                type="button"
                onClick={openNewProductModal}
                className="px-4 py-2.5 rounded-xl bg-[#e1596f] hover:bg-[#d1475e] text-white text-[13px] font-bold flex items-center gap-2 shadow-md transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Registrar Producto</span>
              </button>
            </div>
          </section>

          {/* 6 KPI Cards */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            {[
              {
                label: 'Ventas Totales',
                value: `S/. ${totalRevenue.toFixed(2)}`,
                sub: `${orders.length} órdenes registradas`,
                icon: DollarSign,
                accent: 'bg-[#e8ddff] text-[#310082]',
              },
              {
                label: 'Catálogo Activo',
                value: `${products.length} SKUs`,
                sub: '5 categorías curadas',
                icon: Layers,
                accent: 'bg-[#efeeea] text-[#0b041d]',
              },
              {
                label: 'Stock Disponible',
                value: `${totalStockUnits} u.`,
                sub: 'Almacén central Lima',
                icon: Package,
                accent: 'bg-emerald-100 text-emerald-800',
              },
              {
                label: 'Stock Crítico',
                value: `${lowStockCount} títulos`,
                sub: '≤ 4 unidades restantes',
                icon: AlertTriangle,
                accent: 'bg-amber-100 text-amber-800',
              },
              {
                label: 'Agotados',
                value: `${outOfStockCount} SKUs`,
                sub: 'Requieren reposición',
                icon: Clock,
                accent: 'bg-[#ffdadc] text-[#400010]',
              },
              {
                label: 'Por Despachar',
                value: `${pendingOrdersCount} órdenes`,
                sub: 'Pendientes / Preparación',
                icon: TrendingUp,
                accent: 'bg-sky-100 text-sky-900',
              },
            ].map((kpi) => {
              const Icon = kpi.icon;
              return (
                <div
                  key={kpi.label}
                  className="bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] rounded-2xl p-4 shadow-sm flex flex-col justify-between space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[#49454d] dark:text-[#cec0e4]">
                      {kpi.label}
                    </span>
                    <span
                      className={`w-8 h-8 rounded-lg flex items-center justify-center ${kpi.accent}`}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                  </div>
                  <div>
                    <span className="text-[20px] font-black text-[#0b041d] dark:text-white block tabular-nums">
                      {kpi.value}
                    </span>
                    <span className="text-[11px] text-[#49454d] dark:text-[#cec0e4] font-medium">
                      {kpi.sub}
                    </span>
                  </div>
                </div>
              );
            })}
          </section>

          {/* TAB 1: INVENTORY & STOCK CRUD */}
          {activeTab === 'inventory' && (
            <section className="bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] rounded-2xl shadow-sm overflow-hidden">
              <div className="p-5 border-b border-[#efeeea] dark:border-[#2d214a] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3 flex-1 max-w-md bg-[#f5f3ef] dark:bg-[#0b041d] border border-transparent dark:border-[#2d214a] rounded-xl px-3.5 py-2">
                  <Search className="w-4 h-4 text-[#49454d] dark:text-[#cec0e4] shrink-0" />
                  <input
                    type="text"
                    value={adminSearch}
                    onChange={(e) => setAdminSearch(e.target.value)}
                    placeholder="Filtrar por SKU, título o autor..."
                    className="w-full bg-transparent text-[13px] text-[#0b041d] dark:text-white focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-3 flex-wrap">
                  <select
                    value={categoryFilter}
                    onChange={(e) =>
                      setCategoryFilter(e.target.value as CategoryKey | 'all')
                    }
                    className="bg-[#f5f3ef] dark:bg-[#0b041d] text-[12px] font-bold text-[#0b041d] dark:text-white border border-transparent dark:border-[#2d214a] px-3.5 py-2.5 rounded-xl cursor-pointer focus:outline-none"
                  >
                    <option value="all">Todas las categorías ({products.length})</option>
                    <option value="mangas">Mangas</option>
                    <option value="novelas-ligeras">Novelas Ligeras</option>
                    <option value="libros">Libros y Literatura</option>
                    <option value="comics">Cómics &amp; Novelas Gráficas</option>
                    <option value="accesorios">Accesorios</option>
                  </select>

                  <select
                    value={stockFilter}
                    onChange={(e) =>
                      setStockFilter(e.target.value as 'all' | 'low' | 'out' | 'promo')
                    }
                    className="bg-[#f5f3ef] dark:bg-[#0b041d] text-[12px] font-bold text-[#0b041d] dark:text-white border border-transparent dark:border-[#2d214a] px-3.5 py-2.5 rounded-xl cursor-pointer focus:outline-none"
                  >
                    <option value="all">Todo el stock</option>
                    <option value="low">Stock crítico (≤ 4 u.)</option>
                    <option value="out">Agotados (0 u.)</option>
                    <option value="promo">Con descuento / oferta</option>
                  </select>

                  <button
                    type="button"
                    onClick={openNewProductModal}
                    className="px-4 py-2.5 rounded-xl bg-[#6844c7] hover:bg-[#5028ad] text-white text-[12px] font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Nuevo Título</span>
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#f5f3ef] dark:bg-[#120926] text-[11px] font-extrabold uppercase tracking-wider text-[#49454d] dark:text-[#cec0e4]">
                      <th className="py-3.5 px-5">Producto / SKU</th>
                      <th className="py-3.5 px-4">Categoría</th>
                      <th className="py-3.5 px-4">Precio (S/.)</th>
                      <th className="py-3.5 px-4">Stock</th>
                      <th className="py-3.5 px-4">Estado</th>
                      <th className="py-3.5 px-5 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#efeeea] dark:divide-[#2d214a] text-[13px]">
                    {paginatedInventory.map((group) => {
                      const isMulti = group.volumes.length > 1;
                      const isExpanded = Boolean(expandedSeriesKeys[group.key]);
                      const singleProduct = group.representative;
                      const isOut = isMulti
                        ? group.totalStock === 0
                        : singleProduct.stock === 0;
                      const isLow = isMulti
                        ? group.outOfStockCount > 0 || group.lowStockCount > 0
                        : singleProduct.stock > 0 && singleProduct.stock <= 4;

                      return (
                        <React.Fragment key={group.key}>
                          <tr
                            onClick={() => {
                              if (isMulti) toggleSeriesExpand(group.key);
                            }}
                            className={`hover:bg-[#fbf9f5] dark:hover:bg-[#1e133b] transition-colors ${
                              isMulti ? 'cursor-pointer' : ''
                            }`}
                          >
                            <td className="py-3.5 px-5">
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-13 rounded-lg overflow-hidden bg-[#efeeea] dark:bg-[#241b36] shrink-0">
                                  <CoverImage
                                    src={singleProduct.image}
                                    alt={group.name}
                                    title={group.name}
                                  />
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-bold text-[#0b041d] dark:text-white truncate max-w-xs">
                                      {group.name}
                                    </span>
                                    {isMulti && (
                                      <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-[#e8ddff] dark:bg-[#311f5e] text-[#310082] dark:text-[#e8ddff] tabular-nums">
                                        {group.volumes.length} tomos
                                      </span>
                                    )}
                                  </div>
                                  <span className="text-[11px] text-[#49454d] dark:text-[#cec0e4] font-mono">
                                    {isMulti
                                      ? `${group.author} · ${group.volumes.length} SKUs agrupados`
                                      : `${singleProduct.sku} • ${singleProduct.author}`}
                                  </span>
                                </div>
                              </div>
                            </td>
                            <td className="py-3.5 px-4">
                              <span className="bg-[#efeeea] dark:bg-[#241b36] text-[#0b041d] dark:text-[#e8ddff] text-[11px] font-bold px-2.5 py-1 rounded-full whitespace-nowrap">
                                {group.categoryLabel}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 font-extrabold text-[#0b041d] dark:text-white tabular-nums whitespace-nowrap">
                              {isMulti && group.minPrice !== group.maxPrice
                                ? `S/. ${group.minPrice.toFixed(2)} – ${group.maxPrice.toFixed(2)}`
                                : `S/. ${group.minPrice.toFixed(2)}`}
                            </td>
                            <td className="py-3.5 px-4 font-bold text-[#0b041d] dark:text-white tabular-nums">
                              {group.totalStock} u.
                            </td>
                            <td className="py-3.5 px-4">
                              <span
                                className={`text-[11px] font-bold px-2.5 py-1 rounded-full whitespace-nowrap ${
                                  isOut
                                    ? 'bg-[#ffdadc] text-[#400010]'
                                    : isLow
                                    ? 'bg-amber-100 text-amber-900'
                                    : 'bg-emerald-100 text-emerald-800'
                                }`}
                              >
                                {isMulti
                                  ? isOut
                                    ? 'Obra Agotada'
                                    : group.outOfStockCount > 0
                                    ? `${group.outOfStockCount} tomos agotados`
                                    : group.lowStockCount > 0
                                    ? `${group.lowStockCount} tomos bajos`
                                    : 'Todos Óptimos'
                                  : isOut
                                  ? 'Agotado'
                                  : isLow
                                  ? 'Stock Bajo'
                                  : 'Óptimo'}
                              </span>
                            </td>
                            <td
                              className="py-3.5 px-5 text-right whitespace-nowrap"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {isMulti ? (
                                <button
                                  type="button"
                                  onClick={() => toggleSeriesExpand(group.key)}
                                  className="px-3 py-1.5 rounded-lg bg-[#e8ddff] dark:bg-[#311f5e] hover:bg-[#6844c7] text-[#310082] dark:text-[#e8ddff] hover:text-white text-[11px] font-bold transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                                >
                                  {isExpanded ? (
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  ) : (
                                    <ChevronRight className="w-3.5 h-3.5" />
                                  )}
                                  <span>
                                    {isExpanded
                                      ? 'Ocultar tomos'
                                      : `Ver tomos (${group.volumes.length})`}
                                  </span>
                                </button>
                              ) : (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setStockTarget(singleProduct);
                                      setStockValue(singleProduct.stock);
                                    }}
                                    title="Ajustar Unidades"
                                    className="px-2.5 py-1.5 rounded-lg bg-[#e8ddff] dark:bg-[#311f5e] hover:bg-[#6844c7] text-[#310082] dark:text-[#e8ddff] hover:text-white text-[11px] font-bold transition-colors inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Sliders className="w-3.5 h-3.5" />
                                    <span>Stock</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openEditProductModal(singleProduct)}
                                    title="Editar Producto"
                                    className="p-1.5 rounded-lg bg-[#efeeea] dark:bg-[#241b36] hover:bg-[#e4e2de] dark:hover:bg-[#31244a] text-[#0b041d] dark:text-white cursor-pointer"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDeleteTarget(singleProduct)}
                                    title="Eliminar SKU"
                                    className="p-1.5 rounded-lg bg-[#efeeea] dark:bg-[#241b36] hover:bg-[#ffdad6] text-[#49454d] dark:text-[#cec0e4] hover:text-[#ba1a1a] cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>

                          {isMulti &&
                            isExpanded &&
                            group.volumes.map(({ product: vol, volumeLabel }) => {
                              const volOut = vol.stock === 0;
                              const volLow = vol.stock > 0 && vol.stock <= 4;
                              return (
                                <tr
                                  key={vol.sku}
                                  className="bg-[#fbf9f5]/80 dark:bg-[#120926]/80 hover:bg-[#f5f3ef] dark:hover:bg-[#1e133b]"
                                >
                                  <td className="py-2.5 pl-12 pr-5">
                                    <div className="flex items-center gap-2.5">
                                      <div className="w-8 h-11 rounded overflow-hidden bg-[#efeeea] dark:bg-[#241b36] shrink-0">
                                        <CoverImage
                                          src={vol.image}
                                          alt={vol.title}
                                          title={vol.title}
                                        />
                                      </div>
                                      <div className="min-w-0">
                                        <span className="font-bold text-[12px] text-[#0b041d] dark:text-white block truncate max-w-xs">
                                          {volumeLabel} · {vol.shortTitle}
                                        </span>
                                        <span className="text-[10px] text-[#49454d] dark:text-[#cec0e4] font-mono">
                                          SKU: {vol.sku}
                                        </span>
                                      </div>
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-4 text-[11px] font-semibold text-[#6844c7] dark:text-[#c4b0ff]">
                                    {volumeLabel}
                                  </td>
                                  <td className="py-2.5 px-4 font-bold text-[12px] text-[#0b041d] dark:text-white tabular-nums">
                                    S/. {vol.price.toFixed(2)}
                                  </td>
                                  <td className="py-2.5 px-4 font-bold text-[12px] text-[#0b041d] dark:text-white tabular-nums">
                                    {vol.stock} u.
                                  </td>
                                  <td className="py-2.5 px-4">
                                    <span
                                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                        volOut
                                          ? 'bg-[#ffdadc] text-[#400010]'
                                          : volLow
                                          ? 'bg-amber-100 text-amber-900'
                                          : 'bg-emerald-100 text-emerald-800'
                                      }`}
                                    >
                                      {volOut ? 'Agotado' : volLow ? 'Stock Bajo' : 'Óptimo'}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-5 text-right whitespace-nowrap">
                                    <div className="inline-flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setStockTarget(vol);
                                          setStockValue(vol.stock);
                                        }}
                                        title="Ajustar Unidades"
                                        className="px-2 py-1 rounded-lg bg-[#e8ddff] dark:bg-[#311f5e] hover:bg-[#6844c7] text-[#310082] dark:text-[#e8ddff] hover:text-white text-[11px] font-bold transition-colors inline-flex items-center gap-1 cursor-pointer"
                                      >
                                        <Sliders className="w-3 h-3" />
                                        <span>Stock</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => openEditProductModal(vol)}
                                        title="Editar Producto"
                                        className="p-1.5 rounded-lg bg-[#efeeea] dark:bg-[#241b36] hover:bg-[#e4e2de] dark:hover:bg-[#31244a] text-[#0b041d] dark:text-white cursor-pointer"
                                      >
                                        <Edit3 className="w-3 h-3" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setDeleteTarget(vol)}
                                        title="Eliminar SKU"
                                        className="p-1.5 rounded-lg bg-[#efeeea] dark:bg-[#241b36] hover:bg-[#ffdad6] text-[#49454d] dark:text-[#cec0e4] hover:text-[#ba1a1a] cursor-pointer"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Inventory Pagination Bar */}
              <div className="p-4 border-t border-[#efeeea] dark:border-[#2d214a] flex flex-col sm:flex-row items-center justify-between gap-3">
                <span className="text-[12px] font-semibold text-[#49454d] dark:text-[#cec0e4] tabular-nums">
                  Mostrando{' '}
                  <strong className="text-[#0b041d] dark:text-white">
                    {groupedInventory.length === 0
                      ? 0
                      : (safeInventoryPage - 1) * INVENTORY_PAGE_SIZE + 1}{' '}
                    - {Math.min(safeInventoryPage * INVENTORY_PAGE_SIZE, groupedInventory.length)}
                  </strong>{' '}
                  de <strong className="text-[#0b041d] dark:text-white">{groupedInventory.length}</strong>{' '}
                  obras ({filteredProducts.length} tomos/SKUs)
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safeInventoryPage <= 1}
                    onClick={() => setInventoryPage((p) => Math.max(1, p - 1))}
                    aria-label="Página anterior de inventario"
                    className="p-2 rounded-lg bg-[#f5f3ef] dark:bg-[#1d1338] text-[#49454d] dark:text-[#cec0e4] hover:bg-[#efeeea] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="px-3 text-[12px] font-bold text-[#0b041d] dark:text-white tabular-nums">
                    Página {safeInventoryPage} / {inventoryTotalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safeInventoryPage >= inventoryTotalPages}
                    onClick={() =>
                      setInventoryPage((p) => Math.min(inventoryTotalPages, p + 1))
                    }
                    aria-label="Página siguiente de inventario"
                    className="p-2 rounded-lg bg-[#f5f3ef] dark:bg-[#1d1338] text-[#49454d] dark:text-[#cec0e4] hover:bg-[#efeeea] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* TAB 2: ORDERS & SALES */}
          {activeTab === 'orders' && (
            <section className="bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] rounded-2xl shadow-sm overflow-hidden">
              <div className="p-5 border-b border-[#efeeea] dark:border-[#2d214a] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-[17px] font-bold text-[#0b041d] dark:text-white">
                    Registro de Pedidos y Comprobantes SUNAT
                  </h3>
                  <p className="text-[12px] text-[#49454d] dark:text-[#cec0e4]">
                    Actualiza el estado logístico en tiempo real para cada orden recibida desde el Checkout.
                  </p>
                </div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <div className="flex items-center gap-2 bg-[#f5f3ef] dark:bg-[#0b041d] border border-transparent dark:border-[#2d214a] rounded-xl px-3 py-1.5 w-full sm:w-64">
                    <Search className="w-3.5 h-3.5 text-[#49454d] dark:text-[#cec0e4] shrink-0" />
                    <input
                      type="text"
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      placeholder="Buscar #orden, cliente, DNI..."
                      className="w-full bg-transparent text-[12px] text-[#0b041d] dark:text-white placeholder:text-[#7a757d] focus:outline-none"
                    />
                  </div>
                  <select
                    value={orderStatusFilter}
                    onChange={(e) =>
                      setOrderStatusFilter(e.target.value as OrderStatus | 'all')
                    }
                    className="bg-[#f5f3ef] dark:bg-[#0b041d] text-[12px] font-bold text-[#0b041d] dark:text-white border border-transparent dark:border-[#2d214a] px-3 py-1.5 rounded-xl cursor-pointer focus:outline-none"
                  >
                    <option value="all">Todos los estados ({orders.length})</option>
                    <option value="pendiente">Pendiente</option>
                    <option value="preparacion">Preparado</option>
                    <option value="enviado">Enviado</option>
                    <option value="completado">Entregado</option>
                  </select>
                  <span className="bg-[#e8ddff] dark:bg-[#311f5e] text-[#310082] dark:text-[#e8ddff] text-[12px] font-bold px-3 py-1 rounded-full tabular-nums shrink-0">
                    Total: S/. {filteredOrdersRevenue.toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#f5f3ef] dark:bg-[#120926] text-[11px] font-extrabold uppercase tracking-wider text-[#49454d] dark:text-[#cec0e4]">
                      <th className="py-3.5 px-5">Orden / Fecha</th>
                      <th className="py-3.5 px-4">Cliente &amp; Destino</th>
                      <th className="py-3.5 px-4">Comprobante</th>
                      <th className="py-3.5 px-4">Resumen</th>
                      <th className="py-3.5 px-4">Total (S/.)</th>
                      <th className="py-3.5 px-4">Estado</th>
                      <th className="py-3.5 px-5 text-right">Detalle</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#efeeea] dark:divide-[#2d214a] text-[13px]">
                    {filteredOrders.map((order) => {
                      const badge = STATUS_BADGE[order.status];
                      const hasRegisteredPush = registeredEmails.includes(
                        order.email.trim().toLowerCase()
                      );
                      return (
                        <tr
                          key={order.id}
                          className="hover:bg-[#fbf9f5] dark:hover:bg-[#1e133b]"
                        >
                          <td className="py-3.5 px-5 whitespace-nowrap">
                            <span className="font-mono font-bold text-[#0b041d] dark:text-white block">
                              #{order.id}
                            </span>
                            <span className="text-[11px] text-[#49454d] dark:text-[#cec0e4]">
                              {order.dateLabel}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-[#0b041d] dark:text-white">
                                {order.customerName}
                              </span>
                              {hasRegisteredPush && (
                                <span
                                  title="Usuario registrado: recibirá notificación Push al cambiar estado"
                                  className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#e8ddff] dark:bg-[#311f5e] text-[#6844c7] dark:text-[#c4b0ff]"
                                >
                                  <Bell className="w-2.5 h-2.5" />
                                  Push
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] text-[#49454d] dark:text-[#cec0e4]">
                              {order.district}, {order.department}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className="text-[11px] font-bold uppercase text-[#6844c7] dark:text-[#c4b0ff] block">
                              {order.documentType}
                            </span>
                            <span className="text-[11px] font-mono text-[#49454d] dark:text-[#cec0e4]">
                              {order.documentNumber}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 max-w-xs">
                            <span className="text-[12px] text-[#1b1c1a] dark:text-white line-clamp-1">
                              {order.itemsSummary}
                            </span>
                            <span className="text-[11px] text-[#49454d] dark:text-[#cec0e4]">
                              {order.paymentMethod}
                              {order.deliveryMode === 'retiro' ? ' • Retiro Tienda' : ''}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 font-extrabold text-[#0b041d] dark:text-white tabular-nums whitespace-nowrap">
                            S/. {order.total.toFixed(2)}
                          </td>
                          <td className="py-3.5 px-4">
                            <select
                              value={order.status}
                              onChange={(e) =>
                                onUpdateOrderStatus(
                                  order.id,
                                  e.target.value as OrderStatus
                                )
                              }
                              className={`text-[11px] font-bold px-2.5 py-1.5 rounded-lg cursor-pointer focus:outline-none ${badge.classes}`}
                            >
                              <option value="pendiente">Pendiente</option>
                              <option value="preparacion">Preparado</option>
                              <option value="enviado">Enviado</option>
                              <option value="completado">Entregado</option>
                            </select>
                          </td>
                          <td className="py-3.5 px-5 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedOrder(order);
                                setTrackingCourier(order.courierName || 'Olva Courier');
                                setTrackingCodeInput(order.trackingCode || '');
                              }}
                              className="px-3 py-1.5 rounded-lg bg-[#efeeea] dark:bg-[#241b36] hover:bg-[#0b041d] dark:hover:bg-[#6844c7] hover:text-white text-[#0b041d] dark:text-white text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Ver</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* TAB 3: ANALYTICS, SALES RANKINGS & REVENUE */}
          {activeTab === 'analytics' && (
            <div className="space-y-6">
              <AdminAnalyticsSection
                products={products}
                orders={orders}
                categoryLabels={CATEGORY_LABELS}
                onEditProduct={openEditProductModal}
                onShowToast={onShowToast}
              />

              <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] rounded-2xl p-6 shadow-sm space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-[17px] font-bold text-[#0b041d] dark:text-white">
                      Distribución de Inventario por Categoría
                    </h3>
                    <p className="text-[12px] text-[#49454d] dark:text-[#cec0e4]">
                      Unidades activas y valorización de almacén en Soles (S/.)
                    </p>
                  </div>
                  <span className="text-[12px] font-bold text-[#6844c7] dark:text-[#c4b0ff] tabular-nums">
                    {totalStockUnits} u. totales
                  </span>
                </div>

                <div className="space-y-4">
                  {categoryBreakdown.map((cat) => {
                    const pct =
                      totalStockUnits > 0
                        ? Math.round((cat.units / totalStockUnits) * 100)
                        : 0;
                    return (
                      <div key={cat.key} className="space-y-1.5">
                        <div className="flex items-center justify-between text-[13px]">
                          <span className="font-bold text-[#0b041d] dark:text-white">
                            {cat.label}{' '}
                            <span className="text-[11px] font-semibold text-[#49454d] dark:text-[#cec0e4]">
                              ({cat.skus} SKUs)
                            </span>
                          </span>
                          <span className="font-bold text-[#6844c7] dark:text-[#c4b0ff] tabular-nums">
                            {cat.units} u. · S/. {cat.value.toFixed(2)} ({pct}%)
                          </span>
                        </div>
                        <div className="w-full h-2.5 bg-[#f5f3ef] dark:bg-[#0b041d] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-[#6844c7] to-[#e1596f] rounded-full transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-5 bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] rounded-2xl p-6 shadow-sm space-y-5">
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#6844c7] dark:text-[#c4b0ff]">
                    Rendimiento Semanal
                  </span>
                  <h3 className="text-[17px] font-bold text-[#0b041d] dark:text-white">
                    Tendencia de Pedidos y Conversión
                  </h3>
                </div>

                <div className="bg-[#f5f3ef] dark:bg-[#0b041d] rounded-xl p-4">
                  <svg
                    viewBox="0 0 300 110"
                    className="w-full h-32"
                    aria-label="Gráfico de tendencia semanal"
                  >
                    <defs>
                      <linearGradient id="sparkFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#6844c7" stopOpacity="0.3" />
                        <stop offset="100%" stopColor="#6844c7" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M 10 85 L 55 70 L 105 74 L 155 48 L 205 52 L 255 24 L 290 18 L 290 100 L 10 100 Z"
                      fill="url(#sparkFill)"
                    />
                    <path
                      d="M 10 85 L 55 70 L 105 74 L 155 48 L 205 52 L 255 24 L 290 18"
                      fill="none"
                      stroke="#6844c7"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {[
                      [10, 85],
                      [55, 70],
                      [105, 74],
                      [155, 48],
                      [205, 52],
                      [255, 24],
                      [290, 18],
                    ].map(([cx, cy], idx) => (
                      <circle
                        key={idx}
                        cx={cx}
                        cy={cy}
                        r="4"
                        fill="#ffffff"
                        stroke="#6844c7"
                        strokeWidth="2.5"
                      />
                    ))}
                  </svg>
                  <div className="flex justify-between text-[10px] font-bold text-[#49454d] dark:text-[#cec0e4] pt-1">
                    <span>Lun</span>
                    <span>Mar</span>
                    <span>Mié</span>
                    <span>Jue</span>
                    <span>Vie</span>
                    <span>Sáb</span>
                    <span>Dom</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-[12px]">
                  <div className="bg-[#f5f3ef] dark:bg-[#0b041d] rounded-xl p-3.5">
                    <span className="text-[#49454d] dark:text-[#cec0e4] block font-semibold">
                      Ticket Promedio
                    </span>
                    <span className="text-[18px] font-black text-[#0b041d] dark:text-white tabular-nums">
                      S/.{' '}
                      {orders.length > 0
                        ? (totalRevenue / orders.length).toFixed(2)
                        : '0.00'}
                    </span>
                  </div>
                  <div className="bg-[#f5f3ef] dark:bg-[#0b041d] rounded-xl p-3.5">
                    <span className="text-[#49454d] dark:text-[#cec0e4] block font-semibold">
                      Conversión Yape/Plin
                    </span>
                    <span className="text-[18px] font-black text-[#6844c7] dark:text-[#c4b0ff] tabular-nums">
                      74.2%
                    </span>
                  </div>
                </div>
              </div>
            </section>
            </div>
          )}

          {/* TAB 4: CUSTOMERS & REGISTERED USERS */}
          {activeTab === 'customers' && (
            <AdminCustomersSection
              registeredUsers={registeredUsers}
              orders={orders}
            />
          )}

          {/* TAB 5: SUPPORT TICKETS & REVIEWS MODERATION */}
          {activeTab === 'support' && (
            <AdminSupportReviewsSection
              tickets={tickets}
              reviews={reviews}
              onUpdateTicketStatus={onUpdateTicketStatus}
              onDeleteReview={onDeleteReview}
            />
          )}
        </main>
      </div>

      {/* Modal 1: Adjust Stock Units */}
      {stockTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#0b041d]/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setStockTarget(null)}
        >
          <div
            className="bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[17px] font-bold text-[#0b041d] dark:text-white">
                Ajustar Unidades
              </h3>
              <button
                type="button"
                onClick={() => setStockTarget(null)}
                className="p-1 text-[#49454d] dark:text-[#cec0e4] hover:text-[#0b041d] dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-[#f5f3ef] dark:bg-[#0b041d] rounded-xl p-3.5">
              <span className="font-mono text-[11px] font-bold text-[#6844c7] dark:text-[#c4b0ff] block">
                {stockTarget.sku}
              </span>
              <span className="text-[14px] font-bold text-[#0b041d] dark:text-white">
                {stockTarget.title}
              </span>
            </div>

            <div className="space-y-2">
              <label className="text-[12px] font-bold text-[#49454d] dark:text-[#cec0e4] block">
                Cantidad en almacén (Lima)
              </label>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setStockValue((v) => Math.max(0, v - 1))}
                  className="w-10 h-10 rounded-xl bg-[#efeeea] dark:bg-[#241b36] text-[#0b041d] dark:text-white font-bold text-[18px] hover:bg-[#e4e2de] cursor-pointer"
                >
                  -
                </button>
                <input
                  type="number"
                  min={0}
                  value={stockValue}
                  onChange={(e) => setStockValue(Math.max(0, Number(e.target.value) || 0))}
                  className="flex-1 text-center bg-[#f5f3ef] dark:bg-[#0b041d] rounded-xl py-2.5 text-[18px] font-black text-[#0b041d] dark:text-white tabular-nums focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setStockValue((v) => v + 1)}
                  className="w-10 h-10 rounded-xl bg-[#efeeea] dark:bg-[#241b36] text-[#0b041d] dark:text-white font-bold text-[18px] hover:bg-[#e4e2de] cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setStockTarget(null)}
                className="py-2.5 rounded-xl bg-[#efeeea] dark:bg-[#241b36] text-[#0b041d] dark:text-white text-[13px] font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdateStock(stockTarget.sku, stockValue);
                  setStockTarget(null);
                }}
                className="py-2.5 rounded-xl bg-[#6844c7] hover:bg-[#5028ad] text-white text-[13px] font-bold cursor-pointer"
              >
                Guardar Stock
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 2: Create / Edit Product */}
      {productModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0b041d]/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setProductModalOpen(false)}
        >
          <form
            onSubmit={handleSaveProduct}
            className="bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] rounded-2xl max-w-3xl w-full p-6 sm:p-8 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[18px] font-bold text-[#0b041d] dark:text-white">
                {editingSku
                  ? `Editar Producto (${editingSku})`
                  : 'Registrar Nuevo Producto'}
              </h3>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="p-1 text-[#49454d] dark:text-[#cec0e4] hover:text-[#0b041d] dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-[13px]">
              <div>
                <label className="text-[11px] font-bold text-[#49454d] dark:text-[#cec0e4] block mb-1">
                  Título de la Obra *
                </label>
                <input
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="Ej. Tokyo Revengers — Vol. 02"
                  className="w-full bg-[#f5f3ef] dark:bg-[#0b041d] rounded-xl px-3.5 py-2.5 text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]/30"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-[#49454d] dark:text-[#cec0e4] block mb-1">
                    Autor / Mangaka *
                  </label>
                  <input
                    type="text"
                    required
                    value={formAuthor}
                    onChange={(e) => setFormAuthor(e.target.value)}
                    placeholder="Ej. Ken Wakui"
                    className="w-full bg-[#f5f3ef] dark:bg-[#0b041d] rounded-xl px-3.5 py-2.5 text-[#0b041d] dark:text-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#49454d] dark:text-[#cec0e4] block mb-1">
                    Editorial
                  </label>
                  <input
                    type="text"
                    value={formPublisher}
                    onChange={(e) => setFormPublisher(e.target.value)}
                    placeholder="Ej. Panini Manga / Alianza Editorial"
                    className="w-full bg-[#f5f3ef] dark:bg-[#0b041d] rounded-xl px-3.5 py-2.5 text-[#0b041d] dark:text-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-[#49454d] dark:text-[#cec0e4] block mb-1">
                    Categoría
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as CategoryKey)}
                    className="w-full bg-[#f5f3ef] dark:bg-[#0b041d] rounded-xl px-3 py-2.5 font-semibold text-[#0b041d] dark:text-white focus:outline-none cursor-pointer"
                  >
                    <option value="mangas">Mangas</option>
                    <option value="novelas-ligeras">Novelas Ligeras</option>
                    <option value="libros">Libros</option>
                    <option value="comics">Cómics</option>
                    <option value="accesorios">Accesorios</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#49454d] dark:text-[#cec0e4] block mb-1">
                    Precio Venta (S/.)
                  </label>
                  <input
                    type="number"
                    step="0.50"
                    min="1"
                    value={formPrice}
                    onChange={(e) => setFormPrice(e.target.value)}
                    className="w-full bg-[#f5f3ef] dark:bg-[#0b041d] rounded-xl px-3.5 py-2.5 font-bold text-[#0b041d] dark:text-white tabular-nums focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#49454d] dark:text-[#cec0e4] block mb-1">
                    Precio Antes (Opc.)
                  </label>
                  <input
                    type="number"
                    step="0.50"
                    min="0"
                    value={formPrevPrice}
                    onChange={(e) => setFormPrevPrice(e.target.value)}
                    placeholder="Ej. 50.00"
                    className="w-full bg-[#f5f3ef] dark:bg-[#0b041d] rounded-xl px-3.5 py-2.5 font-bold text-[#0b041d] dark:text-white tabular-nums focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#49454d] dark:text-[#cec0e4] block mb-1">
                    Stock Inicial
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formStock}
                    onChange={(e) => setFormStock(e.target.value)}
                    className="w-full bg-[#f5f3ef] dark:bg-[#0b041d] rounded-xl px-3.5 py-2.5 font-bold text-[#0b041d] dark:text-white tabular-nums focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-[#49454d] dark:text-[#cec0e4] block mb-1">
                    ISBN / Código
                  </label>
                  <input
                    type="text"
                    value={formIsbn}
                    onChange={(e) => setFormIsbn(e.target.value)}
                    placeholder="Ej. 978-612-000-001-0"
                    className="w-full bg-[#f5f3ef] dark:bg-[#0b041d] rounded-xl px-3.5 py-2.5 font-mono text-[#0b041d] dark:text-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#49454d] dark:text-[#cec0e4] block mb-1">
                    Idioma
                  </label>
                  <select
                    value={formLanguage}
                    onChange={(e) => setFormLanguage(e.target.value)}
                    className="w-full bg-[#f5f3ef] dark:bg-[#0b041d] rounded-xl px-3 py-2.5 font-semibold text-[#0b041d] dark:text-white focus:outline-none cursor-pointer"
                  >
                    <option value="Español">Español</option>
                    <option value="Inglés">Inglés</option>
                    <option value="Japonés">Japonés</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#49454d] dark:text-[#cec0e4] block mb-1">
                    Formato
                  </label>
                  <select
                    value={formFormat}
                    onChange={(e) => setFormFormat(e.target.value)}
                    className="w-full bg-[#f5f3ef] dark:bg-[#0b041d] rounded-xl px-3 py-2.5 font-semibold text-[#0b041d] dark:text-white focus:outline-none cursor-pointer"
                  >
                    <option value="Rústica Editorial">Tapa blanda</option>
                    <option value="Tapa Dura (Cartoné)">Tapa dura</option>
                    <option value="Edición Kanzenban">Ed. Kanzenban</option>
                    <option value="Coleccionable">Coleccionable</option>
                  </select>
                </div>
              </div>

              {/* Cover Upload + URL + Live Preview */}
              <div className="bg-[#f5f3ef] dark:bg-[#0b041d] rounded-xl p-3.5 border border-[#e4e2de] dark:border-[#2d214a] space-y-2.5">
                <span className="text-[11px] font-bold text-[#49454d] dark:text-[#cec0e4] block">
                  Portada del Producto (sube una imagen o pega un enlace)
                </span>
                <div className="flex items-start gap-3.5">
                  <div className="w-20 aspect-[2/3] rounded-lg overflow-hidden bg-[#eae8e4] dark:bg-[#170e2e] shrink-0 border border-[#e4e2de] dark:border-[#2d214a]">
                    <CoverImage
                      src={formImage}
                      alt={formTitle || 'Vista previa'}
                      title={formTitle || 'Nueva Obra'}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#6844c7] hover:bg-[#5028ad] text-white text-[12px] font-bold cursor-pointer transition-colors">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{isUploadingCover ? 'Cargando...' : 'Subir imagen'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleCoverFileChange}
                          className="hidden"
                        />
                      </label>
                      {formImage && (
                        <button
                          type="button"
                          onClick={() => setFormImage('')}
                          className="px-2.5 py-1.5 rounded-lg bg-[#eae8e4] dark:bg-[#241b36] text-[11px] font-bold text-[#49454d] dark:text-[#cec0e4] hover:text-[#0b041d] dark:hover:text-white cursor-pointer"
                        >
                          Quitar
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      value={formImage.startsWith('data:') ? '' : formImage}
                      onChange={(e) => setFormImage(e.target.value)}
                      placeholder={
                        formImage.startsWith('data:')
                          ? 'Imagen cargada desde tu dispositivo ✓'
                          : 'O pega un enlace web (https://...)'
                      }
                      className="w-full bg-white dark:bg-[#170e2e] rounded-lg px-3 py-2 text-[12px] text-[#0b041d] dark:text-white border border-[#e4e2de] dark:border-[#2d214a] focus:outline-none focus:ring-2 focus:ring-[#6844c7]/30"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-[#49454d] dark:text-[#cec0e4] block mb-1">
                  Sinopsis / Descripción (Opcional)
                </label>
                <textarea
                  rows={2}
                  value={formSynopsis}
                  onChange={(e) => setFormSynopsis(e.target.value)}
                  placeholder="Describe brevemente la trama, edición o características del producto..."
                  className="w-full bg-[#f5f3ef] dark:bg-[#0b041d] rounded-xl px-3.5 py-2 text-[12px] text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]/30 resize-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="py-2.5 rounded-xl bg-[#efeeea] dark:bg-[#241b36] text-[#0b041d] dark:text-white text-[13px] font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="py-2.5 rounded-xl bg-[#6844c7] hover:bg-[#5028ad] text-white text-[13px] font-bold cursor-pointer"
              >
                {editingSku ? 'Guardar Cambios' : 'Publicar en Catálogo'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal 3: Order Detail Receipt */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 bg-[#0b041d]/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedOrder(null)}
        >
          <div
            className="bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <span className="font-mono text-[11px] font-bold text-[#6844c7] dark:text-[#c4b0ff]">
                  ORDEN #{selectedOrder.id}
                </span>
                <h3 className="text-[18px] font-bold text-[#0b041d] dark:text-white">
                  {selectedOrder.customerName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="p-1 text-[#49454d] dark:text-[#cec0e4] hover:text-[#0b041d] dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-[#f5f3ef] dark:bg-[#0b041d] rounded-xl p-4 space-y-1.5 text-[12px] text-[#1b1c1a] dark:text-[#e8ddff]">
              <p>
                <strong>Comprobante:</strong>{' '}
                {selectedOrder.documentType.toUpperCase()} ({selectedOrder.documentNumber})
              </p>
              {selectedOrder.businessName && (
                <p>
                  <strong>Razón Social:</strong> {selectedOrder.businessName}
                </p>
              )}
              <p>
                <strong>Dirección / Sede:</strong> {selectedOrder.address}, {selectedOrder.district} —{' '}
                {selectedOrder.department}
              </p>
              <p>
                <strong>Contacto:</strong> {selectedOrder.phone} • {selectedOrder.email}
              </p>
              <p>
                <strong>Método de Pago:</strong> {selectedOrder.paymentMethod}
              </p>
            </div>

            <div className="space-y-2 max-h-48 overflow-y-auto">
              {selectedOrder.items.map((item) => (
                <div
                  key={item.sku}
                  className="flex items-center justify-between text-[12px] py-1.5 border-b border-[#efeeea] dark:border-[#2d214a]"
                >
                  <span className="font-semibold text-[#0b041d] dark:text-white">
                    {item.qty}x {item.title}
                  </span>
                  <span className="font-bold text-[#0b041d] dark:text-white tabular-nums">
                    S/. {(item.price * item.qty).toFixed(2)}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[#efeeea] dark:border-[#2d214a]">
              <span className="inline-flex items-center gap-1.5 text-[12px] font-bold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="w-4 h-4" />
                IGV (18%) Incluido
              </span>
              <span className="text-[20px] font-black text-[#0b041d] dark:text-white tabular-nums">
                Total: S/. {selectedOrder.total.toFixed(2)}
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                downloadOrderReceiptPdf(selectedOrder);
                onShowToast(
                  'Comprobante PDF descargado',
                  `${selectedOrder.documentType === 'factura' ? 'Factura' : 'Boleta'}-${selectedOrder.id}.pdf`
                );
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-[#0b041d] dark:bg-[#6844c7] hover:bg-[#6844c7] dark:hover:bg-[#5028ad] text-white text-[13px] font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <FileDown className="w-4 h-4" />
              <span>Descargar Comprobante PDF</span>
            </button>

            {onUpdateOrderTracking && (
              <div className="pt-3 border-t border-[#efeeea] dark:border-[#2d214a] space-y-2">
                <span className="text-[11px] font-bold text-[#6844c7] dark:text-[#c4b0ff] block">
                  Código de Rastreo / Courier
                </span>
                <div className="flex gap-2">
                  <select
                    value={trackingCourier}
                    onChange={(e) => setTrackingCourier(e.target.value)}
                    className="bg-[#f5f3ef] dark:bg-[#0b041d] rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-[#0b041d] dark:text-white focus:outline-none"
                  >
                    <option value="Olva Courier">Olva Courier</option>
                    <option value="Shalom">Shalom</option>
                    <option value="Motorizado Lima">Motorizado Lima</option>
                  </select>
                  <input
                    type="text"
                    value={trackingCodeInput}
                    onChange={(e) => setTrackingCodeInput(e.target.value)}
                    placeholder="Ej. OLV-2026-94812"
                    className="flex-1 bg-[#f5f3ef] dark:bg-[#0b041d] rounded-lg px-3 py-1.5 text-[12px] font-mono text-[#0b041d] dark:text-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!trackingCodeInput.trim()) return;
                      onUpdateOrderTracking(
                        selectedOrder.id,
                        trackingCourier,
                        trackingCodeInput.trim()
                      );
                      setSelectedOrder((prev) =>
                        prev
                          ? {
                              ...prev,
                              courierName: trackingCourier,
                              trackingCode: trackingCodeInput.trim(),
                            }
                          : null
                      );
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#6844c7] hover:bg-[#5028ad] text-white text-[11px] font-bold cursor-pointer"
                  >
                    Guardar
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal 4: Confirm Delete SKU */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#0b041d]/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            className="bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1">
              <span className="text-[11px] font-mono font-bold text-[#ba1a1a] dark:text-[#ff8a9b]">
                CONFIRMAR ELIMINACIÓN ({deleteTarget.sku})
              </span>
              <h3 className="text-[17px] font-bold text-[#0b041d] dark:text-white">
                ¿Eliminar "{deleteTarget.shortTitle}"?
              </h3>
              <p className="text-[12px] text-[#49454d] dark:text-[#cec0e4]">
                Esta acción quitará el producto del catálogo activo.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="py-2 rounded-xl bg-[#efeeea] dark:bg-[#241b36] text-[#0b041d] dark:text-white text-[13px] font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteProduct(deleteTarget.sku);
                  setDeleteTarget(null);
                }}
                className="py-2 rounded-xl bg-[#ba1a1a] hover:bg-[#991515] text-white text-[13px] font-bold cursor-pointer"
              >
                Sí, eliminar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
