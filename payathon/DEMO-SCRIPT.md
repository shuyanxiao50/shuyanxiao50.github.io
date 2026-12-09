# 90-second demo script

**Before you start:** open `/#vibe`, full screen, browser zoom 100%, close notifications. Have a second tab on `/#vibe-pay` as backup.

---

### 0:00–0:10 — Open with the product, not the slide

> "This is NANYANG/EDIT: an AI-built storefront for a Guangzhou studio selling modern mamianqun, kebaya and Mandarin kurung to Singapore and Malaysia."

### 0:10–0:25 — The problem

> "The site is the easy part. The hard part is getting paid. A Singapore buyer wants PayNow. A Malaysian buyer wants FPX or Touch 'n Go. A cross-border buyer might use Alipay. Six methods, six integrations, six reconciliation headaches."

### 0:25–0:40 — The Vibe Pay answer

> "Vibe Pay gives us one rail. One create-order call, one cashier, one payment status. The buyer sees their local method; the merchant sees one ledger."

### 0:40–1:05 — Run the payment

Click **Run a S$87 demo payment**.

> "This is a real cart: one Mamianqun, size M, Singapore delivery. Vibe Pay cashier shows the order, the amount, and six methods. I'll pick Alipay — or PayNow, GrabPay, FPX, Touch 'n Go."

Click **Pay SGD 87.00**.

> "Payment authorised. We get a payment ID, an order ID, and SGD T+1 settlement."

### 1:05–1:20 — Merchant view

Click **Merchant view**.

> "This is the merchant ledger. Sandbox orders, GMV, AOV, success rate. I can refund an order and the status changes immediately."

Click **Refund** on a paid row.

> "Refund recorded. In live mode this calls the Vibe Pay refund API and writes back the webhook."

### 1:20–1:30 — Close

> "AI built the store. Vibe Pay makes it a business. From prompt to paid order."

---

## Backup clicks

- If the modal is slow: `/#vibe-pay` opens the cashier directly.
- If network is down: the whole site is local; the sandbox still works.
- If a judge asks "is this real money?": "No — this is the sandbox. Live mode needs a merchant ID and create-order endpoint; the UI and ledger are the same."
