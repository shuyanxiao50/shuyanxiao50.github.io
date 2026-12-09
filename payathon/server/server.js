'use strict';

/**
 * NANYANG/EDIT × Vibe Pay — minimal production-shaped Alipay adapter.
 *
 * Why this file exists:
 * - Alipay private keys must never live in the browser.
 * - Prices must be recalculated on the server, never trusted from the cart.
 * - Payment success must come from a signed Alipay notify (or a signed query),
 *   not from a browser redirect.
 *
 * This server has zero npm dependencies. It serves the static store and exposes
 * the /api/vibe-pay/* endpoints. DEMO_MODE=true keeps the existing sandbox flow;
 * set DEMO_MODE=false and provide Alipay credentials to use the real gateway.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(__dirname, 'data');
const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');
fs.mkdirSync(DATA_DIR, { recursive: true });

function loadEnvFile() {
  const file = path.join(__dirname, '.env');
  if (!fs.existsSync(file)) return;
  for (const raw of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const i = line.indexOf('=');
    if (i < 0) continue;
    const key = line.slice(0, i).trim();
    const val = line.slice(i + 1).trim().replace(/^["']|["']$/g, '');
    if (!(key in process.env)) process.env[key] = val;
  }
}
loadEnvFile();

function keyCandidates(raw, kind) {
  if (!raw) return [];
  const key = String(raw).trim().replace(/^["']|["']$/g, '').replace(/\\n/g, '\n');
  if (key.includes('BEGIN')) return [key];
  const body = key.replace(/\s+/g, '').match(/.{1,64}/g) || [];
  const labels = kind === 'private' ? ['PRIVATE KEY', 'RSA PRIVATE KEY'] : ['PUBLIC KEY', 'RSA PUBLIC KEY'];
  return labels.map(label => `-----BEGIN ${label}-----\n${body.join('\n')}\n-----END ${label}-----`);
}

function loadSandboxConfig() {
  const file = process.env.ALIPAY_SANDBOX_CONFIG || path.join(ROOT, '.alipay-sandbox.json');
  if (!fs.existsSync(file)) return null;
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    const app = (raw.appIds && raw.appIds[0]) || {};
    return {
      appId: app.appId || '',
      privateKey: app.appPrivatePkcsKey || app.appPrivateKey || '',
      alipayPublicKey: raw.alipayPublicKey || '',
      sellerId: (raw.sandboxAccounts && raw.sandboxAccounts.partner && raw.sandboxAccounts.partner.userId) || '',
      gateway: 'https://openapi-sandbox.dl.alipaydev.com/gateway.do'
    };
  } catch (err) {
    console.warn('[vibe-pay] .alipay-sandbox.json could not be read:', err.message);
    return null;
  }
}
const SANDBOX = loadSandboxConfig();

const CONFIG = {
  port: Number(process.env.PORT || 8787),
  demo: process.env.DEMO_MODE !== undefined ? String(process.env.DEMO_MODE) !== 'false' : !SANDBOX,
  sandbox: Boolean(SANDBOX),
  appId: process.env.ALIPAY_APP_ID || process.env.AIPAY_APP_ID || (SANDBOX && SANDBOX.appId) || '',
  sellerId: process.env.ALIPAY_SELLER_ID || process.env.AIPAY_SELLER_ID || (SANDBOX && SANDBOX.sellerId) || '',
  privateKeys: keyCandidates(process.env.ALIPAY_PRIVATE_KEY || process.env.AIPAY_PRIVATE_PKCS_KEY || process.env.AIPAY_PRIVATE_KEY || (SANDBOX && SANDBOX.privateKey) || '', 'private'),
  alipayPublicKeys: keyCandidates(process.env.ALIPAY_PUBLIC_KEY || process.env.AIPAY_ALIPAY_PUBLIC_KEY || (SANDBOX && SANDBOX.alipayPublicKey) || '', 'public'),
  gateway: process.env.ALIPAY_GATEWAY || process.env.AIPAY_GATEWAY || (SANDBOX && SANDBOX.gateway) || 'https://openapi.alipay.com/gateway.do',
  notifyUrl: process.env.ALIPAY_NOTIFY_URL || '',
  returnUrl: process.env.ALIPAY_RETURN_URL || '',
  fxSgdCny: Number(process.env.ALIPAY_FX_SGD_CNY || 5.3),
  allowedOrigin: process.env.ALLOWED_ORIGIN || '*',
  freeAt: 120,
  shipping: { sg: 8, west: 12, east: 18, other: 30 },
  catalog: {
    mamian: { name: 'Arc Pleat Mamianqun', price: 79, sizes: ['XS', 'S', 'M', 'L', 'XL'] },
    everyday: { name: 'Frame City Shirt', price: 49, sizes: ['XS', 'S', 'M', 'L', 'XL'] },
    kebaya: { name: 'Fern Kebaya Blouse', price: 89, sizes: ['XS', 'S', 'M', 'L', 'XL'] },
    kurung: { name: 'Line Kurung Set', price: 109, sizes: ['XS', 'S', 'M', 'L', 'XL'] }
  }
};

if (!CONFIG.demo && (!CONFIG.appId || !CONFIG.privateKeys.length || !CONFIG.alipayPublicKeys.length)) {
  console.warn('[vibe-pay] DEMO_MODE=false but Alipay credentials are incomplete. Falling back to demo.');
  CONFIG.demo = true;
}

function nowShanghai() {
  const d = new Date(Date.now() + 8 * 3600 * 1000);
  return d.toISOString().slice(0, 19).replace('T', ' ');
}

function newOrderId() {
  const d = new Date();
  const p = n => String(n).padStart(2, '0');
  return `VP-${String(d.getFullYear()).slice(2)}${p(d.getMonth() + 1)}${p(d.getDate())}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function loadOrders() {
  try {
    if (!fs.existsSync(ORDERS_FILE)) return {};
    const parsed = JSON.parse(fs.readFileSync(ORDERS_FILE, 'utf8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}
let orders = loadOrders();

function saveOrders() {
  const tmp = ORDERS_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(orders, null, 2), 'utf8');
  fs.renameSync(tmp, ORDERS_FILE);
}

function canonical(params, dropEmpty) {
  return Object.keys(params)
    .filter(k => k !== 'sign' && k !== 'sign_type' && params[k] !== undefined && params[k] !== null && (!dropEmpty || params[k] !== ''))
    .sort()
    .map(k => `${k}=${params[k]}`)
    .join('&');
}

function signParams(params) {
  if (!CONFIG.privateKeys.length) throw new Error('ALIPAY_PRIVATE_KEY is not configured');
  const content = canonical(params, true);
  let lastError;
  for (const key of CONFIG.privateKeys) {
    try {
      return crypto.createSign('RSA-SHA256').update(content, 'utf8').sign(key, 'base64');
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError || new Error('Unable to sign with the configured private key');
}

function verifyParams(params) {
  if (!CONFIG.alipayPublicKeys.length) return false;
  const copy = { ...params };
  const signature = copy.sign;
  delete copy.sign;
  delete copy.sign_type;
  if (!signature) return false;
  const content = canonical(copy, false);
  for (const key of CONFIG.alipayPublicKeys) {
    try {
      if (crypto.createVerify('RSA-SHA256').update(content, 'utf8').verify(key, signature, 'base64')) return true;
    } catch {
      /* try next key format */
    }
  }
  return false;
}

function alipayParams(method, bizContent, extra = {}) {
  const params = {
    app_id: CONFIG.appId,
    method,
    format: 'JSON',
    charset: 'utf-8',
    sign_type: 'RSA2',
    timestamp: nowShanghai(),
    version: '1.0',
    biz_content: JSON.stringify(bizContent),
    ...extra
  };
  if (CONFIG.notifyUrl && !params.notify_url) params.notify_url = CONFIG.notifyUrl;
  if (CONFIG.returnUrl && !params.return_url) params.return_url = CONFIG.returnUrl;
  params.sign = signParams(params);
  return params;
}

async function alipayCall(method, bizContent, extra = {}) {
  const params = alipayParams(method, bizContent, extra);
  const body = new URLSearchParams(params).toString();
  const res = await fetch(CONFIG.gateway, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8' },
    body
  });
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch { throw new Error('Alipay returned non-JSON: ' + text.slice(0, 200)); }
  return json;
}

function readBody(req, limit = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > limit) {
        reject(new Error('body too large'));
        req.destroy();
      }
    });
    req.on('end', () => resolve(body));
    req.on('error', reject);
  });
}

async function readJson(req) {
  const body = await readBody(req);
  if (!body) return {};
  return JSON.parse(body);
}

function json(res, code, payload) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

function normalizeItems(input) {
  if (!Array.isArray(input) || !input.length) throw new Error('items[] is required');
  if (input.length > 20) throw new Error('too many line items');
  return input.map(item => {
    const product = CONFIG.catalog[item && item.id];
    if (!product) throw new Error('unknown product: ' + (item && item.id));
    const qty = Number(item.qty);
    if (!Number.isInteger(qty) || qty < 1 || qty > 99) throw new Error('invalid qty');
    const size = String(item.size || '');
    if (!product.sizes.includes(size)) throw new Error('invalid size for ' + item.id);
    return { id: item.id, name: product.name, size, qty, unitSgd: product.price };
  });
}

function quote(items, market) {
  const subtotalSgd = items.reduce((sum, item) => sum + item.unitSgd * item.qty, 0);
  const shippingSgd = subtotalSgd >= CONFIG.freeAt ? 0 : (CONFIG.shipping[market] ?? CONFIG.shipping.other);
  const totalSgd = subtotalSgd + shippingSgd;
  const cny = (totalSgd * CONFIG.fxSgdCny).toFixed(2);
  return { subtotalSgd, shippingSgd, totalSgd, cny, currency: 'SGD' };
}

function publicOrder(order) {
  return {
    id: order.id,
    status: order.status,
    createdAt: order.createdAt,
    paidAt: order.paidAt || null,
    market: order.market,
    amount: order.amount,
    method: order.method || null,
    paymentId: order.paymentId || null,
    refundedAt: order.refundedAt || null
  };
}

async function handleCreate(req, res) {
  const body = await readJson(req);
  const items = normalizeItems(body.items);
  const market = ['sg', 'west', 'east', 'other'].includes(body.market) ? body.market : 'sg';
  const priced = quote(items, market);
  const order = {
    id: newOrderId(),
    status: 'created',
    createdAt: new Date().toISOString(),
    market,
    items,
    amount: priced,
    customer: body.customer && typeof body.customer === 'object' ? {
      name: String(body.customer.name || '').slice(0, 120),
      email: String(body.customer.email || '').slice(0, 160),
      country: String(body.customer.country || '').slice(0, 80)
    } : null,
    channel: body.channel === 'page' ? 'page' : 'wap'
  };
  orders[order.id] = order;
  saveOrders();

  if (CONFIG.demo) {
    return json(res, 200, {
      mode: 'demo',
      orderId: order.id,
      amount: { sgd: priced.totalSgd, cny: priced.cny, currency: 'SGD' },
      message: 'DEMO_MODE: no Alipay request was sent.'
    });
  }

  // Official AI web app payment uses alipay.trade.page.pay for both desktop and H5.
  const method = 'alipay.trade.page.pay';
  const biz = {
    out_trade_no: order.id,
    product_code: 'FAST_INSTANT_TRADE_PAY',
    total_amount: priced.cny,
    subject: `NANYANG/EDIT ${order.id}`,
    body: items.map(i => `${i.name} ${i.size} x${i.qty}`).join('; ').slice(0, 120)
  };
  const params = alipayParams(method, biz);
  return json(res, 200, {
    mode: 'live',
    orderId: order.id,
    gateway: CONFIG.gateway,
    params,
    amount: { sgd: priced.totalSgd, cny: priced.cny, currency: 'SGD' }
  });
}

async function handleNotify(req, res) {
  const raw = await readBody(req);
  const params = Object.fromEntries(new URLSearchParams(raw));
  if (!CONFIG.demo && !verifyParams(params)) {
    res.writeHead(400, { 'Content-Type': 'text/plain' });
    return res.end('sign verify failed');
  }
  if (!CONFIG.demo && CONFIG.appId && params.app_id !== CONFIG.appId) {
    res.writeHead(400, { 'Content-Type': 'text/plain' });
    return res.end('app_id mismatch');
  }
  if (!CONFIG.demo && CONFIG.sellerId && params.seller_id !== CONFIG.sellerId) {
    res.writeHead(400, { 'Content-Type': 'text/plain' });
    return res.end('seller_id mismatch');
  }
  const order = orders[params.out_trade_no];
  if (!order) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    return res.end('order not found');
  }
  if (!CONFIG.demo && Number(params.total_amount).toFixed(2) !== Number(order.amount.cny).toFixed(2)) {
    res.writeHead(400, { 'Content-Type': 'text/plain' });
    return res.end('amount mismatch');
  }
  if (['TRADE_SUCCESS', 'TRADE_FINISHED'].includes(params.trade_status)) {
    if (order.status !== 'paid') {
      order.status = 'paid';
      order.paidAt = new Date().toISOString();
      order.tradeNo = params.trade_no || '';
      order.paymentId = params.trade_no || ('ALIPAY-' + crypto.randomBytes(4).toString('hex').toUpperCase());
      saveOrders();
    }
  }
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  return res.end('success');
}

async function handleReturn(req, res, url) {
  const params = Object.fromEntries(url.searchParams);
  if (!CONFIG.demo && params.sign && !verifyParams(params)) {
    res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end('<h1>Payment result</h1><p>Signature could not be verified. Check the order in the merchant view.</p>');
  }
  const orderId = params.out_trade_no || '';
  const target = `/?order=${encodeURIComponent(orderId)}#vibe`;
  res.writeHead(302, { Location: target });
  res.end();
}

async function handleOrder(res, id) {
  const order = orders[id];
  if (!order) return json(res, 404, { error: 'order not found' });
  // If notify is not configured (or delayed), the server must be able to
  // confirm the payment with a signed query. The browser redirect is not proof.
  if (!CONFIG.demo && order.status === 'created') {
    try {
      const result = await alipayCall('alipay.trade.query', { out_trade_no: order.id });
      const payload = result.alipay_trade_query_response || {};
      if (payload.code === '10000' && ['TRADE_SUCCESS', 'TRADE_FINISHED'].includes(payload.trade_status)) {
        order.status = 'paid';
        order.paidAt = new Date().toISOString();
        order.paymentId = payload.trade_no || '';
        saveOrders();
      }
    } catch (err) {
      console.warn('[vibe-pay] query fallback failed:', err.message);
    }
  }
  return json(res, 200, { order: publicOrder(order) });
}

async function handleRefund(req, res) {
  const body = await readJson(req);
  const order = orders[body.orderId];
  if (!order) return json(res, 404, { error: 'order not found' });
  if (order.status === 'refunded') return json(res, 200, { ok: true, status: 'refunded', order: publicOrder(order) });
  if (order.status !== 'paid') return json(res, 409, { error: 'only paid orders can be refunded' });

  if (CONFIG.demo) {
    order.status = 'refunded';
    order.refundedAt = new Date().toISOString();
    saveOrders();
    return json(res, 200, { ok: true, mode: 'demo', order: publicOrder(order) });
  }

  const result = await alipayCall('alipay.trade.refund', {
    out_trade_no: order.id,
    refund_amount: Number(order.amount.cny).toFixed(2),
    out_request_no: 'RF-' + order.id
  });
  const payload = result.alipay_trade_refund_response || {};
  if (payload.code !== '10000') {
    return json(res, 502, { error: 'alipay refund failed', detail: payload });
  }
  order.status = 'refunded';
  order.refundedAt = new Date().toISOString();
  order.refundId = payload.refund_fee || '';
  saveOrders();
  return json(res, 200, { ok: true, mode: 'live', order: publicOrder(order) });
}

async function handleClose(req, res) {
  const body = await readJson(req);
  const order = orders[body.orderId];
  if (!order) return json(res, 404, { error: 'order not found' });
  if (CONFIG.demo) {
    order.status = 'closed';
    saveOrders();
    return json(res, 200, { ok: true, mode: 'demo', order: publicOrder(order) });
  }
  const result = await alipayCall('alipay.trade.close', { out_trade_no: order.id });
  const payload = result.alipay_trade_close_response || {};
  if (payload.code !== '10000') return json(res, 502, { error: 'alipay close failed', detail: payload });
  order.status = 'closed';
  saveOrders();
  return json(res, 200, { ok: true, mode: 'live', order: publicOrder(order) });
}

async function handleRefundQuery(res, id) {
  const order = orders[id];
  if (!order) return json(res, 404, { error: 'order not found' });
  if (CONFIG.demo) return json(res, 200, { mode: 'demo', order: publicOrder(order) });
  const result = await alipayCall('alipay.trade.fastpay.refund.query', {
    out_trade_no: order.id,
    out_request_no: 'RF-' + order.id
  });
  return json(res, 200, { mode: 'live', alipay: result.alipay_trade_fastpay_refund_query_response || result });
}

async function handleQuery(res, id) {
  const order = orders[id];
  if (!order) return json(res, 404, { error: 'order not found' });
  if (CONFIG.demo) return json(res, 200, { mode: 'demo', order: publicOrder(order) });
  const result = await alipayCall('alipay.trade.query', { out_trade_no: order.id });
  const payload = result.alipay_trade_query_response || {};
  if (payload.code === '10000' && ['TRADE_SUCCESS', 'TRADE_FINISHED'].includes(payload.trade_status) && order.status !== 'paid') {
    order.status = 'paid';
    order.paidAt = new Date().toISOString();
    order.paymentId = payload.trade_no || '';
    saveOrders();
  }
  return json(res, 200, { mode: 'live', order: publicOrder(order), alipay: payload });
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.md': 'text/plain; charset=utf-8'
};

function serveStatic(req, res, pathname) {
  let rel = pathname === '/' ? '/index.html' : pathname;
  try { rel = decodeURIComponent(rel); } catch { /* keep */ }
  if (rel.startsWith('/server') || rel.includes('..') || rel.includes('\0')) {
    res.writeHead(403); return res.end('forbidden');
  }
  const file = path.join(ROOT, rel);
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end('forbidden'); }
  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      return res.end('not found');
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
    res.end(data);
  });
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', CONFIG.allowedOrigin);
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }

  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  try {
    if (url.pathname === '/api/vibe-pay/create' && req.method === 'POST') return await handleCreate(req, res);
    if (url.pathname === '/api/vibe-pay/notify' && req.method === 'POST') return await handleNotify(req, res);
    if (url.pathname === '/api/vibe-pay/return' && req.method === 'GET') return await handleReturn(req, res, url);
    if (url.pathname === '/api/vibe-pay/refund' && req.method === 'POST') return await handleRefund(req, res);
    if (url.pathname === '/api/vibe-pay/close' && req.method === 'POST') return await handleClose(req, res);
    if (url.pathname.startsWith('/api/vibe-pay/order/') && req.method === 'GET') return await handleOrder(res, url.pathname.split('/').pop());
    if (url.pathname.startsWith('/api/vibe-pay/query/') && req.method === 'GET') return await handleQuery(res, url.pathname.split('/').pop());
    if (url.pathname.startsWith('/api/vibe-pay/refund-query/') && req.method === 'GET') return await handleRefundQuery(res, url.pathname.split('/').pop());
    if (url.pathname === '/api/vibe-pay/config' && req.method === 'GET') {
      return json(res, 200, { mode: CONFIG.demo ? 'demo' : 'live', sandbox: CONFIG.sandbox, currency: 'SGD', settleCurrency: 'CNY', methods: ['Alipay'] });
    }
    return serveStatic(req, res, url.pathname);
  } catch (err) {
    console.error('[vibe-pay]', err);
    return json(res, 500, { error: err.message || 'internal error' });
  }
});

if (require.main === module) {
  server.listen(CONFIG.port, () => {
    console.log(`[vibe-pay] ${CONFIG.demo ? 'DEMO' : 'LIVE'} server on http://localhost:${CONFIG.port}`);
    if (!CONFIG.demo) console.log('[vibe-pay] Alipay app:', CONFIG.appId, 'gateway:', CONFIG.gateway);
  });
}

module.exports = { server, CONFIG, signParams, verifyParams, quote, normalizeItems, canonical };
