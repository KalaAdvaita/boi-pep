import type {
  BillingAddress,
  CartItem,
  HomepageContent,
  LegalPage,
  Order,
  OrderItem,
  Product,
  ProductStatus,
  SiteSettings,
  ValidatedCartLine,
} from '../src/types.ts';
import { db } from './db.ts';

export function parseJsonSafe<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function mapProductRow(row: Record<string, unknown>): Product {
  return {
    id: Number(row.id),
    sku: String(row.sku),
    name: String(row.name),
    slug: String(row.slug),
    categoryId: Number(row.category_id),
    categoryName: row.category_name ? String(row.category_name) : undefined,
    categorySlug: row.category_slug ? String(row.category_slug) : undefined,
    shortDescription: String(row.short_description ?? ''),
    detailedDescription: String(row.detailed_description ?? ''),
    price: row.price === null || row.price === undefined ? null : Number(row.price),
    currency: String(row.currency ?? 'USD'),
    inventory: Number(row.inventory ?? 0),
    status: String(row.status) as ProductStatus,
    regulatoryStatus: String(row.regulatory_status ?? ''),
    featured: Boolean(row.featured),
    imageUrl: String(row.image_url ?? ''),
    gallery: parseJsonSafe<string[]>(String(row.gallery_json ?? '[]'), []),
    variants: parseJsonSafe(String(row.variants_json ?? '[]'), []),
    specifications: parseJsonSafe(String(row.specifications_json ?? '[]'), []),
    documentation: parseJsonSafe(String(row.documentation_json ?? '[]'), []),
    importantInfo: String(row.important_info ?? ''),
    warnings: String(row.warnings ?? ''),
    allowedCountries: parseJsonSafe<string[]>(
      String(row.allowed_countries_json ?? '[]'),
      []
    ),
    restrictedCountries: parseJsonSafe<string[]>(
      String(row.restricted_countries_json ?? '[]'),
      []
    ),
    metaTitle: String(row.meta_title ?? ''),
    metaDescription: String(row.meta_description ?? ''),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function mapOrderRow(row: Record<string, unknown>): Order {
  const rawBilling = parseJsonSafe<Partial<BillingAddress> | null>(
    String(row.billing_json ?? ''),
    null
  );
  const billing: BillingAddress | null =
    rawBilling && rawBilling.fullName
      ? {
          fullName: String(rawBilling.fullName || ''),
          email: String(rawBilling.email || ''),
          phone: String(rawBilling.phone || ''),
          country: String(rawBilling.country || ''),
          state: String(rawBilling.state || ''),
          city: String(rawBilling.city || ''),
          street: String(rawBilling.street || ''),
          postalCode: String(rawBilling.postalCode || ''),
        }
      : null;

  return {
    id: String(row.id),
    userId: row.user_id === null || row.user_id === undefined ? null : Number(row.user_id),
    customerName: String(row.customer_name),
    customerEmail: String(row.customer_email),
    customerPhone: String(row.customer_phone ?? ''),
    country: String(row.country),
    state: String(row.state),
    city: String(row.city),
    street: String(row.street),
    postalCode: String(row.postal_code),
    billing,
    items: parseJsonSafe<OrderItem[]>(String(row.items_json ?? '[]'), []),
    subtotal: Number(row.subtotal),
    shippingCost: Number(row.shipping_cost),
    taxAmount: Number(row.tax_amount),
    totalAmount: Number(row.total_amount),
    currency: String(row.currency ?? 'USD'),
    status: String(row.status) as Order['status'],
    paymentStatus: String(row.payment_status ?? 'unpaid') as Order['paymentStatus'],
    paymentReference: String(row.payment_reference ?? ''),
    refundStatus: String(row.refund_status) as Order['refundStatus'],
    paymentMode: String(row.payment_mode ?? 'sandbox_test'),
    notes: String(row.notes ?? ''),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function getSiteContent<T>(key: string, fallback: T): T {
  const row = db
    .prepare('SELECT value_json FROM site_content WHERE key = ?')
    .get(key) as { value_json: string } | undefined;
  if (!row) return fallback;
  return parseJsonSafe<T>(row.value_json, fallback);
}

export function setSiteContent(key: string, value: unknown): void {
  db.prepare(
    'INSERT INTO site_content (key, value_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at'
  ).run(key, JSON.stringify(value), new Date().toISOString());
}

export function getSettings(): SiteSettings {
  return getSiteContent<SiteSettings>('settings', {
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
    seoDescription: '',
    supportedCountries: [{ code: 'US', name: 'United States' }],
  });
}

export function getHomepage(): HomepageContent {
  return getSiteContent<HomepageContent>('homepage', {} as HomepageContent);
}

export function getLegalPages(): Record<string, LegalPage> {
  return getSiteContent<Record<string, LegalPage>>('legal_pages', {});
}

export function getPaymentSettings(): import('../src/types.ts').PaymentSettings {
  return getSiteContent<import('../src/types.ts').PaymentSettings>('payment_settings', {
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
      'Bitcoin payments are disabled by default pending independent legal authorization.',
    legalCounselSignoffDate: '',
  });
}

export function mapPaymentTxRow(
  row: Record<string, unknown>
): import('../src/types.ts').PaymentTransaction {
  return {
    id: String(row.id),
    orderId: String(row.order_id),
    paymentMethod: String(row.payment_method) as import('../src/types.ts').PaymentMethod,
    provider: String(row.provider),
    providerInvoiceId: String(row.provider_invoice_id ?? ''),
    currency: String(row.currency ?? 'USD'),
    fiatAmount: Number(row.fiat_amount ?? 0),
    btcAmount: String(row.btc_amount ?? ''),
    exchangeRateUsd:
      row.exchange_rate_usd === null || row.exchange_rate_usd === undefined
        ? null
        : Number(row.exchange_rate_usd),
    network: String(row.network ?? 'bitcoin_mainnet') as import('../src/types.ts').BitcoinNetwork,
    paymentAddress: String(row.payment_address ?? ''),
    paymentUri: String(row.payment_uri ?? ''),
    status: String(row.status) as import('../src/types.ts').PaymentTransactionStatus,
    confirmations: Number(row.confirmations ?? 0),
    requiredConfirmations: Number(row.required_confirmations ?? 3),
    txHash: String(row.tx_hash ?? ''),
    amountReceivedBtc: String(row.amount_received_btc ?? '0'),
    expiresAt: String(row.expires_at ?? ''),
    verifiedAt: String(row.verified_at ?? ''),
    refundStatus: String(row.refund_status ?? 'none') as 'none' | 'requested' | 'refunded',
    refundReference: String(row.refund_reference ?? ''),
    rawProviderStatus: String(row.raw_provider_status ?? ''),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function isProductEligibleForCountry(
  product: Product,
  countryCode: string
): { eligible: boolean; reason?: string } {
  if (product.status === 'approved_display') {
    return {
      eligible: false,
      reason: 'Approved for Display only — purchasing is currently unavailable.',
    };
  }
  if (product.status === 'restricted') {
    return {
      eligible: false,
      reason: 'Restricted product — online retail checkout is disabled.',
    };
  }
  if (product.status === 'research_only') {
    return {
      eligible: false,
      reason: 'Research-use-only catalog item. Online retail checkout is disabled.',
    };
  }
  if (product.status === 'pending_review') {
    return {
      eligible: false,
      reason: 'Pending Verification — currently unavailable for retail checkout.',
    };
  }
  if (product.status === 'suspended') {
    return {
      eligible: false,
      reason: 'Product suspended by compliance administration.',
    };
  }
  if (product.status !== 'approved') {
    return {
      eligible: false,
      reason: 'Product is not approved for public retail purchase.',
    };
  }
  if (product.price === null || product.price < 0) {
    return {
      eligible: false,
      reason: 'Pricing not configured for online purchase.',
    };
  }
  const code = countryCode.trim().toUpperCase();
  if (product.restrictedCountries.includes(code)) {
    return {
      eligible: false,
      reason: `Not eligible for shipment to ${code} due to regional restrictions.`,
    };
  }
  if (
    !product.allowedCountries.includes('*') &&
    !product.allowedCountries.includes(code)
  ) {
    return {
      eligible: false,
      reason: `Not currently approved for sale in ${code}.`,
    };
  }
  return { eligible: true };
}

export function validateCartItems(
  items: CartItem[],
  countryCode: string
): {
  lines: ValidatedCartLine[];
  subtotal: number;
  shippingCost: number;
  taxAmount: number;
  totalAmount: number;
  currency: string;
  hasIneligible: boolean;
  validationErrors: string[];
} {
  const settings = getSettings();
  const lines: ValidatedCartLine[] = [];
  const validationErrors: string[] = [];
  let subtotal = 0;
  let hasIneligible = false;

  const stmt = db.prepare(`
    SELECT p.*, c.name AS category_name, c.slug AS category_slug
    FROM products p
    LEFT JOIN categories c ON p.category_id = c.id
    WHERE p.id = ?
  `);

  // Aggregate duplicate (productId, variantId) lines so inventory cannot be bypassed
  const merged = new Map<string, { productId: number; variantId?: string; quantity: number }>();
  for (const item of items) {
    const pid = Number(item?.productId);
    const rawQty = Number(item?.quantity);
    if (!Number.isInteger(pid) || pid <= 0) {
      hasIneligible = true;
      validationErrors.push('Invalid product ID.');
      continue;
    }
    if (!Number.isInteger(rawQty) || rawQty < 1 || rawQty > 99) {
      hasIneligible = true;
      validationErrors.push(`Invalid quantity (${String(item?.quantity)}) for product #${pid}.`);
      continue;
    }
    const vid = typeof item.variantId === 'string' && item.variantId.trim() ? item.variantId.trim() : undefined;
    const key = `${pid}:${vid ?? ''}`;
    const existing = merged.get(key);
    if (existing) {
      existing.quantity = Math.min(99, existing.quantity + rawQty);
    } else {
      merged.set(key, { productId: pid, variantId: vid, quantity: rawQty });
    }
  }

  for (const item of merged.values()) {
    const qty = item.quantity;
    const row = stmt.get(item.productId) as
      | Record<string, unknown>
      | undefined;
    if (!row) {
      hasIneligible = true;
      validationErrors.push(`Product #${item.productId} does not exist.`);
      continue;
    }
    const product = mapProductRow(row);
    const eligibility = isProductEligibleForCountry(product, countryCode);

    let unitPrice = product.price ?? 0;
    let availableStock = product.inventory;
    let variantLabel: string | undefined;
    let sku = product.sku;
    let variantMissing = false;

    if (item.variantId) {
      const variant = product.variants.find((v) => v.id === item.variantId);
      if (variant) {
        unitPrice = Math.max(0, (product.price ?? 0) + variant.priceDelta);
        availableStock = variant.inventory;
        variantLabel = variant.label;
        sku = `${product.sku}${variant.skuSuffix}`;
      } else {
        variantMissing = true;
      }
    }

    let eligible = eligibility.eligible && !variantMissing;
    let reason = variantMissing ? 'Selected product format is no longer available.' : eligibility.reason;

    if (eligible && availableStock < qty) {
      eligible = false;
      reason =
        availableStock <= 0
          ? 'Out of stock.'
          : `Only ${availableStock} unit(s) currently available.`;
    }

    if (!eligible) {
      hasIneligible = true;
      if (reason) validationErrors.push(`${product.name}: ${reason}`);
    }

    const lineTotal = eligible ? Number((unitPrice * qty).toFixed(2)) : 0;
    if (eligible) {
      subtotal += lineTotal;
    }

    lines.push({
      productId: product.id,
      sku,
      name: product.name,
      slug: product.slug,
      imageUrl: product.imageUrl,
      variantId: item.variantId,
      variantLabel,
      unitPrice: Number(unitPrice.toFixed(2)),
      quantity: qty,
      lineTotal,
      eligible,
      reason,
    });
  }

  subtotal = Number(subtotal.toFixed(2));
  let shippingCost = 0;
  if (settings.shippingEnabled && subtotal > 0) {
    shippingCost =
      settings.freeShippingThreshold > 0 &&
      subtotal >= settings.freeShippingThreshold
        ? 0
        : Number(settings.flatShippingRate.toFixed(2));
  }

  let taxAmount = 0;
  if (settings.taxEnabled && subtotal > 0) {
    taxAmount = Number(((subtotal * settings.taxRatePercent) / 100).toFixed(2));
  }

  const totalAmount = Number((subtotal + shippingCost + taxAmount).toFixed(2));

  return {
    lines,
    subtotal,
    shippingCost,
    taxAmount,
    totalAmount,
    currency: settings.currency,
    hasIneligible,
    validationErrors,
  };
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'item';
}

export function sanitizeImageOrDocUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('/uploads/') ||
    trimmed.startsWith('/assets/') ||
    trimmed.startsWith('/src/assets/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://')
  ) {
    return trimmed;
  }
  return '';
}
