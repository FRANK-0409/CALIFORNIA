import { CategoryKey, Product } from '../types';

export interface SeriesVolumeItem {
  product: Product;
  volumeNumber: number | null;
  volumeLabel: string;
}

export interface SeriesGroup {
  key: string;
  name: string;
  category: CategoryKey;
  categoryLabel: string;
  author: string;
  publisher: string;
  volumes: SeriesVolumeItem[];
  representative: Product;
  totalStock: number;
  minPrice: number;
  maxPrice: number;
  outOfStockCount: number;
  lowStockCount: number;
  hasDiscount: boolean;
  avgRating: number;
  totalReviews: number;
}

const KNOWN_SERIES_PREFIXES: {
  category?: CategoryKey;
  match: RegExp;
  canonicalName: string;
}[] = [
  { category: 'novelas-ligeras', match: /^re:zero/i, canonicalName: 'Re:Zero — Empezar de Cero' },
  { category: 'novelas-ligeras', match: /^mushoku tensei/i, canonicalName: 'Mushoku Tensei (Novela Ligera)' },
  { category: 'novelas-ligeras', match: /^sword art online progressive/i, canonicalName: 'Sword Art Online Progressive' },
  { category: 'novelas-ligeras', match: /^sword art online/i, canonicalName: 'Sword Art Online (Novela Ligera)' },
  { category: 'novelas-ligeras', match: /^classroom of the elite:\s*year\s*2/i, canonicalName: 'Classroom of the Elite: Year 2' },
  { category: 'novelas-ligeras', match: /^classroom of the elite/i, canonicalName: 'Classroom of the Elite' },
  { category: 'novelas-ligeras', match: /^overlord/i, canonicalName: 'Overlord (Novela Ligera)' },
  { category: 'novelas-ligeras', match: /^86 eighty-six/i, canonicalName: '86 Eighty-Six (Novela Ligera)' },
  { category: 'libros', match: /^harry potter/i, canonicalName: 'Harry Potter (Saga)' },
  { category: 'libros', match: /^percy jackson/i, canonicalName: 'Percy Jackson (Saga)' },
  { category: 'libros', match: /\(canción de hielo y fuego\s+\d+\)/i, canonicalName: 'Canción de Hielo y Fuego' },
  { category: 'libros', match: /\(archivo de las tormentas\s+\d+\)/i, canonicalName: 'El Archivo de las Tormentas' },
  { category: 'libros', match: /\(crónica del asesino de reyes\s+\d+\)/i, canonicalName: 'Crónica del Asesino de Reyes' },
];

export function extractVolumeNumber(title: string): number | null {
  const patterns = [
    /(?:volumen|vol\.?|tomo|#)\s*0*(\d{1,3})/i,
    /\(\s*(?:vol\.?|tomo)\s*0*(\d{1,3})[^)]*\)/i,
    /\b0*(\d{1,3}):\s+/,
    /\s+0*(\d{1,3})\s*\)/,
  ];
  for (const re of patterns) {
    const m = title.match(re);
    if (m && m[1]) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n > 0) return n;
    }
  }
  return null;
}

export function extractVolumeLabel(product: Product, seriesName: string): string {
  const volNum = extractVolumeNumber(product.title);
  if (volNum !== null) {
    return `Vol. ${volNum}`;
  }
  const stripped = product.title
    .replace(seriesName, '')
    .replace(/^[\s:—–-]+/, '')
    .trim();
  return stripped || product.shortTitle || 'Edición Única';
}

export function parseSeriesIdentity(product: Product): { key: string; name: string } {
  const title = product.title.trim();

  if (product.category === 'accesorios') {
    return {
      key: `accesorios::${product.sku.toLowerCase()}`,
      name: title,
    };
  }

  for (const rule of KNOWN_SERIES_PREFIXES) {
    if ((!rule.category || rule.category === product.category) && rule.match.test(title)) {
      return {
        key: `${product.category}::${rule.canonicalName.toLowerCase()}`,
        name: rule.canonicalName,
      };
    }
  }

  let clean = title;
  const stripPatterns = [
    /\s+\([^)]*(?:Volumen|Vol\.?|Tomo|#)\s*\d+[^)]*\).*$/i,
    /\s*[—–-]\s*(?:Novela Ligera\s+)?(?:Edición\s+\S+\s+)?(?:Volumen|Vol\.?|Tomo|#)\s*\d+.*$/i,
    /\s*\(\s*(?:Novela Ligera|Año\s*\d+)\s*\)\s*[—–-]\s*(?:Volumen|Vol\.?|Tomo|#)\s*\d+.*$/i,
    /\s+(?:Novela Ligera\s+)?(?:Volumen|Vol\.?|Tomo|#)\s*\d+.*$/i,
    /\s+\d{1,3}:\s+.*$/,
  ];

  for (const re of stripPatterns) {
    const next = clean.replace(re, '').trim();
    if (next && next.length >= 3 && next !== clean) {
      clean = next;
      break;
    }
  }

  clean = clean
    .replace(/\s*\(Novela Ligera\)\s*$/i, '')
    .replace(/\s*[—–-]\s*Novela Ligera\s*$/i, '')
    .trim();

  return {
    key: `${product.category}::${clean.toLowerCase()}`,
    name: clean,
  };
}

export function groupProductsBySeries(products: Product[]): SeriesGroup[] {
  const map = new Map<
    string,
    {
      key: string;
      name: string;
      volumes: SeriesVolumeItem[];
    }
  >();

  for (const product of products) {
    const { key, name } = parseSeriesIdentity(product);
    const volNum = extractVolumeNumber(product.title);
    const volLabel = extractVolumeLabel(product, name);
    const entry = map.get(key) || { key, name, volumes: [] };
    entry.volumes.push({
      product,
      volumeNumber: volNum,
      volumeLabel: volLabel,
    });
    map.set(key, entry);
  }

  const result: SeriesGroup[] = [];
  for (const entry of map.values()) {
    const sortedVolumes = [...entry.volumes].sort((a, b) => {
      if (a.volumeNumber !== null && b.volumeNumber !== null) {
        return a.volumeNumber - b.volumeNumber;
      }
      if (a.volumeNumber !== null) return -1;
      if (b.volumeNumber !== null) return 1;
      return a.product.title.localeCompare(b.product.title);
    });

    const representative =
      sortedVolumes.find((v) => v.volumeNumber === 1)?.product ||
      sortedVolumes.find((v) => v.product.stock > 0)?.product ||
      sortedVolumes[0].product;

    let totalStock = 0;
    let minPrice = Infinity;
    let maxPrice = 0;
    let outOfStockCount = 0;
    let lowStockCount = 0;
    let hasDiscount = false;
    let ratingSum = 0;
    let totalReviews = 0;

    for (const v of sortedVolumes) {
      const p = v.product;
      totalStock += p.stock;
      if (p.price < minPrice) minPrice = p.price;
      if (p.price > maxPrice) maxPrice = p.price;
      if (p.stock === 0) outOfStockCount += 1;
      else if (p.stock <= 4) lowStockCount += 1;
      if (p.discountBadge || p.prevPrice) hasDiscount = true;
      ratingSum += p.rating;
      totalReviews += p.reviews;
    }

    result.push({
      key: entry.key,
      name: entry.name,
      category: representative.category,
      categoryLabel: representative.categoryLabel,
      author: representative.author,
      publisher: representative.publisher,
      volumes: sortedVolumes,
      representative,
      totalStock,
      minPrice: minPrice === Infinity ? representative.price : minPrice,
      maxPrice,
      outOfStockCount,
      lowStockCount,
      hasDiscount,
      avgRating: Number((ratingSum / sortedVolumes.length).toFixed(1)),
      totalReviews,
    });
  }

  return result;
}

export function getSeriesForProduct(
  product: Product,
  allProducts: Product[]
): SeriesGroup {
  const { key } = parseSeriesIdentity(product);
  const siblings = allProducts.filter((p) => parseSeriesIdentity(p).key === key);
  const grouped = groupProductsBySeries(siblings.length > 0 ? siblings : [product]);
  return grouped[0];
}
