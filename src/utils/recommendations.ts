import { CartItem, Product } from '../types';

export interface PromoCoupon {
  code: string;
  label: string;
  description: string;
  type: 'fixed' | 'percent';
  value: number;
  minSubtotal?: number;
  maxDiscount?: number;
}

export const PROMO_COUPONS: PromoCoupon[] = [
  {
    code: 'BIENVENIDA',
    label: 'S/ 5.00 OFF',
    description: 'Descuento inmediato en cualquier compra',
    type: 'fixed',
    value: 5,
  },
  {
    code: 'LECTURA15',
    label: 'S/ 15.00 OFF',
    description: 'En pedidos desde S/ 60.00',
    type: 'fixed',
    value: 15,
    minSubtotal: 60,
  },
  {
    code: 'MANGA20',
    label: '20% OFF',
    description: '20% de descuento (máx. S/ 35.00)',
    type: 'percent',
    value: 20,
    maxDiscount: 35,
  },
  {
    code: 'CALIFORNIA10',
    label: '10% OFF',
    description: 'Tarifa especial comunidad CALIFORNIA',
    type: 'percent',
    value: 10,
  },
];

export function evaluateCoupon(
  rawCode: string,
  subtotal: number
): { valid: boolean; coupon?: PromoCoupon; discount: number; message: string } {
  const code = rawCode.trim().toUpperCase();
  if (!code) {
    return { valid: false, discount: 0, message: 'Sin cupón aplicado' };
  }
  const coupon = PROMO_COUPONS.find((c) => c.code === code);
  if (!coupon) {
    return {
      valid: false,
      discount: 0,
      message: 'Cupón inválido. Prueba BIENVENIDA, LECTURA15, MANGA20 o CALIFORNIA10.',
    };
  }
  if (coupon.minSubtotal && subtotal < coupon.minSubtotal) {
    return {
      valid: false,
      coupon,
      discount: 0,
      message: `El cupón ${coupon.code} requiere un mínimo de S/ ${coupon.minSubtotal.toFixed(2)}.`,
    };
  }
  let discount =
    coupon.type === 'fixed'
      ? coupon.value
      : (subtotal * coupon.value) / 100;
  if (coupon.maxDiscount) {
    discount = Math.min(discount, coupon.maxDiscount);
  }
  discount = Math.min(discount, subtotal);
  return {
    valid: true,
    coupon,
    discount: Number(discount.toFixed(2)),
    message: `Cupón ${coupon.code} aplicado (-S/ ${discount.toFixed(2)})`,
  };
}

export interface RecommendedItem {
  product: Product;
  reason: string;
}

export function getRecommendedForProduct(
  target: Product,
  allProducts: Product[],
  limit = 3
): RecommendedItem[] {
  const targetGenres = target.genre
    .toLowerCase()
    .split(/[,/·]+/)
    .map((g) => g.trim())
    .filter(Boolean);

  const scored = allProducts
    .filter((p) => p.sku !== target.sku && p.stock > 0)
    .map((candidate) => {
      let score = 0;
      let reason = 'Recomendado para ti';

      if (candidate.author.toLowerCase() === target.author.toLowerCase()) {
        score += 45;
        reason = `Del mismo autor (${candidate.author})`;
      } else if (candidate.category === target.category) {
        score += 34;
        reason = `Más en ${candidate.categoryLabel}`;
      }

      const candGenre = candidate.genre.toLowerCase();
      const genreMatches = targetGenres.filter((g) => candGenre.includes(g)).length;
      if (genreMatches > 0) {
        score += genreMatches * 16;
        if (score < 45) reason = 'Género afin a esta lectura';
      }

      // Cross-sell reading accessory when browsing books/manga
      if (
        (target.category === 'mangas' ||
          target.category === 'novelas-ligeras' ||
          target.category === 'libros') &&
        candidate.category === 'accesorios'
      ) {
        score += 22;
        reason = 'Complemento ideal de lectura';
      }

      if (candidate.discountBadge || candidate.prevPrice) {
        score += 8;
      }

      score += candidate.rating * 3;
      return { product: candidate, score, reason };
    })
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, limit).map(({ product, reason }) => ({ product, reason }));
}

export function getPersonalizedRecommendations(
  cart: CartItem[],
  wishlist: string[],
  allProducts: Product[],
  limit = 4
): RecommendedItem[] {
  const cartSkus = new Set(cart.map((c) => c.sku));
  const wishlistSet = new Set(wishlist);

  const seedProducts = allProducts.filter(
    (p) => cartSkus.has(p.sku) || wishlistSet.has(p.sku)
  );

  if (seedProducts.length === 0) {
    return allProducts
      .filter((p) => p.stock > 0)
      .sort((a, b) => {
        const aScore = a.rating * 10 + (a.discountBadge ? 8 : 0) + (a.isPopular ? 5 : 0);
        const bScore = b.rating * 10 + (b.discountBadge ? 8 : 0) + (b.isPopular ? 5 : 0);
        return bScore - aScore;
      })
      .slice(0, limit)
      .map((product) => ({
        product,
        reason: product.discountBadge ? `Oferta ${product.discountBadge}` : 'Top calificación lectores',
      }));
  }

  const preferredCategories = new Set(seedProducts.map((p) => p.category));
  const preferredGenres = new Set(
    seedProducts
      .flatMap((p) => p.genre.toLowerCase().split(/[,/·]+/))
      .map((s) => s.trim())
      .filter(Boolean)
  );

  const scored = allProducts
    .filter((p) => !cartSkus.has(p.sku) && p.stock > 0)
    .map((candidate) => {
      let score = candidate.rating * 4;
      let reason = 'Destacado en catálogo';

      if (wishlistSet.has(candidate.sku)) {
        score += 42;
        reason = 'En tu lista de favoritos';
      } else if (preferredCategories.has(candidate.category)) {
        score += 28;
        reason =
          cart.length > 0
            ? `Combina con tu bolsa (${candidate.categoryLabel})`
            : `Según tus favoritos (${candidate.categoryLabel})`;
      } else if (candidate.category === 'accesorios' && cart.length > 0) {
        score += 25;
        reason = 'Accesorio recomendado para tu pedido';
      }

      const candGenre = candidate.genre.toLowerCase();
      for (const g of preferredGenres) {
        if (candGenre.includes(g)) {
          score += 10;
          break;
        }
      }

      if (candidate.discountBadge) score += 6;
      return { product: candidate, score, reason };
    })
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, limit).map(({ product, reason }) => ({ product, reason }));
}
