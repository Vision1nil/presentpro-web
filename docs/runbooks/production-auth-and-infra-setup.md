# Production Auth And Infra Setup Runbook

This runbook is the source of truth for setting up PresentPro auth and billing infrastructure for both local and production environments.

## 1) Required Accounts And Inputs

Prepare these before starting:

- Supabase project (`project-ref`, URL, publishable key, secret/service key)
- Google Cloud project (for Google OAuth)
- Resend account with verified domain (`presentpro.coach`)
- Stripe account (prices + webhook)
- Production frontend domain (example: `https://app.presentpro.coach`)
- Production backend domain (example: `https://api.presentpro.coach`)

## 2) Environment Variables

### Frontend (`frontend/.env.local` for local, platform env for prod)

```env
NEXT_PUBLIC_SUPABASE_PROJECT_REF=<project-ref>
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
NEXT_PUBLIC_SUPABASE_ANON_KEY=<legacy-anon-jwt-if-used>
NEXT_PUBLIC_APP_URL=<frontend-base-url> # local: http://localhost:3000 | prod: https://app.presentpro.coach
NEXT_PUBLIC_API_URL=<backend-base-url> # local: http://localhost:4000
NEXT_PUBLIC_POSTHOG_KEY=<optional>
NEXT_PUBLIC_POSTHOG_HOST=<optional>
```

### Backend (`backend/.env` for local, platform env for prod)

```env
SUPABASE_PROJECT_REF=<project-ref>
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_SECRET_KEY=sb_secret_...
SUPABASE_SERVICE_ROLE_KEY=<legacy-service-role-jwt-if-used>

APP_BASE_URL=<frontend-base-url> # local: http://localhost:3000

STRIPE_SECRET_KEY=sk_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_PRICE_BASE_MONTHLY=price_...
STRIPE_PRICE_BASE_ANNUAL=price_...
STRIPE_PRICE_PREMIUM_MONTHLY=price_...
STRIPE_PRICE_PREMIUM_ANNUAL=price_...
STRIPE_PRICE_LIFETIME=price_...
STRIPE_LIFETIME_MAX_PURCHASES=100
BILLING_SIGNUP_ENCRYPTION_KEY=<32-byte-base64>

GEMINI_API_KEY=<...>
OPENAI_API_KEY=<...>
ASSEMBLY_AI_API_KEY=<...>
```

## 3) Supabase Authentication Setup

Open Supabase Dashboard -> `Authentication`.

### 3.1 URL Configuration

Set:

- **Site URL**:
  - Local: `http://localhost:3000`
  - Prod: your frontend URL (example `https://app.presentpro.coach`)

- **Redirect URLs** (include localhost and 127 variants in local):
  - `/auth/callback`
  - `/auth/confirm`
  - `/reset-password`
  - `/verify-email`
  - `/demo/check-email`

Recommended local entries:

- `http://localhost:3000/auth/callback`
- `http://127.0.0.1:3000/auth/callback`
- `http://localhost:3000/auth/confirm`
- `http://127.0.0.1:3000/auth/confirm`
- `http://localhost:3000/reset-password`
- `http://127.0.0.1:3000/reset-password`
- `http://localhost:3000/verify-email`
- `http://127.0.0.1:3000/verify-email`
- `http://localhost:3000/demo/check-email`
- `http://127.0.0.1:3000/demo/check-email`

### 3.2 Email Delivery (Resend via Supabase SMTP)

Open `Authentication -> Email -> SMTP Settings`.

Enable **Custom SMTP** and set:

- Sender email: `auth@presentpro.coach`
- Sender name: `PresentPro`
- Host: `smtp.resend.com`
- Port: `465` (or `587`)
- Username: `resend`
- Password: your Resend key (`re_...`)
- Minimum interval per user: `1` second (or higher if desired)

Important:

- This app triggers auth emails through Supabase Auth APIs.
- Delivery provider is controlled by Supabase SMTP settings, not by direct app-side Resend calls.

### 3.3 Email Templates

Open `Authentication -> Email -> Templates`.

- Configure both **Confirmation** and **Recovery** templates.
- Keep Supabase template URL variable intact (do not hardcode root URLs).
- Ensure links resolve through configured redirect targets.

### 3.4 Providers -> Google

Open `Authentication -> Sign In / Providers -> Google`.

- Enable Google provider.
- Paste Google OAuth **Client ID** and **Client Secret** from Google Cloud.

## 4) Google Cloud OAuth Client Setup

Open [Google Cloud Console OAuth Clients](https://console.cloud.google.com/auth/clients/).

### 4.1 OAuth Consent Screen

- Configure app name, support email, and authorized domains.
- In production, verify domain and complete publishing requirements as needed.

### 4.2 Create OAuth 2.0 Client (Web Application)

Set **Authorized JavaScript origins**:

- Local:
  - `http://localhost:3000`
  - `http://127.0.0.1:3000`
- Production:
  - your frontend origin (example `https://app.presentpro.coach`)

Set **Authorized redirect URIs**:

- Supabase callback:
  - `https://<project-ref>.supabase.co/auth/v1/callback`

Notes:

- Supabase handles provider exchange, then redirects back to app via `redirect_to` / route handlers.
- Do not set app routes as Google OAuth redirect URIs directly when using Supabase provider flow.

## 5) Stripe Setup

### 5.1 Product Prices

Create and store IDs for:

- base monthly/annual
- premium monthly/annual
- lifetime

Put these in backend env vars used by billing routes.

### 5.2 Webhook

Create webhook endpoint:

- URL: `https://<backend-domain>/v1/billing/webhook`

Enable events:

- `checkout.session.completed`
- `customer.subscription.updated`
- `customer.subscription.deleted`
- `invoice.paid`
- `invoice.payment_failed`

Copy signing secret into `STRIPE_WEBHOOK_SECRET`.

## 6) Supabase Migrations

Run SQL files in `backend/supabase/migrations/` in filename order on the target Supabase project.

## 7) Production Deployment Wiring

### Frontend host

- Set all `NEXT_PUBLIC_*` vars.
- Ensure `NEXT_PUBLIC_API_URL` points to production backend.

### Backend host

- Set auth, billing, and AI keys.
- Set `APP_BASE_URL` to frontend production URL.
- Confirm backend CORS/origin policy includes frontend domain.

## 8) Post-Setup Verification Checklist

Run these manually after deployment:

1. Google login from `/login` succeeds.
2. Google signup from `/start-signup?plan=...` goes straight to Stripe checkout.
3. Email/password demo signup sends confirmation email; unverified users stay gated.
4. Password recovery email link lands in reset flow (not login error).
5. Paid checkout lands on `/verify-email` when required by flow.
6. Resend confirmation actions work on verify screens.
7. Stripe webhook events are received and persisted.

## 9) Common Pitfalls

- Missing `127.0.0.1` redirect URLs in Supabase during local testing.
- Wrong `APP_BASE_URL` causing bad email redirect targets.
- Editing Supabase templates and removing URL variables.
- Assuming `RESEND_API_KEY` alone changes auth email delivery without SMTP setup in Supabase.
- Google OAuth client missing Supabase callback URI.
