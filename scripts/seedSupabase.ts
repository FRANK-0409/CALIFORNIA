import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import { INITIAL_PRODUCTS } from '../src/data/catalog';
import { INITIAL_REVIEWS } from '../src/data/reviews';

const supabaseUrl = process.env.VITE_SUPABASE_URL || '';
const supabaseKey =
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  '';
const adminEmail = process.env.SEED_ADMIN_EMAIL || '';
const adminPassword = process.env.SEED_ADMIN_PASSWORD || '';

if (!supabaseUrl || !supabaseKey || !adminEmail || !adminPassword) {
  console.error('Faltan VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY, SEED_ADMIN_EMAIL o SEED_ADMIN_PASSWORD en variables de entorno.');
  process.exit(1);
}

async function main() {
  const client = createClient(supabaseUrl, supabaseKey);

  const { data: authData, error: authErr } = await client.auth.signInWithPassword({
    email: adminEmail,
    password: adminPassword,
  });

  if (authErr || !authData.user) {
    console.error('Error al autenticar como admin:', authErr?.message);
    process.exit(1);
  }

  console.log(`Autenticado como ${authData.user.email} (${authData.user.id})`);

  // Deduplicate products by SKU just in case
  const uniqueMap = new Map<string, (typeof INITIAL_PRODUCTS)[number]>();
  for (const p of INITIAL_PRODUCTS) {
    uniqueMap.set(p.sku, p);
  }
  const allProducts = Array.from(uniqueMap.values()).map((p) => ({
    id: p.id,
    sku: p.sku,
    title: p.title,
    short_title: p.shortTitle,
    author: p.author,
    publisher: p.publisher,
    category: p.category,
    category_label: p.categoryLabel,
    price: p.price,
    prev_price: p.prevPrice ?? null,
    discount_badge: p.discountBadge ?? null,
    stock: p.stock,
    image: p.image,
    gallery: p.gallery ?? null,
    rating: p.rating,
    reviews: p.reviews,
    synopsis: p.synopsis,
    format: p.format,
    pages: p.pages,
    language: p.language,
    dimensions: p.dimensions,
    genre: p.genre,
    isbn: p.isbn,
    is_popular: Boolean(p.isPopular),
    is_recent: Boolean(p.isRecent),
    promo_tag: p.promoTag ?? null,
  }));

  const BATCH_SIZE = 200;
  for (let i = 0; i < allProducts.length; i += BATCH_SIZE) {
    const batch = allProducts.slice(i, i + BATCH_SIZE);
    const { error } = await client
      .from('products')
      .upsert(batch, { onConflict: 'sku' });
    if (error) {
      console.error(`Error insertando lote ${i}-${i + batch.length}:`, error.message);
      process.exit(1);
    }
    console.log(`Productos sincronizados: ${Math.min(i + BATCH_SIZE, allProducts.length)}/${allProducts.length}`);
  }

  const validReviews = INITIAL_REVIEWS.filter((r) => uniqueMap.has(r.sku)).map((r) => ({
    id: r.id,
    sku: r.sku,
    user_id: authData.user.id,
    author_name: r.authorName,
    author_avatar: r.authorAvatar ?? null,
    rating: r.rating,
    comment: r.comment,
    date_label: r.dateLabel,
    verified_purchase: r.verifiedPurchase,
  }));

  const { error: revErr } = await client
    .from('reviews')
    .upsert(validReviews, { onConflict: 'id' });
  if (revErr) {
    console.error('Error insertando reseñas:', revErr.message);
    process.exit(1);
  }
  console.log(`Reseñas iniciales sincronizadas: ${validReviews.length}`);
  await client.auth.signOut();
}

main();
