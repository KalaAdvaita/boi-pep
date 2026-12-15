import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  HomepageContent,
  LegalPage,
  SiteSettings,
} from '../src/types.ts';
import { SEED_CATEGORIES, SEED_PRODUCTS } from './catalogSeed.ts';

const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

export const db = new DatabaseSync(path.join(dataDir, 'biopep.db'));
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL DEFAULT 'customer',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS password_resets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      token_hash TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS addresses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      label TEXT NOT NULL DEFAULT 'Primary',
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      country TEXT NOT NULL,
      state TEXT NOT NULL,
      city TEXT NOT NULL,
      street TEXT NOT NULL,
      postal_code TEXT NOT NULL,
      is_default INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      parent_id INTEGER,
      description TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (parent_id) REFERENCES categories(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sku TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      category_id INTEGER NOT NULL,
      short_description TEXT NOT NULL DEFAULT '',
      detailed_description TEXT NOT NULL DEFAULT '',
      price REAL,
      currency TEXT NOT NULL DEFAULT 'USD',
      inventory INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending_review',
      regulatory_status TEXT NOT NULL DEFAULT '',
      featured INTEGER NOT NULL DEFAULT 0,
      image_url TEXT NOT NULL DEFAULT '',
      gallery_json TEXT NOT NULL DEFAULT '[]',
      variants_json TEXT NOT NULL DEFAULT '[]',
      specifications_json TEXT NOT NULL DEFAULT '[]',
      documentation_json TEXT NOT NULL DEFAULT '[]',
      important_info TEXT NOT NULL DEFAULT '',
      warnings TEXT NOT NULL DEFAULT '',
      allowed_countries_json TEXT NOT NULL DEFAULT '["US"]',
      restricted_countries_json TEXT NOT NULL DEFAULT '[]',
      meta_title TEXT NOT NULL DEFAULT '',
      meta_description TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      user_id INTEGER,
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      customer_phone TEXT NOT NULL DEFAULT '',
      country TEXT NOT NULL,
      state TEXT NOT NULL,
      city TEXT NOT NULL,
      street TEXT NOT NULL,
      postal_code TEXT NOT NULL,
      items_json TEXT NOT NULL,
      subtotal REAL NOT NULL,
      shipping_cost REAL NOT NULL,
      tax_amount REAL NOT NULL,
      total_amount REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'USD',
      status TEXT NOT NULL DEFAULT 'pending',
      payment_status TEXT NOT NULL DEFAULT 'unpaid',
      refund_status TEXT NOT NULL DEFAULT 'none',
      payment_mode TEXT NOT NULL DEFAULT 'sandbox_test',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS newsletter_subscribers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      consent_given INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS site_content (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS activity_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_email TEXT NOT NULL,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payment_transactions (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL,
      payment_method TEXT NOT NULL,
      provider TEXT NOT NULL,
      provider_invoice_id TEXT NOT NULL DEFAULT '',
      currency TEXT NOT NULL DEFAULT 'USD',
      fiat_amount REAL NOT NULL,
      btc_amount TEXT NOT NULL DEFAULT '',
      exchange_rate_usd REAL,
      network TEXT NOT NULL DEFAULT 'bitcoin_mainnet',
      payment_address TEXT NOT NULL DEFAULT '',
      payment_uri TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'disabled_pending_review',
      confirmations INTEGER NOT NULL DEFAULT 0,
      required_confirmations INTEGER NOT NULL DEFAULT 3,
      tx_hash TEXT NOT NULL DEFAULT '',
      amount_received_btc TEXT NOT NULL DEFAULT '0',
      expires_at TEXT NOT NULL DEFAULT '',
      verified_at TEXT NOT NULL DEFAULT '',
      refund_status TEXT NOT NULL DEFAULT 'none',
      refund_reference TEXT NOT NULL DEFAULT '',
      raw_provider_status TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS payment_webhook_events (
      event_id TEXT PRIMARY KEY,
      provider TEXT NOT NULL,
      invoice_id TEXT NOT NULL DEFAULT '',
      order_id TEXT NOT NULL DEFAULT '',
      event_type TEXT NOT NULL,
      signature_verified INTEGER NOT NULL DEFAULT 0,
      payload_summary TEXT NOT NULL DEFAULT '',
      processed_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS carts (
      cart_id TEXT PRIMARY KEY,
      user_id INTEGER,
      items_json TEXT NOT NULL DEFAULT '[]',
      country TEXT NOT NULL DEFAULT 'US',
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id TEXT NOT NULL,
      product_id INTEGER NOT NULL,
      sku TEXT NOT NULL,
      name TEXT NOT NULL,
      variant_id TEXT NOT NULL DEFAULT '',
      variant_label TEXT NOT NULL DEFAULT '',
      unit_price REAL NOT NULL,
      quantity INTEGER NOT NULL,
      line_total REAL NOT NULL,
      regulatory_status TEXT NOT NULL DEFAULT '',
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
    );
  `);

  const orderColumns = db
    .prepare('PRAGMA table_info(orders)')
    .all() as Array<{ name: string }>;
  if (!orderColumns.some((c) => c.name === 'payment_status')) {
    db.exec("ALTER TABLE orders ADD COLUMN payment_status TEXT NOT NULL DEFAULT 'unpaid';");
  }
  if (!orderColumns.some((c) => c.name === 'billing_json')) {
    db.exec("ALTER TABLE orders ADD COLUMN billing_json TEXT NOT NULL DEFAULT '{}';");
  }
  if (!orderColumns.some((c) => c.name === 'payment_reference')) {
    db.exec("ALTER TABLE orders ADD COLUMN payment_reference TEXT NOT NULL DEFAULT '';");
  }
  if (!orderColumns.some((c) => c.name === 'idempotency_key')) {
    db.exec("ALTER TABLE orders ADD COLUMN idempotency_key TEXT NOT NULL DEFAULT '';");
  }
  db.exec(
    "CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_idempotency ON orders(idempotency_key) WHERE idempotency_key != '';"
  );

  seedInitialData();
  syncEnvAdmin();
}

function syncEnvAdmin(): void {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD?.trim();
  if (!adminEmail || !adminPassword) return;

  const existing = db
    .prepare('SELECT id FROM users WHERE email = ?')
    .get(adminEmail) as { id: number } | undefined;
  const now = new Date().toISOString();
  const pwHash = hashPassword(adminPassword);

  if (existing) {
    db.prepare(
      'UPDATE users SET password_hash = ?, role = ? WHERE id = ?'
    ).run(pwHash, 'admin', existing.id);
  } else {
    db.prepare(
      'INSERT INTO users (email, password_hash, full_name, phone, role, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(adminEmail, pwHash, 'BIO-PEP Administrator', '', 'admin', now);
  }
}

export function logActivity(
  actorEmail: string,
  action: string,
  targetType: string,
  targetId: string,
  details = ''
): void {
  db.prepare(
    'INSERT INTO activity_log (actor_email, action, target_type, target_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(
    actorEmail,
    action,
    targetType,
    targetId,
    details,
    new Date().toISOString()
  );
}

const DEFAULT_HOMEPAGE: HomepageContent = {
  announcementBar: 'PREMIUM QUALITY • RESEARCH-FOCUSED PRODUCT COLLECTIONS',
  heroHeadline: 'Premium Science-Inspired Product Collections',
  heroDescription:
    'Discover a carefully organized collection of products through a transparent, modern shopping experience.',
  heroButtonText: 'SHOP ALL PRODUCTS',
  trustBenefits: [
    {
      id: 'quality-info',
      title: 'QUALITY INFORMATION',
      description:
        'Each product listing presents structured technical specifications, handling notes, and accessible documentation managed directly by our team.',
    },
    {
      id: 'secure-shopping',
      title: 'SECURE SHOPPING',
      description:
        'Server-validated inventory, transparent checkout totals, and country-level eligibility checks protect every order.',
    },
    {
      id: 'transparent-details',
      title: 'TRANSPARENT PRODUCT DETAILS',
      description:
        'Clear regulatory classifications, plain-language disclaimers, and organized product records with zero unsupported claims.',
    },
  ],
  featuredCollectionsTitle: 'Featured Product Collections',
  featuredCollectionsSubtitle: 'Explore selected products and collections.',
  featuredCollections: [
    {
      id: 'col-1',
      title: 'Anti-Aging & Cellular Health',
      description:
        'Cellular-focused reference compounds including GHK-Cu, Epithalon, MOTS-c, Glow, Klow, and SS-31.',
      buttonText: 'Explore Collection',
      link: '/shop?category=anti-aging-cellular-health',
    },
    {
      id: 'col-2',
      title: 'Muscle Development',
      description:
        'Cataloged compounds and blends including BPC-157, CJC-1295, GHRP- 2, and Super Human Blend.',
      buttonText: 'Explore Collection',
      link: '/shop?category=muscle-development',
    },
    {
      id: 'col-3',
      title: 'Weight Loss',
      description:
        'Metabolic pathway reference listings including 5 AM, Lipo-C, Retatrutide, and Tirzepatide series.',
      buttonText: 'Explore Collection',
      link: '/shop?category=weight-loss',
    },
    {
      id: 'col-4',
      title: 'Mood, Sleep & Clarity',
      description:
        'Focus, clarity, mood, and circadian listings including Semax, SELANK, OT2, PI-10, and KS-10.',
      buttonText: 'Explore Collection',
      link: '/shop?category=mood-and-sleep',
    },
    {
      id: 'col-5',
      title: 'Bac Water',
      description:
        'Sterile bacteriostatic water vials (3ml and 10ml) containing 0.9% benzyl alcohol.',
      buttonText: 'Shop Diluents',
      link: '/shop?category=bac-water',
    },
    {
      id: 'col-6',
      title: 'Immunity & Sexual Health',
      description:
        'Catalog entries across Immunity and Sexual Health including Vitamin B12 – Injection 10 and PT-141.',
      buttonText: 'Explore Collection',
      link: '/shop?category=sexual-health',
    },
  ],
  whySection: {
    heading: 'Why Choose BIO-PEP?',
    paragraphs: [
      'BIO-PEP is built around clarity, responsible cataloging, and transparent e-commerce operations. Every product record separates approved retail collections from restricted or review-pending materials.',
      'We focus on clean product organization, accurate inventory visibility, and accessible specifications that customers and laboratories can review before placing an order.',
    ],
    bullets: [
      'Transparent product information and structured technical specifications',
      'Organized product collections with clear regulatory status labels',
      'Accessible documentation and handling notes directly on product pages',
      'Secure shopping experience with destination-country eligibility checks',
    ],
    imageUrl: '/src/assets/images/biopep_why_laboratory_1796940377306.jpg',
    linkLabel: 'Review Regulatory & Product Information',
    linkTarget: '/legal/regulatory-information',
  },
  promoSection: {
    heading: 'Explore BIO-PEP Collections',
    subtitle: 'Discover product collections and available purchasing options.',
    cards: [
      {
        id: 'promo-standard',
        title: 'STANDARD COLLECTIONS',
        description:
          'Browse approved laboratory diluents, bacteriostatic water vials, and cosmetic-grade preparations ready for standard checkout.',
        buttonText: 'Explore',
        bgColor: '#07558C',
        link: '/shop?status=approved',
        enabled: true,
      },
      {
        id: 'promo-featured',
        title: 'FEATURED COLLECTIONS',
        description:
          'View curated flagship BIO-PEP catalog entries organized by category, SKU, and regulatory availability.',
        buttonText: 'Shop Collections',
        bgColor: '#C25E00',
        link: '/shop?sort=featured',
        enabled: true,
      },
      {
        id: 'promo-wholesale',
        title: 'WHOLESALE INFORMATION',
        description:
          'Institutional and commercial inquiries require manual compliance verification before wholesale pricing or accounts are enabled.',
        buttonText: 'Contact',
        bgColor: '#2E5E4E',
        link: '/contact?subject=Wholesale+Inquiry',
        enabled: true,
      },
    ],
  },
  faqSection: {
    heading: 'Frequently Asked Questions',
    items: [
      {
        id: 'faq-1',
        question: 'What information is available about BIO-PEP products?',
        answer:
          'Each product page provides a structured Technical Specifications & Data table including Product Name, SKU / Product ID, Category, Availability, Regular Price, safety and handling notices, and regional sales eligibility.',
      },
      {
        id: 'faq-2',
        question: 'How can I find product documentation?',
        answer:
          'When documentation is published for an item, direct links appear in the Available Documentation panel on the product detail page. Administrators can upload or update verified PDF documents at any time.',
      },
      {
        id: 'faq-3',
        question: 'What payment options are supported?',
        answer:
          'The storefront currently operates in Payment Sandbox / Test Mode for order validation and preview testing. Live merchant payment processing remains disabled until merchant authorization and regulatory approvals are finalized.',
      },
      {
        id: 'faq-4',
        question: 'Which countries can receive orders?',
        answer:
          'Product availability varies by destination country. Select your shipping country in the shop filter or on any product page to verify real-time eligibility before adding items to your cart.',
      },
      {
        id: 'faq-5',
        question: 'How can I contact customer support?',
        answer:
          'Use our Contact page to submit an inquiry directly to the BIO-PEP team. Direct contact details displayed in the footer can be configured in the Admin Dashboard.',
      },
    ],
  },
  newsletterSection: {
    heading: 'Join the BIO-PEP Community',
    description:
      'Stay informed about new collections, product information, and company updates.',
    consentLabel:
      'I agree to receive informational updates from BIO-PEP in accordance with the Privacy Policy.',
    buttonText: 'Subscribe',
  },
  footer: {
    aboutText:
      'BIO-PEP — Science. Wellness. Innovation. Organized product collections with transparent technical specifications and compliance-aware e-commerce controls.',
    copyrightText: `© ${new Date().getFullYear()} BIO-PEP. All rights reserved.`,
  },
};

const DEFAULT_SETTINGS: SiteSettings = {
  siteName: 'BIO-PEP',
  tagline: 'Science. Wellness. Innovation.',
  logoUrl: '',
  currency: 'USD',
  language: 'en',
  contactEmail: '',
  contactPhone: '',
  contactAddress: '',
  shippingEnabled: true,
  flatShippingRate: 14.95,
  freeShippingThreshold: 150,
  taxEnabled: true,
  taxRatePercent: 8.25,
  paymentSandboxMode: true,
  livePaymentsEnabled: false,
  wholesalePurchasingEnabled: false,
  seoTitle: 'BIO-PEP — Science. Wellness. Innovation.',
  seoDescription:
    'Explore BIO-PEP scientific-inspired product collections with transparent technical specifications and compliance-aware shopping.',
  supportedCountries: [
    { code: 'US', name: 'United States' },
    { code: 'CA', name: 'Canada' },
    { code: 'GB', name: 'United Kingdom' },
    { code: 'AU', name: 'Australia' },
    { code: 'DE', name: 'Germany' },
    { code: 'FR', name: 'France' },
    { code: 'JP', name: 'Japan' },
  ],
};

const DEFAULT_LEGAL_PAGES: Record<string, LegalPage> = {
  'privacy-policy': {
    slug: 'privacy-policy',
    title: 'Privacy Policy',
    lastUpdated: '2026-12-10',
    content: `[Legal Review Required — Configure your final Privacy Policy in the Admin Dashboard before public launch.]

1. Information We Collect
BIO-PEP collects only the information necessary to manage customer accounts, process sandbox or approved orders, respond to contact inquiries, and record newsletter consent.

2. How Information Is Used
Account details, shipping addresses, and order records are used solely to fulfill requests, verify regional product eligibility, and provide customer support.

3. Payment Security
BIO-PEP never stores raw payment card numbers or security codes on its servers.

4. Data Requests
Customers may review or update profile and address information directly inside My Account or submit a data inquiry via the Contact page.`,
  },
  'terms-and-conditions': {
    slug: 'terms-and-conditions',
    title: 'Terms and Conditions',
    lastUpdated: '2026-12-10',
    content: `[Legal Review Required — Customize Terms and Conditions in the Admin Dashboard prior to commercial operation.]

1. Acceptance of Terms
By accessing the BIO-PEP storefront, you agree to abide by all regional eligibility rules, product classification notices, and account policies.

2. Product Eligibility & Restrictions
Certain catalog items are restricted by jurisdiction or designated for research-only review and cannot be purchased through retail checkout.

3. Pricing & Inventory
All prices, taxes, shipping rates, and inventory counts are validated server-side at checkout.`,
  },
  'shipping-policy': {
    slug: 'shipping-policy',
    title: 'Shipping Policy',
    lastUpdated: '2026-12-10',
    content: `[Legal Review Required — Confirm carrier contracts and regional fulfillment terms before enabling live shipping.]

1. Shipping Availability
Shipping eligibility is determined per product and per destination country. Products restricted in your selected destination cannot enter checkout.

2. Rates & Thresholds
Shipping rates and free-shipping thresholds are configured by the store administrator and calculated transparently in the cart and checkout summary.`,
  },
  'return-refund-policy': {
    slug: 'return-refund-policy',
    title: 'Return and Refund Policy',
    lastUpdated: '2026-12-10',
    content: `[Legal Review Required — Finalize return eligibility criteria in the Admin Dashboard.]

1. Order Review & Refunds
Eligible unopened items may be reviewed for return or refund through customer support. Administrators can track and update refund status directly in Order Management.

2. Damaged or Incorrect Items
Please report any fulfillment discrepancy using your Order ID via the Contact page.`,
  },
  'product-disclaimer': {
    slug: 'product-disclaimer',
    title: 'Product Disclaimer',
    lastUpdated: '2026-12-10',
    content: `[Legal Review Required]

1. No Medical Advice
Nothing on the BIO-PEP website constitutes medical, diagnostic, therapeutic, or clinical advice. BIO-PEP does not provide dosage recommendations or treatment guidance.

2. Research-Use-Only Classifications
Items marked as Research-Only or Pending Compliance Review are not represented as suitable for human or veterinary consumption, and retail checkout for such items is disabled.

3. No Unverified Claims
BIO-PEP does not claim FDA approval, clinical validation, or third-party certification unless genuine supporting documentation is explicitly attached by an administrator.`,
  },
  'regulatory-information': {
    slug: 'regulatory-information',
    title: 'Regulatory Information',
    lastUpdated: '2026-12-10',
    content: `[Legal Review Required — Review local, federal, and international regulations governing each product category.]

1. Product-Level Status Controls
Every BIO-PEP catalog record carries an explicit regulatory status:
- Approved for Sale: Eligible for checkout in explicitly permitted countries.
- Research-Only: Restricted reference listing; retail checkout is blocked.
- Pending Compliance Review / Suspended: Temporarily unavailable for purchase pending documentation or legal review.

2. Country-Level Controls
Administrators define allowed and restricted destination countries per SKU. Server-side checkout validation blocks any restricted item before an order is created.`,
  },
  'cookie-policy': {
    slug: 'cookie-policy',
    title: 'Cookie Policy',
    lastUpdated: '2026-12-10',
    content: `[Legal Review Required]

1. Essential Storage
BIO-PEP uses essential browser storage strictly to preserve your shopping cart items and selected shipping country preference across page views.

2. Authentication Security
Authenticated sessions use server-verified authorization tokens held securely in application memory without storing sensitive credentials in third-party ad trackers.`,
  },
};

function seedInitialData(): void {
  const now = new Date().toISOString();

  const upsertContent = db.prepare(
    'INSERT OR IGNORE INTO site_content (key, value_json, updated_at) VALUES (?, ?, ?)'
  );
  upsertContent.run('settings', JSON.stringify(DEFAULT_SETTINGS), now);
  upsertContent.run('legal_pages', JSON.stringify(DEFAULT_LEGAL_PAGES), now);
  upsertContent.run(
    'payment_settings',
    JSON.stringify({
      cardEnabled: false,
      bankTransferEnabled: false,
      bitcoinLegalApproved: false,
      bitcoinProvider: 'unconfigured',
      bitcoinNetwork: 'bitcoin_mainnet',
      requiredConfirmations: 3,
      invoiceExpiryMinutes: 15,
      supportedCurrencies: ['USD'],
      operatorJurisdiction: 'NP',
      restrictedJurisdictions: ['NP'],
      regulatoryApprovalStatus: 'pending_legal_review',
      regulatoryReviewNotes:
        'Bitcoin payments are disabled by default (BITCOIN_PAYMENTS_ENABLED=false). Applicable regulations in Nepal and destination markets must be independently verified by legal counsel before activation.',
      legalCounselSignoffDate: '',
    }),
    now
  );

  const seedVersionRow = db
    .prepare("SELECT value_json FROM site_content WHERE key = 'seed_version'")
    .get() as { value_json: string } | undefined;

  if (seedVersionRow?.value_json === '"v4_biopep_packaging_45"') {
    return;
  }

  db.prepare(
    'INSERT INTO site_content (key, value_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at'
  ).run('homepage', JSON.stringify(DEFAULT_HOMEPAGE), now);

  const orderCount = (
    db.prepare('SELECT COUNT(*) as c FROM orders').get() as { c: number }
  ).c;

  const insertCat = db.prepare(
    `INSERT INTO categories (name, slug, parent_id, description, image_url, sort_order, created_at)
     VALUES (?, ?, NULL, ?, ?, ?, ?)
     ON CONFLICT(slug) DO UPDATE SET
       name = excluded.name,
       description = excluded.description,
       image_url = excluded.image_url,
       sort_order = excluded.sort_order`
  );

  const insertProd = db.prepare(`
    INSERT INTO products (
      sku, name, slug, category_id, short_description, detailed_description,
      price, currency, inventory, status, regulatory_status, featured,
      image_url, gallery_json, variants_json, specifications_json, documentation_json,
      important_info, warnings, allowed_countries_json, restricted_countries_json,
      meta_title, meta_description, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(slug) DO UPDATE SET
      sku = excluded.sku,
      name = excluded.name,
      category_id = excluded.category_id,
      short_description = excluded.short_description,
      detailed_description = excluded.detailed_description,
      price = excluded.price,
      currency = excluded.currency,
      inventory = excluded.inventory,
      status = excluded.status,
      regulatory_status = excluded.regulatory_status,
      featured = excluded.featured,
      image_url = excluded.image_url,
      gallery_json = excluded.gallery_json,
      variants_json = excluded.variants_json,
      specifications_json = excluded.specifications_json,
      important_info = excluded.important_info,
      warnings = excluded.warnings,
      allowed_countries_json = excluded.allowed_countries_json,
      restricted_countries_json = excluded.restricted_countries_json,
      meta_title = excluded.meta_title,
      meta_description = excluded.meta_description,
      updated_at = excluded.updated_at
  `);

  db.exec('BEGIN');
  try {
    if (orderCount === 0) {
      db.exec('DELETE FROM products;');
      db.exec('DELETE FROM categories;');
      db.exec("DELETE FROM sqlite_sequence WHERE name IN ('products', 'categories');");
    } else {
      // Remove legacy demo kit if no orders were created referencing it
      db.prepare("DELETE FROM products WHERE slug = 'sterile-amber-ampoule-storage-kit'").run();
    }

    const catIds = new Map<string, number>();
    for (const c of SEED_CATEGORIES) {
      insertCat.run(c.name, c.slug, c.description, c.imageUrl, c.sortOrder, now);
      const row = db
        .prepare('SELECT id FROM categories WHERE slug = ?')
        .get(c.slug) as { id: number };
      catIds.set(c.key, row.id);
    }

    for (const p of SEED_PRODUCTS) {
      const catId = catIds.get(p.categoryKey)!;
      const catDef = SEED_CATEGORIES.find((c) => c.key === p.categoryKey)!;
      const specs = [
        { key: 'Product Name', value: p.name },
        { key: 'SKU / Product ID', value: p.sku },
        { key: 'Category', value: catDef.name },
        { key: 'Displayed Price', value: `$${p.price.toFixed(2)}` },
        { key: 'Bottle Label Text', value: p.labelText },
        { key: 'Verification Status', value: p.regulatoryStatus },
      ];
      if (p.manualReviewNote) {
        specs.push({ key: 'Manual Review Flag', value: p.manualReviewNote });
      }

      const importantInfo = p.manualReviewNote
        ? `${p.manualReviewNote} Store and handle only under qualified review protocols.`
        : 'Listed strictly from uploaded storefront catalog records. Retail checkout remains disabled until independent destination-market compliance verification is completed.';

      const warnings =
        'PENDING VERIFICATION: Online purchasing, checkout, and payment are disabled until sales eligibility is independently verified for the destination market.';

      insertProd.run(
        p.sku,
        p.name,
        p.slug,
        catId,
        p.shortDescription,
        p.detailedDescription,
        p.price,
        'USD',
        p.inventory,
        p.status,
        p.regulatoryStatus,
        p.featured,
        p.imageUrl,
        JSON.stringify([p.imageUrl]),
        JSON.stringify([]),
        JSON.stringify(specs),
        JSON.stringify([]),
        importantInfo,
        warnings,
        JSON.stringify([]),
        JSON.stringify(['US', 'CA', 'GB', 'AU', 'DE', 'FR', 'JP']),
        `${p.name} | BIO-PEP`,
        p.shortDescription,
        now,
        now
      );
    }

    db.prepare(
      'INSERT INTO site_content (key, value_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at'
    ).run('seed_version', JSON.stringify('v4_biopep_packaging_45'), now);

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
