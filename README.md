# vital.dev

Independent digital marketplace and curated creator resource hub built and maintained by **Yuan**.

Offer wallpapers, widgets, phone ideas, prompts, skills, cooking resources, coding guides, defensive security checklists, templates, and downloadable digital essentials with transparent PHP pricing, a half-point rewards ledger, private server-side delivery, Telegram administrator notifications, and real analytics.

Target repository: `https://github.com/secretoplatatito-wq/vital-dev`
GitHub Pages URL: `https://secretoplatatito-wq.github.io/vital-dev/`

## Key Architecture

- **Frontend (`src/`)**: React 19 + TypeScript + Vite + Tailwind CSS v4 with hash-based SPA routing (GitHub Pages compatible), dynamic `IntersectionObserver` category themes, beta announcement gate, server-verified CAPTCHA gate, and real CC0 UI sound effects from [wyzowl/sfx-kit](https://github.com/wyzowl/sfx-kit/tree/main/sounds).
- **Local Full-Stack Backend (`server.ts`, `server/store.ts`)**: Express server with salted `scrypt` password hashing, `HttpOnly` session cookies + CSRF checks, private delivery separation, atomic integer half-point ledger, idempotent order creation, HMAC-SHA256 payment webhook endpoint, rate limiting, and Telegram webhook/alerts.
- **Supabase Deployment Blueprint (`supabase/`)**: PostgreSQL migration covering all 17 tables (`profiles`, `user_roles`, `categories`, `products`, `product_previews`, `private_product_delivery`, `orders`, `payments`, `deliveries`, `points_wallets`, `points_transactions`, `support_requests`, `product_requests`, `blog_posts`, `visitor_sessions`, `analytics_events`, `website_settings`) with strict Row Level Security (RLS).
- **Unit Tests (`src/shared/marketplace.test.ts`)**: Deterministic `node:test` coverage for points economy math, order state guards, JSON product import validation, URL safety, search/filtering, and beta gating.

## Exact Business Rules

- **Points Economy** (stored internally in integer half-points to prevent floating-point drift):
  - Every `PHP 1.00` spent via a confirmed **GCash** or **ShopeePay** order earns **0.5 points** (`1 half-point`).
  - Examples: `PHP 10 = 5 pts`, `PHP 20 = 10 pts`, `PHP 50 = 25 pts`, `PHP 100 = 50 pts`, `PHP 200 = 100 pts`.
  - Points-funded purchases earn **0** additional points.
  - Failed, canceled, or unconfirmed payments earn **0** points.
  - Refunds reverse awarded points inside the ledger.
- **Zero Fake Data**: Analytics counters (verified visits, confirmed purchases, CAPTCHA failures, delivery failures, reloads, revenue, points distributed) start at `0` and record only real server-verified events.
- **Private Delivery Security**: Delivery URLs never appear in public `/api/products` responses. They are returned strictly after verifying payment and order ownership. Note that ordinary Google Drive sharing links can be forwarded once revealed.

## Local Development

```bash
npm install
cp .env.example .env
npm run dev
```

Visit `http://localhost:3000`.

### First-Run Administrator Setup

When `ADMIN_EMAIL` and `ADMIN_PASSCODE` are unset on the server and no admin exists yet, navigate to **Account -> Admin Setup** to claim the owner account once. The password is hashed with salted `scrypt` and the setup form permanently locks afterward.

For production hosting, set `ADMIN_EMAIL` and `ADMIN_PASSCODE` (or assign `role = 'admin'` in Supabase `public.user_roles`) via environment secrets.

## Verification

```bash
npm run lint
npm test
npm run build
```

## External Credentials (Optional / Production)

Configure these strictly in server-side environment secrets (never prefix private keys with `VITE_`):

- **Cloudflare Turnstile**: `VITE_TURNSTILE_SITE_KEY` (public) + `TURNSTILE_SECRET_KEY` (server). When blank, the backend uses a signed, single-use server-side challenge.
- **Payments (GCash / ShopeePay)**: `PAYMENT_PROVIDER_SECRET` + `PAYMENT_WEBHOOK_SECRET` (HMAC-SHA256 webhook verification at `POST /api/payments/webhook`). When blank, checkout runs in clearly labeled **Sandbox / Manual-Verification Mode**.
- **Telegram Admin Bot**: `TELEGRAM_BOT_TOKEN` + `TELEGRAM_ADMIN_CHAT_ID`. Webhook supports `/stats` strictly for the authorized admin chat ID. When blank, alerts are logged locally inside Admin -> Telegram Settings as `awaiting_credentials`.

## GitHub Pages Deployment

1. Push this repository to `https://github.com/secretoplatatito-wq/vital-dev`.
2. In GitHub: **Settings -> Pages -> Source -> GitHub Actions**.
3. The included `.github/workflows/deploy.yml` runs TypeScript checks, unit tests, builds with `VITE_BASE_PATH=/vital-dev/`, and deploys `./dist`.
4. Note: GitHub Pages serves the public frontend only. Connect Supabase Auth/DB/Edge Functions (or run `server.ts` on Node hosting) for private backend verification, payments, and Telegram notifications.

## Credits

- Creator: **Yuan** (`@yuani.nani` TikTok · `@idk._9090909` Instagram · `secretoplatatito-wq` GitHub)
- Sound effects: [SFX Kit by Wyzowl](https://github.com/wyzowl/sfx-kit) (CC0 1.0 Public Domain)
