-- vital.dev Initial PostgreSQL Schema + Row Level Security (RLS)
-- Covers all 17 core tables, constraints, indexes, atomic points ledger, and strict access isolation.

create extension if not exists "pgcrypto";

-- 1. profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  display_name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. user_roles
create table if not exists public.user_roles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  role text not null check (role in ('customer', 'admin')) default 'customer',
  assigned_at timestamptz not null default now()
);

create or replace function public.is_admin(uid uuid)
returns boolean language sql stable security definer as $$
  select exists (
    select 1 from public.user_roles where user_id = uid and role = 'admin'
  );
$$;

-- 3. categories
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name text not null,
  description text not null default '',
  icon text not null default 'Sparkles',
  primary_color text not null default '#a78bfa',
  secondary_color text not null default '#6d28d9',
  background_color text not null default '#07030f',
  gradient text,
  decoration text not null default 'waves',
  is_visible boolean not null default true,
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. products (public catalog fields only)
create table if not exists public.products (
  id text primary key,
  name text not null,
  description text not null,
  category_slug text not null references public.categories(slug) on update cascade,
  price_php numeric(12, 2) not null check (price_php > 0),
  icon text,
  status text not null check (status in ('NEW', 'SALE', 'SOLD OUT', 'UPDATED', 'STOCKING')) default 'NEW',
  tags text[] not null default '{}',
  specifications jsonb not null default '[]'::jsonb,
  whats_included text[] not null default '{}',
  instructions text not null default '',
  compatibility text not null default '',
  is_published boolean not null default true,
  is_deleted boolean not null default false,
  purchase_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_products_category on public.products(category_slug);
create index if not exists idx_products_status on public.products(status);

-- 5. product_previews
create table if not exists public.product_previews (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references public.products(id) on delete cascade,
  url text not null,
  caption text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- 6. private_product_delivery (NEVER exposed to public anon/customer SELECT)
create table if not exists public.private_product_delivery (
  product_id text primary key references public.products(id) on delete cascade,
  delivery_type text not null check (delivery_type in ('google_drive', 'uploaded_file', 'external_link')),
  delivery_url text not null,
  storage_path text,
  notes text,
  updated_at timestamptz not null default now()
);

-- 7. orders
create table if not exists public.orders (
  id text primary key,
  customer_id uuid not null references public.profiles(id) on delete restrict,
  product_id text not null references public.products(id) on delete restrict,
  amount_php numeric(12, 2) not null check (amount_php >= 0),
  points_required_half integer not null default 0 check (points_required_half >= 0),
  points_awarded_half integer not null default 0 check (points_awarded_half >= 0),
  payment_method text not null check (payment_method in ('gcash', 'shopeepay', 'points')),
  idempotency_key text not null,
  state text not null check (state in (
    'CREATED', 'PENDING_PAYMENT', 'PAID', 'DELIVERING', 'DELIVERED', 'DELIVERY_FAILED', 'CANCELED', 'REFUNDED'
  )) default 'CREATED',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  paid_at timestamptz,
  unique (customer_id, idempotency_key)
);

-- 8. payments
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id text not null references public.orders(id) on delete cascade,
  provider text not null,
  provider_ref text unique,
  status text not null check (status in ('PENDING', 'CONFIRMED', 'FAILED', 'CANCELED', 'REFUNDED')),
  amount_php numeric(12, 2) not null,
  verified_webhook boolean not null default false,
  raw_metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 9. deliveries
create table if not exists public.deliveries (
  id uuid primary key default gen_random_uuid(),
  order_id text not null unique references public.orders(id) on delete cascade,
  customer_id uuid not null references public.profiles(id) on delete restrict,
  status text not null check (status in ('PENDING', 'DELIVERED', 'FAILED')) default 'PENDING',
  authorized_url text,
  failure_reason text,
  delivered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 10. points_wallets (integer half-points: 1 PHP = 1 half-point = 0.5 pts)
create table if not exists public.points_wallets (
  customer_id uuid primary key references public.profiles(id) on delete cascade,
  balance_half integer not null default 0 check (balance_half >= 0),
  updated_at timestamptz not null default now()
);

-- 11. points_transactions
create table if not exists public.points_transactions (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id) on delete cascade,
  order_id text references public.orders(id) on delete set null,
  type text not null check (type in ('EARN', 'REDEEM', 'REVERSAL')),
  delta_half integer not null,
  balance_after_half integer not null check (balance_after_half >= 0),
  description text not null,
  created_at timestamptz not null default now()
);

-- 12. support_requests
create table if not exists public.support_requests (
  id text primary key,
  order_id text not null references public.orders(id) on delete cascade,
  customer_id uuid not null references public.profiles(id) on delete cascade,
  product_id text not null references public.products(id) on delete restrict,
  issue_description text not null,
  status text not null check (status in ('SUBMITTED', 'RECEIVED', 'UNDER REVIEW', 'RESOLVED')) default 'SUBMITTED',
  admin_note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 13. product_requests
create table if not exists public.product_requests (
  id text primary key,
  customer_id uuid references public.profiles(id) on delete set null,
  requester_name text not null,
  product_name text not null,
  category_slug text not null,
  description text not null,
  reference_link text not null default '',
  additional_info text not null default '',
  status text not null check (status in ('NEW', 'REVIEWING', 'PLANNED', 'PUBLISHED', 'DECLINED')) default 'NEW',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 14. blog_posts
create table if not exists public.blog_posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  category text not null default 'Updates',
  excerpt text not null default '',
  content text not null,
  cover_image text not null default '',
  tags text[] not null default '{}',
  status text not null check (status in ('draft', 'published')) default 'draft',
  author_name text not null default 'Yuan',
  published_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 15. visitor_sessions (only inserted after server-side CAPTCHA pass)
create table if not exists public.visitor_sessions (
  id text primary key,
  verified_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  ua_hash text not null default ''
);

-- 16. analytics_events
create table if not exists public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  event_type text not null check (event_type in (
    'verified_visit', 'captcha_failure', 'confirmed_purchase', 'delivery_failure', 'page_reload', 'refund'
  )),
  session_id text,
  order_id text,
  product_id text,
  amount_php numeric(12, 2) not null default 0,
  points_half integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_analytics_type_created on public.analytics_events(event_type, created_at);

-- 17. website_settings
create table if not exists public.website_settings (
  id integer primary key default 1 check (id = 1),
  beta_enabled boolean not null default true,
  beta_version text not null default '1.0.0-beta',
  beta_status text not null default 'Beta',
  beta_announcement text not null default 'Welcome to vital.dev. This website is currently in beta.',
  beta_reset_nonce text not null default 'initial-v1',
  site_headline text not null default 'Everything essential. One digital space.',
  site_subheadline text not null default '',
  public_contact_enabled boolean not null default false,
  public_contact_label text not null default 'Email',
  public_contact_value text not null default '',
  payment_mode_label text not null default 'sandbox',
  updated_at timestamptz not null default now()
);

-- Enable Row Level Security on every table
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_previews enable row level security;
alter table public.private_product_delivery enable row level security;
alter table public.orders enable row level security;
alter table public.payments enable row level security;
alter table public.deliveries enable row level security;
alter table public.points_wallets enable row level security;
alter table public.points_transactions enable row level security;
alter table public.support_requests enable row level security;
alter table public.product_requests enable row level security;
alter table public.blog_posts enable row level security;
alter table public.visitor_sessions enable row level security;
alter table public.analytics_events enable row level security;
alter table public.website_settings enable row level security;

-- Public read policies (strictly non-sensitive tables)
create policy "Public read visible categories" on public.categories for select using (is_visible or public.is_admin(auth.uid()));
create policy "Public read published products" on public.products for select using ((is_published and not is_deleted) or public.is_admin(auth.uid()));
create policy "Public read previews" on public.product_previews for select using (true);
create policy "Public read published blog" on public.blog_posts for select using (status = 'published' or public.is_admin(auth.uid()));
create policy "Public read settings" on public.website_settings for select using (true);

-- Strict owner isolation policies
create policy "Owner read own profile" on public.profiles for select using (id = auth.uid() or public.is_admin(auth.uid()));
create policy "Owner update own profile" on public.profiles for update using (id = auth.uid());
create policy "Admin read roles" on public.user_roles for select using (user_id = auth.uid() or public.is_admin(auth.uid()));
create policy "Customer read own orders" on public.orders for select using (customer_id = auth.uid() or public.is_admin(auth.uid()));
create policy "Customer read own deliveries" on public.deliveries for select using (customer_id = auth.uid() or public.is_admin(auth.uid()));
create policy "Customer read own wallet" on public.points_wallets for select using (customer_id = auth.uid() or public.is_admin(auth.uid()));
create policy "Customer read own points ledger" on public.points_transactions for select using (customer_id = auth.uid() or public.is_admin(auth.uid()));
create policy "Customer read own support requests" on public.support_requests for select using (customer_id = auth.uid() or public.is_admin(auth.uid()));
create policy "Admin only private delivery" on public.private_product_delivery for all using (public.is_admin(auth.uid()));
create policy "Admin only payments" on public.payments for all using (public.is_admin(auth.uid()));
create policy "Admin only analytics" on public.analytics_events for select using (public.is_admin(auth.uid()));
create policy "Admin manage categories" on public.categories for all using (public.is_admin(auth.uid()));
create policy "Admin manage products" on public.products for all using (public.is_admin(auth.uid()));
create policy "Admin manage blog" on public.blog_posts for all using (public.is_admin(auth.uid()));
create policy "Admin manage settings" on public.website_settings for all using (public.is_admin(auth.uid()));
create policy "Anyone insert product request" on public.product_requests for insert with check (true);
create policy "Admin manage product requests" on public.product_requests for select using (public.is_admin(auth.uid()) or customer_id = auth.uid());
