-- Limpieza de SKUs duplicados, recálculo en servidor en place_order_atomic
-- y verificación real de compras en reseñas

delete from public.products
where sku in ('MNG-POP-022', 'LIB-POP-015', 'LIB-BS-001', 'COM-028', 'COM-POP-012');

update public.products
set is_popular = true, updated_at = now()
where sku in ('MNG-011', 'LIB-007', 'COM-008');

drop function if exists public.place_order_atomic(
  text, text, text, text, text, text, text, text, text, text,
  text, jsonb, numeric, numeric, numeric, numeric, text, text, text
);

create or replace function public.place_order_atomic(
  p_order_id text,
  p_customer_name text,
  p_document_type text,
  p_document_number text,
  p_business_name text,
  p_email text,
  p_phone text,
  p_department text,
  p_district text,
  p_address text,
  p_items_summary text,
  p_items jsonb,
  p_subtotal numeric,
  p_shipping numeric,
  p_discount numeric,
  p_total numeric,
  p_payment_method text,
  p_delivery_mode text,
  p_pickup_store text,
  p_coupon_code text default ''
)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
  v_item jsonb;
  v_sku text;
  v_qty integer;
  v_prod record;
  v_calc_subtotal numeric := 0;
  v_calc_shipping numeric := 0;
  v_calc_discount numeric := 0;
  v_calc_total numeric := 0;
  v_coupon text;
  v_normalized_items jsonb := '[]'::jsonb;
  v_order public.orders;
begin
  v_uid := (select auth.uid());
  if v_uid is null then
    raise exception 'Debes iniciar sesión para confirmar un pedido';
  end if;

  if coalesce(jsonb_array_length(p_items), 0) = 0 then
    raise exception 'El carrito está vacío';
  end if;

  if p_payment_method not in ('Yape / Plin QR', 'Demo Yape', 'Contra entrega', 'Tarjeta VISA') then
    raise exception 'Método de pago inválido';
  end if;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_sku := trim(coalesce(v_item->>'sku', ''));
    v_qty := coalesce((v_item->>'qty')::integer, 0);
    if v_sku = '' or v_qty <= 0 then
      raise exception 'Cantidad o SKU inválido en el pedido';
    end if;

    select sku, title, author, price, image, stock
      into v_prod
      from public.products
      where sku = v_sku
      for update;

    if not found then
      raise exception 'Producto no encontrado: %', v_sku;
    end if;

    if v_prod.stock < v_qty then
      raise exception 'Stock insuficiente para el SKU %', v_sku;
    end if;

    update public.products
      set stock = stock - v_qty,
          updated_at = now()
      where sku = v_sku;

    v_calc_subtotal := v_calc_subtotal + (v_prod.price * v_qty);
    v_normalized_items := v_normalized_items || jsonb_build_object(
      'sku', v_prod.sku,
      'title', v_prod.title,
      'author', v_prod.author,
      'price', v_prod.price,
      'qty', v_qty,
      'image', v_prod.image
    );
  end loop;

  v_calc_subtotal := round(v_calc_subtotal, 2);

  if p_delivery_mode = 'retiro' or v_calc_subtotal >= 150 then
    v_calc_shipping := 0;
  elsif lower(coalesce(p_department, '')) like '%lima%' or lower(coalesce(p_department, '')) like '%callao%' then
    v_calc_shipping := 10;
  else
    v_calc_shipping := 18;
  end if;

  v_coupon := upper(trim(coalesce(p_coupon_code, '')));
  if v_coupon = 'BIENVENIDA' then
    v_calc_discount := least(5, v_calc_subtotal);
  elsif v_coupon = 'LECTURA15' and v_calc_subtotal >= 60 then
    v_calc_discount := least(15, v_calc_subtotal);
  elsif v_coupon = 'MANGA20' then
    v_calc_discount := least(round(v_calc_subtotal * 0.20, 2), 35, v_calc_subtotal);
  elsif v_coupon = 'CALIFORNIA10' then
    v_calc_discount := least(round(v_calc_subtotal * 0.10, 2), v_calc_subtotal);
  else
    v_calc_discount := 0;
  end if;

  v_calc_total := greatest(0, round(v_calc_subtotal + v_calc_shipping - v_calc_discount, 2));

  insert into public.orders (
    id, user_id, customer_name, document_type, document_number, business_name,
    email, phone, department, district, address, items_summary, items,
    subtotal, shipping, discount, total, payment_method, delivery_mode, pickup_store,
    date_label, status
  )
  values (
    p_order_id, v_uid, p_customer_name, p_document_type, p_document_number, p_business_name,
    p_email, p_phone, p_department, p_district, p_address, p_items_summary, v_normalized_items,
    v_calc_subtotal, v_calc_shipping, v_calc_discount, v_calc_total, p_payment_method, p_delivery_mode, p_pickup_store,
    'Hace unos segundos', 'pendiente'
  )
  returning * into v_order;

  return v_order;
end;
$$;

revoke all on function public.place_order_atomic(
  text, text, text, text, text, text, text, text, text, text,
  text, jsonb, numeric, numeric, numeric, numeric, text, text, text, text
) from public;
grant execute on function public.place_order_atomic(
  text, text, text, text, text, text, text, text, text, text,
  text, jsonb, numeric, numeric, numeric, numeric, text, text, text, text
) to authenticated;

create or replace function public.handle_review_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.user_id := (select auth.uid());
  new.rating := least(5, greatest(1, coalesce(new.rating, 5)));
  new.verified_purchase := exists (
    select 1
    from public.orders o
    where o.user_id = new.user_id
      and exists (
        select 1
        from jsonb_array_elements(o.items) it
        where it->>'sku' = new.sku
      )
  );
  return new;
end;
$$;

drop trigger if exists trg_reviews_before_insert on public.reviews;
create trigger trg_reviews_before_insert
  before insert on public.reviews
  for each row execute function public.handle_review_before_insert();

create or replace function public.handle_review_after_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.products
  set rating = round((((rating * reviews) + new.rating) / (reviews + 1))::numeric, 1),
      reviews = reviews + 1,
      updated_at = now()
  where sku = new.sku;
  return new;
end;
$$;

drop trigger if exists trg_reviews_after_insert on public.reviews;
create trigger trg_reviews_after_insert
  after insert on public.reviews
  for each row execute function public.handle_review_after_insert();
