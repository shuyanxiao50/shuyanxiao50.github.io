# payathon-vibe

Payathon 2026 · Vibe Pay track submission for **NANYANG/EDIT × Vibe Pay**.

**Live demo**: https://shuyanxiao50.github.io/payathon/  
**Vibe Pay page**: https://shuyanxiao50.github.io/payathon/#vibe  
**Direct cashier**: https://shuyanxiao50.github.io/payathon/#vibe-pay  
**66s demo video**: https://shuyanxiao50.github.io/payathon/demo.mp4

## Run

Double-click `index.html`, or serve the folder with any static server.

```bash
# optional, for local preview
python -m http.server 8080
# open http://localhost:8080
```

No build step, no npm dependencies, no external assets.

## Demo links

- `/#vibe` — Vibe Pay track page and merchant ledger
- `/#vibe-pay` — direct Vibe Pay cashier (one Mamianqun in the bag)
- `/#shop` — storefront
- `/#policies` — service & policies

## Files

```text
index.html             app shell + catalogue + config
assets/store.css       design system + Vibe Pay styles
assets/store.js        routing, cart, currency, Vibe Pay flow, ledger
assets/*.jpg           local product images
favicon.svg
SUBMISSION.md          project description and demo script
```

## Alipay / Vibe Pay server

`server/` contains a zero-dependency Node 18+ adapter for real Alipay payments:
server-side pricing, RSA2 signing, `alipay.trade.page.pay` (official AI web
app payment interface for desktop + H5), signed `notify`, `trade.query`,
`trade.refund`, refund query, and close. See `server/README.md`.

```bash
cd server
cp .env.example .env
node server.js
# http://localhost:8787
```

`DEMO_MODE=true` is the default; the static demo never calls it. To go live,
provide the Alipay app ID, RSA2 keys, seller ID, public HTTPS callback URLs,
and set `DEMO_MODE=false`. Keys must stay on the server.

## Scope

- The public static demo is a **sandbox**: no money moves, no card data is collected, no order is sent to a merchant.
- The three initial ledger rows are sample rows, labelled `sandbox sample`.
- Real Alipay payments require the `server/` adapter plus merchant credentials and a public HTTPS host.
- GitHub Pages alone cannot run the server; deploy `server/` to a Node host and point the front end at it.

## Quick test

1. Open `/#vibe`.
2. Click **Run a S$87 demo payment**.
3. Pick a method, click **Pay SGD 87.00**.
4. See the payment receipt and payment ID.
5. Click **Merchant view** and **Refund**.

## Browser support

Modern Chrome, Edge, Safari, Firefox. Tested at 390×844 and 1440×1000.
