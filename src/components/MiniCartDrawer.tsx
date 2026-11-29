import React from 'react';
import { X, ShoppingBag, Truck, Trash2, Plus, Minus, ArrowRight } from 'lucide-react';
import { CartItem, PageRoute, Product } from '../types';
import { CoverImage } from './BrandLogo';

interface MiniCartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cart: CartItem[];
  products: Product[];
  onUpdateQty: (sku: string, delta: number) => void;
  onRemoveItem: (sku: string) => void;
  onNavigate: (route: PageRoute, scrollToCheckout?: boolean) => void;
}

export const MiniCartDrawer: React.FC<MiniCartDrawerProps> = ({
  isOpen,
  onClose,
  cart,
  products,
  onUpdateQty,
  onRemoveItem,
  onNavigate,
}) => {
  if (!isOpen) return null;

  const subtotal = cart.reduce((acc, item) => acc + item.price * item.qty, 0);
  const freeShippingRemaining = Math.max(0, 150 - subtotal);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-[#0b041d]/55 backdrop-blur-xs"
        onClick={onClose}
      />
      <aside className="relative z-10 w-full max-w-md bg-white dark:bg-[#140b29] border-l border-transparent dark:border-[#2d214a] shadow-2xl h-full flex flex-col p-6">
        <div className="flex items-center justify-between pb-4 border-b border-[#efeeea] dark:border-[#2d214a]">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-[#6844c7] dark:text-[#9c7afe]" />
            <h3 className="text-[17px] font-bold text-[#0b041d] dark:text-white">
              Tu Carrito de Compra
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar carrito"
            className="p-1.5 rounded-lg text-[#49454d] dark:text-[#cec0e4] hover:bg-[#efeeea] dark:hover:bg-[#241b36] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-4 space-y-3">
          {cart.length === 0 ? (
            <div className="text-center py-16 space-y-2 text-[#49454d] dark:text-[#cec0e4]">
              <ShoppingBag className="w-10 h-10 mx-auto text-[#cac4cd] dark:text-[#493b69]" />
              <p className="text-[14px] font-medium">Tu bolsa de lectura está vacía.</p>
            </div>
          ) : (
            cart.map((item) => {
              const prod = products.find((p) => p.sku === item.sku);
              const maxStock = prod ? prod.stock : 99;
              const atStockLimit = item.qty >= maxStock;
              return (
              <div
                key={item.sku}
                className="flex items-center gap-3 p-3 rounded-xl bg-[#f5f3ef] dark:bg-[#1d1338] border border-transparent dark:border-[#2d214a]"
              >
                <div className="w-12 h-16 rounded-md overflow-hidden bg-[#efeeea] dark:bg-[#241b36] shrink-0">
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
                  <p className="text-[11px] text-[#49454d] dark:text-[#cec0e4] truncate">
                    {item.author}
                  </p>
                  <div className="flex items-center gap-2">
                    <span className="text-[14px] font-bold text-[#6844c7] dark:text-[#c4b0ff] tabular-nums">
                      S/. {item.price.toFixed(2)}
                    </span>
                    {atStockLimit && (
                      <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300">
                        Máx. stock ({maxStock})
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <div className="flex items-center bg-white dark:bg-[#120926] rounded-md border border-[#efeeea] dark:border-[#2d214a]">
                    <button
                      type="button"
                      onClick={() => onUpdateQty(item.sku, -1)}
                      aria-label="Restar"
                      className="w-6 h-6 flex items-center justify-center text-[#1b1c1a] dark:text-white hover:text-[#6844c7] cursor-pointer"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="px-2 text-[12px] font-bold text-[#0b041d] dark:text-white tabular-nums">
                      {item.qty}
                    </span>
                    <button
                      type="button"
                      disabled={atStockLimit}
                      onClick={() => onUpdateQty(item.sku, 1)}
                      aria-label="Sumar"
                      title={atStockLimit ? `Stock máximo disponible: ${maxStock}` : 'Sumar unidad'}
                      className="w-6 h-6 flex items-center justify-center text-[#1b1c1a] dark:text-white hover:text-[#6844c7] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.sku)}
                    aria-label="Eliminar"
                    className="p-1 text-[#7a757d] hover:text-[#ba1a1a] dark:hover:text-[#ff8a9b] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              );
            })
          )}
        </div>

        <div className="pt-4 border-t border-[#efeeea] dark:border-[#2d214a] space-y-3">
          <div className="flex items-center justify-between text-[13px] font-semibold text-[#49454d] dark:text-[#cec0e4]">
            <span>Subtotal</span>
            <span className="text-[20px] font-extrabold text-[#0b041d] dark:text-white tabular-nums">
              S/. {subtotal.toFixed(2)}
            </span>
          </div>
          <p className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 px-3 py-1.5 rounded-lg flex items-center gap-1.5">
            <Truck className="w-4 h-4 shrink-0" />
            {freeShippingRemaining === 0 && subtotal > 0
              ? '¡Envío gratis desbloqueado a todo Lima!'
              : `¡Faltan S/. ${freeShippingRemaining.toFixed(2)} para Envío Gratis a Lima!`}
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigate('detalle', false);
              }}
              className="py-2.5 text-center rounded-xl bg-[#eae8e4] dark:bg-[#241b36] text-[#0b041d] dark:text-white text-[13px] font-bold hover:bg-[#e4e2de] dark:hover:bg-[#31244a] transition-colors cursor-pointer"
            >
              Ver Bolsa
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigate('detalle', true);
              }}
              className="py-2.5 text-center rounded-xl bg-[#6844c7] text-white text-[13px] font-bold hover:bg-[#5028ad] transition-colors shadow-sm cursor-pointer flex items-center justify-center gap-1.5"
            >
              <span>Finalizar Compra</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
};
