create table public.admin_challenges (
  id text primary key,
  admin_id uuid not null references public.admin_users(id) on delete cascade,
  digest text not null,
  attempts smallint not null default 0,
  expires_at timestamptz not null default now() + interval '10 minutes'
);
create index admin_challenge_expiry on public.admin_challenges(expires_at);
create table public.admin_sessions (
  digest text primary key,
  admin_id uuid not null references public.admin_users(id) on delete cascade,
  expires_at timestamptz not null default now() + interval '365 days'
);
create index admin_session_account on public.admin_sessions(admin_id);
alter table public.admin_challenges enable row level security;
alter table public.admin_sessions enable row level security;
revoke all on public.admin_challenges, public.admin_sessions from public;
grant select, insert, delete on public.admin_challenges, public.admin_sessions to kp_store_app;
grant update(attempts) on public.admin_challenges to kp_store_app;
create policy kp_server on public.admin_challenges to kp_store_app using (true) with check (true);
create policy kp_server on public.admin_sessions to kp_store_app using (true) with check (true);
