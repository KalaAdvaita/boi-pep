import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import {
  db,
  hashPassword,
  hashToken,
  initDatabase,
  logActivity,
  verifyPassword,
} from './server/db.ts';
import {
  getHomepage,
  getLegalPages,
  getPaymentSettings,
  getSettings,
  isProductEligibleForCountry,
  mapOrderRow,
  mapPaymentTxRow,
  mapProductRow,
  sanitizeImageOrDocUrl,
  setSiteContent,
  slugify,
  validateCartItems,
} from './server/helpers.ts';
import {
  createBitcoinPaymentInvoice,
  evaluateBitcoinActivation,
  expireStaleBitcoinInvoices,
  generateQrMatrixPaths,
  getBitcoinEnvStatus,
  getPublicPaymentConfig,
  initiateBitcoinRefund,
  processBitcoinWebhook,
  verifyWebhookSignature,
} from './server/bitcoinPayment.ts';
import {
  authorizeOrderPaymentMethod,
  evaluateCheckoutCapability,
  verifyGatewayPaymentServerSide,
} from './server/paymentGateway.ts';
import type {
  BillingAddress,
  BitcoinNetwork,
  BitcoinProviderType,
  CartItem,
  OrderFulfillmentStatus,
  OrderPaymentStatus,
  PaymentMethod,
  ProductStatus,
  RegulatoryApprovalStatus,
  User,
} from './src/types.ts';

initDatabase();

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const uploadsDir = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

app.set('trust proxy', 1);

// Verified raw-body webhook endpoint for authorized Bitcoin payment providers
app.post(
  '/api/payments/bitcoin/webhook/:provider',
  express.raw({ type: 'application/json', limit: '1mb' }),
  (req, res) => {
    const provider = String(req.params.provider || '').trim().toLowerCase();
    const webhookSecret = process.env.BITCOIN_WEBHOOK_SECRET?.trim() || '';
    const sigHeader = String(
      req.headers['x-btcpay-sig'] ||
        req.headers['x-cc-webhook-signature'] ||
        req.headers['x-opennode-sig'] ||
        req.headers['x-webhook-signature'] ||
        ''
    );

    const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from('');
    if (!webhookSecret || !verifyWebhookSignature(rawBody, sigHeader, webhookSecret)) {
      res.status(401).json({ error: 'Invalid or missing webhook signature.' });
      return;
    }

    try {
      const payload = JSON.parse(rawBody.toString('utf8')) as Record<string, unknown>;
      const eventId = String(payload.eventId || payload.id || '');
      const invoiceId = String(payload.invoiceId || payload.chargeId || '');
      const eventType = String(payload.eventType || payload.type || 'invoice_update');
      const network = (String(payload.network || 'bitcoin_mainnet') as BitcoinNetwork);
      const destinationAddress = payload.destinationAddress
        ? String(payload.destinationAddress)
        : undefined;
      const receivedBtc = String(payload.receivedBtc || '0');
      const confirmations = Number(payload.confirmations || 0);
      const txHash = String(payload.txHash || '');
      const rawStatus = String(payload.status || eventType);

      if (!eventId || !invoiceId) {
        res.status(400).json({ error: 'Missing required webhook event or invoice ID.' });
        return;
      }

      const result = processBitcoinWebhook({
        provider,
        eventId,
        eventType,
        invoiceId,
        network,
        destinationAddress,
        receivedBtc,
        confirmations,
        txHash,
        rawStatus,
      });

      if (!result.ok) {
        res.status(400).json({ error: result.reason });
        return;
      }

      res.json(result);
    } catch {
      res.status(400).json({ error: 'Invalid JSON webhook payload.' });
    }
  }
);

app.use(express.json({ limit: '8mb' }));

// Static uploaded media with safe headers
app.use(
  '/uploads',
  (_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  },
  express.static(uploadsDir)
);

interface AuthedRequest extends Request {
  user?: User;
}

function getBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token || null;
}

function lookupSessionUser(token: string | null): User | null {
  if (!token) return null;
  const tokenHash = hashToken(token);
  const now = new Date().toISOString();
  const row = db
    .prepare(
      `SELECT u.id, u.email, u.full_name, u.phone, u.role, u.created_at
       FROM sessions s
       JOIN users u ON s.user_id = u.id
       WHERE s.token_hash = ? AND s.expires_at > ?`
    )
    .get(tokenHash, now) as Record<string, unknown> | undefined;

  if (!row) return null;
  return {
    id: Number(row.id),
    email: String(row.email),
    fullName: String(row.full_name),
    phone: String(row.phone ?? ''),
    role: String(row.role) as 'customer' | 'admin',
    createdAt: String(row.created_at),
  };
}

function attachUser(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const token = getBearerToken(req);
  const user = lookupSessionUser(token);
  if (user) req.user = user;
  next();
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = getBearerToken(req);
  const user = lookupSessionUser(token);
  if (!user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  req.user = user;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = getBearerToken(req);
  const user = lookupSessionUser(token);
  if (!user) {
    res.status(401).json({ error: 'Administrator authentication required.' });
    return;
  }
  if (user.role !== 'admin') {
    res.status(403).json({ error: 'Administrator privileges required.' });
    return;
  }
  req.user = user;
  next();
}

function issueSession(userId: number): string {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const now = new Date();
  const expires = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  db.prepare(
    'INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)'
  ).run(tokenHash, userId, expires.toISOString(), now.toISOString());
  return rawToken;
}

function getNeedsAdminBootstrap(): boolean {
  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) return false;
  const row = db
    .prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin'")
    .get() as { c: number };
  return row.c === 0;
}

// ---------- SEO ENDPOINTS ----------

app.get('/robots.txt', (req, res) => {
  const baseUrl =
    process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
  res.type('text/plain').send(
    `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nSitemap: ${baseUrl}/sitemap.xml\n`
  );
});

app.get('/sitemap.xml', (req, res) => {
  const baseUrl = (
    process.env.APP_URL || `${req.protocol}://${req.get('host')}`
  ).replace(/\/+$/, '');
  const categories = db
    .prepare('SELECT slug FROM categories ORDER BY sort_order ASC')
    .all() as Array<{ slug: string }>;
  const products = db
    .prepare("SELECT slug, updated_at FROM products WHERE status != 'draft'")
    .all() as Array<{ slug: string; updated_at: string }>;
  const legalPages = Object.values(getLegalPages());

  const urls: string[] = [
    `<url><loc>${baseUrl}/</loc><changefreq>weekly</changefreq><priority>1.0</priority></url>`,
    `<url><loc>${baseUrl}/shop</loc><changefreq>daily</changefreq><priority>0.9</priority></url>`,
    `<url><loc>${baseUrl}/contact</loc><changefreq>monthly</changefreq><priority>0.6</priority></url>`,
  ];

  for (const cat of categories) {
    urls.push(
      `<url><loc>${baseUrl}/shop?category=${encodeURIComponent(cat.slug)}</loc><changefreq>weekly</changefreq><priority>0.8</priority></url>`
    );
  }
  for (const prod of products) {
    urls.push(
      `<url><loc>${baseUrl}/product/${encodeURIComponent(prod.slug)}</loc><lastmod>${prod.updated_at.slice(0, 10)}</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url>`
    );
  }
  for (const page of legalPages) {
    urls.push(
      `<url><loc>${baseUrl}/legal/${encodeURIComponent(page.slug)}</loc><changefreq>monthly</changefreq><priority>0.4</priority></url>`
    );
  }

  res
    .type('application/xml')
    .send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`
    );
});

// ---------- PUBLIC BOOTSTRAP & CATALOG ----------

app.get('/api/bootstrap', attachUser, (req: AuthedRequest, res) => {
  const categories = db
    .prepare(
      `SELECT c.*, (
        SELECT COUNT(*) FROM products p WHERE p.category_id = c.id AND p.status != 'draft'
      ) as product_count
      FROM categories c
      ORDER BY c.sort_order ASC, c.id ASC`
    )
    .all() as Array<Record<string, unknown>>;

  res.json({
    homepage: getHomepage(),
    settings: getSettings(),
    categories: categories.map((c) => ({
      id: Number(c.id),
      name: String(c.name),
      slug: String(c.slug),
      parentId: c.parent_id === null ? null : Number(c.parent_id),
      description: String(c.description ?? ''),
      imageUrl: String(c.image_url ?? ''),
      sortOrder: Number(c.sort_order ?? 0),
      productCount: Number(c.product_count ?? 0),
    })),
    legalPages: Object.values(getLegalPages()).map((lp) => ({
      slug: lp.slug,
      title: lp.title,
      lastUpdated: lp.lastUpdated,
    })),
    user: req.user ?? null,
    needsAdminBootstrap: getNeedsAdminBootstrap(),
  });
});

app.get('/api/categories', (_req, res) => {
  const categories = db
    .prepare(
      `SELECT c.*, (
        SELECT COUNT(*) FROM products p WHERE p.category_id = c.id AND p.status != 'draft'
      ) as product_count
      FROM categories c
      ORDER BY c.sort_order ASC, c.id ASC`
    )
    .all() as Array<Record<string, unknown>>;

  res.json(
    categories.map((c) => ({
      id: Number(c.id),
      name: String(c.name),
      slug: String(c.slug),
      parentId: c.parent_id === null ? null : Number(c.parent_id),
      description: String(c.description ?? ''),
      imageUrl: String(c.image_url ?? ''),
      sortOrder: Number(c.sort_order ?? 0),
      productCount: Number(c.product_count ?? 0),
    }))
  );
});

app.get('/api/products', (req, res) => {
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
  const categorySlug = typeof req.query.category === 'string' ? req.query.category.trim() : '';
  const statusFilter = typeof req.query.status === 'string' ? req.query.status.trim() : '';
  const country = typeof req.query.country === 'string' ? req.query.country.trim().toUpperCase() : '';
  const sort = typeof req.query.sort === 'string' ? req.query.sort.trim() : 'featured';
  const featuredOnly = req.query.featured === 'true';
  const minPrice = req.query.minPrice !== undefined && req.query.minPrice !== '' ? Number(req.query.minPrice) : null;
  const maxPrice = req.query.maxPrice !== undefined && req.query.maxPrice !== '' ? Number(req.query.maxPrice) : null;
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.max(1, Math.min(100, Number(req.query.limit) || 24));

  const rows = db
    .prepare(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug
       FROM products p
       LEFT JOIN categories c ON p.category_id = c.id
       WHERE p.status != 'draft'`
    )
    .all() as Array<Record<string, unknown>>;

  let products = rows.map(mapProductRow);

  if (featuredOnly) {
    products = products.filter((p) => p.featured);
  }
  if (categorySlug) {
    const matchedCat = db
      .prepare('SELECT id FROM categories WHERE slug = ?')
      .get(categorySlug) as { id: number } | undefined;
    if (matchedCat) {
      const childCats = db
        .prepare('SELECT id FROM categories WHERE parent_id = ?')
        .all(matchedCat.id) as Array<{ id: number }>;
      const validIds = new Set([matchedCat.id, ...childCats.map((c) => c.id)]);
      products = products.filter((p) => validIds.has(p.categoryId));
    } else {
      products = [];
    }
  }
  if (statusFilter && statusFilter !== 'all') {
    if (statusFilter === 'available') {
      products = products.filter(
        (p) =>
          p.status === 'approved' &&
          p.inventory > 0 &&
          (!country || isProductEligibleForCountry(p, country).eligible)
      );
    } else {
      products = products.filter((p) => p.status === statusFilter);
    }
  }
  if (search) {
    products = products.filter(
      (p) =>
        p.name.toLowerCase().includes(search) ||
        p.sku.toLowerCase().includes(search) ||
        p.shortDescription.toLowerCase().includes(search) ||
        (p.categoryName ?? '').toLowerCase().includes(search)
    );
  }
  if (minPrice !== null && !Number.isNaN(minPrice)) {
    products = products.filter((p) => p.price !== null && p.price >= minPrice);
  }
  if (maxPrice !== null && !Number.isNaN(maxPrice)) {
    products = products.filter((p) => p.price !== null && p.price <= maxPrice);
  }

  switch (sort) {
    case 'default':
      products.sort((a, b) => a.id - b.id);
      break;
    case 'newest':
      products.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      break;
    case 'price_asc':
      products.sort((a, b) => (a.price ?? 999999) - (b.price ?? 999999));
      break;
    case 'price_desc':
      products.sort((a, b) => (b.price ?? -1) - (a.price ?? -1));
      break;
    case 'alpha':
      products.sort((a, b) => a.name.localeCompare(b.name) || a.id - b.id);
      break;
    case 'featured':
    default:
      products.sort((a, b) => Number(b.featured) - Number(a.featured) || a.id - b.id);
      break;
  }

  const total = products.length;
  const start = (page - 1) * limit;
  const paged = products.slice(start, start + limit);

  res.json({
    items: paged,
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  });
});

app.get('/api/products/:slug', (req, res) => {
  const row = db
    .prepare(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug
       FROM products p
       LEFT JOIN categories c ON p.category_id = c.id
       WHERE p.slug = ? AND p.status != 'draft'`
    )
    .get(req.params.slug) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  const product = mapProductRow(row);
  const relatedRows = db
    .prepare(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug
       FROM products p
       LEFT JOIN categories c ON p.category_id = c.id
       WHERE p.category_id = ? AND p.id != ? AND p.status != 'draft'
       LIMIT 4`
    )
    .all(product.categoryId, product.id) as Array<Record<string, unknown>>;

  res.json({
    product,
    related: relatedRows.map(mapProductRow),
  });
});

app.get('/api/legal/:slug', (req, res) => {
  const pages = getLegalPages();
  const page = pages[req.params.slug];
  if (!page) {
    res.status(404).json({ error: 'Legal document not found.' });
    return;
  }
  res.json(page);
});

app.post('/api/newsletter', (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const consent = Boolean(req.body?.consent);

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (!consent) {
    res.status(400).json({ error: 'Please confirm your consent to subscribe.' });
    return;
  }

  db.prepare(
    'INSERT INTO newsletter_subscribers (email, consent_given, created_at) VALUES (?, 1, ?) ON CONFLICT(email) DO NOTHING'
  ).run(email, new Date().toISOString());

  res.status(201).json({
    ok: true,
    message: 'Thank you for subscribing to BIO-PEP updates.',
  });
});

app.post('/api/contact', (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim() : 'General Inquiry';
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';

  if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || message.length < 10) {
    res.status(400).json({
      error: 'Please provide your name, a valid email address, and a message (minimum 10 characters).',
    });
    return;
  }

  db.prepare(
    'INSERT INTO contact_messages (name, email, subject, message, status, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(name.slice(0, 120), email.slice(0, 160), subject.slice(0, 160), message.slice(0, 4000), 'new', new Date().toISOString());

  res.status(201).json({
    ok: true,
    message: 'Your inquiry has been received by the BIO-PEP team.',
  });
});

// ---------- CART & ORDER CHECKOUT ----------

function sanitizeCartId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const clean = raw.trim();
  return /^[A-Za-z0-9_-]{8,80}$/.test(clean) ? clean : '';
}

function normalizeCartItems(rawItems: unknown): CartItem[] {
  if (!Array.isArray(rawItems)) return [];
  const merged = new Map<string, CartItem>();
  for (const raw of rawItems as Array<Record<string, unknown>>) {
    const pid = Number(raw?.productId);
    const qty = Number(raw?.quantity);
    if (!Number.isInteger(pid) || pid <= 0 || !Number.isInteger(qty) || qty < 1) {
      continue;
    }
    const vid =
      typeof raw?.variantId === 'string' && raw.variantId.trim()
        ? raw.variantId.trim().slice(0, 80)
        : undefined;
    const key = `${pid}:${vid ?? ''}`;
    const existing = merged.get(key);
    if (existing) {
      existing.quantity = Math.min(99, existing.quantity + Math.min(99, qty));
    } else {
      merged.set(key, {
        productId: pid,
        variantId: vid,
        quantity: Math.min(99, qty),
      });
    }
  }
  return Array.from(merged.values());
}

app.get('/api/cart', attachUser, (req: AuthedRequest, res) => {
  const cartId =
    sanitizeCartId(req.query.cartId) || sanitizeCartId(req.headers['x-cart-id']);

  let row: Record<string, unknown> | undefined;
  if (cartId) {
    row = db
      .prepare('SELECT * FROM carts WHERE cart_id = ?')
      .get(cartId) as Record<string, unknown> | undefined;
  }
  if (!row && req.user?.id) {
    row = db
      .prepare('SELECT * FROM carts WHERE user_id = ? ORDER BY updated_at DESC LIMIT 1')
      .get(req.user.id) as Record<string, unknown> | undefined;
  }

  let items: CartItem[] = [];
  let country =
    typeof req.query.country === 'string' && /^[A-Za-z]{2}$/.test(req.query.country.trim())
      ? req.query.country.trim().toUpperCase()
      : 'US';

  if (row) {
    try {
      items = normalizeCartItems(JSON.parse(String(row.items_json || '[]')));
    } catch {
      items = [];
    }
    if (typeof row.country === 'string' && /^[A-Za-z]{2}$/.test(row.country)) {
      country = row.country.toUpperCase();
    }
  }

  res.json({
    cartId: row ? String(row.cart_id) : cartId,
    items,
    country,
    validation: validateCartItems(items, country),
  });
});

app.put('/api/cart', attachUser, (req: AuthedRequest, res) => {
  const incomingId =
    sanitizeCartId(req.body?.cartId) || sanitizeCartId(req.headers['x-cart-id']);
  const cartId = incomingId || `cart-${crypto.randomUUID()}`;
  const items = normalizeCartItems(req.body?.items);
  const rawCountry = typeof req.body?.country === 'string' ? req.body.country.trim().toUpperCase() : 'US';
  const country = /^[A-Z]{2}$/.test(rawCountry) ? rawCountry : 'US';
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO carts (cart_id, user_id, items_json, country, updated_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(cart_id) DO UPDATE SET
       user_id = COALESCE(excluded.user_id, carts.user_id),
       items_json = excluded.items_json,
       country = excluded.country,
       updated_at = excluded.updated_at`
  ).run(cartId, req.user?.id ?? null, JSON.stringify(items), country, now);

  res.json({
    cartId,
    items,
    country,
    validation: validateCartItems(items, country),
  });
});

app.post('/api/cart/validate', (req, res) => {
  const items = Array.isArray(req.body?.items) ? (req.body.items as CartItem[]) : [];
  const country = typeof req.body?.country === 'string' ? req.body.country : 'US';
  res.json(validateCartItems(items, country));
});

// ---------- PAYMENTS CONFIG & BITCOIN INVOICE STATUS ----------

app.get('/api/payments/config', (req, res) => {
  const country = typeof req.query.country === 'string' ? req.query.country : undefined;
  const capability = evaluateCheckoutCapability(country);
  res.json({
    ...getPublicPaymentConfig(country),
    checkoutEnabled: capability.checkoutEnabled,
    disabledReason: capability.disabledReason,
  });
});

// Strictly server-side payment verification endpoint (rejects unverified proofs / screenshots)
app.post('/api/payments/verify', (req, res) => {
  const orderId = typeof req.body?.orderId === 'string' ? req.body.orderId.trim() : '';
  const gatewayReference =
    typeof req.body?.gatewayReference === 'string' ? req.body.gatewayReference.trim() : '';
  const signature = typeof req.body?.signature === 'string' ? req.body.signature.trim() : '';
  const rawPayload = typeof req.body?.rawPayload === 'string' ? req.body.rawPayload : '';

  const result = verifyGatewayPaymentServerSide({
    orderId,
    gatewayReference,
    signature,
    rawPayload,
  });

  if (!result.verified) {
    res.status(403).json({ verified: false, error: result.reason });
    return;
  }

  res.json(result);
});

app.get('/api/payments/bitcoin/invoice/:paymentId', attachUser, async (req: AuthedRequest, res) => {
  expireStaleBitcoinInvoices();
  const paymentId = String(req.params.paymentId || '');
  const row = db
    .prepare('SELECT * FROM payment_transactions WHERE id = ?')
    .get(paymentId) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: 'Payment invoice not found.' });
    return;
  }

  const tx = mapPaymentTxRow(row);
  const orderRow = db
    .prepare('SELECT user_id, customer_email FROM orders WHERE id = ?')
    .get(tx.orderId) as { user_id: number | null; customer_email: string } | undefined;

  if (!orderRow) {
    res.status(404).json({ error: 'Associated order not found.' });
    return;
  }

  const qEmail =
    typeof req.query.email === 'string' ? req.query.email.trim().toLowerCase() : '';
  const isOwner =
    req.user?.role === 'admin' ||
    (req.user?.id && orderRow.user_id === req.user.id) ||
    (qEmail && qEmail === orderRow.customer_email.toLowerCase());

  if (!isOwner) {
    res.status(403).json({ error: 'Not authorized to view this payment invoice.' });
    return;
  }

  const qrMatrix = tx.paymentUri ? await generateQrMatrixPaths(tx.paymentUri) : null;
  res.json({ transaction: tx, qrMatrix });
});

app.post('/api/orders', attachUser, async (req: AuthedRequest, res) => {
  const idempotencyKey =
    typeof req.body?.idempotencyKey === 'string'
      ? req.body.idempotencyKey.trim().slice(0, 120)
      : '';

  if (idempotencyKey) {
    const existingOrderRow = db
      .prepare('SELECT * FROM orders WHERE idempotency_key = ?')
      .get(idempotencyKey) as Record<string, unknown> | undefined;
    if (existingOrderRow) {
      const existingOrder = mapOrderRow(existingOrderRow);
      let existingTx = null;
      if (existingOrder.paymentMode === 'bitcoin_invoice') {
        const txRow = db
          .prepare('SELECT * FROM payment_transactions WHERE order_id = ? ORDER BY created_at DESC LIMIT 1')
          .get(existingOrder.id) as Record<string, unknown> | undefined;
        if (txRow) existingTx = mapPaymentTxRow(txRow);
      }
      res.status(200).json({
        order: existingOrder,
        paymentTransaction: existingTx,
        duplicatePrevented: true,
      });
      return;
    }
  }

  const customerName = typeof req.body?.customerName === 'string' ? req.body.customerName.trim() : '';
  const customerEmail = typeof req.body?.customerEmail === 'string' ? req.body.customerEmail.trim().toLowerCase() : '';
  const customerPhone = typeof req.body?.customerPhone === 'string' ? req.body.customerPhone.trim() : '';
  const country = typeof req.body?.country === 'string' ? req.body.country.trim().toUpperCase() : '';
  const state = typeof req.body?.state === 'string' ? req.body.state.trim() : '';
  const city = typeof req.body?.city === 'string' ? req.body.city.trim() : '';
  const street = typeof req.body?.street === 'string' ? req.body.street.trim() : '';
  const postalCode = typeof req.body?.postalCode === 'string' ? req.body.postalCode.trim() : '';
  const notes = typeof req.body?.notes === 'string' ? req.body.notes.trim() : '';
  const items = Array.isArray(req.body?.items) ? (req.body.items as CartItem[]) : [];
  const requestedMethod = typeof req.body?.paymentMethod === 'string' ? req.body.paymentMethod : 'sandbox_test';

  const validMethods: PaymentMethod[] = ['sandbox_test', 'card', 'bank_transfer', 'bitcoin'];
  const paymentMethod: PaymentMethod = validMethods.includes(requestedMethod as PaymentMethod)
    ? (requestedMethod as PaymentMethod)
    : 'sandbox_test';

  if (
    !customerName ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail) ||
    !customerPhone ||
    !/^[A-Z]{2}$/.test(country) ||
    !state ||
    !city ||
    !street ||
    !postalCode
  ) {
    res.status(400).json({ error: 'All shipping and contact fields are required.' });
    return;
  }

  const rawBilling =
    req.body?.billing && typeof req.body.billing === 'object'
      ? (req.body.billing as Record<string, unknown>)
      : null;
  const billingSameAsShipping = req.body?.billingSameAsShipping !== false && !rawBilling;

  let billing: BillingAddress;
  if (billingSameAsShipping || req.body?.billingSameAsShipping === true) {
    billing = {
      fullName: customerName.slice(0, 120),
      email: customerEmail.slice(0, 160),
      phone: customerPhone.slice(0, 40),
      country,
      state: state.slice(0, 80),
      city: city.slice(0, 80),
      street: street.slice(0, 200),
      postalCode: postalCode.slice(0, 30),
    };
  } else {
    const bName = typeof rawBilling?.fullName === 'string' ? rawBilling.fullName.trim() : '';
    const bEmail = typeof rawBilling?.email === 'string' ? rawBilling.email.trim().toLowerCase() : '';
    const bPhone = typeof rawBilling?.phone === 'string' ? rawBilling.phone.trim() : '';
    const bCountry = typeof rawBilling?.country === 'string' ? rawBilling.country.trim().toUpperCase() : '';
    const bState = typeof rawBilling?.state === 'string' ? rawBilling.state.trim() : '';
    const bCity = typeof rawBilling?.city === 'string' ? rawBilling.city.trim() : '';
    const bStreet = typeof rawBilling?.street === 'string' ? rawBilling.street.trim() : '';
    const bPostal = typeof rawBilling?.postalCode === 'string' ? rawBilling.postalCode.trim() : '';

    if (
      !bName ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(bEmail) ||
      !bPhone ||
      !/^[A-Z]{2}$/.test(bCountry) ||
      !bState ||
      !bCity ||
      !bStreet ||
      !bPostal
    ) {
      res.status(400).json({ error: 'All billing information fields are required when billing differs from shipping.' });
      return;
    }

    billing = {
      fullName: bName.slice(0, 120),
      email: bEmail.slice(0, 160),
      phone: bPhone.slice(0, 40),
      country: bCountry,
      state: bState.slice(0, 80),
      city: bCity.slice(0, 80),
      street: bStreet.slice(0, 200),
      postalCode: bPostal.slice(0, 30),
    };
  }

  if (items.length === 0) {
    res.status(400).json({ error: 'Your cart is empty.' });
    return;
  }

  // Reject any invalid product IDs, non-integer/out-of-range quantities, or client-tampered price payloads
  for (const rawItem of items as unknown as Array<Record<string, unknown>>) {
    const pid = Number(rawItem?.productId);
    const qty = Number(rawItem?.quantity);
    if (!Number.isInteger(pid) || pid <= 0) {
      res.status(400).json({ error: 'Invalid product ID in cart payload.' });
      return;
    }
    if (!Number.isInteger(qty) || qty < 1 || qty > 99) {
      res.status(400).json({ error: 'Invalid quantity in cart payload (must be 1–99).' });
      return;
    }
  }

  const validation = validateCartItems(items, country);
  if (validation.validationErrors.length > 0 || validation.hasIneligible || validation.lines.length === 0) {
    const firstErr =
      validation.validationErrors[0] ||
      validation.lines.find((l) => !l.eligible)?.reason ||
      'One or more items in your cart are restricted or unavailable for checkout.';
    res.status(400).json({ error: firstErr, validation });
    return;
  }

  // Verify against tampered client-supplied price or total fields if sent
  for (const rawItem of items as unknown as Array<Record<string, unknown>>) {
    if (rawItem.unitPrice !== undefined || rawItem.price !== undefined) {
      const pid = Number(rawItem.productId);
      const vid = typeof rawItem.variantId === 'string' && rawItem.variantId.trim() ? rawItem.variantId.trim() : undefined;
      const serverLine = validation.lines.find((l) => l.productId === pid && l.variantId === vid);
      const supplied = Number(rawItem.unitPrice ?? rawItem.price);
      if (!serverLine || !Number.isFinite(supplied) || Math.abs(supplied - serverLine.unitPrice) > 0.009) {
        res.status(400).json({ error: 'Submitted product pricing does not match authoritative server records.' });
        return;
      }
    }
  }
  if (req.body?.totalAmount !== undefined) {
    const suppliedTotal = Number(req.body.totalAmount);
    if (!Number.isFinite(suppliedTotal) || Math.abs(suppliedTotal - validation.totalAmount) > 0.009) {
      res.status(400).json({ error: 'Submitted order total does not match authoritative server calculation.' });
      return;
    }
  }

  // Enforce regulatory purchasing gate & server-side payment method authorization
  const authResult = authorizeOrderPaymentMethod(paymentMethod, country);
  if (!authResult.allowed) {
    res.status(403).json({ error: authResult.error });
    return;
  }

  const settings = getSettings();

  const orderId = `BP-${new Date().getFullYear()}-${crypto.randomInt(100000, 999999)}`;
  const now = new Date().toISOString();
  const paymentReference =
    paymentMethod !== 'bitcoin'
      ? `PAY-${new Date().getFullYear()}-${crypto.randomInt(100000, 999999)}`
      : '';

  try {
    db.exec('BEGIN');

    const lineRegStatus = new Map<number, string>();
    for (const line of validation.lines) {
      const prodRow = db
        .prepare('SELECT id, inventory, status, regulatory_status, variants_json FROM products WHERE id = ?')
        .get(line.productId) as
        | { id: number; inventory: number; status: string; regulatory_status: string; variants_json: string }
        | undefined;
      if (!prodRow) {
        throw new Error('Product no longer exists.');
      }
      if (prodRow.status !== 'approved') {
        throw new Error(`${line.name} is not approved for retail checkout.`);
      }
      lineRegStatus.set(
        line.productId,
        prodRow.regulatory_status?.trim() || 'Approved for Sale'
      );

      if (line.variantId) {
        const variants = JSON.parse(prodRow.variants_json || '[]') as Array<{
          id: string;
          inventory: number;
        }>;
        const vIdx = variants.findIndex((v) => v.id === line.variantId);
        if (vIdx >= 0) {
          if (variants[vIdx].inventory < line.quantity) {
            throw new Error(`Insufficient inventory for ${line.name}.`);
          }
          variants[vIdx].inventory -= line.quantity;
          db.prepare('UPDATE products SET variants_json = ?, updated_at = ? WHERE id = ?').run(
            JSON.stringify(variants),
            now,
            line.productId
          );
        }
      } else {
        if (prodRow.inventory < line.quantity) {
          throw new Error(`Insufficient inventory for ${line.name}.`);
        }
        db.prepare(
          'UPDATE products SET inventory = inventory - ?, updated_at = ? WHERE id = ?'
        ).run(line.quantity, now, line.productId);
      }
    }

    const orderItems = validation.lines.map((l) => ({
      productId: l.productId,
      sku: l.sku,
      name: l.name,
      variantId: l.variantId,
      variantLabel: l.variantLabel,
      unitPrice: l.unitPrice,
      quantity: l.quantity,
      lineTotal: l.lineTotal,
      regulatoryStatus: lineRegStatus.get(l.productId) || 'Approved for Sale',
    }));

    const paymentMode =
      paymentMethod === 'bitcoin'
        ? 'bitcoin_invoice'
        : settings.livePaymentsEnabled
          ? paymentMethod
          : 'sandbox_test';

    db.prepare(
      `INSERT INTO orders (
        id, user_id, customer_name, customer_email, customer_phone,
        country, state, city, street, postal_code, billing_json,
        items_json, subtotal, shipping_cost, tax_amount, total_amount,
        currency, status, payment_status, payment_reference, refund_status, payment_mode, idempotency_key, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      orderId,
      req.user?.id ?? null,
      customerName.slice(0, 120),
      customerEmail.slice(0, 160),
      customerPhone.slice(0, 40),
      country,
      state.slice(0, 80),
      city.slice(0, 80),
      street.slice(0, 200),
      postalCode.slice(0, 30),
      JSON.stringify(billing),
      JSON.stringify(orderItems.map(({ variantId: _vid, ...rest }) => rest)),
      validation.subtotal,
      validation.shippingCost,
      validation.taxAmount,
      validation.totalAmount,
      validation.currency,
      'pending',
      authResult.initialPaymentStatus,
      paymentReference,
      'none',
      paymentMode,
      idempotencyKey || null,
      notes.slice(0, 1000),
      now,
      now
    );

    const insertItemStmt = db.prepare(
      `INSERT INTO order_items (
        order_id, product_id, sku, name, variant_id, variant_label, unit_price, quantity, line_total, regulatory_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const item of orderItems) {
      insertItemStmt.run(
        orderId,
        item.productId,
        item.sku,
        item.name,
        item.variantId ?? '',
        item.variantLabel ?? '',
        item.unitPrice,
        item.quantity,
        item.lineTotal,
        item.regulatoryStatus
      );
    }

    if (paymentMethod !== 'bitcoin') {
      db.prepare(
        `INSERT INTO payment_transactions (
          id, order_id, payment_method, provider, provider_invoice_id, currency,
          fiat_amount, btc_amount, exchange_rate_usd, network, payment_address,
          payment_uri, status, confirmations, required_confirmations, tx_hash,
          amount_received_btc, expires_at, verified_at, refund_status,
          refund_reference, raw_provider_status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, '', ?, ?, '', NULL, 'bitcoin_mainnet', '', '', 'awaiting_payment', 0, 0, '', '0', '', '', 'none', '', 'AWAITING_VERIFICATION', ?, ?)`
      ).run(
        paymentReference,
        orderId,
        paymentMode,
        paymentMode === 'sandbox_test' ? 'sandbox_test' : paymentMethod,
        validation.currency,
        validation.totalAmount,
        now,
        now
      );
    }

    logActivity(
      customerEmail,
      'order_created',
      'order',
      orderId,
      `Total ${validation.currency} ${validation.totalAmount.toFixed(2)} (${paymentMode})`
    );

    db.exec('COMMIT');

    let paymentTransaction = null;
    let qrMatrix = null;
    if (paymentMethod === 'bitcoin') {
      paymentTransaction = await createBitcoinPaymentInvoice({
        orderId,
        fiatAmount: validation.totalAmount,
        currency: validation.currency,
        destinationCountry: country,
      });
      const btcRef = paymentTransaction.providerInvoiceId || paymentTransaction.id;
      if (btcRef) {
        db.prepare('UPDATE orders SET payment_reference = ?, updated_at = ? WHERE id = ?').run(
          btcRef,
          new Date().toISOString(),
          orderId
        );
      }
      if (paymentTransaction.paymentUri) {
        qrMatrix = await generateQrMatrixPaths(paymentTransaction.paymentUri);
      }
    }

    const createdRow = db
      .prepare('SELECT * FROM orders WHERE id = ?')
      .get(orderId) as Record<string, unknown>;
    res.status(201).json({
      order: mapOrderRow(createdRow),
      paymentTransaction,
      qrMatrix,
    });
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // transaction already closed if async invoice step failed after COMMIT
    }
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Unable to complete order.',
    });
  }
});

// ---------- AUTHENTICATION & CUSTOMER ACCOUNT ----------

app.post('/api/auth/register', (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
  const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    return;
  }
  if (fullName.length < 2) {
    res.status(400).json({ error: 'Please enter your full name.' });
    return;
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const now = new Date().toISOString();
  const pwHash = hashPassword(password);
  const result = db
    .prepare(
      'INSERT INTO users (email, password_hash, full_name, phone, role, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(email, pwHash, fullName.slice(0, 120), phone.slice(0, 40), 'customer', now);

  const userId = Number(result.lastInsertRowid);
  const token = issueSession(userId);
  logActivity(email, 'customer_registered', 'user', String(userId));

  res.status(201).json({
    token,
    user: {
      id: userId,
      email,
      fullName,
      phone,
      role: 'customer',
      createdAt: now,
    },
  });
});

app.post('/api/auth/login', (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  const row = db
    .prepare('SELECT * FROM users WHERE email = ?')
    .get(email) as Record<string, unknown> | undefined;

  if (!row || !verifyPassword(password, String(row.password_hash))) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const token = issueSession(Number(row.id));
  res.json({
    token,
    user: {
      id: Number(row.id),
      email: String(row.email),
      fullName: String(row.full_name),
      phone: String(row.phone ?? ''),
      role: String(row.role) as 'customer' | 'admin',
      createdAt: String(row.created_at),
    },
  });
});

app.post('/api/auth/logout', (req, res) => {
  const token = getBearerToken(req);
  if (token) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token));
  }
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  res.json({ user: req.user });
});

app.put('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
  const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';

  if (fullName.length < 2) {
    res.status(400).json({ error: 'Full name must be at least 2 characters.' });
    return;
  }

  db.prepare('UPDATE users SET full_name = ?, phone = ? WHERE id = ?').run(
    fullName.slice(0, 120),
    phone.slice(0, 40),
    req.user!.id
  );

  res.json({
    user: {
      ...req.user!,
      fullName: fullName.slice(0, 120),
      phone: phone.slice(0, 40),
    },
  });
});

app.post('/api/auth/change-password', requireAuth, (req: AuthedRequest, res) => {
  const currentPassword =
    typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
  const newPassword =
    typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

  if (newPassword.length < 8) {
    res.status(400).json({ error: 'New password must be at least 8 characters.' });
    return;
  }

  const row = db
    .prepare('SELECT password_hash FROM users WHERE id = ?')
    .get(req.user!.id) as { password_hash: string } | undefined;

  if (!row || !verifyPassword(currentPassword, row.password_hash)) {
    res.status(400).json({ error: 'Current password is incorrect.' });
    return;
  }

  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(
    hashPassword(newPassword),
    req.user!.id
  );
  res.json({ ok: true, message: 'Password updated successfully.' });
});

app.post('/api/auth/forgot-password', (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }

  const userRow = db
    .prepare('SELECT id FROM users WHERE email = ?')
    .get(email) as { id: number } | undefined;

  if (userRow) {
    const rawToken = crypto.randomBytes(24).toString('hex');
    const now = new Date();
    const expires = new Date(now.getTime() + 30 * 60 * 1000);
    db.prepare(
      'INSERT INTO password_resets (user_id, token_hash, expires_at, used, created_at) VALUES (?, ?, ?, 0, ?)'
    ).run(userRow.id, hashToken(rawToken), expires.toISOString(), now.toISOString());
    console.info(`[BIO-PEP] Password recovery requested for ${email}`);
  }

  res.json({
    ok: true,
    message:
      'If an account exists for that email address, recovery instructions have been generated. Configure SMTP email delivery before production launch.',
  });
});

app.post('/api/auth/reset-password', (req, res) => {
  const token = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
  if (!token || newPassword.length < 8) {
    res.status(400).json({ error: 'Valid reset token and password (8+ chars) required.' });
    return;
  }

  const row = db
    .prepare(
      'SELECT id, user_id FROM password_resets WHERE token_hash = ? AND used = 0 AND expires_at > ?'
    )
    .get(hashToken(token), new Date().toISOString()) as
    | { id: number; user_id: number }
    | undefined;

  if (!row) {
    res.status(400).json({ error: 'Reset token is invalid or has expired.' });
    return;
  }

  db.exec('BEGIN');
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(
    hashPassword(newPassword),
    row.user_id
  );
  db.prepare('UPDATE password_resets SET used = 1 WHERE id = ?').run(row.id);
  db.exec('COMMIT');

  res.json({ ok: true, message: 'Password has been reset. You may now sign in.' });
});

app.get('/api/account/addresses', requireAuth, (req: AuthedRequest, res) => {
  const rows = db
    .prepare('SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC')
    .all(req.user!.id) as Array<Record<string, unknown>>;

  res.json(
    rows.map((r) => ({
      id: Number(r.id),
      userId: Number(r.user_id),
      label: String(r.label),
      fullName: String(r.full_name),
      phone: String(r.phone),
      country: String(r.country),
      state: String(r.state),
      city: String(r.city),
      street: String(r.street),
      postalCode: String(r.postal_code),
      isDefault: Boolean(r.is_default),
    }))
  );
});

app.post('/api/account/addresses', requireAuth, (req: AuthedRequest, res) => {
  const label = typeof req.body?.label === 'string' ? req.body.label.trim() : 'Primary';
  const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
  const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
  const country = typeof req.body?.country === 'string' ? req.body.country.trim().toUpperCase() : '';
  const state = typeof req.body?.state === 'string' ? req.body.state.trim() : '';
  const city = typeof req.body?.city === 'string' ? req.body.city.trim() : '';
  const street = typeof req.body?.street === 'string' ? req.body.street.trim() : '';
  const postalCode = typeof req.body?.postalCode === 'string' ? req.body.postalCode.trim() : '';
  const isDefault = Boolean(req.body?.isDefault);

  if (!fullName || !country || !state || !city || !street || !postalCode) {
    res.status(400).json({ error: 'All address fields are required.' });
    return;
  }

  if (isDefault) {
    db.prepare('UPDATE addresses SET is_default = 0 WHERE user_id = ?').run(req.user!.id);
  }

  const resInsert = db
    .prepare(
      `INSERT INTO addresses (user_id, label, full_name, phone, country, state, city, street, postal_code, is_default, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      req.user!.id,
      label.slice(0, 60),
      fullName.slice(0, 120),
      phone.slice(0, 40),
      country,
      state.slice(0, 80),
      city.slice(0, 80),
      street.slice(0, 200),
      postalCode.slice(0, 30),
      isDefault ? 1 : 0,
      new Date().toISOString()
    );

  res.status(201).json({ id: Number(resInsert.lastInsertRowid) });
});

app.delete('/api/account/addresses/:id', requireAuth, (req: AuthedRequest, res) => {
  db.prepare('DELETE FROM addresses WHERE id = ? AND user_id = ?').run(
    Number(req.params.id),
    req.user!.id
  );
  res.json({ ok: true });
});

app.get('/api/account/orders', requireAuth, (req: AuthedRequest, res) => {
  const rows = db
    .prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC')
    .all(req.user!.id) as Array<Record<string, unknown>>;
  res.json(rows.map(mapOrderRow));
});

// ---------- ADMIN BOOTSTRAP & DASHBOARD ----------

app.get('/api/admin/bootstrap-status', (_req, res) => {
  res.json({ needsBootstrap: getNeedsAdminBootstrap() });
});

app.post('/api/admin/bootstrap', (req, res) => {
  if (!getNeedsAdminBootstrap()) {
    res.status(403).json({
      error: 'Administrator account is already configured. Please sign in.',
    });
    return;
  }

  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : 'BIO-PEP Administrator';

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8) {
    res.status(400).json({
      error: 'Provide a valid administrator email and a password of at least 8 characters.',
    });
    return;
  }

  const now = new Date().toISOString();
  try {
    db.exec('BEGIN');
    const existingAdmin = db
      .prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin'")
      .get() as { c: number };
    if (existingAdmin.c > 0) {
      db.exec('ROLLBACK');
      res.status(403).json({ error: 'Administrator already exists.' });
      return;
    }

    const existingUser = db
      .prepare('SELECT id FROM users WHERE email = ?')
      .get(email) as { id: number } | undefined;

    let adminId: number;
    if (existingUser) {
      db.prepare('UPDATE users SET password_hash = ?, full_name = ?, role = ? WHERE id = ?').run(
        hashPassword(password),
        fullName,
        'admin',
        existingUser.id
      );
      adminId = existingUser.id;
    } else {
      const r = db
        .prepare(
          'INSERT INTO users (email, password_hash, full_name, phone, role, created_at) VALUES (?, ?, ?, ?, ?, ?)'
        )
        .run(email, hashPassword(password), fullName, '', 'admin', now);
      adminId = Number(r.lastInsertRowid);
    }

    logActivity(email, 'admin_claimed', 'user', String(adminId), 'Initial administrator setup');
    db.exec('COMMIT');

    const token = issueSession(adminId);
    res.status(201).json({
      token,
      user: {
        id: adminId,
        email,
        fullName,
        phone: '',
        role: 'admin',
        createdAt: now,
      },
    });
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Unable to initialize admin.',
    });
  }
});

app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const totalProducts = (
    db.prepare('SELECT COUNT(*) as c FROM products').get() as { c: number }
  ).c;
  const totalCategories = (
    db.prepare('SELECT COUNT(*) as c FROM categories').get() as { c: number }
  ).c;
  const totalOrders = (
    db.prepare('SELECT COUNT(*) as c FROM orders').get() as { c: number }
  ).c;
  const totalCustomers = (
    db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'customer'").get() as {
      c: number;
    }
  ).c;
  const pendingOrders = (
    db.prepare("SELECT COUNT(*) as c FROM orders WHERE status = 'pending'").get() as {
      c: number;
    }
  ).c;
  const completedOrders = (
    db.prepare("SELECT COUNT(*) as c FROM orders WHERE status = 'completed'").get() as {
      c: number;
    }
  ).c;
  const totalSales = Number(
    (
      db.prepare("SELECT COALESCE(SUM(total_amount), 0) as s FROM orders WHERE payment_status = 'paid'").get() as {
        s: number;
      }
    ).s || 0
  );
  const newsletterCount = (
    db.prepare('SELECT COUNT(*) as c FROM newsletter_subscribers').get() as {
      c: number;
    }
  ).c;
  const contactCount = (
    db.prepare('SELECT COUNT(*) as c FROM contact_messages').get() as {
      c: number;
    }
  ).c;
  const recentRows = db
    .prepare('SELECT * FROM activity_log ORDER BY id DESC LIMIT 15')
    .all() as Array<Record<string, unknown>>;

  const configWarnings: string[] = [];
  if (!process.env.ADMIN_EMAIL?.trim() || !process.env.ADMIN_PASSWORD?.trim()) {
    configWarnings.push(
      'Optional ADMIN_EMAIL / ADMIN_PASSWORD env vars are unset — administrator authentication is securely managed via database credentials.'
    );
  }
  if (process.env.BITCOIN_PAYMENTS_ENABLED !== 'true') {
    configWarnings.push(
      'BITCOIN_PAYMENTS_ENABLED is set to false (default). Bitcoin checkout remains safely disabled pending legal authorization.'
    );
  }
  if (!process.env.GEMINI_API_KEY?.trim() || process.env.GEMINI_API_KEY === 'MY_GEMINI_API_KEY') {
    configWarnings.push(
      'Optional GEMINI_API_KEY is not configured. Product catalog editing, packaging display, and local image uploads operate normally without it.'
    );
  }

  res.json({
    totalProducts,
    totalCategories,
    totalOrders,
    totalCustomers,
    pendingOrders,
    completedOrders,
    totalSales: Number(totalSales.toFixed(2)),
    newsletterCount,
    contactCount,
    configWarnings,
    recentActivity: recentRows.map((r) => ({
      id: Number(r.id),
      actorEmail: String(r.actor_email),
      action: String(r.action),
      targetType: String(r.target_type),
      targetId: String(r.target_id),
      details: String(r.details),
      createdAt: String(r.created_at),
    })),
  });
});

app.get('/api/admin/products', requireAdmin, (_req, res) => {
  const rows = db
    .prepare(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug
       FROM products p
       LEFT JOIN categories c ON p.category_id = c.id
       ORDER BY p.id DESC`
    )
    .all() as Array<Record<string, unknown>>;
  res.json(rows.map(mapProductRow));
});

app.post('/api/admin/products', requireAdmin, (req: AuthedRequest, res) => {
  const b = req.body ?? {};
  const name = typeof b.name === 'string' ? b.name.trim() : '';
  const sku = typeof b.sku === 'string' ? b.sku.trim().toUpperCase() : '';
  const categoryId = Number(b.categoryId);
  if (!name || !sku || !categoryId) {
    res.status(400).json({ error: 'Product name, SKU, and category are required.' });
    return;
  }

  const slug = slugify(typeof b.slug === 'string' && b.slug.trim() ? b.slug : name);
  const now = new Date().toISOString();
  const status: ProductStatus = [
    'approved',
    'approved_display',
    'research_only',
    'pending_review',
    'restricted',
    'suspended',
    'draft',
  ].includes(b.status)
    ? b.status
    : 'pending_review';

  try {
    const result = db
      .prepare(
        `INSERT INTO products (
          sku, name, slug, category_id, short_description, detailed_description,
          price, currency, inventory, status, regulatory_status, featured,
          image_url, gallery_json, variants_json, specifications_json, documentation_json,
          important_info, warnings, allowed_countries_json, restricted_countries_json,
          meta_title, meta_description, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        sku,
        name,
        slug,
        categoryId,
        String(b.shortDescription ?? ''),
        String(b.detailedDescription ?? ''),
        b.price === null || b.price === '' || b.price === undefined ? null : Number(b.price),
        String(b.currency ?? 'USD'),
        Math.max(0, Math.floor(Number(b.inventory) || 0)),
        status,
        String(b.regulatoryStatus ?? ''),
        b.featured ? 1 : 0,
        sanitizeImageOrDocUrl(String(b.imageUrl ?? '')),
        JSON.stringify(Array.isArray(b.gallery) ? b.gallery : []),
        JSON.stringify(Array.isArray(b.variants) ? b.variants : []),
        JSON.stringify(Array.isArray(b.specifications) ? b.specifications : []),
        JSON.stringify(Array.isArray(b.documentation) ? b.documentation : []),
        String(b.importantInfo ?? ''),
        String(b.warnings ?? ''),
        JSON.stringify(Array.isArray(b.allowedCountries) ? b.allowedCountries : ['US']),
        JSON.stringify(Array.isArray(b.restrictedCountries) ? b.restrictedCountries : []),
        String(b.metaTitle ?? `${name} | BIO-PEP`),
        String(b.metaDescription ?? b.shortDescription ?? ''),
        now,
        now
      );

    const id = Number(result.lastInsertRowid);
    logActivity(req.user!.email, 'product_created', 'product', String(id), name);
    const created = db
      .prepare(
        `SELECT p.*, c.name AS category_name, c.slug AS category_slug
         FROM products p LEFT JOIN categories c ON p.category_id = c.id WHERE p.id = ?`
      )
      .get(id) as Record<string, unknown>;
    res.status(201).json(mapProductRow(created));
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Unable to create product (SKU/slug must be unique).',
    });
  }
});

app.put('/api/admin/products/:id', requireAdmin, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const b = req.body ?? {};
  const existing = db.prepare('SELECT id FROM products WHERE id = ?').get(id);
  if (!existing) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  const name = typeof b.name === 'string' ? b.name.trim() : '';
  const sku = typeof b.sku === 'string' ? b.sku.trim().toUpperCase() : '';
  const categoryId = Number(b.categoryId);
  if (!name || !sku || !categoryId) {
    res.status(400).json({ error: 'Product name, SKU, and category are required.' });
    return;
  }

  const slug = slugify(typeof b.slug === 'string' && b.slug.trim() ? b.slug : name);
  const now = new Date().toISOString();
  const status: ProductStatus = [
    'approved',
    'approved_display',
    'research_only',
    'pending_review',
    'restricted',
    'suspended',
    'draft',
  ].includes(b.status)
    ? b.status
    : 'pending_review';

  try {
    db.prepare(
      `UPDATE products SET
        sku = ?, name = ?, slug = ?, category_id = ?, short_description = ?, detailed_description = ?,
        price = ?, currency = ?, inventory = ?, status = ?, regulatory_status = ?, featured = ?,
        image_url = ?, gallery_json = ?, variants_json = ?, specifications_json = ?, documentation_json = ?,
        important_info = ?, warnings = ?, allowed_countries_json = ?, restricted_countries_json = ?,
        meta_title = ?, meta_description = ?, updated_at = ?
      WHERE id = ?`
    ).run(
      sku,
      name,
      slug,
      categoryId,
      String(b.shortDescription ?? ''),
      String(b.detailedDescription ?? ''),
      b.price === null || b.price === '' || b.price === undefined ? null : Number(b.price),
      String(b.currency ?? 'USD'),
      Math.max(0, Math.floor(Number(b.inventory) || 0)),
      status,
      String(b.regulatoryStatus ?? ''),
      b.featured ? 1 : 0,
      sanitizeImageOrDocUrl(String(b.imageUrl ?? '')),
      JSON.stringify(Array.isArray(b.gallery) ? b.gallery : []),
      JSON.stringify(Array.isArray(b.variants) ? b.variants : []),
      JSON.stringify(Array.isArray(b.specifications) ? b.specifications : []),
      JSON.stringify(Array.isArray(b.documentation) ? b.documentation : []),
      String(b.importantInfo ?? ''),
      String(b.warnings ?? ''),
      JSON.stringify(Array.isArray(b.allowedCountries) ? b.allowedCountries : ['US']),
      JSON.stringify(Array.isArray(b.restrictedCountries) ? b.restrictedCountries : []),
      String(b.metaTitle ?? `${name} | BIO-PEP`),
      String(b.metaDescription ?? b.shortDescription ?? ''),
      now,
      id
    );

    logActivity(req.user!.email, 'product_updated', 'product', String(id), name);
    const updated = db
      .prepare(
        `SELECT p.*, c.name AS category_name, c.slug AS category_slug
         FROM products p LEFT JOIN categories c ON p.category_id = c.id WHERE p.id = ?`
      )
      .get(id) as Record<string, unknown>;
    res.json(mapProductRow(updated));
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Unable to update product.',
    });
  }
});

app.delete('/api/admin/products/:id', requireAdmin, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM products WHERE id = ?').run(id);
  logActivity(req.user!.email, 'product_deleted', 'product', String(id));
  res.json({ ok: true });
});

app.get('/api/admin/categories', requireAdmin, (_req, res) => {
  const categories = db
    .prepare(
      `SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) as product_count
       FROM categories c ORDER BY c.sort_order ASC, c.id ASC`
    )
    .all() as Array<Record<string, unknown>>;

  res.json(
    categories.map((c) => ({
      id: Number(c.id),
      name: String(c.name),
      slug: String(c.slug),
      parentId: c.parent_id === null ? null : Number(c.parent_id),
      description: String(c.description ?? ''),
      imageUrl: String(c.image_url ?? ''),
      sortOrder: Number(c.sort_order ?? 0),
      productCount: Number(c.product_count ?? 0),
    }))
  );
});

app.post('/api/admin/categories', requireAdmin, (req: AuthedRequest, res) => {
  const b = req.body ?? {};
  const name = typeof b.name === 'string' ? b.name.trim() : '';
  if (!name) {
    res.status(400).json({ error: 'Category name is required.' });
    return;
  }
  const slug = slugify(typeof b.slug === 'string' && b.slug.trim() ? b.slug : name);
  const parentId = b.parentId ? Number(b.parentId) : null;

  try {
    const r = db
      .prepare(
        'INSERT INTO categories (name, slug, parent_id, description, image_url, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
      )
      .run(
        name,
        slug,
        parentId,
        String(b.description ?? ''),
        sanitizeImageOrDocUrl(String(b.imageUrl ?? '')),
        Number(b.sortOrder) || 0,
        new Date().toISOString()
      );
    const id = Number(r.lastInsertRowid);
    logActivity(req.user!.email, 'category_created', 'category', String(id), name);
    res.status(201).json({ id, name, slug, parentId });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Unable to create category.',
    });
  }
});

app.put('/api/admin/categories/:id', requireAdmin, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const b = req.body ?? {};
  const name = typeof b.name === 'string' ? b.name.trim() : '';
  if (!name) {
    res.status(400).json({ error: 'Category name is required.' });
    return;
  }
  const slug = slugify(typeof b.slug === 'string' && b.slug.trim() ? b.slug : name);
  const parentId = b.parentId && Number(b.parentId) !== id ? Number(b.parentId) : null;

  try {
    db.prepare(
      'UPDATE categories SET name = ?, slug = ?, parent_id = ?, description = ?, image_url = ?, sort_order = ? WHERE id = ?'
    ).run(
      name,
      slug,
      parentId,
      String(b.description ?? ''),
      sanitizeImageOrDocUrl(String(b.imageUrl ?? '')),
      Number(b.sortOrder) || 0,
      id
    );
    logActivity(req.user!.email, 'category_updated', 'category', String(id), name);
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Unable to update category.',
    });
  }
});

app.delete('/api/admin/categories/:id', requireAdmin, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const count = (
    db.prepare('SELECT COUNT(*) as c FROM products WHERE category_id = ?').get(id) as {
      c: number;
    }
  ).c;
  if (count > 0) {
    res.status(400).json({
      error: 'Reassign or delete products in this category before deleting it.',
    });
    return;
  }
  db.prepare('DELETE FROM categories WHERE id = ?').run(id);
  logActivity(req.user!.email, 'category_deleted', 'category', String(id));
  res.json({ ok: true });
});

app.get('/api/admin/orders', requireAdmin, (req, res) => {
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
  const statusFilter = typeof req.query.status === 'string' ? req.query.status.trim() : '';
  const paymentStatusFilter =
    typeof req.query.paymentStatus === 'string' ? req.query.paymentStatus.trim() : '';

  const rows = db
    .prepare('SELECT * FROM orders ORDER BY created_at DESC')
    .all() as Array<Record<string, unknown>>;

  let orders = rows.map(mapOrderRow);
  if (statusFilter && statusFilter !== 'all') {
    orders = orders.filter((o) => o.status === statusFilter);
  }
  if (paymentStatusFilter && paymentStatusFilter !== 'all') {
    orders = orders.filter((o) => o.paymentStatus === paymentStatusFilter);
  }
  if (search) {
    orders = orders.filter(
      (o) =>
        o.id.toLowerCase().includes(search) ||
        o.customerName.toLowerCase().includes(search) ||
        o.customerEmail.toLowerCase().includes(search) ||
        o.items.some(
          (it) =>
            it.name.toLowerCase().includes(search) ||
            it.sku.toLowerCase().includes(search)
        )
    );
  }
  res.json(orders);
});

app.put('/api/admin/orders/:id', requireAdmin, (req: AuthedRequest, res) => {
  const id = req.params.id;
  const existingRow = db
    .prepare('SELECT * FROM orders WHERE id = ?')
    .get(id) as Record<string, unknown> | undefined;
  if (!existingRow) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }

  const existingOrder = mapOrderRow(existingRow);
  const status: OrderFulfillmentStatus = req.body?.status ?? existingOrder.status;
  const paymentStatus: OrderPaymentStatus = req.body?.paymentStatus ?? existingOrder.paymentStatus;
  const refundStatus = req.body?.refundStatus ?? existingOrder.refundStatus;
  const paymentReference =
    typeof req.body?.paymentReference === 'string'
      ? req.body.paymentReference.trim().slice(0, 120)
      : existingOrder.paymentReference ?? '';

  const validStatuses: OrderFulfillmentStatus[] = [
    'pending',
    'payment_pending',
    'paid',
    'processing',
    'shipped',
    'completed',
    'cancelled',
    'refunded',
  ];
  const validPaymentStatuses: OrderPaymentStatus[] = [
    'unpaid',
    'pending_verification',
    'paid',
    'failed',
    'refunded',
  ];
  const validRefunds = ['none', 'requested', 'refunded'];

  if (
    !validStatuses.includes(status) ||
    !validPaymentStatuses.includes(paymentStatus) ||
    !validRefunds.includes(refundStatus)
  ) {
    res.status(400).json({ error: 'Invalid order, payment, or refund status.' });
    return;
  }

  db.prepare(
    'UPDATE orders SET status = ?, payment_status = ?, payment_reference = ?, refund_status = ?, updated_at = ? WHERE id = ?'
  ).run(status, paymentStatus, paymentReference, refundStatus, new Date().toISOString(), id);

  logActivity(
    req.user!.email,
    'order_updated',
    'order',
    id,
    `Order: ${status}, Payment: ${paymentStatus}, Refund: ${refundStatus}`
  );
  const updated = db
    .prepare('SELECT * FROM orders WHERE id = ?')
    .get(id) as Record<string, unknown>;
  res.json(mapOrderRow(updated));
});

app.put('/api/admin/homepage', requireAdmin, (req: AuthedRequest, res) => {
  setSiteContent('homepage', req.body);
  logActivity(req.user!.email, 'homepage_updated', 'cms', 'homepage');
  res.json({ ok: true, homepage: getHomepage() });
});

app.put('/api/admin/settings', requireAdmin, (req: AuthedRequest, res) => {
  const incoming = req.body ?? {};
  // Enforce regulatory safety: never allow live payments without explicit authorization confirmation flag
  const current = getSettings();
  const next = {
    ...current,
    ...incoming,
    livePaymentsEnabled: Boolean(incoming.livePaymentsEnabled),
    paymentSandboxMode: incoming.livePaymentsEnabled ? false : true,
  };
  setSiteContent('settings', next);
  logActivity(req.user!.email, 'settings_updated', 'cms', 'settings');
  res.json({ ok: true, settings: getSettings() });
});

app.get('/api/admin/payment-settings', requireAdmin, (_req, res) => {
  expireStaleBitcoinInvoices();
  const paySettings = getPaymentSettings();
  const envStatus = getBitcoinEnvStatus();
  const activationCheck = evaluateBitcoinActivation(paySettings);

  const txRows = db
    .prepare('SELECT * FROM payment_transactions ORDER BY created_at DESC LIMIT 100')
    .all() as Array<Record<string, unknown>>;
  const webhookRows = db
    .prepare('SELECT * FROM payment_webhook_events ORDER BY processed_at DESC LIMIT 50')
    .all() as Array<Record<string, unknown>>;

  res.json({
    settings: paySettings,
    envStatus,
    activationCheck,
    transactions: txRows.map(mapPaymentTxRow),
    webhookEvents: webhookRows.map((w) => ({
      eventId: String(w.event_id),
      provider: String(w.provider),
      invoiceId: String(w.invoice_id),
      orderId: String(w.order_id),
      eventType: String(w.event_type),
      signatureVerified: Boolean(w.signature_verified),
      payloadSummary: String(w.payload_summary),
      processedAt: String(w.processed_at),
    })),
  });
});

app.put('/api/admin/payment-settings', requireAdmin, (req: AuthedRequest, res) => {
  const b = req.body ?? {};
  const current = getPaymentSettings();
  const allowedProviders: BitcoinProviderType[] = [
    'unconfigured',
    'btcpay',
    'coinbase_commerce',
    'opennode',
  ];
  const allowedNetworks: BitcoinNetwork[] = ['bitcoin_mainnet', 'bitcoin_testnet'];
  const allowedRegStatuses: RegulatoryApprovalStatus[] = [
    'pending_legal_review',
    'restricted_jurisdiction',
    'approved_with_counsel',
  ];

  const next = {
    ...current,
    cardEnabled: Boolean(b.cardEnabled),
    bankTransferEnabled: Boolean(b.bankTransferEnabled),
    bitcoinLegalApproved: Boolean(b.bitcoinLegalApproved),
    bitcoinProvider: allowedProviders.includes(b.bitcoinProvider)
      ? b.bitcoinProvider
      : current.bitcoinProvider,
    bitcoinNetwork: allowedNetworks.includes(b.bitcoinNetwork)
      ? b.bitcoinNetwork
      : current.bitcoinNetwork,
    requiredConfirmations: Math.max(
      1,
      Math.min(12, Math.floor(Number(b.requiredConfirmations) || 3))
    ),
    invoiceExpiryMinutes: Math.max(
      5,
      Math.min(120, Math.floor(Number(b.invoiceExpiryMinutes) || 15))
    ),
    supportedCurrencies: Array.isArray(b.supportedCurrencies)
      ? b.supportedCurrencies.map((c: unknown) => String(c).trim().toUpperCase()).filter(Boolean)
      : current.supportedCurrencies,
    operatorJurisdiction:
      typeof b.operatorJurisdiction === 'string' && b.operatorJurisdiction.trim()
        ? b.operatorJurisdiction.trim().toUpperCase().slice(0, 8)
        : current.operatorJurisdiction,
    restrictedJurisdictions: Array.isArray(b.restrictedJurisdictions)
      ? b.restrictedJurisdictions
          .map((c: unknown) => String(c).trim().toUpperCase())
          .filter(Boolean)
      : current.restrictedJurisdictions,
    regulatoryApprovalStatus: allowedRegStatuses.includes(b.regulatoryApprovalStatus)
      ? b.regulatoryApprovalStatus
      : current.regulatoryApprovalStatus,
    regulatoryReviewNotes:
      typeof b.regulatoryReviewNotes === 'string'
        ? b.regulatoryReviewNotes.slice(0, 1000)
        : current.regulatoryReviewNotes,
    legalCounselSignoffDate:
      typeof b.legalCounselSignoffDate === 'string'
        ? b.legalCounselSignoffDate.slice(0, 30)
        : current.legalCounselSignoffDate,
  };

  setSiteContent('payment_settings', next);
  logActivity(req.user!.email, 'payment_settings_updated', 'payments', 'payment_settings');

  res.json({
    ok: true,
    settings: getPaymentSettings(),
    envStatus: getBitcoinEnvStatus(),
    activationCheck: evaluateBitcoinActivation(getPaymentSettings()),
  });
});

app.post('/api/admin/payments/:paymentId/refund', requireAdmin, async (req: AuthedRequest, res) => {
  try {
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
    const tx = await initiateBitcoinRefund(
      String(req.params.paymentId || ''),
      req.user!.email,
      reason
    );
    res.json({ ok: true, transaction: tx });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Unable to initiate refund.',
    });
  }
});

app.get('/api/admin/legal', requireAdmin, (_req, res) => {
  res.json(getLegalPages());
});

app.put('/api/admin/legal/:slug', requireAdmin, (req: AuthedRequest, res) => {
  const pages = getLegalPages();
  const slug = req.params.slug;
  if (!pages[slug]) {
    res.status(404).json({ error: 'Legal page not found.' });
    return;
  }
  pages[slug] = {
    slug,
    title: String(req.body?.title ?? pages[slug].title),
    lastUpdated: new Date().toISOString().slice(0, 10),
    content: String(req.body?.content ?? ''),
  };
  setSiteContent('legal_pages', pages);
  logActivity(req.user!.email, 'legal_updated', 'legal', slug);
  res.json({ ok: true, page: pages[slug] });
});

app.get('/api/admin/messages', requireAdmin, (_req, res) => {
  const contacts = db
    .prepare('SELECT * FROM contact_messages ORDER BY id DESC LIMIT 100')
    .all();
  const subscribers = db
    .prepare('SELECT * FROM newsletter_subscribers ORDER BY id DESC LIMIT 200')
    .all();
  res.json({ contacts, subscribers });
});

app.post('/api/admin/upload', requireAdmin, (req: AuthedRequest, res) => {
  const filename = typeof req.body?.filename === 'string' ? req.body.filename : 'file';
  const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType.toLowerCase() : '';
  const dataBase64 = typeof req.body?.dataBase64 === 'string' ? req.body.dataBase64 : '';

  const extMap: Record<string, string> = {
    'image/png': '.png',
    'image/jpeg': '.jpg',
    'image/jpg': '.jpg',
    'image/webp': '.webp',
    'application/pdf': '.pdf',
  };

  const ext = extMap[mimeType];
  if (!ext) {
    res.status(400).json({
      error: 'Unsupported file type. Allowed: PNG, JPEG, WEBP, PDF.',
    });
    return;
  }

  const base64Body = dataBase64.includes(',') ? dataBase64.split(',')[1] : dataBase64;
  const buffer = Buffer.from(base64Body, 'base64');
  if (!buffer.length || buffer.length > 5 * 1024 * 1024) {
    res.status(400).json({ error: 'File must be between 1 byte and 5 MB.' });
    return;
  }

  const safeBase = slugify(path.basename(filename, path.extname(filename))).slice(0, 40);
  const outName = `${safeBase}-${crypto.randomBytes(6).toString('hex')}${ext}`;
  const resolvedPath = path.resolve(uploadsDir, outName);

  if (!resolvedPath.startsWith(uploadsDir + path.sep)) {
    res.status(400).json({ error: 'Invalid upload path.' });
    return;
  }

  fs.writeFileSync(resolvedPath, buffer);
  logActivity(req.user!.email, 'file_uploaded', 'upload', outName);

  res.status(201).json({
    url: `/uploads/${outName}`,
    filename: outName,
  });
});

// ---------- VITE / STATIC HOSTING ----------

async function startServer(): Promise<void> {
  const distDir = path.resolve(process.cwd(), 'dist');
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BIO-PEP full-stack server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
