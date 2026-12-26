-- Standalone PostgreSQL bootstrap. Use only on a new, dedicated database.
-- The owner runs migrations. The Worker login inherits only kp_store_app.
do $$
begin
  if exists (select 1 from pg_catalog.pg_class where relnamespace='public'::regnamespace and relkind in ('r','v','p','m','f'))
     or exists (select 1 from pg_catalog.pg_proc where pronamespace='public'::regnamespace)
     or to_regnamespace('auth') is not null or to_regnamespace('storage') is not null then
    raise exception 'Expected a new, empty standalone store database';
  end if;
end $$;
revoke create on schema public from public;
grant usage on schema public to kp_store_app;

create table public.admin_users (
  id uuid primary key default gen_random_uuid(), email text not null, created_at timestamptz default now()
);
create unique index admin_email on public.admin_users(lower(email));

create table public.beats (
  id uuid primary key default gen_random_uuid(), title text not null, slug text not null unique,
  bpm integer not null, key text not null, genre text not null, mood text, tags text[], description text,
  cover_url text, preview_url text,
  basic_price numeric not null default 0, premium_price numeric not null default 0,
  exclusive_price numeric not null default 0, stems_url text,
  is_published boolean default false, is_exclusive_sold boolean default false,
  created_at timestamptz default now(), play_count integer default 0,
  is_featured boolean default false, duration text, unlimited_price numeric default 120000,
  status text default 'available', locked_at timestamptz, wav_url text
);
create index published_beats on public.beats(created_at desc) where is_published and not is_exclusive_sold;
create table public.guests (
  id uuid primary key default gen_random_uuid(), guest_id text not null unique, email text,
  created_at timestamptz default now(), updated_at timestamptz default now()
);
create table public.favorites (
  id uuid primary key default gen_random_uuid(), guest_id text not null,
  beat_id uuid not null references public.beats(id) on delete cascade,
  created_at timestamptz default now(), unique(guest_id, beat_id)
);
create table public.cart_items (
  id uuid primary key default gen_random_uuid(), guest_id text not null,
  beat_id uuid not null references public.beats(id) on delete cascade,
  license_type text not null check (license_type in ('basic','premium','unlimited','exclusive')),
  created_at timestamptz default now(), unique(guest_id, beat_id)
);

create table public.orders (
  id uuid primary key default gen_random_uuid(), guest_id text not null, email text not null,
  paystack_reference text not null, status text not null default 'pending',
  subtotal numeric not null, discount numeric not null default 0, total numeric not null,
  items jsonb not null, created_at timestamptz default now(), updated_at timestamptz default now(),
  download_tokens jsonb, reminded_at timestamptz
);
create index pending_orders on public.orders(guest_id,email) where status='pending';
create index paid_orders on public.orders(created_at desc) where status='paid';
create table public.purchases (
  id uuid primary key default gen_random_uuid(), beat_id uuid references public.beats(id) on delete restrict,
  customer_email text not null, customer_name text, license_type text not null,
  amount_paid numeric not null, paystack_reference text not null, payment_status text default 'pending',
  download_token text unique, download_expires_at timestamptz,
  created_at timestamptz default now(), artist_name text
);
create index purchases_email on public.purchases(customer_email, created_at desc);
create table public.upgrade_requests (
  id uuid primary key default gen_random_uuid(), beat_id uuid not null references public.beats(id),
  customer_email text not null, current_license_type text not null, price_difference numeric not null,
  status text not null default 'pending', created_at timestamptz default now(), resolved_at timestamptz
);

create function public.increment_play_count(beat_id uuid) returns void
language sql security definer set search_path = '' as $$
  update public.beats set play_count = coalesce(play_count, 0) + 1
  where id = $1 and is_published and not is_exclusive_sold;
$$;
revoke all on function public.increment_play_count(uuid) from public;
grant execute on function public.increment_play_count(uuid) to kp_store_app;
grant select on public.admin_users, public.orders, public.purchases, public.upgrade_requests to kp_store_app;
grant select, insert, update, delete on public.beats, public.favorites, public.cart_items to kp_store_app;
grant insert on public.upgrade_requests to kp_store_app;
grant insert(guest_id,email,paystack_reference,status,subtotal,discount,total,items),
      update(email,items,subtotal,discount,total,reminded_at) on public.orders to kp_store_app;
