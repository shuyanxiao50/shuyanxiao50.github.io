# Alipay / Vibe Pay server adapter

This folder is the **server-side** half of the Vibe Pay integration. The static
site is a sandbox; this server is the production-shaped path that can actually
create an Alipay payment, verify a signed notify, and refund.

> The official Alipay AI Pay guidance says: do not invent a "Vibe Pay" endpoint
> or put private keys in the browser; map the product to the actual signed
> product in the Alipay console, sign on the server, and trust signed notify /
> query results. This adapter follows that rule.

## What is implemented

- `POST /api/vibe-pay/create` — server-side price calculation, order creation,
  signed `alipay.trade.page.pay` parameters (the official AI web app payment
  interface for both desktop and H5).
- `POST /api/vibe-pay/notify` — RSA2 signature verification, app/seller/amount
  checks, idempotent paid update.
- `GET /api/vibe-pay/return` — browser return; verifies the return signature
  when present and redirects to the store result view.
- `GET /api/vibe-pay/order/:id` — order status for the front end.
- `GET /api/vibe-pay/query/:id` — signed `alipay.trade.query`.
- `POST /api/vibe-pay/refund` — signed `alipay.trade.refund`, idempotent.
- `GET /api/vibe-pay/refund-query/:id` — signed
  `alipay.trade.fastpay.refund.query`.
- `POST /api/vibe-pay/close` — signed `alipay.trade.close` for unpaid orders.
- `GET /api/vibe-pay/config` — `demo` / `live`, sandbox flag, currency.

No npm dependencies. Node 18+.

## Demo mode (no credentials)

```bash
cd server
cp .env.example .env
# DEMO_MODE=true is the default
node server.js
# open http://localhost:8787
```

`/api/vibe-pay/create` returns `mode: "demo"` and does not call Alipay.

## Official sandbox config

If the Alipay AI Pay sandbox flow has written `.alipay-sandbox.json` at the
project root (the official `sandbox ensure` output), the server reads it
automatically:

- `appIds[0].appId`
- `appIds[0].appPrivatePkcsKey` (or `appPrivateKey`)
- `alipayPublicKey`
- `sandboxAccounts.partner.userId`
- sandbox gateway `https://openapi-sandbox.dl.alipaydev.com/gateway.do`

The file is ignored by Git. Do not copy its keys into `index.html` or logs.

## Live mode (real Alipay)

1. Create an Alipay Open Platform application, complete the entity verification,
   and sign the product that matches your business (AI web/app payment, or
   `alipay.trade.page.pay`). Do this in the Alipay console; this repo cannot
   sign a contract for you.
2. Generate an RSA2 (2048-bit) key pair. Upload the application public key in
   the console; keep the private key on the server.
3. Copy the Alipay public key from the console.
4. Set the environment:

```bash
DEMO_MODE=false
ALIPAY_APP_ID=2021...
ALIPAY_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----"
ALIPAY_PUBLIC_KEY="-----BEGIN PUBLIC KEY-----\n...\n-----END PUBLIC KEY-----"
ALIPAY_SELLER_ID=2088...
ALIPAY_GATEWAY=https://openapi.alipay.com/gateway.do
ALIPAY_NOTIFY_URL=https://your-domain.example/api/vibe-pay/notify
ALIPAY_RETURN_URL=https://your-domain.example/api/vibe-pay/return
ALIPAY_FX_SGD_CNY=5.30
ALLOWED_ORIGIN=https://your-domain.example
```

5. Deploy to a Node host with a public HTTPS domain (Render, Railway, Fly.io,
   a VPS, or a serverless Node runtime). GitHub Pages alone cannot run this
   server.
6. Point the storefront's `CONFIG.vibe.endpoint` at
   `https://your-domain.example/api/vibe-pay/create` and set
   `CONFIG.vibe.mode = "live"`.
7. Test with Alipay sandbox first: create, pay, notify, query, refund, duplicate
   notify, wrong amount, bad signature.

## Security rules

- **Never** put `ALIPAY_PRIVATE_KEY` in `index.html`, `store.js`, a public repo,
  or a browser network request.
- **Never** trust a cart amount from the browser. The server re-prices from
  `CONFIG.catalog`.
- **Never** mark an order paid from the browser return URL. Only signed notify
  or a signed query can mark it paid.
- **Always** verify `app_id`, `seller_id`, `out_trade_no`, `total_amount`, and
  `trade_status`.
- **Always** make notify/refund idempotent; Alipay may send a notify more than
  once.
- Refunds must reference the original order and a unique `out_request_no`.
- Keep `server/data/orders.json` for the demo only. Production should use a
  database with a unique constraint on `out_trade_no`.

## API examples

```bash
# create
curl -s http://localhost:8787/api/vibe-pay/create \
  -H 'Content-Type: application/json' \
  -d '{"items":[{"id":"mamian","size":"M","qty":1}],"market":"sg","channel":"wap"}'

# status
curl -s http://localhost:8787/api/vibe-pay/order/VP-...

# refund (demo)
curl -s http://localhost:8787/api/vibe-pay/refund \
  -H 'Content-Type: application/json' \
  -d '{"orderId":"VP-..."}'
```

## Why `alipay.trade.page.pay`

The official AI web app payment integration guide names
`alipay.trade.page.pay` as the single default order interface for desktop, mobile
web and H5. The product code must be `FAST_INSTANT_TRADE_PAY`. The browser must
render the returned payment form; the synchronous return page is not proof of
payment. Only a verified notify or a signed query is.

If the event gives you a Vibe Pay-specific create-order API, replace only
`alipayParams()` / `handleCreate()` with that endpoint; the order, notify,
refund, and UI layers stay the same. Do not guess a Vibe Pay endpoint from a
blog post.

Official references:

- <https://aipay.alipay.com/docs/vibe-pay/ai-web-app-payment-qianyi/ai-web-app-payment-integration-guide.md>
- <https://aipay.alipay.com/docs/vibe-pay/ai-web-app-payment-qianyi/api-list/alipay-trade-page-pay.md>

## What still needs a human

- Signed Alipay product and merchant entity.
- Real `app_id`, keys, seller ID, gateway, and public HTTPS callbacks.
- Tax/refund/consumer-law review for Singapore and Malaysia.
- A database and monitoring for production.
