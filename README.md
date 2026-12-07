# Machilipatnam Trends — production-oriented starter pack

This package contains the original React + Vite storefront plus a separate Express API scaffold, Supabase database schema, and a Razorpay Checkout integration helper. It is a **starter implementation, not a certified or fully production-ready commerce system**. Do not accept live orders until the launch checklist below is completed and tested.

## Architecture
- Storefront: React + Vite (`npm install`, `npm run dev` from this folder)
- API: Express (`server/`)
- Database: Supabase Postgres (`server/sql/schema.sql`)
- Payments: Razorpay Checkout; secrets stay in the API environment only
- Retail and wholesale pricing are recalculated by the server from database rows. Never trust prices or totals sent by the browser.

## 1. Create the accounts
1. **GitHub**: private repository to keep source code and deploy updates.
2. **Supabase**: create a project, open SQL Editor, run `server/sql/schema.sql`. Copy Project URL and service-role key from Project Settings. The service-role key bypasses RLS, so keep it only in the server's private environment variables.
3. **Razorpay**: create a merchant account, complete business/KYC/bank verification, and get TEST API keys first. Add a webhook endpoint after deploying the API: `https://YOUR-API-DOMAIN/api/payments/razorpay-webhook`. Subscribe to `payment.captured` and `payment.failed`, and set the webhook secret in the server environment. Switch to LIVE keys only after end-to-end testing and merchant approval.
4. **Hosting**: choose a host for the static frontend and a Node.js API host. Keep frontend and API origins explicitly configured.
5. **Domain**: buy a domain from a registrar and configure DNS + HTTPS at the hosting provider.

## 2. Configure the API
```bash
cd server
npm install
cp .env.example .env
```
Fill `.env` with your own values. Never commit `.env` or paste secrets into frontend files. For local development set `FRONTEND_ORIGIN=http://localhost:5173`.

Run the API:
```bash
npm run dev
```
Health check: `http://localhost:4242/api/health`.

## 3. Configure the frontend integration helper
Create a frontend `.env.local` in the project root:
```env
VITE_API_BASE_URL=http://localhost:4242
```
Restart Vite after changing environment variables. The helper at `src/checkout-production-example.js` shows the browser flow. It is deliberately not wired into the demo checkout so the existing prototype remains safe to preview. In your React checkout submit handler:
```jsx
import { startSecureCheckout } from './checkout-production-example';

// After validating the customer form, call:
await startSecureCheckout({
  customer: { name: customer.name, phone: customer.phone, email: customer.email, address: customer.address },
  mode,
  cartItems: cart,
  onMessage: setNotice
});
```
Only clear the cart after your backend/order-status page confirms the order is paid. Do not treat the browser callback alone as proof that payment is final.

## 4. Catalogue setup
The schema seeds two inactive demo products. Add real products in Supabase Table Editor with unique SKU, exact retail price, wholesale price, wholesale minimum quantity, stock count, and an image URL from a controlled image bucket. Set `active=true` only after checking the record. Upload your own product photos; do not launch with placeholder artwork or made-up inventory/prices.

## 5. Important production hardening before live launch
- Add an admin-only authenticated product/order dashboard; never expose the service-role key to it or the browser. Use a trusted server-side admin identity and audit admin actions.
- Add atomic stock reservation/decrement and expiry/release for unpaid orders. The current scaffold checks stock but does **not** reserve it atomically; concurrent buyers could oversell.
- Add a reconciliation worker/job that fetches payment status from Razorpay API and reconciles webhook events. Make webhook processing idempotent and persist gateway event IDs to avoid duplicate processing.
- Make order creation idempotent to prevent duplicate orders on retries; add a customer order-status page and a support workflow for “money deducted but status pending”.
- Add delivery fees, taxes/GST treatment, shipping integrations, cancellations, returns/refunds, invoice generation, privacy/terms/refund/shipping policies, contact details, and customer consent as applicable to your business.
- Validate phone/address and protect personal data; define retention/deletion and backups. Keep production secrets in the host's secret manager.
- Add tests for tampered prices, invalid signatures, duplicate webhooks, out-of-stock races, failed/cancelled payments, refunds and wholesale minimum quantities.
- Add monitoring, error alerts, database backups, rate limits, dependency updates and a restore drill.
- Confirm current Razorpay merchant terms, GST/accounting requirements and legal obligations for your business with the provider/accountant before launch.

## 6. Retail + wholesale rules to decide
- Does wholesale require login/approval, or can every visitor see wholesale prices?
- Minimum quantity per SKU or minimum basket value?
- Are wholesale rates visible before approval?
- Are shipping and taxes included in displayed prices?
- Can one order mix retail and wholesale products? This scaffold applies one mode to the entire cart.

## Cost planning (indicative; check current terms before signing up)
- Domain: commonly a yearly cost; price varies by extension and registrar.
- GitHub: private repositories can start free.
- Supabase: free tier is useful for development/testing; free projects may pause after inactivity and have limits. A production shop should budget for a paid database/backup tier when reliability matters.
- Hosting: free static hosting may be available, but some free tiers restrict commercial use. Vercel currently lists Hobby as free but says it is for personal, non-commercial use; use a commercial-eligible plan/provider for the live shop.
- Razorpay: standard published pricing currently describes no setup/AMC for standard gateway use and a transaction/platform fee (published headline is 2% + GST; offers and payment-method treatment can vary). Confirm your account's actual rate in the merchant dashboard/contract. Never collect UPI PINs, card numbers or OTPs yourself.
- Other likely costs: product photography, packaging, shipping, SMS/email notifications, GST/accounting advice and optional developer help.

## Run the original visual prototype
From the root folder:
```bash
npm install
npm run dev
```
The storefront's original checkout still clearly says demo-only until you wire the helper and complete the hardening steps. The API code is a scaffold for review and testing, not a substitute for security review or live payment reconciliation.
