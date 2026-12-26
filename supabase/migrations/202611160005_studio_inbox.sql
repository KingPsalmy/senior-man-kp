-- Apply after 202611160004_studio_push.sql. Only the server accesses this inbox.
begin;
create table if not exists public.studio_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  email text not null check (char_length(email) between 3 and 200),
  message text not null check (char_length(message) between 1 and 5000),
  preview text generated always as (left(message, 140)) stored,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists studio_messages_recent on public.studio_messages(created_at desc, id);
create table if not exists public.studio_replies (
  id uuid primary key,
  message_id uuid not null references public.studio_messages(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 5000),
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index if not exists studio_replies_thread on public.studio_replies(message_id, created_at);
alter table public.studio_messages enable row level security;
alter table public.studio_replies enable row level security;
revoke all on public.studio_messages, public.studio_replies from public, anon, authenticated;
grant select, insert on public.studio_messages, public.studio_replies to service_role;
grant update(read_at) on public.studio_messages to service_role;
grant update(sent_at) on public.studio_replies to service_role;

-- Commit the notification and message together. Keep all visitor data out of push.
create or replace function public.studio_message_alert() returns trigger
language plpgsql set search_path = '' as $$
begin
  insert into public.studio_alerts(id, event_key, kind, title, body)
  values (new.id, 'message:' || new.id, 'message', 'New store message', 'Open Inbox to read and reply');
  return new;
end $$;
revoke all on function public.studio_message_alert() from public, anon, authenticated;
drop trigger if exists studio_notify_message on public.studio_messages;
create trigger studio_notify_message after insert on public.studio_messages
for each row execute function public.studio_message_alert();

-- Keep the original queue and claim function available during rollout.
create or replace function public.claim_studio_notifications()
returns table(alert_id uuid, device_id uuid, endpoint text, p256dh text, auth_key text,
              title text, body text, order_id text, kind text)
language sql set search_path = '' as $$
  select q.*, a.kind from public.claim_studio_push() q
  join public.studio_alerts a on a.id = q.alert_id;
$$;
revoke all on function public.claim_studio_notifications() from public, anon, authenticated;
grant execute on function public.claim_studio_notifications() to service_role;
commit;
