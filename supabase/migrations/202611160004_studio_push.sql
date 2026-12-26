-- Additive only. Push work never runs inside a customer's order transaction.
begin;
create table if not exists public.studio_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text unique not null,
  p256dh text not null,
  auth_key text not null,
  daily boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists public.studio_alerts (
  id uuid primary key default gen_random_uuid(),
  event_key text not null unique,
  kind text not null,
  title text not null,
  body text not null,
  order_id text,
  created_at timestamptz not null default now()
);
create table if not exists public.studio_deliveries (
  alert_id uuid references public.studio_alerts(id) on delete cascade,
  device_id uuid references public.studio_devices(id) on delete cascade,
  attempts integer not null default 0,
  retry_at timestamptz not null default now(),
  sent_at timestamptz,
  primary key (alert_id, device_id)
);
create index if not exists studio_pending on public.studio_deliveries(retry_at) where sent_at is null;
create index if not exists studio_recent on public.studio_alerts(created_at desc);
alter table public.studio_devices enable row level security;
alter table public.studio_alerts enable row level security;
alter table public.studio_deliveries enable row level security;
revoke all on public.studio_devices, public.studio_alerts, public.studio_deliveries from public, anon, authenticated;
grant all on public.studio_devices, public.studio_alerts, public.studio_deliveries to service_role;

create or replace function public.studio_fanout() returns trigger
language plpgsql set search_path = '' as $$
begin
  insert into public.studio_deliveries(alert_id, device_id)
  select new.id, d.id from public.studio_devices d where new.kind <> 'daily' or d.daily;
  return new;
end $$;
revoke all on function public.studio_fanout() from public, anon, authenticated;
drop trigger if exists studio_enqueue on public.studio_alerts;
create trigger studio_enqueue after insert on public.studio_alerts
for each row execute function public.studio_fanout();

-- Lease a bounded batch. Recheck membership at delivery, including for retries.
create or replace function public.claim_studio_push()
returns table(alert_id uuid, device_id uuid, endpoint text, p256dh text, auth_key text, title text, body text, order_id text)
language sql security definer set search_path = '' as $$
  with batch as (
    select q.alert_id, q.device_id from public.studio_deliveries q
    join public.studio_devices d on d.id=q.device_id
    join auth.users u on u.id=d.user_id
    join public.studio_alerts a on a.id=q.alert_id
    where q.sent_at is null and q.retry_at <= now() and q.attempts < 5
      and (a.kind <> 'daily' or d.daily)
      and exists(select 1 from public.admin_users m where lower(m.email)=lower(u.email))
    order by q.retry_at limit 20 for update of q skip locked
  ), claimed as (
    update public.studio_deliveries q set attempts=q.attempts+1,
      retry_at=now()+interval '5 minutes'*(q.attempts+1)
    from batch b where q.alert_id=b.alert_id and q.device_id=b.device_id
    returning q.alert_id,q.device_id
  )
  select c.alert_id,c.device_id,d.endpoint,d.p256dh,d.auth_key,a.title,a.body,a.order_id
  from claimed c join public.studio_devices d on d.id=c.device_id
  join public.studio_alerts a on a.id=c.alert_id;
$$;
revoke all on function public.claim_studio_push() from public, anon, authenticated;
grant execute on function public.claim_studio_push() to service_role;

-- Group in Postgres so mobile devices never need the full order history.
create or replace function public.studio_overview()
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'revenue', coalesce(sum(total),0), 'orders', count(*), 'customers', count(distinct lower(email)),
    'published', (select count(*) from public.beats where is_published)
  ) from public.orders
  where status = 'paid' and left(paystack_reference, 5) <> 'TEST_';
$$;
create or replace function public.studio_customers(page_offset integer)
returns table(buyer text, spent numeric, purchases bigint, latest timestamptz)
language sql stable set search_path = '' as $$
  select lower(email), sum(total)::numeric, count(*), max(created_at)::timestamptz
  from public.orders
  where status = 'paid' and left(paystack_reference, 5) <> 'TEST_' and email is not null
  group by lower(email) order by max(created_at) desc, lower(email)
  limit 21 offset greatest(page_offset,0);
$$;
revoke all on function public.studio_overview(), public.studio_customers(integer) from public, anon, authenticated;
grant execute on function public.studio_overview(), public.studio_customers(integer) to service_role;
commit;
