import React, { useMemo, useState } from 'react';
import {
  Sparkles,
  Compass,
  Star,
  Truck,
  ArrowRight,
  Flame,
  Heart,
  ShoppingCart,
  Zap,
  Clock,
  PartyPopper,
  BadgeCheck,
  BookOpen,
  ShieldCheck,
  Headphones,
  Tag,
  Copy,
  Bell,
  BellRing,
  Layers,
} from 'lucide-react';
import { CartItem, CategoryKey, PageRoute, Product } from '../types';
import { CATEGORY_CARDS, PROMO_BUNDLE_IMAGE } from '../data/catalog';
import { CoverImage } from '../components/BrandLogo';
import { PROMO_COUPONS, getPersonalizedRecommendations } from '../utils/recommendations';
import { groupProductsBySeries, parseSeriesIdentity } from '../utils/seriesGrouping';
import type { SupportTab } from '../components/SupportWidget';

interface HomePageProps {
  products: Product[];
  recentlyViewed?: Product[];
  cart: CartItem[];
  wishlist: string[];
  stockAlerts?: string[];
  cartCount: number;
  onToggleWishlist: (sku: string) => void;
  onToggleStockAlert?: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onBuyNow: (product: Product) => void;
  onSelectProduct: (product: Product) => void;
  onNavigate: (route: PageRoute, category?: CategoryKey | 'all') => void;
  onOpenCart: () => void;
  onApplyCoupon: (code: string) => void;
  onOpenSupport: (tab?: SupportTab) => void;
  onShowToast: (title: string, subtitle?: string, variant?: 'success' | 'info' | 'warning') => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  products,
  recentlyViewed = [],
  cart,
  wishlist,
  stockAlerts = [],
  cartCount,
  onToggleWishlist,
  onToggleStockAlert,
  onAddToCart,
  onBuyNow,
  onSelectProduct,
  onNavigate,
  onOpenCart,
  onApplyCoupon,
  onOpenSupport,
  onShowToast,
}) => {
  const [popularFilter, setPopularFilter] = useState<'todos' | 'manga' | 'novelas' | 'comics' | 'literatura' | 'accesorios'>('todos');
  const [newsletterEmail, setNewsletterEmail] = useState('');

  const seriesMetaMap = useMemo(() => {
    const groups = groupProductsBySeries(products);
    const map = new Map<string, { name: string; count: number }>();
    for (const g of groups) {
      map.set(g.key, { name: g.name, count: g.volumes.length });
    }
    return map;
  }, [products]);

  const dedupeBySeries = (list: Product[]): Product[] => {
    const seen = new Set<string>();
    const out: Product[] = [];
    for (const p of list) {
      const { key } = parseSeriesIdentity(p);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(p);
    }
    return out;
  };

  const popularProducts = dedupeBySeries(products.filter((p) => p.isPopular));

  const filteredPopular = popularProducts
    .filter((p) => {
      if (popularFilter === 'todos') return true;
      if (popularFilter === 'manga') return p.category === 'mangas';
      if (popularFilter === 'novelas') return p.category === 'novelas-ligeras';
      if (popularFilter === 'comics') return p.category === 'comics';
      if (popularFilter === 'literatura') return p.category === 'libros';
      if (popularFilter === 'accesorios') return p.category === 'accesorios';
      return true;
    })
    .slice(0, 10);

  const recentProducts = dedupeBySeries([
    ...products.filter((p) => p.promoTag === 'Preventa Exclusiva').slice(0, 8),
    ...products.filter((p) => p.promoTag === 'Volumen Actual').slice(0, 8),
    ...products.filter((p) => p.category === 'accesorios' && p.isRecent).slice(0, 6),
    ...products.filter((p) => p.isRecent && p.promoTag !== 'Preventa Exclusiva' && p.promoTag !== 'Volumen Actual'),
  ]).slice(0, 12);

  const personalizedRecs = (() => {
    const raw = getPersonalizedRecommendations(cart, wishlist, products, 16);
    const seen = new Set<string>();
    const out: typeof raw = [];
    for (const item of raw) {
      const { key } = parseSeriesIdentity(item.product);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(item);
      if (out.length >= 4) break;
    }
    return out;
  })();

  const heroMain = products.find((p) => p.sku === 'MNG-001') || products[0];
  const heroBack = products.find((p) => p.sku === 'COM-002') || products[13];
  const heroSide = products.find((p) => p.sku === 'LNV-001') || products[4];

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (newsletterEmail.trim() && newsletterEmail.includes('@')) {
      onApplyCoupon('LECTURA15');
      onShowToast('¡Bienvenido al Círculo CALIFORNIA!', 'Cupón LECTURA15 (S/ 15 OFF) activado para tu compra.');
      setNewsletterEmail('');
    } else {
      onShowToast('Ingresa un correo válido', 'Ejemplo: lector@correo.pe', 'warning');
    }
  };

  return (
    <div className="flex flex-col w-full relative">
      {/* 1. HERO SECTION */}
      <section className="relative w-full overflow-hidden bg-[#241b36] dark:bg-[#140a2b] text-white py-12 lg:py-20">
        <div className="absolute -top-32 -left-32 w-96 h-96 bg-[#6844c7]/25 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-[32rem] h-[32rem] bg-[#e1596f]/15 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-screen-2xl mx-auto px-6 lg:px-12 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            {/* Left Column */}
            <div className="lg:col-span-7 flex flex-col space-y-6">
              <div className="flex flex-wrap items-center gap-3">
                <span className="px-3 py-1 rounded-full bg-[#6844c7] text-white text-[11px] font-extrabold uppercase tracking-wider inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" /> Librería Oficial Perú
                </span>
                <span className="text-[12px] font-medium text-[#cec0e4]">
                  Importaciones Directas de Japón y España
                </span>
              </div>

              <h1 className="text-[36px] sm:text-[48px] font-extrabold tracking-tight leading-[1.08] text-balance">
                Tu próxima gran historia{' '}
                <span className="bg-gradient-to-r from-[#e8ddff] via-[#9c7afe] to-[#ffdadc] text-transparent bg-clip-text">
                  comienza aquí
                </span>
              </h1>

              <p className="text-[16px] text-[#cec0e4] leading-relaxed max-w-xl">
                Explora una colección curada de mangas de culto, novelas ligeras exclusivas, clásicos universales y novelas gráficas premiadas que te transportarán a mundos inolvidables.
              </p>

              <div className="pt-1 flex flex-col sm:flex-row gap-3.5 sm:items-center">
                <button
                  type="button"
                  onClick={() => onNavigate('catalogo', 'all')}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#6844c7] text-white text-[16px] font-bold hover:bg-[#5028ad] transition-all shadow-[0_8px_24px_-4px_rgba(104,68,199,0.55)] cursor-pointer"
                >
                  <Compass className="w-5 h-5" />
                  <span>Explorar colección</span>
                </button>
                <a
                  href="#recientes-seccion"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-white/10 text-white hover:bg-white/20 backdrop-blur-md transition-all text-[14px] font-bold"
                >
                  <Star className="w-4 h-4 text-[#ffdadc]" />
                  <span>Descubrir novedades</span>
                </a>
              </div>

              <div className="pt-6 grid grid-cols-3 gap-4 border-t border-white/15">
                <div className="flex flex-col">
                  <span className="text-[22px] font-extrabold text-[#e8ddff] tabular-nums">
                    +{products.length}
                  </span>
                  <span className="text-[11px] font-semibold text-[#cec0e4]">
                    Títulos en catálogo real
                  </span>
                </div>
                <div className="flex flex-col">
                  <span className="text-[22px] font-extrabold text-[#ffdadc] tabular-nums">
                    24-48h
                  </span>
                  <span className="text-[11px] font-semibold text-[#cec0e4]">
                    Envíos a todo el Perú
                  </span>
                </div>
                <div className="flex flex-col">
                  <span className="text-[22px] font-extrabold text-[#9c7afe] tabular-nums">
                    4.9 / 5
                  </span>
                  <span className="text-[11px] font-semibold text-[#cec0e4]">
                    Satisfacción lectores
                  </span>
                </div>
              </div>
            </div>

            {/* Right Column: Floating Editorial Showcase */}
            <div className="lg:col-span-5 relative flex justify-center items-center">
              <div className="relative w-full max-w-md aspect-[4/5] flex items-center justify-center">
                {/* Main Book Card */}
                <button
                  type="button"
                  onClick={() => onSelectProduct(heroMain)}
                  className="relative z-20 w-64 rounded-2xl overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.6)] transform -rotate-3 hover:rotate-0 transition-transform duration-300 text-left cursor-pointer"
                >
                  <div className="w-full h-80 bg-[#0b041d]">
                    <CoverImage
                      src={heroMain.image}
                      alt={heroMain.title}
                      title={heroMain.title}
                    />
                  </div>
                  <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-[#0b041d] via-[#0b041d]/85 to-transparent p-4 text-white">
                    <span className="text-[10px] uppercase font-black text-[#e1596f] tracking-wider block">
                      Top Ventas Perú
                    </span>
                    <p className="text-[16px] font-bold leading-snug line-clamp-2">
                      {heroMain.title}
                    </p>
                    <p className="text-[15px] font-bold text-[#e8ddff] tabular-nums">
                      S/. {heroMain.price.toFixed(2)}
                    </p>
                  </div>
                </button>

                {/* Overlapping Back Book */}
                <button
                  type="button"
                  onClick={() => onSelectProduct(heroBack)}
                  className="absolute -top-3 -right-1 z-10 w-48 rounded-xl overflow-hidden shadow-xl transform rotate-6 opacity-90 hidden sm:block hover:opacity-100 transition-opacity cursor-pointer"
                >
                  <div className="w-full h-64 bg-[#0b041d]">
                    <CoverImage
                      src={heroBack.image}
                      alt={heroBack.title}
                      title={heroBack.title}
                    />
                  </div>
                </button>

                {/* Overlapping Light Novel Card */}
                <button
                  type="button"
                  onClick={() => onSelectProduct(heroSide)}
                  className="absolute -bottom-5 -left-2 z-30 w-44 rounded-xl overflow-hidden shadow-2xl transform -rotate-12 hover:rotate-0 transition-transform bg-white dark:bg-[#1b1133] p-2 text-left cursor-pointer"
                >
                  <div className="w-full h-44 rounded-lg overflow-hidden bg-[#efeeea] dark:bg-[#241b36]">
                    <CoverImage
                      src={heroSide.image}
                      alt={heroSide.title}
                      title={heroSide.title}
                    />
                  </div>
                  <div className="pt-2 px-1">
                    <span className="text-[11px] text-[#49454d] dark:text-[#cec0e4] block font-bold">
                      Novela Ligera
                    </span>
                    <span className="text-[15px] font-extrabold text-[#0b041d] dark:text-white tabular-nums">
                      S/. {heroSide.price.toFixed(2)}
                    </span>
                  </div>
                </button>

                {/* Delivery Badge */}
                <div className="absolute -top-5 left-4 z-30 bg-white dark:bg-[#1b1133] text-[#0b041d] dark:text-white px-3 py-1.5 rounded-full shadow-lg flex items-center gap-1.5 text-[11px] font-bold border border-transparent dark:border-[#2d214a]">
                  <Truck className="w-3.5 h-3.5 text-[#6844c7] dark:text-[#c4b0ff]" />
                  <span>¡Lima Metropolitana entrega express!</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. CATEGORIES BENTO GRID */}
      <section className="max-w-screen-2xl mx-auto px-6 lg:px-12 py-16 w-full" id="catalogo-seccion">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#6844c7]" />
              <span className="text-[11px] uppercase tracking-widest text-[#49454d] dark:text-[#c4b0ff] font-bold">
                Curaduría Editorial
              </span>
            </div>
            <h2 className="text-[28px] sm:text-[32px] text-[#0b041d] dark:text-white font-bold tracking-tight">
              Explora nuestras categorías
            </h2>
            <p className="text-[14px] text-[#49454d] dark:text-[#cec0e4]">
              Colecciones seleccionadas minuciosamente para lectores apasionados y coleccionistas.
            </p>
          </div>
          <span className="text-[12px] font-semibold text-[#49454d] dark:text-[#cec0e4]">
            5 departamentos especializados
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-6">
          {/* Cat 1: Mangas */}
          <button
            type="button"
            onClick={() => onNavigate('catalogo', 'mangas')}
            className="group lg:col-span-5 bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] rounded-2xl p-6 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between text-left cursor-pointer"
          >
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="text-[11px] bg-[#e8ddff] dark:bg-[#311f5e] text-[#21005e] dark:text-[#e8ddff] font-bold px-3 py-1 rounded-full">
                  {CATEGORY_CARDS[0].badge}
                </span>
                <ArrowRight className="w-5 h-5 text-[#49454d] dark:text-[#cec0e4] group-hover:text-[#6844c7] dark:group-hover:text-[#c4b0ff] group-hover:translate-x-1 transition-all" />
              </div>
              <h3 className="text-[20px] font-bold text-[#0b041d] dark:text-white mb-2">
                {CATEGORY_CARDS[0].number} {CATEGORY_CARDS[0].title}
              </h3>
              <p className="text-[14px] text-[#49454d] dark:text-[#cec0e4] max-w-xs leading-relaxed">
                {CATEGORY_CARDS[0].description}
              </p>
            </div>
            <div className="pt-5">
              <span className="text-[12px] text-[#6844c7] dark:text-[#c4b0ff] font-bold inline-flex items-center gap-1 group-hover:gap-2 transition-all">
                {CATEGORY_CARDS[0].cta} <ArrowRight className="w-3.5 h-3.5" />
              </span>
              <div className="w-full h-44 mt-4 rounded-xl overflow-hidden bg-[#eae8e4] dark:bg-[#241b36]">
                <CoverImage
                  src={CATEGORY_CARDS[0].image}
                  alt={CATEGORY_CARDS[0].title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              </div>
            </div>
          </button>

          {/* Cat 2: Novelas Ligeras */}
          <button
            type="button"
            onClick={() => onNavigate('catalogo', 'novelas-ligeras')}
            className="group lg:col-span-3 bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] rounded-2xl p-6 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between text-left cursor-pointer"
          >
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="text-[11px] bg-[#efeeea] dark:bg-[#241b36] text-[#1b1c1a] dark:text-[#e8ddff] font-bold px-2.5 py-0.5 rounded-full">
                  {CATEGORY_CARDS[1].badge}
                </span>
                <ArrowRight className="w-4 h-4 text-[#49454d] dark:text-[#cec0e4] group-hover:text-[#6844c7] dark:group-hover:text-[#c4b0ff] group-hover:translate-x-1 transition-all" />
              </div>
              <h3 className="text-[17px] font-bold text-[#0b041d] dark:text-white mb-2">
                {CATEGORY_CARDS[1].number} {CATEGORY_CARDS[1].title}
              </h3>
              <p className="text-[14px] text-[#49454d] dark:text-[#cec0e4] leading-relaxed">
                {CATEGORY_CARDS[1].description}
              </p>
            </div>
            <div className="w-full h-36 mt-4 rounded-xl overflow-hidden bg-[#eae8e4] dark:bg-[#241b36]">
              <CoverImage
                src={CATEGORY_CARDS[1].image}
                alt={CATEGORY_CARDS[1].title}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
            </div>
          </button>

          {/* Cat 3: Libros y Literatura */}
          <button
            type="button"
            onClick={() => onNavigate('catalogo', 'libros')}
            className="group lg:col-span-4 bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] rounded-2xl p-6 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between text-left cursor-pointer"
          >
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="text-[11px] bg-[#efeeea] dark:bg-[#241b36] text-[#1b1c1a] dark:text-[#e8ddff] font-bold px-2.5 py-0.5 rounded-full">
                  {CATEGORY_CARDS[2].badge}
                </span>
                <ArrowRight className="w-4 h-4 text-[#49454d] dark:text-[#cec0e4] group-hover:text-[#6844c7] dark:group-hover:text-[#c4b0ff] group-hover:translate-x-1 transition-all" />
              </div>
              <h3 className="text-[17px] font-bold text-[#0b041d] dark:text-white mb-2">
                {CATEGORY_CARDS[2].number} {CATEGORY_CARDS[2].title}
              </h3>
              <p className="text-[14px] text-[#49454d] dark:text-[#cec0e4] leading-relaxed">
                {CATEGORY_CARDS[2].description}
              </p>
            </div>
            <div className="w-full h-36 mt-4 rounded-xl overflow-hidden bg-[#eae8e4] dark:bg-[#241b36]">
              <CoverImage
                src={CATEGORY_CARDS[2].image}
                alt={CATEGORY_CARDS[2].title}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
            </div>
          </button>

          {/* Cat 4: Cómics & Novelas Gráficas */}
          <button
            type="button"
            onClick={() => onNavigate('catalogo', 'comics')}
            className="group lg:col-span-6 bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] rounded-2xl p-6 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col sm:flex-row gap-6 justify-between text-left cursor-pointer"
          >
            <div className="flex-1 flex flex-col justify-between">
              <div>
                <span className="text-[11px] bg-[#efeeea] dark:bg-[#241b36] text-[#1b1c1a] dark:text-[#e8ddff] font-bold px-2.5 py-0.5 rounded-full inline-block mb-3">
                  {CATEGORY_CARDS[3].badge}
                </span>
                <h3 className="text-[17px] font-bold text-[#0b041d] dark:text-white mb-2">
                  {CATEGORY_CARDS[3].number} {CATEGORY_CARDS[3].title}
                </h3>
                <p className="text-[14px] text-[#49454d] dark:text-[#cec0e4] mb-4 leading-relaxed">
                  {CATEGORY_CARDS[3].description}
                </p>
              </div>
              <span className="text-[12px] text-[#6844c7] dark:text-[#c4b0ff] font-bold inline-flex items-center gap-1 group-hover:gap-2 transition-all">
                {CATEGORY_CARDS[3].cta} <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="w-full sm:w-44 h-40 rounded-xl overflow-hidden bg-[#eae8e4] dark:bg-[#241b36] shrink-0">
              <CoverImage
                src={CATEGORY_CARDS[3].image}
                alt={CATEGORY_CARDS[3].title}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
            </div>
          </button>

          {/* Cat 5: Accesorios para Lectores */}
          <button
            type="button"
            onClick={() => onNavigate('catalogo', 'accesorios')}
            className="group lg:col-span-6 bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] rounded-2xl p-6 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col sm:flex-row gap-6 justify-between text-left cursor-pointer"
          >
            <div className="flex-1 flex flex-col justify-between">
              <div>
                <span className="text-[11px] bg-[#ffdadc] dark:bg-[#480013] text-[#400010] dark:text-[#ffdadc] font-bold px-2.5 py-0.5 rounded-full inline-block mb-3">
                  {CATEGORY_CARDS[4].badge}
                </span>
                <h3 className="text-[17px] font-bold text-[#0b041d] dark:text-white mb-2">
                  {CATEGORY_CARDS[4].number} {CATEGORY_CARDS[4].title}
                </h3>
                <p className="text-[14px] text-[#49454d] dark:text-[#cec0e4] mb-4 leading-relaxed">
                  {CATEGORY_CARDS[4].description}
                </p>
              </div>
              <span className="text-[12px] text-[#6844c7] dark:text-[#c4b0ff] font-bold inline-flex items-center gap-1 group-hover:gap-2 transition-all">
                {CATEGORY_CARDS[4].cta} <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="w-full sm:w-44 h-40 rounded-xl overflow-hidden bg-[#eae8e4] dark:bg-[#241b36] shrink-0">
              <CoverImage
                src={CATEGORY_CARDS[4].image}
                alt={CATEGORY_CARDS[4].title}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
            </div>
          </button>
        </div>
      </section>

      {/* 3. LOS MÁS POPULARES */}
      <section className="w-full py-16 bg-[#f5f3ef] dark:bg-[#120926] transition-colors" id="populares-seccion">
        <div className="max-w-screen-2xl mx-auto px-6 lg:px-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-4">
            <div>
              <div className="flex items-center gap-1.5 mb-1.5 text-[#6844c7] dark:text-[#c4b0ff]">
                <Flame className="w-4 h-4" />
                <span className="text-[11px] uppercase tracking-wider font-black">
                  Lecturas Más Deseadas
                </span>
              </div>
              <h2 className="text-[28px] sm:text-[32px] font-bold text-[#0b041d] dark:text-white">
                Los más populares
              </h2>
              <p className="text-[14px] text-[#49454d] dark:text-[#cec0e4]">
                Las obras que marcan tendencia en nuestra comunidad de lectores en Lima y provincias.
              </p>
            </div>

            {/* Interactive Filter Tabs */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {(
                [
                  { id: 'todos', label: 'Todos' },
                  { id: 'manga', label: 'Manga' },
                  { id: 'novelas', label: 'Novelas Ligeras' },
                  { id: 'comics', label: 'Cómics' },
                  { id: 'literatura', label: 'Literatura' },
                  { id: 'accesorios', label: 'Accesorios Anime' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPopularFilter(tab.id)}
                  className={`px-3.5 py-1.5 rounded-full text-[13px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                    popularFilter === tab.id
                      ? 'bg-[#0b041d] dark:bg-[#6844c7] text-white'
                      : 'bg-[#efeeea] dark:bg-[#241b36] text-[#49454d] dark:text-[#cec0e4] hover:bg-[#e4e2de] dark:hover:bg-[#31244a]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-5">
            {filteredPopular.map((product) => {
              const isFav = wishlist.includes(product.sku);
              const seriesMeta = seriesMetaMap.get(parseSeriesIdentity(product).key);
              const isMultiSeries = Boolean(seriesMeta && seriesMeta.count > 1);
              return (
                <article
                  key={product.sku}
                  className="group bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] rounded-2xl p-4 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between"
                >
                  <div>
                    <div
                      onClick={() => onSelectProduct(product)}
                      className="relative w-full aspect-[2/3] rounded-xl overflow-hidden bg-[#efeeea] dark:bg-[#241b36] mb-3 shadow-[inset_4px_0px_8px_rgba(0,0,0,0.12)] cursor-pointer"
                    >
                      <CoverImage
                        src={product.image}
                        alt={product.title}
                        title={product.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute top-2 left-2 flex flex-col gap-1 items-start">
                        {isMultiSeries && seriesMeta && (
                          <span className="bg-[#0b041d]/85 text-white text-[10px] font-extrabold px-2 py-0.5 rounded-full inline-flex items-center gap-1 shadow-sm">
                            <Layers className="w-2.5 h-2.5 text-[#c4b0ff]" />
                            {seriesMeta.count} tomos
                          </span>
                        )}
                        {product.discountBadge && (
                          <span className="bg-[#FF7085] text-white text-[10px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider shadow-sm">
                            {product.discountBadge}
                          </span>
                        )}
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            product.stock === 0
                              ? 'bg-[#e4e2de] text-[#49454d]'
                              : product.stock <= 4
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {product.stock === 0
                            ? 'Agotado'
                            : product.stock <= 4
                            ? 'Últimas unidades'
                            : 'Disponible'}
                        </span>
                      </div>
                      <button
                        type="button"
                        aria-label="Favorito"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleWishlist(product.sku);
                        }}
                        className="absolute top-2 right-2 w-7 h-7 rounded-full bg-white/85 dark:bg-[#140b29]/85 backdrop-blur text-[#49454d] dark:text-[#cec0e4] hover:text-[#ba1a1a] flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Heart
                          className={`w-4 h-4 ${
                            isFav ? 'fill-[#ba1a1a] text-[#ba1a1a]' : ''
                          }`}
                        />
                      </button>
                    </div>
                    <div className="space-y-1">
                      <span className="text-[11px] font-semibold text-[#49454d] dark:text-[#cec0e4] block truncate">
                        {product.author}
                      </span>
                      <button
                        type="button"
                        onClick={() => onSelectProduct(product)}
                        className="text-left text-[16px] text-[#0b041d] dark:text-white font-bold line-clamp-2 hover:text-[#6844c7] dark:hover:text-[#c4b0ff] transition-colors cursor-pointer"
                      >
                        {isMultiSeries && seriesMeta ? seriesMeta.name : product.shortTitle}
                      </button>
                    </div>
                  </div>

                  <div className="pt-4 mt-3 border-t border-[#efeeea] dark:border-[#2d214a] space-y-2.5">
                    <div className="flex items-baseline gap-2">
                      <span className="text-[20px] font-black text-[#6844c7] dark:text-[#c4b0ff] tabular-nums">
                        S/. {product.price.toFixed(2)}
                      </span>
                      {product.prevPrice && (
                        <span className="text-[12px] text-[#7a757d] dark:text-[#8e82a3] line-through tabular-nums">
                          S/. {product.prevPrice.toFixed(2)}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-col gap-1.5">
                      {product.stock === 0 && onToggleStockAlert ? (
                        <button
                          type="button"
                          onClick={() => onToggleStockAlert(product)}
                          className={`w-full py-2 px-2.5 rounded-xl text-[12px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                            stockAlerts.includes(product.sku)
                              ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                              : 'bg-amber-500 text-white hover:bg-amber-600'
                          }`}
                        >
                          {stockAlerts.includes(product.sku) ? (
                            <>
                              <BellRing className="w-3.5 h-3.5" />
                              <span>Alerta Activa</span>
                            </>
                          ) : (
                            <>
                              <Bell className="w-3.5 h-3.5" />
                              <span>Avísame cuando llegue</span>
                            </>
                          )}
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={product.stock === 0}
                            onClick={() => onAddToCart(product)}
                            className="w-full py-2 px-2.5 rounded-xl bg-[#6844c7] text-white text-[13px] font-bold flex items-center justify-center gap-1.5 hover:bg-[#5028ad] transition-all cursor-pointer disabled:opacity-50"
                          >
                            <ShoppingCart className="w-4 h-4" />
                            <span>Agregar</span>
                          </button>
                          <button
                            type="button"
                            disabled={product.stock === 0}
                            onClick={() => onBuyNow(product)}
                            className="w-full py-2 px-2.5 rounded-xl bg-[#0b041d] dark:bg-[#241b36] text-white text-[13px] font-bold flex items-center justify-center gap-1 hover:bg-[#6844c7] transition-all cursor-pointer disabled:opacity-50"
                          >
                            <Zap className="w-3.5 h-3.5 text-[#ffdadc]" />
                            <span>Comprar Ahora</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="mt-8 flex justify-center">
            <button
              type="button"
              onClick={() =>
                onNavigate(
                  'catalogo',
                  popularFilter === 'manga'
                    ? 'mangas'
                    : popularFilter === 'novelas'
                    ? 'novelas-ligeras'
                    : popularFilter === 'comics'
                    ? 'comics'
                    : popularFilter === 'literatura'
                    ? 'libros'
                    : popularFilter === 'accesorios'
                    ? 'accesorios'
                    : 'all'
                )
              }
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#0b041d] dark:bg-[#6844c7] hover:bg-[#6844c7] dark:hover:bg-[#5028ad] text-white text-[14px] font-bold transition-colors shadow-sm cursor-pointer"
            >
              <span>Ver los {popularProducts.length}+ títulos populares y continuaciones</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* 4. RECIÉN LLEGADOS */}
      <section className="max-w-screen-2xl mx-auto px-6 lg:px-12 py-16 w-full" id="recientes-seccion">
        <div className="flex items-center justify-between mb-8 gap-4">
          <div>
            <div className="flex items-center gap-1.5 mb-1 text-[#6844c7] dark:text-[#c4b0ff]">
              <Clock className="w-4 h-4" />
              <span className="text-[11px] uppercase tracking-wider font-bold">
                Llegadas Esta Semana
              </span>
            </div>
            <h2 className="text-[28px] sm:text-[32px] font-bold text-[#0b041d] dark:text-white">
              Recién llegados
            </h2>
            <p className="text-[14px] text-[#49454d] dark:text-[#cec0e4]">
              Ediciones directas de imprenta recién desempacadas en nuestro almacén central de Lima.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('catalogo', 'all')}
            className="hidden sm:flex items-center gap-1 text-[#6844c7] dark:text-[#c4b0ff] text-[13px] font-bold hover:underline cursor-pointer shrink-0"
          >
            <span>Ver todas las novedades</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {recentProducts.map((product) => {
            const seriesMeta = seriesMetaMap.get(parseSeriesIdentity(product).key);
            const isMultiSeries = Boolean(seriesMeta && seriesMeta.count > 1);
            return (
            <article
              key={product.sku}
              className="bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] rounded-2xl p-4 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between group"
            >
              <div>
                <div
                  onClick={() => onSelectProduct(product)}
                  className="relative w-full aspect-[2/3] rounded-xl overflow-hidden bg-[#efeeea] dark:bg-[#241b36] mb-3 shadow-[inset_4px_0px_8px_rgba(0,0,0,0.12)] cursor-pointer"
                >
                  <CoverImage
                    src={product.image}
                    alt={isMultiSeries && seriesMeta ? seriesMeta.name : product.title}
                    title={isMultiSeries && seriesMeta ? seriesMeta.name : product.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <span className="absolute top-2 left-2 bg-[#6844c7] text-white text-[11px] px-2.5 py-0.5 rounded-full font-bold">
                    {isMultiSeries && seriesMeta
                      ? `${seriesMeta.count} tomos`
                      : product.sku === 'LIB-003'
                      ? 'Ed. Especial'
                      : product.sku === 'MNG-003'
                      ? 'Reimpresión'
                      : 'Nuevo'}
                  </span>
                </div>
                <span className="text-[11px] font-semibold text-[#49454d] dark:text-[#cec0e4] block">
                  {product.author} · {product.categoryLabel}
                </span>
                <button
                  type="button"
                  onClick={() => onSelectProduct(product)}
                  className="text-left text-[17px] text-[#0b041d] dark:text-white font-bold mt-1 hover:text-[#6844c7] dark:hover:text-[#c4b0ff] transition-colors cursor-pointer"
                >
                  {isMultiSeries && seriesMeta ? seriesMeta.name : product.shortTitle}
                </button>
                <p
                  className={`text-[11px] font-semibold mt-1 ${
                    product.stock === 0
                      ? 'text-[#ba1a1a] dark:text-[#ff8a9b]'
                      : product.stock <= 4
                      ? 'text-amber-800 dark:text-amber-300'
                      : 'text-emerald-800 dark:text-emerald-300'
                  }`}
                >
                  {product.stock === 0
                    ? 'Agotado temporalmente'
                    : product.stock <= 4
                    ? `Últimas ${product.stock} copias`
                    : 'Stock disponible en almacén'}
                </p>
              </div>

              <div className="pt-4 mt-3 border-t border-[#efeeea] dark:border-[#2d214a] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[20px] font-bold text-[#0b041d] dark:text-white tabular-nums">
                    S/. {product.price.toFixed(2)}
                  </span>
                  {product.stock > 0 && (
                    <button
                      type="button"
                      onClick={() => onAddToCart(product)}
                      aria-label="Agregar al carrito"
                      className="p-2 rounded-xl bg-[#6844c7] text-white hover:bg-[#5028ad] transition-colors shadow-sm cursor-pointer"
                    >
                      <ShoppingCart className="w-4 h-4" />
                    </button>
                  )}
                </div>
                {product.stock === 0 && onToggleStockAlert ? (
                  <button
                    type="button"
                    onClick={() => onToggleStockAlert(product)}
                    className={`w-full py-2 px-3 rounded-xl text-[12px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      stockAlerts.includes(product.sku)
                        ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                        : 'bg-amber-500 text-white hover:bg-amber-600'
                    }`}
                  >
                    {stockAlerts.includes(product.sku) ? (
                      <>
                        <BellRing className="w-3.5 h-3.5" />
                        <span>Alerta Activa</span>
                      </>
                    ) : (
                      <>
                        <Bell className="w-3.5 h-3.5" />
                        <span>Avísame cuando llegue</span>
                      </>
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={product.stock === 0}
                    onClick={() => onBuyNow(product)}
                    className="w-full py-2 px-3 rounded-xl bg-[#0b041d] dark:bg-[#241b36] text-white text-[12px] font-bold flex items-center justify-center gap-1 hover:bg-[#6844c7] transition-all cursor-pointer disabled:opacity-40"
                  >
                    <Zap className="w-3.5 h-3.5 text-[#ffdadc]" />
                    <span>Comprar Ahora</span>
                  </button>
                )}
              </div>
            </article>
            );
          })}
        </div>
      </section>

      {/* 5. SISTEMA DE RECOMENDACIÓN PERSONALIZADA */}
      <section className="w-full py-14 bg-[#f5f3ef] dark:bg-[#120926] transition-colors" id="recomendaciones-seccion">
        <div className="max-w-screen-2xl mx-auto px-6 lg:px-12">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
            <div>
              <div className="flex items-center gap-1.5 mb-1 text-[#6844c7] dark:text-[#c4b0ff]">
                <Sparkles className="w-4 h-4" />
                <span className="text-[11px] uppercase tracking-wider font-black">
                  Motor de Recomendación Inteligente
                </span>
              </div>
              <h2 className="text-[28px] sm:text-[32px] font-bold text-[#0b041d] dark:text-white">
                Recomendado para tu biblioteca
              </h2>
              <p className="text-[14px] text-[#49454d] dark:text-[#cec0e4]">
                Selección dinámica basada en tu bolsa de lectura, favoritos y afinidad de género editorial.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('catalogo', 'all')}
              className="text-[13px] font-bold text-[#6844c7] dark:text-[#c4b0ff] hover:underline flex items-center gap-1 cursor-pointer shrink-0"
            >
              <span>Explorar todo el catálogo</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {personalizedRecs.map(({ product, reason }) => (
              <article
                key={`rec-${product.sku}`}
                className="bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] rounded-2xl p-4 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <span className="text-[10px] font-extrabold text-[#6844c7] dark:text-[#c4b0ff] bg-[#e8ddff]/60 dark:bg-[#2a1b4e] px-2.5 py-0.5 rounded-full truncate">
                      {reason}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0b041d] dark:text-white tabular-nums shrink-0">
                      <Star className="w-3 h-3 fill-[#6844c7] text-[#6844c7]" />
                      {product.rating.toFixed(1)}
                    </span>
                  </div>
                  <div
                    onClick={() => onSelectProduct(product)}
                    className="relative w-full aspect-[3/4] rounded-xl overflow-hidden bg-[#efeeea] dark:bg-[#241b36] mb-3 cursor-pointer"
                  >
                    <CoverImage
                      src={product.image}
                      alt={product.title}
                      title={product.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                  <span className="text-[11px] font-semibold text-[#49454d] dark:text-[#cec0e4] block truncate">
                    {product.author}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectProduct(product)}
                    className="text-left text-[15px] font-bold text-[#0b041d] dark:text-white hover:text-[#6844c7] dark:hover:text-[#c4b0ff] line-clamp-2 mt-0.5 cursor-pointer"
                  >
                    {product.shortTitle}
                  </button>
                </div>

                <div className="pt-3 mt-3 border-t border-[#efeeea] dark:border-[#2d214a] flex items-center justify-between gap-2">
                  <span className="text-[18px] font-extrabold text-[#0b041d] dark:text-white tabular-nums">
                    S/. {product.price.toFixed(2)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onAddToCart(product)}
                    className="px-3 py-2 rounded-xl bg-[#6844c7] hover:bg-[#5028ad] text-white text-[12px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <ShoppingCart className="w-3.5 h-3.5" />
                    <span>Agregar</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 6. PROMOCIONES & CUPONES DE MARKETING */}
      <section className="max-w-screen-2xl mx-auto px-6 lg:px-12 py-12 w-full space-y-6">
        <div className="relative rounded-3xl overflow-hidden bg-[#241b36] dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] text-white shadow-2xl p-8 sm:p-12 lg:p-14 flex flex-col lg:flex-row items-center justify-between gap-8">
          <div className="absolute -right-20 -top-20 w-80 h-80 bg-[#e1596f]/25 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute left-1/3 bottom-0 w-96 h-96 bg-[#6844c7]/20 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 max-w-xl space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FF7085] text-white text-[11px] font-black tracking-wider uppercase">
              <PartyPopper className="w-3.5 h-3.5" /> Campaña Temporada Lectora 2026
            </div>
            <h2 className="text-[32px] sm:text-[42px] font-black leading-tight text-white">
              Grandes historias, <br />
              <span className="text-[#ffdadc]">precios especiales</span>
            </h2>
            <p className="text-[15px] sm:text-[16px] text-[#cec0e4] leading-relaxed">
              Aprovecha hasta un{' '}
              <span className="font-bold text-white">25% de descuento directo</span> en packs seleccionados y activa nuestros{' '}
              <span className="font-bold text-white">cupones de descuento</span> con un clic.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('ofertas')}
                className="px-6 py-3 rounded-xl bg-[#6844c7] text-white text-[15px] font-bold hover:bg-[#5028ad] transition-all shadow-[0_8px_20px_rgba(104,68,199,0.4)] cursor-pointer"
              >
                Ver ofertas de temporada
              </button>
              <span className="text-[12px] text-[#cec0e4] flex items-center gap-1.5">
                <BadgeCheck className="w-4 h-4 text-[#9c7afe]" />
                Válido en todo el Perú • Stock garantizado
              </span>
            </div>
          </div>

          <div className="relative z-10 w-full lg:w-96 flex items-center justify-center">
            <div className="relative w-72 aspect-[4/3] rounded-2xl overflow-hidden shadow-2xl bg-white dark:bg-[#241b36] p-3">
              <CoverImage
                src={PROMO_BUNDLE_IMAGE}
                alt="Bundles de manga y libros CALIFORNIA"
                className="w-full h-full object-cover rounded-xl"
              />
              <div className="absolute top-5 right-5 bg-[#FF7085] text-white text-[11px] px-2.5 py-1 rounded-full font-black shadow-md">
                HASTA -25% OFF
              </div>
            </div>
          </div>
        </div>

        {/* Active Promo Coupons Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {PROMO_COUPONS.map((coupon) => (
            <div
              key={coupon.code}
              className="bg-white dark:bg-[#170e2e] border border-dashed border-[#6844c7]/45 dark:border-[#6844c7]/60 rounded-2xl p-4 flex items-center justify-between gap-3 shadow-xs"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-[#6844c7] dark:text-[#c4b0ff] shrink-0" />
                  <span className="font-mono text-[13px] font-black text-[#0b041d] dark:text-white">
                    {coupon.code}
                  </span>
                  <span className="text-[10px] font-bold bg-[#ffdadc] text-[#400010] px-1.5 py-0.5 rounded">
                    {coupon.label}
                  </span>
                </div>
                <p className="text-[11px] text-[#49454d] dark:text-[#cec0e4] mt-1 truncate">
                  {coupon.description}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(coupon.code).catch(() => {});
                  onApplyCoupon(coupon.code);
                  onShowToast(`Cupón ${coupon.code} copiado y activado`, 'Se aplicará automáticamente en tu Checkout.');
                }}
                className="px-3 py-1.5 rounded-lg bg-[#e8ddff] dark:bg-[#311f5e] hover:bg-[#6844c7] hover:text-white text-[#21005e] dark:text-[#e8ddff] text-[11px] font-bold flex items-center gap-1 transition-colors shrink-0 cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                <span>Copiar y usar</span>
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* 7. ¿POR QUÉ COMPRAR EN CALIFORNIA? + ATENCIÓN Y MODELO B2C */}
      <section className="max-w-screen-2xl mx-auto px-6 lg:px-12 py-12 w-full">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <span className="text-[11px] uppercase tracking-wider text-[#6844c7] dark:text-[#c4b0ff] font-black">
            Comercio Electrónico B2C Omnicanal
          </span>
          <h2 className="text-[28px] sm:text-[32px] text-[#0b041d] dark:text-white font-bold mt-1">
            ¿Por qué comprar en CALIFORNIA?
          </h2>
          <p className="text-[14px] text-[#49454d] dark:text-[#cec0e4] mt-2">
            Venta directa al consumidor con inventario sincronizado en Lima, retiro en tienda y atención personalizada.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              icon: BookOpen,
              title: 'Variedad curada',
              desc: 'Catálogo rigurosamente seleccionado por especialistas con control de inventario en tiempo real por SKU.',
            },
            {
              icon: ShieldCheck,
              title: 'Compra fácil y segura',
              desc: 'Pagos con tarjetas VISA/Mastercard, billeteras Yape/Plin QR, contra entrega y emisión de boleta o factura SUNAT.',
            },
            {
              icon: Truck,
              title: 'Envíos a todo el Perú',
              desc: 'Llegamos a Lima Metropolitana en 24h y provincias en 48-72h, o retira gratis en tienda en 2 horas.',
            },
            {
              icon: Headphones,
              title: 'Atención al usuario',
              desc: 'Asistencia directa por chat en línea, seguimiento de órdenes y registro de consultas o garantías.',
              actionLabel: 'Abrir Centro de Ayuda',
              onAction: () => onOpenSupport('chat'),
            },
          ].map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.title}
                className="bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] rounded-2xl p-6 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between items-start"
              >
                <div>
                  <div className="w-12 h-12 rounded-xl bg-[#e8ddff] dark:bg-[#311f5e] text-[#21005e] dark:text-[#e8ddff] flex items-center justify-center mb-4">
                    <Icon className="w-6 h-6" />
                  </div>
                  <h3 className="text-[17px] text-[#0b041d] dark:text-white font-bold mb-2">
                    {pillar.title}
                  </h3>
                  <p className="text-[14px] text-[#49454d] dark:text-[#cec0e4] leading-relaxed">
                    {pillar.desc}
                  </p>
                </div>
                {pillar.onAction && (
                  <button
                    type="button"
                    onClick={pillar.onAction}
                    className="mt-4 text-[12px] font-bold text-[#6844c7] dark:text-[#c4b0ff] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>{pillar.actionLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* VISTOS RECIENTEMENTE */}
      {recentlyViewed.length > 0 && (
        <section className="max-w-screen-2xl mx-auto px-6 lg:px-12 pb-12 w-full">
          <div className="flex items-center justify-between mb-5 gap-4">
            <div>
              <span className="text-[11px] uppercase tracking-wider text-[#6844c7] dark:text-[#c4b0ff] font-black block">
                Tu Historial Reciente
              </span>
              <h3 className="text-[22px] font-bold text-[#0b041d] dark:text-white">
                Vistos recientemente
              </h3>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
            {recentlyViewed.slice(0, 6).map((item) => (
              <button
                key={`recent-view-${item.sku}`}
                type="button"
                onClick={() => onSelectProduct(item)}
                className="text-left bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] rounded-xl p-3 shadow-sm hover:shadow-lg transition-all cursor-pointer group flex flex-col justify-between"
              >
                <div>
                  <div className="w-full aspect-[2/3] rounded-lg overflow-hidden bg-[#efeeea] dark:bg-[#241b36] mb-2.5">
                    <CoverImage
                      src={item.image}
                      alt={item.shortTitle}
                      title={item.shortTitle}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                  <span className="text-[12px] font-bold text-[#0b041d] dark:text-white line-clamp-1 group-hover:text-[#6844c7] dark:group-hover:text-[#c4b0ff]">
                    {item.shortTitle}
                  </span>
                  <span className="text-[11px] text-[#49454d] dark:text-[#cec0e4] block truncate">
                    {item.author}
                  </span>
                </div>
                <span className="text-[13px] font-extrabold text-[#6844c7] dark:text-[#c4b0ff] mt-2 block tabular-nums">
                  S/ {item.price.toFixed(2)}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 7. NEWSLETTER */}
      <section className="max-w-screen-2xl mx-auto px-6 lg:px-12 pb-16 w-full">
        <form
          onSubmit={handleSubscribe}
          className="bg-[#efeeea] dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] rounded-3xl p-8 lg:p-12 flex flex-col lg:flex-row items-center justify-between gap-6"
        >
          <div className="space-y-2 text-center lg:text-left">
            <h3 className="text-[24px] text-[#0b041d] dark:text-white font-bold">
              Únete al Círculo de Lectores CALIFORNIA
            </h3>
            <p className="text-[14px] text-[#49454d] dark:text-[#cec0e4]">
              Recibe avisos de preventas japonesas exclusivas, reposiciones y un cupón de S/. 15 para tu primera compra.
            </p>
          </div>
          <div className="w-full lg:w-auto flex flex-col sm:flex-row gap-3">
            <input
              type="email"
              value={newsletterEmail}
              onChange={(e) => setNewsletterEmail(e.target.value)}
              placeholder="Ingresa tu correo electrónico..."
              className="px-4 py-3 rounded-xl bg-white dark:bg-[#0b041d] text-[#1b1c1a] dark:text-white text-[14px] placeholder:text-[#7a757d] dark:placeholder:text-[#8e82a3] border border-transparent dark:border-[#2d214a] focus:outline-none focus:ring-2 focus:ring-[#6844c7] w-full sm:w-80 shadow-sm"
            />
            <button
              type="submit"
              className="px-6 py-3 rounded-xl bg-[#0b041d] dark:bg-[#6844c7] text-white text-[13px] font-bold hover:bg-[#6844c7] dark:hover:bg-[#5028ad] transition-colors whitespace-nowrap shadow-sm cursor-pointer"
            >
              Suscribirme gratis
            </button>
          </div>
        </form>
      </section>
    </div>
  );
};
