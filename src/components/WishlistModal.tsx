import React from 'react';
import { Bell, BellRing, Heart, ShoppingCart, Trash2, X } from 'lucide-react';
import { Product } from '../types';
import { CoverImage } from './BrandLogo';

interface WishlistModalProps {
  isOpen: boolean;
  onClose: () => void;
  products: Product[];
  wishlist: string[];
  stockAlerts?: string[];
  onToggleStockAlert?: (product: Product) => void;
  onToggleWishlist: (sku: string) => void;
  onAddToCart: (product: Product) => void;
  onSelectProduct: (product: Product) => void;
}

export const WishlistModal: React.FC<WishlistModalProps> = ({
  isOpen,
  onClose,
  products,
  wishlist,
  stockAlerts = [],
  onToggleStockAlert,
  onToggleWishlist,
  onAddToCart,
  onSelectProduct,
}) => {
  if (!isOpen) return null;

  const savedProducts = products.filter((p) => wishlist.includes(p.sku));

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-[#0b041d]/55 backdrop-blur-xs"
        onClick={onClose}
      />
      <aside className="relative z-10 w-full max-w-md bg-white dark:bg-[#140b29] border-l border-transparent dark:border-[#2d214a] shadow-2xl h-full flex flex-col p-6">
        <div className="flex items-center justify-between pb-4 border-b border-[#efeeea] dark:border-[#2d214a]">
          <div className="flex items-center gap-2">
            <Heart className="w-5 h-5 text-[#ba1a1a] dark:text-[#e1596f] fill-[#ba1a1a] dark:fill-[#e1596f]" />
            <h3 className="text-[17px] font-bold text-[#0b041d] dark:text-white">
              Lista de Deseos ({savedProducts.length})
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar favoritos"
            className="p-1.5 rounded-lg text-[#49454d] dark:text-[#cec0e4] hover:bg-[#efeeea] dark:hover:bg-[#241b36] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-4 space-y-3">
          {savedProducts.length === 0 ? (
            <div className="text-center py-16 space-y-2 text-[#49454d] dark:text-[#cec0e4]">
              <Heart className="w-10 h-10 mx-auto text-[#cac4cd] dark:text-[#493b69]" />
              <p className="text-[14px] font-medium">
                Aún no tienes títulos guardados en favoritos.
              </p>
            </div>
          ) : (
            savedProducts.map((product) => (
              <div
                key={product.sku}
                className="flex items-center gap-3 p-3 rounded-xl bg-[#f5f3ef] dark:bg-[#1d1338] border border-transparent dark:border-[#2d214a]"
              >
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onSelectProduct(product);
                  }}
                  className="w-12 h-16 rounded-md overflow-hidden bg-[#efeeea] dark:bg-[#241b36] shrink-0 cursor-pointer"
                >
                  <CoverImage
                    src={product.image}
                    alt={product.title}
                    title={product.title}
                  />
                </button>
                <div className="flex-1 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onSelectProduct(product);
                    }}
                    className="text-left text-[13px] font-bold text-[#0b041d] dark:text-white truncate block w-full hover:text-[#6844c7] dark:hover:text-[#c4b0ff] cursor-pointer"
                  >
                    {product.shortTitle}
                  </button>
                  <p className="text-[11px] text-[#49454d] dark:text-[#cec0e4] truncate">
                    {product.author}
                  </p>
                  <span className="text-[14px] font-bold text-[#6844c7] dark:text-[#c4b0ff] tabular-nums">
                    S/. {product.price.toFixed(2)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {product.stock === 0 && onToggleStockAlert ? (
                    <button
                      type="button"
                      onClick={() => onToggleStockAlert(product)}
                      title={
                        stockAlerts.includes(product.sku)
                          ? 'Alerta de stock activa (clic para quitar)'
                          : 'Agotado — Avísame cuando llegue'
                      }
                      aria-label={`Avísame cuando haya stock de ${product.shortTitle}`}
                      className={`px-2.5 py-2 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                        stockAlerts.includes(product.sku)
                          ? 'bg-emerald-600 text-white'
                          : 'bg-amber-500 hover:bg-amber-600 text-white'
                      }`}
                    >
                      {stockAlerts.includes(product.sku) ? (
                        <BellRing className="w-3.5 h-3.5" />
                      ) : (
                        <Bell className="w-3.5 h-3.5" />
                      )}
                      <span>{stockAlerts.includes(product.sku) ? 'Activo' : 'Avísame'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={product.stock === 0}
                      onClick={() => onAddToCart(product)}
                      aria-label="Mover al carrito"
                      className="p-2 rounded-lg bg-[#6844c7] text-white hover:bg-[#5028ad] disabled:opacity-40 cursor-pointer"
                    >
                      <ShoppingCart className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onToggleWishlist(product.sku)}
                    aria-label="Quitar de favoritos"
                    className="p-2 rounded-lg bg-white dark:bg-[#120926] text-[#7a757d] dark:text-[#cec0e4] hover:text-[#ba1a1a] dark:hover:text-[#ff8a9b] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </aside>
    </div>
  );
};
