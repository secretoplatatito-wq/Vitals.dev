-- vital.dev Security Hardening Migration (002)
-- Defense-in-depth: pinned search_path, audit logs, download integrity logs, MFA flag,
-- encrypted delivery metadata, and explicit RLS write-denial guards.

-- Pin search_path on security definer helper to prevent search_path hijacking
create or replace function public.is_admin(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles where user_id = uid and role = 'admin'
  );
$$;

-- Add encryption metadata + SHA-256 integrity hash to private delivery records
alter table public.private_product_delivery
  add column if not exists encryption_key_id text,
  add column if not exists file_sha256 text,
  add column if not exists download_ttl_seconds integer not null default 900 check (download_ttl_seconds between 60 and 86400);

-- Track optional MFA enrollment status per role record (TOTP secret stays encrypted server-side / in Supabase Vault)
alter table public.user_roles
  add column if not exists mfa_enabled boolean not null default false;

-- Immutable security audit trail (admin-read only; inserts performed strictly by service_role)
create table if not exists public.security_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  actor_role text not null default 'system',
  action text not null,
  target_type text not null,
  target_id text,
  outcome text not null check (outcome in ('success', 'denied', 'failure')),
  detail text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_created on public.security_audit_logs(created_at desc);

-- Download authorization log (monitors private product retrieval & abuse)
create table if not exists public.download_logs (
  id uuid primary key default gen_random_uuid(),
  order_id text not null references public.orders(id) on delete cascade,
  customer_id uuid not null references public.profiles(id) on delete cascade,
  product_id text not null references public.products(id) on delete restrict,
  token_jti text not null,
  outcome text not null check (outcome in ('authorized', 'expired', 'denied')),
  created_at timestamptz not null default now()
);

create index if not exists idx_download_logs_order on public.download_logs(order_id, created_at desc);

alter table public.security_audit_logs enable row level security;
alter table public.download_logs enable row level security;

-- Admin-only read access to security and download logs
create policy "Admin read audit logs" on public.security_audit_logs
  for select using (public.is_admin(auth.uid()));

create policy "Admin read download logs" on public.download_logs
  for select using (public.is_admin(auth.uid()));

create policy "Owner read own download logs" on public.download_logs
  for select using (customer_id = auth.uid() or public.is_admin(auth.uid()));

-- Explicit least-privilege write policies preventing self-escalation or tampering from browser anon/auth clients.
-- Service-role Edge Functions bypass RLS safely after server-side validation.
drop policy if exists "Owner update own profile" on public.profiles;
create policy "Owner update own profile" on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

create policy "Deny client role insert" on public.user_roles
  for insert with check (false);
create policy "Deny client role update" on public.user_roles
  for update using (false) with check (false);
create policy "Deny client role delete" on public.user_roles
  for delete using (false);

create policy "Deny client wallet mutation" on public.points_wallets
  for insert with check (false);

create policy "Deny client wallet update" on public.points_wallets
  for update using (false) with check (false);

create policy "Deny client points ledger mutation" on public.points_transactions
  for insert with check (false);

create policy "Deny client orders direct update" on public.orders
  for update using (false) with check (false);

create policy "Deny client deliveries direct insert" on public.deliveries
  for insert with check (false);

create policy "Deny client analytics direct insert" on public.analytics_events
  for insert with check (false);

-- Private Supabase Storage bucket configuration guidance (run once in Dashboard / CLI):
-- insert into storage.buckets (id, name, public) values ('private-products', 'private-products', false) on conflict do nothing;
-- No public SELECT policy is attached; Edge Functions issue short-lived signed download URLs after verifying payment + ownership.
