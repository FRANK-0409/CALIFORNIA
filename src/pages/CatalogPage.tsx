import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronRight,
  Package,
  BadgeCheck,
  SlidersHorizontal,
  RotateCcw,
  Search,
  X,
  BookOpen,
  Library,
  Sparkles,
  Wrench,
  Code2,
  ArrowUpDown,
  Eye,
  ShoppingCart,
  SearchX,
  ChevronLeft,
  Bell,
  BellRing,
  Layers,
  Check,
  ListFilter,
} from 'lucide-react';
import { CategoryKey, PageRoute, Product } from '../types';
import { CoverImage } from '../components/BrandLogo';
import { groupProductsBySeries, parseSeriesIdentity, SeriesGroup } from '../utils/seriesGrouping';

const getInitialBucket = (name: string): string => {
  const normalized = name
    .trim()
    .replace(/^[^A-Za-zÀ-ÿ0-9]+/, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
  const first = normalized.charAt(0);
  return /^[A-Z]$/.test(first) ? first : '0-9';
};

interface CatalogPageProps {
  products: Product[];
  selectedCategory: CategoryKey | 'all';
  onCategoryChange: (cat: CategoryKey | 'all') => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  offersOnly?: boolean;
  stockAlerts?: string[];
  onToggleStockAlert?: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onSelectProduct: (product: Product) => void;
  onNavigate: (route: PageRoute) => void;
}

export const CatalogPage: React.FC<CatalogPageProps> = ({
  products,
  selectedCategory,
  onCategoryChange,
  searchQuery,
  onSearchChange,
  offersOnly = false,
  stockAlerts = [],
  onToggleStockAlert,
  onAddToCart,
  onSelectProduct,
  onNavigate,
}) => {
  const priceCeiling = useMemo(() => {
    const highest = products.reduce((m, p) => Math.max(m, p.price), 200);
    return Math.max(200, Math.ceil(highest / 50) * 50);
  }, [products]);
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const effectiveMaxPrice = Math.min(maxPrice ?? priceCeiling, priceCeiling);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [selectedWorkKeys, setSelectedWorkKeys] = useState<string[]>([]);
  const [selectedLetter, setSelectedLetter] = useState<string>('ALL');
  const [workListFilter, setWorkListFilter] = useState('');
  const [offerFilter, setOfferFilter] = useState<'todos' | 'colecciones' | 'ultimos' | 'preventas'>('todos');
  const [sortOrder, setSortOrder] = useState<
    'featured' | 'price-asc' | 'price-desc' | 'alpha-asc' | 'alpha-desc' | 'stock-desc'
  >('featured');
  const [quickViewGroup, setQuickViewGroup] = useState<SeriesGroup | null>(null);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 24;

  useEffect(() => {
    setSelectedWorkKeys([]);
    setSelectedLetter('ALL');
    setWorkListFilter('');
  }, [selectedCategory, offersOnly]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedCategory, offersOnly, offerFilter, inStockOnly, maxPrice, selectedWorkKeys, selectedLetter]);

  const baseList = useMemo(() => {
    return offersOnly
      ? products.filter((p) => Boolean(p.prevPrice || p.discountBadge || p.promoTag?.toLowerCase().includes('preventa')))
      : products;
  }, [products, offersOnly]);

  const baseSeriesGroups = useMemo(() => groupProductsBySeries(baseList), [baseList]);

  const seriesMetaBySku = useMemo(() => {
    const map = new Map<string, { key: string; name: string }>();
    baseList.forEach((p) => {
      map.set(p.sku, parseSeriesIdentity(p));
    });
    return map;
  }, [baseList]);

  const categorySeriesGroups = useMemo(() => {
    return baseSeriesGroups
      .filter((g) => selectedCategory === 'all' || g.category === selectedCategory)
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }, [baseSeriesGroups, selectedCategory]);

  const availableLetters = useMemo(() => {
    const set = new Set<string>();
    categorySeriesGroups.forEach((g) => set.add(getInitialBucket(g.name)));
    return Array.from(set).sort((a, b) => {
      if (a === '0-9') return -1;
      if (b === '0-9') return 1;
      return a.localeCompare(b);
    });
  }, [categorySeriesGroups]);

  const visibleWorkOptions = useMemo(() => {
    const q = workListFilter.trim().toLowerCase();
    return categorySeriesGroups.filter((g) => {
      const matchLetter = selectedLetter === 'ALL' || getInitialBucket(g.name) === selectedLetter;
      const matchSearch =
        !q ||
        g.name.toLowerCase().includes(q) ||
        g.author.toLowerCase().includes(q) ||
        g.categoryLabel.toLowerCase().includes(q);
      return matchLetter && matchSearch;
    });
  }, [categorySeriesGroups, selectedLetter, workListFilter]);

  const toggleWorkSelection = (workKey: string) => {
    setSelectedWorkKeys((prev) =>
      prev.includes(workKey) ? prev.filter((k) => k !== workKey) : [...prev, workKey]
    );
  };

  const totalUnits = useMemo(
    () => baseList.reduce((acc, p) => acc + p.stock, 0),
    [baseList]
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: baseSeriesGroups.length };
    baseSeriesGroups.forEach((g) => {
      counts[g.category] = (counts[g.category] || 0) + 1;
    });
    return counts;
  }, [baseSeriesGroups]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return baseList.filter((p) => {
      const matchCat = selectedCategory === 'all' || p.category === selectedCategory;
      const seriesIdentity = seriesMetaBySku.get(p.sku) || parseSeriesIdentity(p);
      const matchWork =
        selectedWorkKeys.length === 0 || selectedWorkKeys.includes(seriesIdentity.key);
      const matchLetter =
        selectedLetter === 'ALL' || getInitialBucket(seriesIdentity.name) === selectedLetter;
      const matchQuery =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.author.toLowerCase().includes(q) ||
        p.genre.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.isbn.toLowerCase().includes(q);
      const matchPrice = p.price <= effectiveMaxPrice;
      const matchStock = !inStockOnly || p.stock > 0;
      const matchOfferType =
        !offersOnly ||
        offerFilter === 'todos' ||
        (offerFilter === 'colecciones' &&
          (p.promoTag === 'Colección Completa' ||
            p.title.toLowerCase().includes('box set') ||
            p.title.toLowerCase().includes('colección completa') ||
            p.title.toLowerCase().includes('pack completo'))) ||
        (offerFilter === 'ultimos' &&
          (p.promoTag === 'Volumen Actual' ||
            p.promoTag === 'Tomo Reciente' ||
            p.title.toLowerCase().includes('último tomo'))) ||
        (offerFilter === 'preventas' &&
          (p.promoTag?.toLowerCase().includes('preventa') ||
            p.title.toLowerCase().includes('preventa')));
      return matchCat && matchWork && matchLetter && matchQuery && matchPrice && matchStock && matchOfferType;
    });
  }, [
    baseList,
    selectedCategory,
    seriesMetaBySku,
    selectedWorkKeys,
    selectedLetter,
    searchQuery,
    effectiveMaxPrice,
    inStockOnly,
    offersOnly,
    offerFilter,
  ]);

  const filteredGroups = useMemo(() => {
    const grouped = groupProductsBySeries(filteredProducts);
    if (sortOrder === 'price-asc') grouped.sort((a, b) => a.minPrice - b.minPrice);
    if (sortOrder === 'price-desc') grouped.sort((a, b) => b.maxPrice - a.maxPrice);
    if (sortOrder === 'alpha-asc') grouped.sort((a, b) => a.name.localeCompare(b.name));
    if (sortOrder === 'alpha-desc') grouped.sort((a, b) => b.name.localeCompare(a.name));
    if (sortOrder === 'stock-desc') grouped.sort((a, b) => b.totalStock - a.totalStock);
    return grouped;
  }, [filteredProducts, sortOrder]);

  const categoryOptions: {
    key: CategoryKey | 'all';
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { key: 'all', label: 'Todas las Obras', icon: Library },
    { key: 'mangas', label: 'Mangas', icon: BookOpen },
    { key: 'novelas-ligeras', label: 'Novelas Ligeras', icon: Sparkles },
    { key: 'libros', label: 'Libros y Literatura', icon: Library },
    { key: 'comics', label: 'Cómics & Novelas Gráficas', icon: BookOpen },
    { key: 'accesorios', label: 'Accesorios Anime', icon: Wrench },
  ];

  const totalPages = Math.max(1, Math.ceil(filteredGroups.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedGroups = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredGroups.slice(start, start + PAGE_SIZE);
  }, [filteredGroups, safePage]);

  const activeCategoryLabel =
    categoryOptions.find((c) => c.key === selectedCategory)?.label || 'Todas las categorías';

  const resetAllFilters = () => {
    onSearchChange('');
    onCategoryChange('all');
    setMaxPrice(null);
    setInStockOnly(false);
    setSelectedWorkKeys([]);
    setSelectedLetter('ALL');
    setWorkListFilter('');
    setOfferFilter('todos');
    setSortOrder('featured');
    setCurrentPage(1);
  };

  return (
    <div className="flex flex-col w-full">
      {/* Top Academic & Catalog Breadcrumb Banner */}
      <section className="w-full bg-[#f5f3ef] dark:bg-[#120926] px-4 sm:px-6 lg:px-12 py-6 border-b border-transparent dark:border-[#241b36]">
        <div className="max-w-screen-2xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[11px] font-bold text-[#49454d] dark:text-[#cec0e4]">
              <button
                type="button"
                onClick={() => onNavigate('inicio')}
                className="hover:text-[#0b041d] dark:hover:text-white transition-colors cursor-pointer"
              >
                Inicio
              </button>
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="text-[#6844c7] dark:text-[#c4b0ff] font-semibold">
                {offersOnly ? 'Ofertas de Temporada' : 'Catálogo Maestro'}
              </span>
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="bg-[#e8ddff] dark:bg-[#311f5e] text-[#21005e] dark:text-[#e8ddff] px-2.5 py-0.5 rounded-full">
                CALIFORNIA Perú
              </span>
            </div>
            <div className="flex items-baseline gap-3 flex-wrap">
              <h1 className="text-[28px] sm:text-[32px] font-bold text-[#0b041d] dark:text-white tracking-tight">
                {offersOnly ? 'Ofertas & Ediciones Especiales' : 'Catálogo General de Obras'}
              </h1>
              <span className="text-[13px] font-semibold text-[#49454d] dark:text-[#cec0e4]">
                {baseSeriesGroups.length} Obras Agrupadas ({baseList.length} volúmenes en base)
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] px-4 py-2.5 rounded-xl shadow-sm flex items-center gap-3">
              <Package className="w-5 h-5 text-[#6844c7] dark:text-[#c4b0ff]" />
              <div className="flex flex-col">
                <span className="text-[11px] font-bold text-[#49454d] dark:text-[#cec0e4]">
                  Inventario Total Activo
                </span>
                <span className="text-[17px] font-bold text-[#0b041d] dark:text-white tabular-nums">
                  {totalUnits} Unidades
                </span>
              </div>
            </div>
            <div className="bg-[#0b041d] dark:bg-[#241b36] text-white px-4 py-2.5 rounded-xl shadow-sm hidden lg:flex items-center gap-2">
              <BadgeCheck className="w-5 h-5 text-[#e8ddff]" />
              <div className="flex flex-col">
                <span className="text-[11px] font-bold text-[#e8ddff]">Catálogo Oficial CALIFORNIA</span>
                <span className="text-[11px] font-bold">5 Familias / {products.length} SKUs</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Catalog Workspace */}
      <section className="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-12 py-8 w-full">
        <div className="flex flex-col lg:flex-row gap-8 items-start">
          {/* Left Sticky Sidebar */}
          <aside className="w-full lg:w-80 xl:w-[340px] shrink-0 space-y-6 lg:sticky lg:top-36">
            <div className="bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] p-6 rounded-xl shadow-sm space-y-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-[#0b041d] dark:text-white text-[17px] font-bold">
                  <SlidersHorizontal className="w-4 h-4 text-[#6844c7] dark:text-[#c4b0ff]" />
                  <span>Filtros Dinámicos</span>
                </div>
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="text-[11px] text-[#6844c7] dark:text-[#c4b0ff] hover:text-[#0b041d] dark:hover:text-white transition-colors flex items-center gap-1 font-bold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Limpiar
                </button>
              </div>

              {/* Search */}
              <div className="space-y-1.5">
                <label className="text-[13px] font-semibold text-[#49454d] dark:text-[#cec0e4] flex items-center justify-between">
                  <span>Búsqueda Rápida</span>
                  <span className="text-[11px] font-bold text-[#6844c7] dark:text-[#c4b0ff]">
                    Título, Autor, SKU
                  </span>
                </label>
                <div className="relative flex items-center bg-[#f5f3ef] dark:bg-[#0b041d] rounded-lg p-1.5 border border-transparent dark:border-[#2d214a] focus-within:ring-2 focus-within:ring-[#6844c7]/30">
                  <Search className="w-4 h-4 text-[#49454d] dark:text-[#cec0e4] ml-2 shrink-0" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => onSearchChange(e.target.value)}
                    placeholder="Ej. One Piece, Oda, MNG-001..."
                    className="w-full bg-transparent px-2.5 py-1.5 text-[14px] text-[#1b1c1a] dark:text-white placeholder:text-[#7a757d] dark:placeholder:text-[#8e82a3] focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => onSearchChange('')}
                      aria-label="Limpiar búsqueda"
                      className="text-[#49454d] dark:text-[#cec0e4] hover:text-[#0b041d] dark:hover:text-white pr-1.5 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Categories */}
              <div className="space-y-3">
                <span className="text-[13px] text-[#0b041d] dark:text-white font-bold block">
                  Categorías de Colección
                </span>
                <div className="flex flex-col space-y-1.5">
                  {categoryOptions.map((cat) => {
                    const Icon = cat.icon;
                    const active = selectedCategory === cat.key;
                    const count = categoryCounts[cat.key] || 0;
                    return (
                      <button
                        key={cat.key}
                        type="button"
                        onClick={() => {
                          onCategoryChange(cat.key);
                          setCurrentPage(1);
                        }}
                        className={`flex items-center justify-between w-full px-3.5 py-2.5 rounded-lg text-left transition-all cursor-pointer ${
                          active
                            ? 'bg-[#0b041d] dark:bg-[#6844c7] text-white font-semibold'
                            : 'hover:bg-[#efeeea] dark:hover:bg-[#241b36] text-[#49454d] dark:text-[#cec0e4] hover:text-[#0b041d] dark:hover:text-white'
                        }`}
                      >
                        <span className="text-[13px] font-semibold flex items-center gap-2">
                          <Icon
                            className={`w-4 h-4 ${
                              active ? 'text-[#e8ddff]' : 'text-[#6844c7] dark:text-[#c4b0ff]'
                            }`}
                          />
                          {cat.label}
                        </span>
                        <span
                          className={`text-[11px] px-2 py-0.5 rounded-full font-bold tabular-nums ${
                            active
                              ? 'bg-[#f5f3ef] text-[#0b041d]'
                              : 'bg-[#eae8e4] dark:bg-[#241b36] text-[#49454d] dark:text-[#cec0e4]'
                          }`}
                        >
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Filter by Work / Title Name (Mangas, Novelas Ligeras, Libros, Cómics, Accesorios) */}
              <div className="space-y-2.5 pt-2 border-t border-[#efeeea] dark:border-[#2d214a]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] text-[#0b041d] dark:text-white font-bold flex items-center gap-1.5">
                    <ListFilter className="w-4 h-4 text-[#6844c7] dark:text-[#c4b0ff]" />
                    Nombres de Obras
                  </span>
                  <div className="flex items-center gap-2">
                    {(selectedWorkKeys.length > 0 || selectedLetter !== 'ALL') && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedWorkKeys([]);
                          setSelectedLetter('ALL');
                          setWorkListFilter('');
                        }}
                        className="text-[11px] font-bold text-[#6844c7] dark:text-[#c4b0ff] hover:underline cursor-pointer"
                      >
                        Ver todas
                      </button>
                    )}
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#eae8e4] dark:bg-[#241b36] text-[#49454d] dark:text-[#cec0e4] tabular-nums">
                      {categorySeriesGroups.length}
                    </span>
                  </div>
                </div>

                {/* Quick search inside work names list */}
                <div className="relative flex items-center bg-[#f5f3ef] dark:bg-[#0b041d] rounded-lg px-2 py-1 border border-transparent dark:border-[#2d214a] focus-within:ring-2 focus-within:ring-[#6844c7]/30">
                  <Search className="w-3.5 h-3.5 text-[#7a757d] dark:text-[#a89bc2] shrink-0" />
                  <input
                    type="text"
                    value={workListFilter}
                    onChange={(e) => setWorkListFilter(e.target.value)}
                    placeholder={`Filtrar en ${activeCategoryLabel.toLowerCase()}...`}
                    className="w-full bg-transparent px-2 py-1 text-[12px] text-[#1b1c1a] dark:text-white placeholder:text-[#7a757d] dark:placeholder:text-[#8e82a3] focus:outline-none"
                  />
                  {workListFilter && (
                    <button
                      type="button"
                      onClick={() => setWorkListFilter('')}
                      aria-label="Limpiar filtro de obras"
                      className="text-[#7a757d] hover:text-[#0b041d] dark:hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* A-Z quick initial pills */}
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => setSelectedLetter('ALL')}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors cursor-pointer ${
                      selectedLetter === 'ALL'
                        ? 'bg-[#6844c7] text-white'
                        : 'bg-[#efeeea] dark:bg-[#241b36] text-[#49454d] dark:text-[#cec0e4] hover:bg-[#e4e2de] dark:hover:bg-[#31244a]'
                    }`}
                  >
                    Todas
                  </button>
                  {availableLetters.map((letter) => (
                    <button
                      key={letter}
                      type="button"
                      onClick={() => setSelectedLetter((prev) => (prev === letter ? 'ALL' : letter))}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-colors cursor-pointer ${
                        selectedLetter === letter
                          ? 'bg-[#6844c7] text-white'
                          : 'bg-[#efeeea] dark:bg-[#241b36] text-[#49454d] dark:text-[#cec0e4] hover:bg-[#e4e2de] dark:hover:bg-[#31244a]'
                      }`}
                    >
                      {letter}
                    </button>
                  ))}
                </div>

                {/* Scrollable list of works */}
                <div className="max-h-60 overflow-y-auto space-y-1 pr-1">
                  {visibleWorkOptions.length === 0 ? (
                    <p className="text-[12px] text-[#7a757d] dark:text-[#a89bc2] py-3 text-center">
                      Ninguna obra coincide con ese nombre.
                    </p>
                  ) : (
                    visibleWorkOptions.map((work) => {
                      const isSelected = selectedWorkKeys.includes(work.key);
                      return (
                        <button
                          key={work.key}
                          type="button"
                          onClick={() => toggleWorkSelection(work.key)}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-[#6844c7] text-white font-semibold'
                              : 'hover:bg-[#efeeea] dark:hover:bg-[#241b36] text-[#1b1c1a] dark:text-[#e9e1f7]'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`w-3.5 h-3.5 rounded flex items-center justify-center shrink-0 border ${
                                isSelected
                                  ? 'bg-white text-[#6844c7] border-white'
                                  : 'border-[#c4b0ff]/60 dark:border-[#4c3a75]'
                              }`}
                            >
                              {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                            </span>
                            <div className="min-w-0">
                              <span className="text-[12px] block truncate leading-snug">
                                {work.name}
                              </span>
                              {selectedCategory === 'all' && (
                                <span
                                  className={`text-[10px] block truncate ${
                                    isSelected
                                      ? 'text-[#e8ddff]'
                                      : 'text-[#7a757d] dark:text-[#a89bc2]'
                                  }`}
                                >
                                  {work.categoryLabel}
                                </span>
                              )}
                            </div>
                          </div>
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded font-bold tabular-nums shrink-0 ${
                              isSelected
                                ? 'bg-white/20 text-white'
                                : 'bg-[#efeeea] dark:bg-[#0b041d] text-[#49454d] dark:text-[#cec0e4]'
                            }`}
                          >
                            {work.volumes.length}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Price Slider */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[13px] text-[#0b041d] dark:text-white font-bold">
                    Rango de Precio
                  </span>
                  <span className="text-[15px] font-bold text-[#6844c7] dark:text-[#c4b0ff] tabular-nums">
                    Hasta S/ {effectiveMaxPrice.toFixed(2)}
                  </span>
                </div>
                <div className="space-y-2">
                  <input
                    type="range"
                    min={10}
                    max={priceCeiling}
                    step={5}
                    value={effectiveMaxPrice}
                    onChange={(e) => setMaxPrice(Number(e.target.value))}
                    className="w-full h-1.5 bg-[#efeeea] dark:bg-[#241b36] rounded-lg appearance-none cursor-pointer accent-[#6844c7]"
                  />
                  <div className="flex justify-between text-[11px] font-bold text-[#49454d] dark:text-[#cec0e4] tabular-nums">
                    <span>Mín: S/ 10.00</span>
                    <span>Máx: S/ {priceCeiling.toFixed(0)}</span>
                  </div>
                </div>
              </div>

              {/* Stock Checkbox */}
              <div className="space-y-2 pt-2">
                <span className="text-[13px] text-[#0b041d] dark:text-white font-bold block">
                  Disponibilidad en Tienda
                </span>
                <label className="flex items-center gap-3 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={inStockOnly}
                    onChange={(e) => setInStockOnly(e.target.checked)}
                    className="w-4 h-4 rounded accent-[#6844c7]"
                  />
                  <div className="flex flex-col">
                    <span className="text-[14px] text-[#1b1c1a] dark:text-white font-medium">
                      Solo productos en stock
                    </span>
                    <span className="text-[11px] text-[#49454d] dark:text-[#cec0e4]">
                      Ocultar títulos agotados
                    </span>
                  </div>
                </label>
              </div>
            </div>

            {/* Academic Lab Card */}
            <div className="bg-[#efeeea] dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] p-5 rounded-xl space-y-3">
              <div className="flex items-center gap-2 text-[#6844c7] dark:text-[#c4b0ff]">
                <Code2 className="w-4 h-4" />
                <span className="text-[11px] font-bold tracking-wider uppercase">
                  Ficha Técnica CALIFORNIA
                </span>
              </div>
              <p className="text-[13px] text-[#49454d] dark:text-[#cec0e4] leading-relaxed">
                Matriz estándar validada: 5 grupos de inventario, {products.length} registros con SKUs canónicos e indexación en soles.
              </p>
              <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                <div className="bg-white dark:bg-[#0b041d] p-2 rounded-lg text-center">
                  <span className="text-[#49454d] dark:text-[#cec0e4] block font-semibold">
                    Mín. Precio
                  </span>
                  <span className="font-bold text-[#0b041d] dark:text-white tabular-nums">
                    S/ 10.00
                  </span>
                </div>
                <div className="bg-white dark:bg-[#0b041d] p-2 rounded-lg text-center">
                  <span className="text-[#49454d] dark:text-[#cec0e4] block font-semibold">
                    Box Sets VIP
                  </span>
                  <span className="font-bold text-[#0b041d] dark:text-white tabular-nums">
                    S/ {priceCeiling.toFixed(0)}
                  </span>
                </div>
              </div>
            </div>
          </aside>

          {/* Main Product Display Area */}
          <div className="flex-1 w-full space-y-6">
            {/* Sorting Bar */}
            <div className="bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] p-4 rounded-xl shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[14px] text-[#1b1c1a] dark:text-white font-medium tabular-nums">
                  Mostrando {filteredGroups.length} obras ({filteredProducts.length} volúmenes)
                </span>
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#6844c7]" />
                <span className="text-[12px] font-semibold text-[#49454d] dark:text-[#cec0e4]">
                  {activeCategoryLabel}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <label className="text-[13px] font-semibold text-[#49454d] dark:text-[#cec0e4] whitespace-nowrap flex items-center gap-1.5">
                  <ArrowUpDown className="w-4 h-4" />
                  <span>Ordenar por:</span>
                </label>
                <select
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value as typeof sortOrder)}
                  className="bg-[#f5f3ef] dark:bg-[#0b041d] text-[13px] font-semibold text-[#1b1c1a] dark:text-white border border-transparent dark:border-[#2d214a] px-3.5 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#6844c7]/30 cursor-pointer"
                >
                  <option value="featured">Predeterminado (CALIFORNIA)</option>
                  <option value="price-asc">Menor a mayor precio</option>
                  <option value="price-desc">Mayor a menor precio</option>
                  <option value="alpha-asc">Alfabético: A - Z</option>
                  <option value="alpha-desc">Alfabético: Z - A</option>
                  <option value="stock-desc">Mayor stock disponible</option>
                </select>
              </div>
            </div>

            {/* Active Work Name / Letter Filter Chips */}
            {(selectedWorkKeys.length > 0 || selectedLetter !== 'ALL') && (
              <div className="flex flex-wrap items-center gap-2 bg-[#f5f3ef] dark:bg-[#170e2e] border border-[#e4e2de] dark:border-[#2d214a] px-4 py-2.5 rounded-xl">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#6844c7] dark:text-[#c4b0ff]">
                  Obras filtradas:
                </span>
                {selectedLetter !== 'ALL' && (
                  <button
                    type="button"
                    onClick={() => setSelectedLetter('ALL')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#241b36] dark:bg-[#311f5e] text-white text-[11px] font-bold cursor-pointer hover:opacity-90"
                  >
                    <span>Inicial: {selectedLetter}</span>
                    <X className="w-3 h-3" />
                  </button>
                )}
                {selectedWorkKeys.map((key) => {
                  const found = categorySeriesGroups.find((g) => g.key === key);
                  const label = found ? found.name : key.split('::')[1] || key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => toggleWorkSelection(key)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#6844c7] text-white text-[11px] font-bold cursor-pointer hover:bg-[#5028ad]"
                    >
                      <span>{label}</span>
                      <X className="w-3 h-3" />
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedWorkKeys([]);
                    setSelectedLetter('ALL');
                  }}
                  className="ml-auto text-[11px] font-bold text-[#49454d] dark:text-[#cec0e4] hover:text-[#0b041d] dark:hover:text-white underline cursor-pointer"
                >
                  Limpiar selección
                </button>
              </div>
            )}

            {/* Offer Type Filter Tabs on Ofertas route */}
            {offersOnly && (
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: 'todos', label: 'Todas las Ofertas' },
                    { id: 'colecciones', label: 'Colecciones Completas & Box Sets' },
                    { id: 'ultimos', label: 'Últimos Tomos en Oferta' },
                    { id: 'preventas', label: 'Preventas Exclusivas' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setOfferFilter(tab.id);
                      setCurrentPage(1);
                    }}
                    className={`px-3.5 py-1.5 rounded-full text-[12px] font-bold transition-all cursor-pointer ${
                      offerFilter === tab.id
                        ? 'bg-[#6844c7] text-white shadow-sm'
                        : 'bg-white dark:bg-[#170e2e] border border-[#e4e2de] dark:border-[#2d214a] text-[#49454d] dark:text-[#cec0e4] hover:border-[#6844c7]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}

            {/* Product Grid or Empty State */}
            {filteredProducts.length === 0 ? (
              <div className="bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] p-12 rounded-xl text-center space-y-4 shadow-sm">
                <div className="w-16 h-16 bg-[#efeeea] dark:bg-[#241b36] rounded-full flex items-center justify-center mx-auto text-[#6844c7] dark:text-[#c4b0ff]">
                  <SearchX className="w-8 h-8" />
                </div>
                <div className="space-y-1">
                  <h4 className="text-[17px] font-bold text-[#0b041d] dark:text-white">
                    No se encontraron productos coincidentes
                  </h4>
                  <p className="text-[14px] text-[#49454d] dark:text-[#cec0e4] max-w-md mx-auto">
                    Intenta cambiar los términos de búsqueda, ajustar el slider de precios en Soles o desmarcar la casilla de stock.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="bg-[#0b041d] dark:bg-[#6844c7] text-white px-5 py-2.5 rounded-lg text-[13px] font-bold hover:bg-[#6844c7] dark:hover:bg-[#5028ad] transition-colors cursor-pointer"
                >
                  Restablecer Todos los Filtros
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-6">
                {paginatedGroups.map((group) => {
                  const product = group.representative;
                  const isMulti = group.volumes.length > 1;
                  const isOut = isMulti ? group.totalStock === 0 : product.stock === 0;
                  const isLow = isMulti
                    ? group.totalStock > 0 && group.totalStock <= 4
                    : product.stock > 0 && product.stock <= 4;
                  return (
                    <article
                      key={group.key}
                      className={`group bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] rounded-xl shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col overflow-hidden ${
                        isOut ? 'opacity-80' : ''
                      }`}
                    >
                      <div
                        onClick={() => onSelectProduct(product)}
                        className="relative w-full aspect-[2/3] overflow-hidden bg-[#efeeea] dark:bg-[#241b36] cursor-pointer"
                      >
                        <CoverImage
                          src={product.image}
                          alt={group.name}
                          title={group.name}
                          className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ${
                            isOut ? 'grayscale-[30%]' : ''
                          }`}
                        />
                        <div className="absolute top-2.5 left-2.5 flex flex-col gap-1 items-start">
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                              product.category === 'mangas'
                                ? 'bg-[#6844c7] text-white'
                                : product.category === 'novelas-ligeras'
                                ? 'bg-[#241b36] text-[#e8ddff]'
                                : product.category === 'libros'
                                ? 'bg-[#ffdadc] text-[#400010]'
                                : product.category === 'comics'
                                ? 'bg-[#e8ddff] text-[#21005e]'
                                : 'bg-[#eae8e4] text-[#49454d]'
                            }`}
                          >
                            {group.categoryLabel}
                          </span>
                          {isMulti && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full font-extrabold bg-[#0b041d]/85 text-white backdrop-blur-xs inline-flex items-center gap-1">
                              <Layers className="w-3 h-3 text-[#c4b0ff]" />
                              {group.volumes.length} volúmenes
                            </span>
                          )}
                        </div>
                        <div className="absolute top-2.5 right-2.5">
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                              isOut
                                ? 'bg-[#e4e2de] text-[#49454d]'
                                : isLow
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {isOut
                              ? 'Agotado'
                              : isLow
                              ? `Últimas ${group.totalStock}`
                              : 'Disponible'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setQuickViewGroup(group);
                            setQuickViewProduct(product);
                          }}
                          className="absolute bottom-3 left-1/2 -translate-x-1/2 w-11/12 bg-[#0b041d]/90 text-white py-1.5 px-3 rounded-lg text-[11px] font-bold opacity-0 group-hover:opacity-100 transition-opacity duration-200 backdrop-blur-sm flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          {isMulti ? `Ver ${group.volumes.length} tomos` : 'Vista Rápida'}
                        </button>
                      </div>

                      <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px] font-semibold text-[#49454d] dark:text-[#cec0e4]">
                            <span className="font-mono">
                              {isMulti ? `${group.volumes.length} tomos` : product.sku}
                            </span>
                            <span
                              className={`tabular-nums ${
                                isOut
                                  ? 'text-[#ba1a1a] dark:text-[#ff8a9b] font-bold'
                                  : isLow
                                  ? 'text-amber-800 dark:text-amber-300 font-bold'
                                  : ''
                              }`}
                            >
                              {isOut ? 'Sin stock' : `Stock: ${group.totalStock} u.`}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => onSelectProduct(product)}
                            className="text-left text-[16px] font-bold text-[#0b041d] dark:text-white line-clamp-1 group-hover:text-[#6844c7] dark:group-hover:text-[#c4b0ff] transition-colors cursor-pointer w-full"
                          >
                            {group.name}
                          </button>
                          <p className="text-[13px] text-[#49454d] dark:text-[#cec0e4] truncate">
                            {group.author}
                          </p>
                        </div>

                        <div className="pt-2 flex items-center justify-between gap-2">
                          <div className="flex flex-col">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[11px] font-bold text-[#49454d] dark:text-[#cec0e4]">
                                {isMulti && group.minPrice !== group.maxPrice ? 'Desde' : 'Precio'}
                              </span>
                              {(group.hasDiscount || product.discountBadge) && (
                                <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-[#e1596f] text-white tabular-nums">
                                  {product.discountBadge || 'OFERTA'}
                                </span>
                              )}
                            </div>
                            <div className="flex items-baseline gap-1.5">
                              <span className="text-[20px] font-extrabold text-[#0b041d] dark:text-white tabular-nums">
                                S/ {group.minPrice.toFixed(2)}
                              </span>
                              {!isMulti && product.prevPrice && (
                                <span className="text-[11px] line-through text-[#7a757d] dark:text-[#a89bc2] tabular-nums">
                                  S/ {product.prevPrice.toFixed(2)}
                                </span>
                              )}
                            </div>
                          </div>
                          {isMulti ? (
                            <button
                              type="button"
                              onClick={() => onSelectProduct(product)}
                              className="px-3 py-2 rounded-xl bg-[#6844c7] hover:bg-[#5028ad] text-white text-[12px] font-bold transition-all shadow-sm cursor-pointer whitespace-nowrap"
                            >
                              Elegir tomo
                            </button>
                          ) : isOut && onToggleStockAlert ? (
                            <button
                              type="button"
                              onClick={() => onToggleStockAlert(product)}
                              title={
                                stockAlerts.includes(product.sku)
                                  ? 'Alerta de stock activa (clic para quitar)'
                                  : 'Avísame cuando haya stock'
                              }
                              aria-label={`Avísame cuando haya stock de ${product.title}`}
                              className={`p-2.5 rounded-xl transition-all flex items-center justify-center cursor-pointer ${
                                stockAlerts.includes(product.sku)
                                  ? 'bg-emerald-600 text-white shadow-sm'
                                  : 'bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-200 hover:bg-amber-200 dark:hover:bg-amber-900'
                              }`}
                            >
                              {stockAlerts.includes(product.sku) ? (
                                <BellRing className="w-5 h-5" />
                              ) : (
                                <Bell className="w-5 h-5" />
                              )}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isOut}
                              onClick={() => onAddToCart(product)}
                              aria-label={`Agregar ${product.title} al carrito`}
                              className={`p-2.5 rounded-xl transition-all flex items-center justify-center ${
                                isOut
                                  ? 'bg-[#e4e2de] dark:bg-[#241b36] text-[#7a757d] cursor-not-allowed'
                                  : 'bg-[#6844c7] text-white hover:bg-[#5028ad] shadow-sm cursor-pointer'
                              }`}
                            >
                              <ShoppingCart className="w-5 h-5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {/* Pagination Bar */}
            <div className="bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] p-5 rounded-xl shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
              <span className="text-[13px] font-semibold text-[#49454d] dark:text-[#cec0e4] tabular-nums">
                Mostrando{' '}
                <strong className="text-[#0b041d] dark:text-white">
                  {filteredGroups.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1} -{' '}
                  {Math.min(safePage * PAGE_SIZE, filteredGroups.length)}
                </strong>{' '}
                de <strong className="text-[#0b041d] dark:text-white">{filteredGroups.length}</strong> obras
              </span>
              <div className="flex items-center gap-1.5 flex-wrap justify-center">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => {
                    setCurrentPage((p) => Math.max(1, p - 1));
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  aria-label="Página anterior"
                  className="p-2 rounded-lg text-[#49454d] dark:text-[#cec0e4] hover:bg-[#efeeea] dark:hover:bg-[#241b36] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                {Array.from({ length: totalPages }, (_, idx) => idx + 1)
                  .filter((p) => p === 1 || p === totalPages || Math.abs(p - safePage) <= 2)
                  .map((p, idx, arr) => {
                    const prev = arr[idx - 1];
                    const showEllipsis = prev && p - prev > 1;
                    return (
                      <React.Fragment key={p}>
                        {showEllipsis && (
                          <span className="px-1.5 text-[12px] text-[#7a757d]">…</span>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setCurrentPage(p);
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                          className={`w-9 h-9 rounded-lg font-bold text-[13px] flex items-center justify-center transition-colors cursor-pointer tabular-nums ${
                            p === safePage
                              ? 'bg-[#0b041d] dark:bg-[#6844c7] text-white shadow-sm'
                              : 'bg-[#f5f3ef] dark:bg-[#1d1338] text-[#49454d] dark:text-[#cec0e4] hover:bg-[#efeeea] dark:hover:bg-[#241b36]'
                          }`}
                        >
                          {p}
                        </button>
                      </React.Fragment>
                    );
                  })}
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => {
                    setCurrentPage((p) => Math.min(totalPages, p + 1));
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  aria-label="Página siguiente"
                  className="p-2 rounded-lg text-[#49454d] dark:text-[#cec0e4] hover:bg-[#efeeea] dark:hover:bg-[#241b36] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Quick View Modal */}
      {quickViewProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0b041d]/65 backdrop-blur-sm"
          onClick={() => {
            setQuickViewProduct(null);
            setQuickViewGroup(null);
          }}
        >
          <div
            className="bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] rounded-2xl max-w-2xl w-full p-6 md:p-8 shadow-2xl relative max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => {
                setQuickViewProduct(null);
                setQuickViewGroup(null);
              }}
              aria-label="Cerrar"
              className="absolute top-4 right-4 text-[#49454d] dark:text-[#cec0e4] hover:text-[#0b041d] dark:hover:text-white p-1.5 rounded-full hover:bg-[#efeeea] dark:hover:bg-[#241b36] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex flex-col md:flex-row gap-6 items-start">
              <div className="w-full md:w-5/12 aspect-[2/3] bg-[#efeeea] dark:bg-[#241b36] rounded-xl overflow-hidden shrink-0 shadow-inner">
                <CoverImage
                  src={quickViewProduct.image}
                  alt={quickViewProduct.title}
                  title={quickViewProduct.title}
                />
              </div>

              <div className="w-full md:w-7/12 space-y-4">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#6844c7] text-white font-bold uppercase">
                      {quickViewProduct.categoryLabel}
                    </span>
                    <span
                      className={`text-[11px] px-2.5 py-0.5 rounded-full font-semibold ${
                        quickViewProduct.stock === 0
                          ? 'bg-[#e4e2de] text-[#49454d]'
                          : quickViewProduct.stock <= 4
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {quickViewProduct.stock === 0
                        ? 'Agotado'
                        : quickViewProduct.stock <= 4
                        ? `Últimas ${quickViewProduct.stock} unidades`
                        : 'Disponible'}
                    </span>
                  </div>
                  <h3 className="text-[22px] text-[#0b041d] dark:text-white font-bold leading-snug">
                    {quickViewProduct.title}
                  </h3>
                  <p className="text-[14px] text-[#49454d] dark:text-[#cec0e4]">
                    {quickViewProduct.author} · {quickViewProduct.publisher}
                  </p>
                </div>

                <div className="bg-[#f5f3ef] dark:bg-[#0b041d] p-3.5 rounded-xl space-y-2 text-[13px]">
                  <div className="flex items-center justify-between">
                    <span className="text-[#49454d] dark:text-[#cec0e4]">Código SKU Oficial:</span>
                    <span className="font-mono font-bold text-[#0b041d] dark:text-white">
                      {quickViewProduct.sku}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#49454d] dark:text-[#cec0e4]">Unidades en Almacén:</span>
                    <span className="font-bold text-[#6844c7] dark:text-[#c4b0ff] tabular-nums">
                      {quickViewProduct.stock > 0
                        ? `${quickViewProduct.stock} unidades en almacén`
                        : 'Sin inventario disponible'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#49454d] dark:text-[#cec0e4]">Garantía de Entrega:</span>
                    <span className="text-[#1b1c1a] dark:text-white font-medium">
                      Lima (24-48h) / Provincias
                    </span>
                  </div>
                </div>

                <div className="flex items-baseline gap-2 pt-1">
                  <span className="text-[24px] font-extrabold text-[#0b041d] dark:text-white tabular-nums">
                    S/ {quickViewProduct.price.toFixed(2)}
                  </span>
                  <span className="text-[11px] font-semibold text-[#49454d] dark:text-[#cec0e4]">
                    Impuestos de ley incluidos (Perú)
                  </span>
                </div>

                {quickViewGroup && quickViewGroup.volumes.length > 1 && (
                  <div className="space-y-2 pt-1">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-[#6844c7] dark:text-[#c4b0ff] block">
                      Elegir volumen ({quickViewGroup.volumes.length} tomos)
                    </span>
                    <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pr-1">
                      {quickViewGroup.volumes.map(({ product: vol, volumeLabel }) => {
                        const selected = vol.sku === quickViewProduct.sku;
                        return (
                          <button
                            key={vol.sku}
                            type="button"
                            onClick={() => setQuickViewProduct(vol)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                              selected
                                ? 'bg-[#6844c7] text-white'
                                : vol.stock === 0
                                ? 'bg-[#efeeea] dark:bg-[#241b36] text-[#7a757d] line-through'
                                : 'bg-[#f5f3ef] dark:bg-[#0b041d] text-[#0b041d] dark:text-white hover:bg-[#e8ddff] dark:hover:bg-[#311f5e]'
                            }`}
                          >
                            {volumeLabel}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-3 pt-2">
                  {quickViewProduct.stock === 0 && onToggleStockAlert ? (
                    <button
                      type="button"
                      onClick={() => onToggleStockAlert(quickViewProduct)}
                      className={`flex-1 py-3 px-4 rounded-xl text-[14px] font-bold transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer ${
                        stockAlerts.includes(quickViewProduct.sku)
                          ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                          : 'bg-amber-500 hover:bg-amber-600 text-white'
                      }`}
                    >
                      {stockAlerts.includes(quickViewProduct.sku) ? (
                        <>
                          <BellRing className="w-4 h-4" />
                          <span>Alerta Activa</span>
                        </>
                      ) : (
                        <>
                          <Bell className="w-4 h-4" />
                          <span>Avísame cuando haya stock</span>
                        </>
                      )}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={quickViewProduct.stock === 0}
                      onClick={() => {
                        onAddToCart(quickViewProduct);
                        setQuickViewProduct(null);
                      }}
                      className="flex-1 bg-[#6844c7] hover:bg-[#5028ad] text-white py-3 px-4 rounded-xl text-[14px] font-bold transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:bg-[#e4e2de] disabled:text-[#7a757d] disabled:cursor-not-allowed"
                    >
                      <ShoppingCart className="w-4 h-4" />
                      <span>
                        {quickViewProduct.stock === 0 ? 'Sin Stock' : 'Añadir al Carrito'}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const selected = quickViewProduct;
                      setQuickViewProduct(null);
                      onSelectProduct(selected);
                    }}
                    className="px-4 py-3 rounded-xl bg-[#efeeea] dark:bg-[#241b36] text-[#0b041d] dark:text-white text-[13px] font-bold hover:bg-[#e4e2de] dark:hover:bg-[#31244a] transition-colors cursor-pointer"
                  >
                    Ver Ficha Completa
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
