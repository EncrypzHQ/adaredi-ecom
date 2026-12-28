# adaredi.com — Bedding & Home Textiles E-Commerce Platform

Full-stack TypeScript e-commerce storefront and store management platform for **[adaredi.com](https://www.adaredi.com)** (Kadawatha, Sri Lanka), built with **Next.js 15 (App Router)**, **React 19**, **Tailwind CSS**, **MySQL / TiDB Cloud (`mysql2`)**, and **Node.js**.

---

## Key Features

### 1. Storefront & Product Catalog
- **Collections & Product Tiers**:
  - **100% Fully Cotton Collection** (`100"` extra-length sheets): Flat Set `Rs. 1,900`–`Rs. 2,900` | 360° Fitted Set `Rs. 2,300`–`Rs. 3,300`.
  - **Twill Cotton Collection** (`90"` length, 26 signature studio designs `#1001`–`#1106` with automatic **`Rs. 100` discount**): Flat Set `Rs. 1,300`–`Rs. 1,950` | 360° Fitted Set `Rs. 1,800`–`Rs. 2,350`.
  - **Botanical & Floral** and **Kids & Nursery** curated collections.
  - **Extra Matching Pillow Cases**: design-matched pillowcase add-ons (`Rs. 220` Twill Cotton / `Rs. 250` 100% Fully Cotton each) selectable directly from product pages and tracked in cart/orders.
- **5 Official Sri Lankan Bed Sizes**: `Single (6×3 ft)`, `Double (6×4 ft)`, `Queen (6×5 ft)`, `King (6×6 ft)`, and `Super King (6×7 ft)` — every bedsheet set includes **1 Bedsheet & 2 Matching Pillow Cases**.
- **Interactive Mattress Size Calculator & Official Size Guide** (`/size-guide` & product detail pages): converts mattress width, length, and thickness (`inches` / `cm` / `ft`) into exact Flat and Fitted sheet recommendations.
- **Catalog Experience**: instant search modal, multi-criteria filtering & sorting (collection, bed size, fabric weave, price range, availability, bestsellers), persistent shopping bag drawer, wishlist, and verified-purchase customer reviews.

### 2. Sri Lanka Checkout, Delivery & Payment Gateways
- **Islandwide Delivery across all 25 Sri Lankan Districts**:
  - **Colombo District**: `Rs. 420`
  - **Islandwide (all other 24 districts)**: `Rs. 500`
- **Integrated Payment Options** (individually toggleable and reorderable from the Admin Portal):
  - **Card Payments (`Payments.lk` / PAYable)**: 3D Secure Visa & Mastercard hosted checkout via `@payments-lk/node` with HMAC-SHA256 signed webhook verification (`/api/payments-lk/checkout`, `/api/payments-lk/webhook`).
  - **PayHere**: server-signed MD5 Hosted Checkout, Instant Payment Notification (IPN) webhook verification, and OAuth 2.0 Retrieval API verification (`/api/payhere/checkout`, `/api/payhere/notify`, `/api/payhere/status`).
  - **Mintpay (3 × 0% Installments)**: Mintpay Merchant Gateway API v2.0 session creation and server-to-server `status-purchase` verification (`/api/mintpay/checkout`, `/api/mintpay/status`).
  - **Koko Pay (3 × 0% Installments)**: 3-installment BNPL checkout schedule.
  - **Direct Bank Transfer (CEFTS / SLIPS)**: Hatton National Bank (Kadawatha Branch) transfer with reference tracking.
  - **Cash on Delivery (COD)**: islandwide courier collection in LKR.
- **BNPL Pricing Rule**: promotional discounts (including the `Rs. 100` Twill Cotton discount and promo codes) are automatically excluded when **Mintpay** or **Koko Pay** is selected, enforced on both client and server.

### 3. Order Tracking, Transactional Emails & Hidden Admin Portal
- **5-Stage Order Tracker** (`/track-order` & `/order-confirmation/[orderNumber]`): lookup by non-enumerable order code (`ADR-YYYYMMDD-XXXXXX`) + checkout email.
- **Transactional Emails (`Resend`)**: HTML + plain-text order placement receipts, payment-verified confirmations, and store-owner order notifications (`src/server/email.ts`).
- **Hidden Store Management Portal** (`/admin`):
  - Returns HTTP `404` to unauthenticated visitors and non-admin accounts (`noindex, nofollow`).
  - Revenue & status KPI analytics, order fulfillment & automatic variant stock restoration on failed/cancelled orders.
  - Full product & variant CRUD with drag-and-drop multi-photo uploads (`/api/admin/uploads`) validated by raster image magic bytes (`JPG`, `PNG`, `WebP`, `GIF`, `AVIF`).
  - Real-time checkout payment method visibility toggles and custom display ordering (`/api/admin/settings/payments`).
  - Promo code management, review moderation, customer inquiry inbox, and newsletter subscriber management.

### 4. Security & Data Persistence
- **Relational MySQL / TiDB Cloud Store** (`src/server/db.ts`): TLS 1.2+ connection pool with automatic reconnect/retry and isolated `adaredi_*` tables (plus automatic file-backed JSON mode when `ADAREDI_DB_PATH` is set for isolated E2E testing).
- **Hardened Application Security**:
  - `PBKDF2-SHA512` (`100,000` iterations + per-user random salt) password hashing with constant-time login verification.
  - `HMAC-SHA256` signed `HttpOnly`, `SameSite=Lax`, `Secure` (over HTTPS) session cookies (`SESSION_SECRET`).
  - Same-origin CSRF validation on all cookie-authenticated mutations, sliding-window IP/account rate limiting, trusted origin allowlisting for payment callbacks, strict webhook amount/currency/merchant verification, bounded Zod schemas, and CSP / HSTS / `X-Frame-Options: DENY` headers (`next.config.ts`).

---

## Tech Stack

- **Framework**: Next.js 15 (App Router) + React 19 + TypeScript 5
- **Styling & Icons**: Tailwind CSS 3 + Lucide React
- **Database**: MySQL / TiDB Cloud Serverless (`mysql2/promise`)
- **Validation**: Zod
- **Payments & Email**: PayHere, Mintpay v2.0, `@payments-lk/node`, Resend REST API

---

## Environment Configuration

Copy `.env.example` to `.env.local` and configure your server credentials (never commit `.env.local`):

```bash
cp .env.example .env.local
```

| Variable | Description |
| --- | --- |
| `NEXT_PUBLIC_APP_URL` | Public canonical storefront origin (e.g. `https://www.adaredi.com`) |
| `SESSION_SECRET` | 32+ byte random secret for signing session cookies (`openssl rand -hex 32`) |
| `DATABASE_URL` | MySQL / TiDB Cloud connection URI (`mysql://user:pass@host:4000/db`) |
| `RESEND_API_KEY` | Resend API key for order & payment confirmation emails |
| `RESEND_FROM_EMAIL` | Verified sender address (e.g. `adaredi.com <orders@adaredi.com>`) |
| `ORDER_NOTIFICATION_EMAIL` | Optional store-owner email to receive new/paid order alerts |
| `PAYHERE_ENV` | `sandbox` or `live` |
| `PAYHERE_MERCHANT_ID` / `PAYHERE_MERCHANT_SECRET` | PayHere Hosted Checkout & IPN signature credentials |
| `PAYHERE_APP_ID` / `PAYHERE_APP_SECRET` | PayHere OAuth 2.0 Payment Retrieval API credentials |
| `MINTPAY_ENV` | `sandbox` or `live` |
| `MINTPAY_MERCHANT_ID` / `MINTPAY_MERCHANT_SECRET` | Mintpay v2.0 Merchant Gateway credentials (`MINTPAY_API_KEY` alias supported) |
| `PAYMENTS_LK_SECRET_KEY` / `PAYMENTS_LK_WEBHOOK_SECRET` | Payments.lk (`sk_test_` / `sk_live_`) & webhook signing secret (`whsec_`) |

---

## Local Development & Verification

```bash
# Install dependencies
npm install

# Start development server at http://localhost:3000
npm run dev

# Run strict TypeScript check, ESLint, production build, and full E2E verification suite
npm run typecheck
npm run lint
npm run build
npm run verify
```

---

## Production Deployment (Ubuntu / DigitalOcean + PM2 + Nginx)

```bash
cd /var/www/adaredi-ecom
git pull origin main
npm ci
NODE_OPTIONS="--max-old-space-size=1536" NEXT_TELEMETRY_DISABLED=1 npm run build
pm2 restart adaredi --update-env
```

---

## Contact

- **Website**: [https://www.adaredi.com](https://www.adaredi.com)
- **Location**: Kadawatha, Sri Lanka
- **WhatsApp**: `078 95 45 620`
- **Email**: `info@adaredi.com`
