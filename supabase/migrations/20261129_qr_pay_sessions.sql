-- Live QR payment sessions for Camino B (synced across Vercel / mobile / desktop)
create table if not exists public.qr_pay_sessions (
  session_id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  ref_code text not null,
  wallet text not null check (wallet in ('Yape', 'Plin')),
  amount numeric(10, 2) not null check (amount > 0),
  items_summary text not null,
  customer_name text not null,
  status text not null default 'pending' check (status in ('pending', 'paid', 'expired')),
  operation_code text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '10 minutes'),
  paid_at timestamptz
);

create index if not exists idx_qr_pay_sessions_user_created
  on public.qr_pay_sessions (user_id, created_at desc);

create index if not exists idx_qr_pay_sessions_expires
  on public.qr_pay_sessions (expires_at);

alter table public.qr_pay_sessions enable row level security;

revoke all on table public.qr_pay_sessions from anon, authenticated;

drop policy if exists "Owners can view own qr sessions" on public.qr_pay_sessions;
create policy "Owners can view own qr sessions"
  on public.qr_pay_sessions
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create or replace function public.create_qr_pay_session(
  p_wallet text,
  p_amount numeric,
  p_ref_code text,
  p_items_summary text,
  p_customer_name text
)
returns table (
  session_id text,
  ref_code text,
  wallet text,
  amount numeric,
  items_summary text,
  customer_name text,
  status text,
  operation_code text,
  created_at timestamptz,
  expires_at timestamptz,
  paid_at timestamptz
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid;
  v_session_id text;
  v_wallet text;
  v_row public.qr_pay_sessions;
begin
  v_uid := (select auth.uid());
  if v_uid is null then
    raise exception 'Debes iniciar sesión para generar una orden QR';
  end if;

  if p_amount is null or p_amount <= 0 then
    raise exception 'El monto debe ser mayor a S/ 0.00';
  end if;

  delete from public.qr_pay_sessions
  where created_at < now() - interval '2 hours';

  v_wallet := case when p_wallet = 'Plin' then 'Plin' else 'Yape' end;
  v_session_id := replace(gen_random_uuid()::text, '-', '');

  insert into public.qr_pay_sessions (
    session_id,
    user_id,
    ref_code,
    wallet,
    amount,
    items_summary,
    customer_name,
    status,
    expires_at
  )
  values (
    v_session_id,
    v_uid,
    left(coalesce(nullif(trim(p_ref_code), ''), 'CAL-0000'), 24),
    v_wallet,
    round(p_amount, 2),
    left(coalesce(nullif(trim(p_items_summary), ''), 'Compra en CALIFORNIA Libros & Manga'), 180),
    left(coalesce(nullif(trim(p_customer_name), ''), 'Cliente CALIFORNIA'), 80),
    'pending',
    now() + interval '10 minutes'
  )
  returning * into v_row;

  return query select
    v_row.session_id,
    v_row.ref_code,
    v_row.wallet,
    v_row.amount,
    v_row.items_summary,
    v_row.customer_name,
    v_row.status,
    v_row.operation_code,
    v_row.created_at,
    v_row.expires_at,
    v_row.paid_at;
end;
$$;

create or replace function public.get_qr_pay_session(p_session_id text)
returns table (
  session_id text,
  ref_code text,
  wallet text,
  amount numeric,
  items_summary text,
  customer_name text,
  status text,
  operation_code text,
  created_at timestamptz,
  expires_at timestamptz,
  paid_at timestamptz
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_row public.qr_pay_sessions;
begin
  update public.qr_pay_sessions
  set status = 'expired'
  where public.qr_pay_sessions.session_id = trim(coalesce(p_session_id, ''))
    and public.qr_pay_sessions.status = 'pending'
    and public.qr_pay_sessions.expires_at < now();

  select *
  into v_row
  from public.qr_pay_sessions
  where public.qr_pay_sessions.session_id = trim(coalesce(p_session_id, ''));

  if not found then
    return;
  end if;

  return query select
    v_row.session_id,
    v_row.ref_code,
    v_row.wallet,
    v_row.amount,
    v_row.items_summary,
    v_row.customer_name,
    v_row.status,
    v_row.operation_code,
    v_row.created_at,
    v_row.expires_at,
    v_row.paid_at;
end;
$$;

create or replace function public.confirm_qr_pay_session(
  p_session_id text,
  p_wallet text default null
)
returns table (
  session_id text,
  ref_code text,
  wallet text,
  amount numeric,
  items_summary text,
  customer_name text,
  status text,
  operation_code text,
  created_at timestamptz,
  expires_at timestamptz,
  paid_at timestamptz
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_row public.qr_pay_sessions;
begin
  select *
  into v_row
  from public.qr_pay_sessions
  where public.qr_pay_sessions.session_id = trim(coalesce(p_session_id, ''))
  for update;

  if not found then
    raise exception 'Sesión de pago QR no encontrada o expirada.';
  end if;

  if v_row.status = 'pending' and v_row.expires_at < now() then
    update public.qr_pay_sessions
    set status = 'expired'
    where public.qr_pay_sessions.session_id = v_row.session_id;
    raise exception 'Este QR ya expiró. Renuévalo en la tienda.';
  end if;

  if v_row.status = 'expired' then
    raise exception 'Este QR ya expiró. Renuévalo en la tienda.';
  end if;

  if v_row.status <> 'paid' then
    update public.qr_pay_sessions
    set
      wallet = case
        when p_wallet in ('Yape', 'Plin') then p_wallet
        else public.qr_pay_sessions.wallet
      end,
      status = 'paid',
      operation_code = lpad((100000 + floor(random() * 900000))::int::text, 6, '0'),
      paid_at = now()
    where public.qr_pay_sessions.session_id = v_row.session_id
    returning * into v_row;
  end if;

  return query select
    v_row.session_id,
    v_row.ref_code,
    v_row.wallet,
    v_row.amount,
    v_row.items_summary,
    v_row.customer_name,
    v_row.status,
    v_row.operation_code,
    v_row.created_at,
    v_row.expires_at,
    v_row.paid_at;
end;
$$;

revoke all on function public.create_qr_pay_session(text, numeric, text, text, text) from public;
grant execute on function public.create_qr_pay_session(text, numeric, text, text, text) to authenticated;

revoke all on function public.get_qr_pay_session(text) from public;
grant execute on function public.get_qr_pay_session(text) to anon, authenticated;

revoke all on function public.confirm_qr_pay_session(text, text) from public;
grant execute on function public.confirm_qr_pay_session(text, text) to anon, authenticated;
