import React, { useMemo, useState } from 'react';
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  ShoppingBag,
  Award,
  AlertCircle,
  Download,
  CreditCard,
  Receipt,
  Edit3,
} from 'lucide-react';
import { CategoryKey, Order, Product } from '../types';
import { CoverImage } from './BrandLogo';

interface AdminAnalyticsSectionProps {
  products: Product[];
  orders: Order[];
  categoryLabels: Record<CategoryKey, string>;
  onEditProduct: (product: Product) => void;
  onShowToast: (title: string, subtitle?: string, variant?: 'success' | 'info' | 'warning') => void;
}

type DateRangeFilter = 'all' | 'today' | '7d' | '30d';
type StatusScopeFilter = 'all' | 'confirmed' | 'pendiente';

interface ProductSalesRow {
  product: Product;
  unitsSold: number;
  revenue: number;
  orderCount: number;
}

export const AdminAnalyticsSection: React.FC<AdminAnalyticsSectionProps> = ({
  products,
  orders,
  categoryLabels,
  onEditProduct,
  onShowToast,
}) => {
  const [dateRange, setDateRange] = useState<DateRangeFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<CategoryKey | 'all'>('all');
  const [statusScope, setStatusScope] = useState<StatusScopeFilter>('all');

  const productBySku = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of products) {
      map.set(p.sku, p);
    }
    return map;
  }, [products]);

  const filteredOrders = useMemo(() => {
    const now = Date.now();
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    return orders.filter((order) => {
      if (statusScope === 'confirmed' && order.status === 'pendiente') return false;
      if (statusScope === 'pendiente' && order.status !== 'pendiente') return false;

      if (dateRange !== 'all') {
        const ts = order.createdAt ?? now;
        if (dateRange === 'today' && ts < startOfToday.getTime()) return false;
        if (dateRange === '7d' && ts < now - 7 * 24 * 60 * 60 * 1000) return false;
        if (dateRange === '30d' && ts < now - 30 * 24 * 60 * 60 * 1000) return false;
      }

      if (categoryFilter !== 'all') {
        const hasCatItem = order.items.some(
          (item) => productBySku.get(item.sku)?.category === categoryFilter
        );
        if (!hasCatItem) return false;
      }

      return true;
    });
  }, [orders, statusScope, dateRange, categoryFilter, productBySku]);

  const financialStats = useMemo(() => {
    let grossRevenue = 0;
    let confirmedRevenue = 0;
    let pendingRevenue = 0;
    let totalUnitsSold = 0;
    const paymentCounts: Record<Order['paymentMethod'], { count: number; total: number }> = {
      'Yape / Plin QR': { count: 0, total: 0 },
      'Demo Yape': { count: 0, total: 0 },
      'Tarjeta VISA': { count: 0, total: 0 },
      'Contra entrega': { count: 0, total: 0 },
    };
    let boletaCount = 0;
    let facturaCount = 0;

    for (const order of filteredOrders) {
      const relevantItems =
        categoryFilter === 'all'
          ? order.items
          : order.items.filter(
              (item) => productBySku.get(item.sku)?.category === categoryFilter
            );
      const orderAmount =
        categoryFilter === 'all'
          ? order.total
          : relevantItems.reduce((sum, item) => sum + item.price * item.qty, 0);

      grossRevenue += orderAmount;
      if (order.status === 'pendiente') {
        pendingRevenue += orderAmount;
      } else {
        confirmedRevenue += orderAmount;
      }

      totalUnitsSold += relevantItems.reduce((sum, item) => sum + item.qty, 0);

      if (paymentCounts[order.paymentMethod]) {
        paymentCounts[order.paymentMethod].count += 1;
        paymentCounts[order.paymentMethod].total += orderAmount;
      }

      if (order.documentType === 'factura') facturaCount += 1;
      else boletaCount += 1;
    }

    const avgTicket = filteredOrders.length > 0 ? grossRevenue / filteredOrders.length : 0;

    return {
      grossRevenue,
      confirmedRevenue,
      pendingRevenue,
      totalUnitsSold,
      avgTicket,
      paymentCounts,
      boletaCount,
      facturaCount,
    };
  }, [filteredOrders, categoryFilter, productBySku]);

  const productSalesRows = useMemo<ProductSalesRow[]>(() => {
    const agg = new Map<string, { units: number; revenue: number; orders: Set<string> }>();

    for (const order of filteredOrders) {
      for (const item of order.items) {
        const entry = agg.get(item.sku) || { units: 0, revenue: 0, orders: new Set<string>() };
        entry.units += item.qty;
        entry.revenue += item.price * item.qty;
        entry.orders.add(order.id);
        agg.set(item.sku, entry);
      }
    }

    return products
      .filter((p) => categoryFilter === 'all' || p.category === categoryFilter)
      .map((product) => {
        const stats = agg.get(product.sku);
        return {
          product,
          unitsSold: stats?.units ?? 0,
          revenue: stats?.revenue ?? 0,
          orderCount: stats?.orders.size ?? 0,
        };
      });
  }, [products, filteredOrders, categoryFilter]);

  const bestSelling = useMemo(() => {
    return [...productSalesRows]
      .filter((row) => row.unitsSold > 0)
      .sort((a, b) => b.unitsSold - a.unitsSold || b.revenue - a.revenue)
      .slice(0, 8);
  }, [productSalesRows]);

  const leastSelling = useMemo(() => {
    return [...productSalesRows]
      .sort(
        (a, b) =>
          a.unitsSold - b.unitsSold ||
          b.product.stock - a.product.stock ||
          a.revenue - b.revenue
      )
      .slice(0, 8);
  }, [productSalesRows]);

  const salesByCategory = useMemo(() => {
    const keys: CategoryKey[] = ['mangas', 'novelas-ligeras', 'libros', 'comics', 'accesorios'];
    const map = new Map<CategoryKey, { unitsSold: number; revenue: number }>();
    for (const k of keys) map.set(k, { unitsSold: 0, revenue: 0 });

    for (const order of filteredOrders) {
      for (const item of order.items) {
        const prod = productBySku.get(item.sku);
        if (!prod) continue;
        const curr = map.get(prod.category)!;
        curr.unitsSold += item.qty;
        curr.revenue += item.price * item.qty;
      }
    }

    const totalCatRev = Array.from(map.values()).reduce((acc, v) => acc + v.revenue, 0);
    return keys.map((key) => {
      const data = map.get(key)!;
      const pct = totalCatRev > 0 ? Math.round((data.revenue / totalCatRev) * 100) : 0;
      return {
        key,
        label: categoryLabels[key],
        ...data,
        pct,
      };
    });
  }, [filteredOrders, productBySku, categoryLabels]);

  const handleExportCsv = () => {
    const headers = ['SKU', 'Titulo', 'Categoria', 'Unidades Vendidas', 'Ingresos (S/)', 'Stock Actual'];
    const sorted = [...productSalesRows].sort((a, b) => b.unitsSold - a.unitsSold);
    const csvRows = [
      headers.join(','),
      ...sorted.map((row) =>
        [
          row.product.sku,
          `"${row.product.title.replace(/"/g, '""')}"`,
          `"${row.product.categoryLabel}"`,
          row.unitsSold,
          row.revenue.toFixed(2),
          row.product.stock,
        ].join(',')
      ),
    ];
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `reporte-ventas-california-${dateRange}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    onShowToast('Reporte CSV exportado', 'Ranking de ventas e ingresos descargado.');
  };

  return (
    <div className="space-y-6">
      {/* Filter Bar */}
      <section className="bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] rounded-2xl p-4 sm:p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 bg-[#f5f3ef] dark:bg-[#0b041d] p-1 rounded-xl">
            {(
              [
                { id: 'all', label: 'Todo' },
                { id: 'today', label: 'Hoy' },
                { id: '7d', label: '7 días' },
                { id: '30d', label: '30 días' },
              ] as { id: DateRangeFilter; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDateRange(opt.id)}
                className={`px-3 py-1.5 rounded-lg text-[12px] font-bold transition-colors cursor-pointer ${
                  dateRange === opt.id
                    ? 'bg-[#6844c7] text-white shadow-xs'
                    : 'text-[#49454d] dark:text-[#cec0e4] hover:text-[#0b041d] dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as CategoryKey | 'all')}
            aria-label="Filtrar analítica por categoría"
            className="bg-[#f5f3ef] dark:bg-[#0b041d] text-[12px] font-bold text-[#0b041d] dark:text-white border border-transparent dark:border-[#2d214a] px-3.5 py-2 rounded-xl cursor-pointer focus:outline-none"
          >
            <option value="all">Todas las categorías</option>
            {Object.entries(categoryLabels).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>

          <select
            value={statusScope}
            onChange={(e) => setStatusScope(e.target.value as StatusScopeFilter)}
            aria-label="Filtrar analítica por estado de pedido"
            className="bg-[#f5f3ef] dark:bg-[#0b041d] text-[12px] font-bold text-[#0b041d] dark:text-white border border-transparent dark:border-[#2d214a] px-3.5 py-2 rounded-xl cursor-pointer focus:outline-none"
          >
            <option value="all">Todos los estados</option>
            <option value="confirmed">Solo confirmados (Prep/Env/Ent)</option>
            <option value="pendiente">Solo pendientes</option>
          </select>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="px-4 py-2 rounded-xl bg-[#0b041d] dark:bg-[#6844c7] hover:bg-[#6844c7] dark:hover:bg-[#5028ad] text-white text-[12px] font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0"
        >
          <Download className="w-4 h-4" />
          <span>Exportar Ventas CSV</span>
        </button>
      </section>

      {/* Revenue & Sales KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] rounded-2xl p-5 shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-bold text-[#49454d] dark:text-[#cec0e4]">
              Ingresos Brutos (Filtro)
            </span>
            <span className="w-8 h-8 rounded-lg bg-[#e8ddff] text-[#310082] flex items-center justify-center">
              <DollarSign className="w-4 h-4" />
            </span>
          </div>
          <p className="text-[24px] font-black text-[#0b041d] dark:text-white tabular-nums">
            S/. {financialStats.grossRevenue.toFixed(2)}
          </p>
          <p className="text-[11px] text-[#49454d] dark:text-[#cec0e4]">
            Confirmados: <strong className="text-emerald-600 dark:text-emerald-400">S/. {financialStats.confirmedRevenue.toFixed(2)}</strong> · Pend.: S/. {financialStats.pendingRevenue.toFixed(2)}
          </p>
        </div>

        <div className="bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] rounded-2xl p-5 shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-bold text-[#49454d] dark:text-[#cec0e4]">
              Unidades Vendidas
            </span>
            <span className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center">
              <ShoppingBag className="w-4 h-4" />
            </span>
          </div>
          <p className="text-[24px] font-black text-[#0b041d] dark:text-white tabular-nums">
            {financialStats.totalUnitsSold} u.
          </p>
          <p className="text-[11px] text-[#49454d] dark:text-[#cec0e4]">
            En {filteredOrders.length} {filteredOrders.length === 1 ? 'orden filtrada' : 'órdenes filtradas'}
          </p>
        </div>

        <div className="bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] rounded-2xl p-5 shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-bold text-[#49454d] dark:text-[#cec0e4]">
              Ticket Promedio
            </span>
            <span className="w-8 h-8 rounded-lg bg-sky-100 text-sky-900 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>
          <p className="text-[24px] font-black text-[#0b041d] dark:text-white tabular-nums">
            S/. {financialStats.avgTicket.toFixed(2)}
          </p>
          <p className="text-[11px] text-[#49454d] dark:text-[#cec0e4]">
            Promedio por orden registrada
          </p>
        </div>

        <div className="bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] rounded-2xl p-5 shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-bold text-[#49454d] dark:text-[#cec0e4]">
              Pagos &amp; Comprobantes
            </span>
            <span className="w-8 h-8 rounded-lg bg-amber-100 text-amber-900 flex items-center justify-center">
              <Receipt className="w-4 h-4" />
            </span>
          </div>
          <div className="text-[12px] font-bold text-[#0b041d] dark:text-white space-y-1">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1 text-[#49454d] dark:text-[#cec0e4]">
                <CreditCard className="w-3.5 h-3.5" /> Yape / VISA / Contra:
              </span>
              <span className="tabular-nums">
                {financialStats.paymentCounts['Yape / Plin QR'].count + financialStats.paymentCounts['Demo Yape'].count} / {financialStats.paymentCounts['Tarjeta VISA'].count} / {financialStats.paymentCounts['Contra entrega'].count}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#49454d] dark:text-[#cec0e4]">Boletas / Facturas:</span>
              <span className="tabular-nums">
                {financialStats.boletaCount} / {financialStats.facturaCount}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Rankings: Best Sellers & Least Sold */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Best Selling */}
        <div className="bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
                <Award className="w-5 h-5" />
              </span>
              <div>
                <h3 className="text-[16px] font-extrabold text-[#0b041d] dark:text-white">
                  Lo Más Vendido (Top Rotación)
                </h3>
                <p className="text-[12px] text-[#49454d] dark:text-[#cec0e4]">
                  Títulos ordenados por unidades vendidas e ingresos reales
                </p>
              </div>
            </div>
          </div>

          {bestSelling.length === 0 ? (
            <div className="rounded-xl bg-[#f5f3ef] dark:bg-[#0b041d] p-6 text-center text-[13px] text-[#49454d] dark:text-[#cec0e4]">
              Aún no hay ventas registradas para los filtros seleccionados. Cuando se realicen pedidos, aquí aparecerán tus éxitos de venta.
            </div>
          ) : (
            <div className="divide-y divide-[#efeeea] dark:divide-[#2d214a]">
              {bestSelling.map((row, idx) => (
                <div
                  key={row.product.sku}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-6 h-6 rounded-full bg-[#6844c7] text-white text-[11px] font-black flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <div className="w-9 h-12 rounded-md overflow-hidden bg-[#efeeea] dark:bg-[#241b36] shrink-0">
                      <CoverImage
                        src={row.product.image}
                        alt={row.product.title}
                        title={row.product.title}
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[13px] font-bold text-[#0b041d] dark:text-white truncate">
                        {row.product.title}
                      </p>
                      <p className="text-[11px] text-[#49454d] dark:text-[#cec0e4] font-mono">
                        {row.product.sku} · Stock restante: {row.product.stock} u.
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-[13px] font-black text-emerald-700 dark:text-emerald-400 block tabular-nums">
                      {row.unitsSold} u. vendidas
                    </span>
                    <span className="text-[11px] font-bold text-[#49454d] dark:text-[#cec0e4] tabular-nums">
                      S/. {row.revenue.toFixed(2)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Least Selling / Low Turnover */}
        <div className="bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center">
                <TrendingDown className="w-5 h-5" />
              </span>
              <div>
                <h3 className="text-[16px] font-extrabold text-[#0b041d] dark:text-white">
                  Lo Menos Vendido / Baja Rotación
                </h3>
                <p className="text-[12px] text-[#49454d] dark:text-[#cec0e4]">
                  Títulos con menor salida y stock acumulado (candidatos a oferta)
                </p>
              </div>
            </div>
          </div>

          <div className="divide-y divide-[#efeeea] dark:divide-[#2d214a]">
            {leastSelling.map((row) => (
              <div
                key={row.product.sku}
                className="py-3 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-12 rounded-md overflow-hidden bg-[#efeeea] dark:bg-[#241b36] shrink-0">
                    <CoverImage
                      src={row.product.image}
                      alt={row.product.title}
                      title={row.product.title}
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[13px] font-bold text-[#0b041d] dark:text-white truncate">
                      {row.product.title}
                    </p>
                    <p className="text-[11px] text-[#49454d] dark:text-[#cec0e4] font-mono">
                      {row.product.sku} · {row.product.categoryLabel} · Stock: {row.product.stock} u.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <div className="text-right">
                    <span
                      className={`text-[12px] font-black block tabular-nums ${
                        row.unitsSold === 0
                          ? 'text-amber-700 dark:text-amber-300'
                          : 'text-[#49454d] dark:text-[#cec0e4]'
                      }`}
                    >
                      {row.unitsSold} u. vendidas
                    </span>
                    <span className="text-[11px] text-[#7a757d] dark:text-[#a89bc2] tabular-nums">
                      S/. {row.product.price.toFixed(2)} c/u
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onEditProduct(row.product)}
                    title="Editar precio o lanzar oferta"
                    className="p-2 rounded-lg bg-[#f5f3ef] dark:bg-[#241b36] hover:bg-[#6844c7] text-[#49454d] dark:text-[#cec0e4] hover:text-white transition-colors cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-[#7a757d] dark:text-[#a89bc2] flex items-center gap-1.5 pt-1">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>
              Tip comercial: edita el precio de los títulos sin movimiento para impulsar su rotación.
            </span>
          </p>
        </div>
      </section>

      {/* Revenue by Category */}
      <section className="bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-[17px] font-bold text-[#0b041d] dark:text-white">
              Ingresos Reales por Categoría
            </h3>
            <p className="text-[12px] text-[#49454d] dark:text-[#cec0e4]">
              Participación en ventas según los filtros aplicados
            </p>
          </div>
          <span className="text-[12px] font-bold text-[#6844c7] dark:text-[#c4b0ff] tabular-nums">
            S/. {financialStats.grossRevenue.toFixed(2)}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          {salesByCategory.map((cat) => (
            <div
              key={cat.key}
              className="bg-[#f5f3ef] dark:bg-[#0b041d] rounded-xl p-4 space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-bold text-[#0b041d] dark:text-white">
                  {cat.label}
                </span>
                <span className="text-[11px] font-black text-[#6844c7] dark:text-[#c4b0ff] tabular-nums">
                  {cat.pct}%
                </span>
              </div>
              <p className="text-[18px] font-black text-[#0b041d] dark:text-white tabular-nums">
                S/. {cat.revenue.toFixed(2)}
              </p>
              <div className="w-full h-2 bg-white dark:bg-[#170e2e] rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#6844c7] to-[#e1596f] rounded-full"
                  style={{ width: `${cat.pct}%` }}
                />
              </div>
              <span className="text-[11px] text-[#49454d] dark:text-[#cec0e4] block">
                {cat.unitsSold} unidades vendidas
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
