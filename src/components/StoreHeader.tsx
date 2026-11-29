import React, { useEffect, useRef, useState } from 'react';
import {
  Search,
  Terminal,
  Heart,
  ShoppingBag,
  Moon,
  Sun,
  UserPlus,
  LogIn,
  Bell,
  Loader2,
  X,
  ArrowRight,
} from 'lucide-react';
import { CategoryKey, PageRoute, Product, UserAccount } from '../types';
import { BrandLogo, AvatarImage, CoverImage } from './BrandLogo';
import { searchProductsAjax } from '../lib/supabase';

interface StoreHeaderProps {
  activeRoute: PageRoute;
  activeCategory: CategoryKey | 'all';
  onNavigate: (route: PageRoute, category?: CategoryKey | 'all') => void;
  products: Product[];
  onSelectProduct: (product: Product) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSearchSubmit: () => void;
  wishlistCount: number;
  unreadPushCount: number;
  cartCount: number;
  cartTotal: number;
  onOpenCart: () => void;
  onOpenWishlist: () => void;
  onOpenNotifications: () => void;
  account: UserAccount;
  onOpenAccount: (mode?: 'login' | 'register') => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

export const StoreHeader: React.FC<StoreHeaderProps> = ({
  activeRoute,
  activeCategory,
  onNavigate,
  products,
  onSelectProduct,
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  wishlistCount,
  unreadPushCount,
  cartCount,
  cartTotal,
  onOpenCart,
  onOpenWishlist,
  onOpenNotifications,
  account,
  onOpenAccount,
  theme,
  onToggleTheme,
}) => {
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [ajaxFocused, setAjaxFocused] = useState(false);
  const [ajaxResults, setAjaxResults] = useState<Product[]>([]);
  const [ajaxLoading, setAjaxLoading] = useState(false);
  const [ajaxSource, setAjaxSource] = useState<'supabase' | 'local'>('local');
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const isAdmin = account.isSignedIn && account.role === 'admin';

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setAjaxFocused(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setAjaxResults([]);
      setAjaxLoading(false);
      return;
    }

    let cancelled = false;
    setAjaxLoading(true);
    const timer = window.setTimeout(async () => {
      const res = await searchProductsAjax({
        query: q,
        fallbackProducts: products,
        limit: 8,
      });
      if (!cancelled) {
        setAjaxResults(res.items);
        setAjaxSource(res.source);
        setAjaxLoading(false);
      }
    }, 260);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchQuery, products]);

  const showAjaxDropdown = ajaxFocused && searchQuery.trim().length >= 2;

  const navItems: {
    label: string;
    route: PageRoute;
    category?: CategoryKey | 'all';
  }[] = [
    { label: 'Inicio', route: 'inicio' },
    { label: 'Catálogo Completo', route: 'catalogo', category: 'all' },
    { label: 'Mangas', route: 'catalogo', category: 'mangas' },
    { label: 'Novelas Ligeras', route: 'catalogo', category: 'novelas-ligeras' },
    { label: 'Libros', route: 'catalogo', category: 'libros' },
    { label: 'Cómics', route: 'catalogo', category: 'comics' },
    { label: 'Accesorios', route: 'catalogo', category: 'accesorios' },
    { label: 'Ofertas', route: 'ofertas' },
  ];

  const isNavActive = (item: (typeof navItems)[number]) => {
    if (item.route === 'inicio' && activeRoute === 'inicio') return true;
    if (item.route === 'ofertas' && activeRoute === 'ofertas') return true;
    if (item.route === 'catalogo' && activeRoute === 'catalogo') {
      return (item.category || 'all') === activeCategory;
    }
    return false;
  };

  return (
    <header className="fixed top-0 left-0 w-full z-40 shadow-[0_1px_8px_rgba(0,0,0,0.04)] dark:shadow-[0_1px_12px_rgba(0,0,0,0.45)]">
      {/* Main Utility Header */}
      <div className="w-full bg-[#fbf9f5]/95 dark:bg-[#120926]/95 backdrop-blur-xl transition-colors">
        <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-12">
          <div className="h-20 flex items-center justify-between gap-4 lg:gap-8">
            {/* Brand Logo */}
            <button
              type="button"
              onClick={() => onNavigate('inicio')}
              className="flex items-center gap-2 shrink-0 text-left focus:outline-none cursor-pointer"
            >
              <BrandLogo variant="constellation" className="h-11 sm:h-12 w-auto" />
            </button>

            {/* Search Bar with Live AJAX Autocomplete */}
            <div ref={searchBoxRef} className="hidden md:flex flex-1 max-w-2xl relative">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setAjaxFocused(false);
                  onSearchSubmit();
                }}
                className="w-full flex items-center"
              >
                <div className="relative w-full flex items-center bg-white dark:bg-[#1b1133] rounded-xl shadow-sm border border-[#efeeea] dark:border-[#2d214a] focus-within:ring-2 focus-within:ring-[#6844c7]/40 transition-all">
                  {ajaxLoading ? (
                    <Loader2 className="w-4 h-4 text-[#6844c7] dark:text-[#c4b0ff] ml-3.5 shrink-0 animate-spin" />
                  ) : (
                    <Search className="w-4 h-4 text-[#49454d] dark:text-[#cec0e4] ml-3.5 shrink-0" />
                  )}
                  <input
                    type="text"
                    value={searchQuery}
                    onFocus={() => setAjaxFocused(true)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') setAjaxFocused(false);
                    }}
                    onChange={(e) => {
                      onSearchChange(e.target.value);
                      setAjaxFocused(true);
                    }}
                    placeholder="Buscar títulos, autores, género o ISBN (búsqueda en vivo)..."
                    className="w-full bg-transparent px-3 py-2.5 text-[#1b1c1a] dark:text-[#f5f3ef] text-[14px] placeholder:text-[#7a757d] dark:placeholder:text-[#8e82a3] focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        onSearchChange('');
                        setAjaxResults([]);
                      }}
                      aria-label="Limpiar búsqueda"
                      className="p-1.5 text-[#7a757d] hover:text-[#0b041d] dark:hover:text-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="submit"
                    aria-label="Buscar"
                    className="p-2.5 mr-0.5 text-[#49454d] dark:text-[#cec0e4] hover:text-[#0b041d] dark:hover:text-white transition-colors cursor-pointer"
                  >
                    <Search className="w-4 h-4" />
                  </button>
                </div>
              </form>

              {showAjaxDropdown && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-[#170e2e] border border-[#e4e2de] dark:border-[#2d214a] rounded-2xl shadow-2xl overflow-hidden z-50">
                  <div className="px-4 py-2 bg-[#f5f3ef] dark:bg-[#120926] border-b border-[#efeeea] dark:border-[#2d214a] flex items-center justify-between text-[11px] font-bold text-[#49454d] dark:text-[#cec0e4]">
                    <span>
                      {ajaxLoading
                        ? 'Consultando catálogo en vivo...'
                        : `${ajaxResults.length} resultado${ajaxResults.length === 1 ? '' : 's'} para "${searchQuery.trim()}"`}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#e8ddff] dark:bg-[#311f5e] text-[#6844c7] dark:text-[#c4b0ff] text-[10px]">
                      {ajaxSource === 'supabase' ? 'AJAX • Supabase' : 'Búsqueda en vivo'}
                    </span>
                  </div>

                  {!ajaxLoading && ajaxResults.length === 0 ? (
                    <div className="px-4 py-6 text-center text-[13px] text-[#7a757d] dark:text-[#a89bc2]">
                      No se encontraron obras con ese término.
                    </div>
                  ) : (
                    <div className="max-h-80 overflow-y-auto divide-y divide-[#efeeea] dark:divide-[#2d214a]">
                      {ajaxResults.map((item) => (
                        <button
                          key={item.sku}
                          type="button"
                          onClick={() => {
                            setAjaxFocused(false);
                            onSelectProduct(item);
                          }}
                          className="w-full px-4 py-2.5 flex items-center gap-3 text-left hover:bg-[#f5f3ef] dark:hover:bg-[#241b36] transition-colors cursor-pointer"
                        >
                          <div className="w-10 h-14 rounded-md overflow-hidden bg-[#efeeea] dark:bg-[#241b36] shrink-0">
                            <CoverImage
                              src={item.image}
                              alt={item.title}
                              title={item.title}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <span className="text-[13px] font-bold text-[#0b041d] dark:text-white block truncate">
                              {item.title}
                            </span>
                            <span className="text-[11px] text-[#49454d] dark:text-[#cec0e4] block truncate">
                              {item.author} · {item.categoryLabel}
                            </span>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="text-[13px] font-extrabold text-[#6844c7] dark:text-[#c4b0ff] block tabular-nums">
                              S/ {item.price.toFixed(2)}
                            </span>
                            <span
                              className={`text-[10px] font-bold ${
                                item.stock > 0
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-[#ba1a1a] dark:text-[#ff8a9b]'
                              }`}
                            >
                              {item.stock > 0 ? `${item.stock} disp.` : 'Agotado'}
                            </span>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setAjaxFocused(false);
                      onSearchSubmit();
                    }}
                    className="w-full px-4 py-2.5 bg-[#f5f3ef] dark:bg-[#120926] hover:bg-[#e8ddff]/60 dark:hover:bg-[#241b36] text-[#6844c7] dark:text-[#c4b0ff] text-[12px] font-bold flex items-center justify-center gap-1.5 border-t border-[#efeeea] dark:border-[#2d214a] cursor-pointer"
                  >
                    <span>Ver todos los resultados en Catálogo</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            {/* Right Action Controls */}
            <div className="flex items-center gap-2 sm:gap-3.5 shrink-0">
              {/* Mobile Search Toggle */}
              <button
                type="button"
                onClick={() => setMobileSearchOpen((v) => !v)}
                aria-label="Buscar en catálogo"
                className="md:hidden p-2 rounded-lg bg-[#eae8e4] dark:bg-[#241b36] text-[#1b1c1a] dark:text-[#f5f3ef] transition-colors cursor-pointer"
              >
                <Search className="w-4 h-4" />
              </button>

              {/* Theme Toggle */}
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
                title={theme === 'dark' ? 'Modo Claro' : 'Modo Oscuro'}
                className="p-2 rounded-lg bg-[#eae8e4] dark:bg-[#241b36] text-[#1b1c1a] dark:text-[#ffdadc] hover:bg-[#e4e2de] dark:hover:bg-[#31244a] transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                {theme === 'dark' ? (
                  <Sun className="w-4 h-4 text-amber-300" />
                ) : (
                  <Moon className="w-4 h-4 text-[#6844c7]" />
                )}
                <span className="hidden xl:inline text-[11px] font-bold">
                  {theme === 'dark' ? 'Claro' : 'Oscuro'}
                </span>
              </button>

              {/* Admin Shortcut (solo visible para cuentas Administrador) */}
              {isAdmin && (
                <>
                  <button
                    type="button"
                    onClick={() => onNavigate('admin')}
                    aria-label="Panel Admin CALIFORNIA"
                    title="Panel Admin CALIFORNIA"
                    className="sm:hidden p-2 rounded-lg bg-[#eae8e4] dark:bg-[#241b36] text-[#6844c7] dark:text-[#c4b0ff] transition-colors cursor-pointer"
                  >
                    <Terminal className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onNavigate('admin')}
                    className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#eae8e4] dark:bg-[#241b36] text-[#1b1c1a] dark:text-[#f5f3ef] hover:bg-[#e4e2de] dark:hover:bg-[#31244a] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Terminal className="w-3.5 h-3.5 text-[#6844c7] dark:text-[#9c7afe]" />
                    <span className="text-[11px] font-bold">Panel Admin</span>
                    <span className="text-[10px] font-bold bg-[#6844c7] text-white px-1.5 py-0.5 rounded-full">
                      CALIFORNIA
                    </span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={onOpenNotifications}
                aria-label="Notificaciones Push de Pedidos"
                title="Notificaciones Push de Pedidos"
                className="relative p-2 text-[#49454d] dark:text-[#cec0e4] hover:text-[#0b041d] dark:hover:text-white transition-colors flex items-center justify-center cursor-pointer"
              >
                <Bell className="w-5 h-5" />
                {unreadPushCount > 0 && (
                  <span className="absolute top-0.5 right-0.5 min-w-[16px] h-4 px-1 bg-[#6844c7] dark:bg-[#e1596f] text-white rounded-full text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadPushCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={onOpenWishlist}
                aria-label="Favoritos"
                className="relative p-2 text-[#49454d] dark:text-[#cec0e4] hover:text-[#0b041d] dark:hover:text-white transition-colors flex items-center justify-center cursor-pointer"
              >
                <Heart className="w-5 h-5" />
                <span className="absolute top-0.5 right-0.5 w-4 h-4 bg-[#480013] dark:bg-[#e1596f] text-white rounded-full text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {wishlistCount}
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenCart}
                className="flex items-center gap-2 p-2 rounded-lg hover:bg-[#f5f3ef] dark:hover:bg-[#241b36] transition-colors cursor-pointer"
              >
                <div className="relative flex items-center justify-center text-[#1b1c1a] dark:text-[#f5f3ef]">
                  <ShoppingBag className="w-5 h-5" />
                  <span className="absolute -top-1.5 -right-2 bg-[#6844c7] text-white w-4 h-4 rounded-full text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {cartCount}
                  </span>
                </div>
                <div className="hidden xl:flex flex-col text-left">
                  <span className="text-[11px] font-semibold text-[#49454d] dark:text-[#cec0e4]">
                    Carrito
                  </span>
                  <span className="text-[14px] font-bold text-[#0b041d] dark:text-white tabular-nums">
                    S/. {cartTotal.toFixed(2)}
                  </span>
                </div>
              </button>

              {account.isSignedIn ? (
                <button
                  type="button"
                  onClick={() => onOpenAccount('login')}
                  className="flex items-center pl-2 border-l border-[#eae8e4] dark:border-[#2d214a] gap-2 cursor-pointer group"
                  title={`Cuenta de ${account.fullName}`}
                >
                  <AvatarImage
                    src={account.avatarUrl}
                    name={account.fullName}
                    className="w-8 h-8 rounded-full ring-2 ring-transparent group-hover:ring-[#6844c7]/50 transition-all"
                    textClassName="text-[11px]"
                  />
                  <div className="hidden sm:flex flex-col text-left max-w-[130px]">
                    <span className="text-[11px] text-[#1b1c1a] dark:text-[#f5f3ef] font-bold leading-tight truncate">
                      {account.fullName}
                    </span>
                    <span className="text-[10px] text-[#6844c7] dark:text-[#c4b0ff] font-semibold leading-tight truncate">
                      {account.roleLabel}
                    </span>
                  </div>
                </button>
              ) : (
                <div className="flex items-center gap-1.5 pl-2 border-l border-[#eae8e4] dark:border-[#2d214a]">
                  <button
                    type="button"
                    onClick={() => onOpenAccount('login')}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#eae8e4] dark:bg-[#241b36] hover:bg-[#dedbd5] dark:hover:bg-[#31244a] text-[#1b1c1a] dark:text-[#f5f3ef] transition-colors cursor-pointer whitespace-nowrap"
                    title="Iniciar sesión con tu cuenta"
                  >
                    <LogIn className="w-3.5 h-3.5 text-[#6844c7] dark:text-[#c4b0ff] shrink-0" />
                    <span className="hidden sm:inline text-[11px] font-bold">
                      Iniciar Sesión
                    </span>
                    <span className="sm:hidden text-[11px] font-bold">
                      Entrar
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAccount('register')}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#6844c7] hover:bg-[#5028ad] text-white transition-colors cursor-pointer whitespace-nowrap shadow-xs"
                    title="Crear una cuenta nueva"
                  >
                    <UserPlus className="w-3.5 h-3.5 shrink-0" />
                    <span className="hidden md:inline text-[11px] font-bold">
                      Crear Cuenta
                    </span>
                    <span className="md:hidden text-[11px] font-bold">
                      Registro
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Expandable Mobile Search Bar */}
          {mobileSearchOpen && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSearchSubmit();
                setMobileSearchOpen(false);
              }}
              className="md:hidden pb-3"
            >
              <div className="flex items-center bg-white dark:bg-[#1b1133] rounded-xl border border-[#efeeea] dark:border-[#2d214a] px-3 py-1.5 shadow-sm">
                <Search className="w-4 h-4 text-[#49454d] dark:text-[#cec0e4] mr-2 shrink-0" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Buscar mangas, libros, autor o SKU..."
                  className="w-full bg-transparent py-1 text-[14px] text-[#1b1c1a] dark:text-white placeholder:text-[#7a757d] focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-3 py-1 rounded-lg bg-[#6844c7] text-white text-[12px] font-bold shrink-0 cursor-pointer"
                >
                  Buscar
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Secondary Category Navigation Bar */}
        <div className="bg-white dark:bg-[#170e2e] border-t border-[#efeeea] dark:border-[#2d214a] transition-colors">
          <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-12">
            <nav className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar py-2.5">
              {navItems.map((item) => {
                const active = isNavActive(item);
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => onNavigate(item.route, item.category)}
                    className={`px-3.5 py-1.5 text-[13px] transition-colors whitespace-nowrap shrink-0 rounded-lg cursor-pointer ${
                      active
                        ? 'bg-[#0b041d] dark:bg-[#6844c7] text-white font-bold shadow-xs'
                        : 'font-semibold text-[#49454d] dark:text-[#cec0e4] hover:bg-[#efeeea] dark:hover:bg-[#241b36] hover:text-[#1b1c1a] dark:hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => onNavigate('detalle')}
                className={`px-3.5 py-1.5 text-[13px] transition-colors whitespace-nowrap shrink-0 rounded-lg cursor-pointer ml-auto ${
                  activeRoute === 'detalle'
                    ? 'bg-[#6844c7] text-white font-bold'
                    : 'font-semibold text-[#6844c7] dark:text-[#c4b0ff] hover:bg-[#e8ddff] dark:hover:bg-[#241b36]'
                }`}
              >
                Detalle &amp; Checkout
              </button>
            </nav>
          </div>
        </div>
      </div>
    </header>
  );
};
