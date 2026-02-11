# PresentPro Production Redeploy Runbook

This is the repeatable process to redeploy:
- Backend: EC2 (`api.presentpro.coach`)
- Frontend: Vercel (`presentpro.coach`, `www.presentpro.coach`)

## 0) Prerequisites

- Branch merged/pushed to `main` on GitHub.
- EC2 instance is running and reachable over SSH.
- Required env vars already set:
  - Backend: `/etc/presentpro/backend.env`
  - Frontend (Vercel): Project Settings -> Environment Variables

---

## 1) Backend Redeploy (EC2)

SSH in:

```bash
ssh -i "/Users/harshit/coding/presentpro-prod/presentpro-prod-ec2-ohio-2026.pem" ubuntu@3.138.248.179
```

Pull + build + restart:

```bash
cd ~/presentpro-web
git checkout main
git pull origin main

cd backend
npm ci
npm run build

sudo systemctl daemon-reload
sudo systemctl restart presentpro-backend
```

Verify service and logs:

```bash
sudo systemctl status presentpro-backend --no-pager -l
sudo journalctl -u presentpro-backend -n 120 --no-pager
```

Verify local + public health:

```bash
curl -i http://127.0.0.1:4000/health
curl -i https://api.presentpro.coach/health
```

Expected: `200 OK` and JSON with `"status":"ok"`.

### Update backend env vars on EC2 (when keys/secrets change)

Edit env file:

```bash
sudo nano /etc/presentpro/backend.env
```

In nano:
- Edit/add needed keys (example: `STRIPE_WEBHOOK_SECRET=whsec_...`)
- Save: `Ctrl+O`, press `Enter`
- Exit: `Ctrl+X`

Apply env changes:

```bash
sudo systemctl restart presentpro-backend
sudo systemctl status presentpro-backend --no-pager -l
sudo journalctl -u presentpro-backend -n 120 --no-pager
curl -i https://api.presentpro.coach/health
```

---

## 2) Frontend Redeploy (Vercel)

### Normal path (recommended)

Push to `main`:

```bash
git checkout main
git pull
git push origin main
```

Vercel will auto-deploy production from `main`.

### Manual path

- Vercel -> Project -> Deployments -> select latest -> `Redeploy`.

---

## 3) Required Frontend Env Vars (Vercel)

At minimum:

```env
NEXT_PUBLIC_API_URL=https://api.presentpro.coach
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=...
```

Important: `NEXT_PUBLIC_API_URL` must include `https://`.

If it is `api.presentpro.coach` (without protocol), requests can break (wrong URL construction in browser).

---

## 4) Billing/Webhook Deploy Checklist

If signup/checkout gets stuck on "Setting up your account...":

1. Confirm Stripe webhook endpoint (Test mode while using test keys):
   - `https://api.presentpro.coach/v1/billing/webhook`
2. Subscribe to events:
   - `checkout.session.completed`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `invoice.paid`
   - `invoice.payment_failed`
3. Copy Stripe webhook signing secret into backend env:
   - `STRIPE_WEBHOOK_SECRET=whsec_...`
4. Restart backend service.
5. Resend `checkout.session.completed` from Stripe dashboard.

SQL check in Supabase:

```sql
select stripe_checkout_session_id, email, status, created_user_id, paid_at, consumed_at
from public.billing_signup_intents
order by created_at desc
limit 20;
```

Expected progression:
- `pending_checkout` -> `consumed`

---

## 5) Quick Troubleshooting

### SSH times out

- Usually inbound SSH rule source IP mismatch.
- Update Security Group inbound `SSH 22` source to current IP (or temporarily `0.0.0.0/0` to recover, then lock down).

### API returns `502 Bad Gateway`

Run:

```bash
sudo systemctl status presentpro-backend --no-pager -l
sudo journalctl -u presentpro-backend -n 200 --no-pager
```

Common causes:
- Build not run (`dist` missing)
- Runtime import error
- Missing required env vars

### Checkout/start-signup fails with wrong request URL

If browser shows request path like:
- `/api.presentpro.coach/v1/...`

then `NEXT_PUBLIC_API_URL` is misconfigured. Set it to full URL with protocol:
- `https://api.presentpro.coach`

---

## 6) One-Block Backend Redeploy Command

Use this once SSH is working:

```bash
ssh -i "/Users/harshit/coding/presentpro-prod/presentpro-prod-ec2-ohio-2026.pem" ubuntu@3.138.248.179 << 'EOF'
set -e
cd ~/presentpro-web
git checkout main
git pull origin main
cd backend
npm ci
npm run build
sudo systemctl daemon-reload
sudo systemctl restart presentpro-backend
sudo systemctl status presentpro-backend --no-pager -l
curl -fsS http://127.0.0.1:4000/health
EOF
```
