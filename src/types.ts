export type ProductStatus =
  | 'approved'
  | 'approved_display'
  | 'research_only'
  | 'pending_review'
  | 'restricted'
  | 'suspended'
  | 'draft';

export interface ProductVariant {
  id: string;
  label: string;
  skuSuffix: string;
  priceDelta: number;
  inventory: number;
}

export interface ProductSpecification {
  key: string;
  value: string;
}

export interface ProductDocument {
  title: string;
  url: string;
  type: string;
}

export interface Product {
  id: number;
  sku: string;
  name: string;
  slug: string;
  categoryId: number;
  categoryName?: string;
  categorySlug?: string;
  shortDescription: string;
  detailedDescription: string;
  price: number | null;
  currency: string;
  inventory: number;
  status: ProductStatus;
  regulatoryStatus: string;
  featured: boolean;
  imageUrl: string;
  gallery: string[];
  variants: ProductVariant[];
  specifications: ProductSpecification[];
  documentation: ProductDocument[];
  importantInfo: string;
  warnings: string;
  allowedCountries: string[];
  restrictedCountries: string[];
  metaTitle: string;
  metaDescription: string;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  parentId: number | null;
  description: string;
  imageUrl: string;
  sortOrder: number;
  productCount?: number;
}

export interface User {
  id: number;
  email: string;
  fullName: string;
  phone: string;
  role: 'customer' | 'admin';
  createdAt: string;
}

export interface Address {
  id: number;
  userId: number;
  label: string;
  fullName: string;
  phone: string;
  country: string;
  state: string;
  city: string;
  street: string;
  postalCode: string;
  isDefault: boolean;
}

export interface BillingAddress {
  fullName: string;
  email: string;
  phone: string;
  country: string;
  state: string;
  city: string;
  street: string;
  postalCode: string;
}

export interface CartItem {
  productId: number;
  variantId?: string;
  quantity: number;
}

export interface ValidatedCartLine {
  productId: number;
  sku: string;
  name: string;
  slug: string;
  imageUrl: string;
  variantId?: string;
  variantLabel?: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  eligible: boolean;
  reason?: string;
}

export interface OrderItem {
  productId: number;
  sku: string;
  name: string;
  variantLabel?: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  regulatoryStatus?: string;
}

export type OrderPaymentStatus =
  | 'unpaid'
  | 'pending_verification'
  | 'paid'
  | 'failed'
  | 'refunded';

export type OrderFulfillmentStatus =
  | 'pending'
  | 'payment_pending'
  | 'paid'
  | 'processing'
  | 'shipped'
  | 'completed'
  | 'cancelled'
  | 'refunded';

export interface Order {
  id: string;
  userId: number | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  country: string;
  state: string;
  city: string;
  street: string;
  postalCode: string;
  billing?: BillingAddress | null;
  items: OrderItem[];
  subtotal: number;
  shippingCost: number;
  taxAmount: number;
  totalAmount: number;
  currency: string;
  status: OrderFulfillmentStatus;
  paymentStatus: OrderPaymentStatus;
  paymentReference?: string;
  refundStatus: 'none' | 'requested' | 'refunded';
  paymentMode: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface FeaturedCollectionItem {
  id: string;
  title: string;
  description: string;
  buttonText: string;
  link: string;
}

export interface PromoCardItem {
  id: string;
  title: string;
  description: string;
  buttonText: string;
  bgColor: string;
  link: string;
  enabled: boolean;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface TrustBenefitItem {
  id: string;
  title: string;
  description: string;
}

export interface HomepageContent {
  announcementBar: string;
  heroHeadline: string;
  heroDescription: string;
  heroButtonText: string;
  trustBenefits: TrustBenefitItem[];
  featuredCollectionsTitle: string;
  featuredCollectionsSubtitle: string;
  featuredCollections: FeaturedCollectionItem[];
  whySection: {
    heading: string;
    paragraphs: string[];
    bullets: string[];
    imageUrl: string;
    linkLabel: string;
    linkTarget: string;
  };
  promoSection: {
    heading: string;
    subtitle: string;
    cards: PromoCardItem[];
  };
  faqSection: {
    heading: string;
    items: FaqItem[];
  };
  newsletterSection: {
    heading: string;
    description: string;
    consentLabel: string;
    buttonText: string;
  };
  footer: {
    aboutText: string;
    copyrightText: string;
  };
}

export interface CountryOption {
  code: string;
  name: string;
}

export interface SiteSettings {
  siteName: string;
  tagline: string;
  logoUrl: string;
  currency: string;
  language: string;
  contactEmail: string;
  contactPhone: string;
  contactAddress: string;
  shippingEnabled: boolean;
  flatShippingRate: number;
  freeShippingThreshold: number;
  taxEnabled: boolean;
  taxRatePercent: number;
  paymentSandboxMode: boolean;
  livePaymentsEnabled: boolean;
  wholesalePurchasingEnabled: boolean;
  seoTitle: string;
  seoDescription: string;
  supportedCountries: CountryOption[];
}

export interface LegalPage {
  slug: string;
  title: string;
  lastUpdated: string;
  content: string;
}

export interface AdminOverview {
  totalProducts: number;
  totalCategories: number;
  totalOrders: number;
  totalCustomers: number;
  pendingOrders: number;
  completedOrders: number;
  totalSales: number;
  newsletterCount: number;
  contactCount: number;
  configWarnings?: string[];
  recentActivity: Array<{
    id: number;
    actorEmail: string;
    action: string;
    targetType: string;
    targetId: string;
    details: string;
    createdAt: string;
  }>;
}

export type PaymentMethod = 'card' | 'bank_transfer' | 'bitcoin' | 'sandbox_test';

export type BitcoinProviderType =
  | 'unconfigured'
  | 'btcpay'
  | 'coinbase_commerce'
  | 'opennode';

export type BitcoinNetwork = 'bitcoin_mainnet' | 'bitcoin_testnet';

export type PaymentTransactionStatus =
  | 'disabled_pending_review'
  | 'awaiting_payment'
  | 'confirming'
  | 'paid_verified'
  | 'underpaid'
  | 'overpaid'
  | 'expired'
  | 'failed'
  | 'refund_requested'
  | 'refunded';

export type RegulatoryApprovalStatus =
  | 'pending_legal_review'
  | 'restricted_jurisdiction'
  | 'approved_with_counsel';

export interface PaymentSettings {
  cardEnabled: boolean;
  bankTransferEnabled: boolean;
  bitcoinLegalApproved: boolean;
  bitcoinProvider: BitcoinProviderType;
  bitcoinNetwork: BitcoinNetwork;
  requiredConfirmations: number;
  invoiceExpiryMinutes: number;
  supportedCurrencies: string[];
  operatorJurisdiction: string;
  restrictedJurisdictions: string[];
  regulatoryApprovalStatus: RegulatoryApprovalStatus;
  regulatoryReviewNotes: string;
  legalCounselSignoffDate: string;
}

export interface PublicPaymentConfig {
  checkoutEnabled: boolean;
  disabledReason: string;
  sandboxMode: boolean;
  cardEnabled: boolean;
  bankTransferEnabled: boolean;
  supportedCurrencies: string[];
  bitcoin: {
    serverFlagEnabled: boolean;
    active: boolean;
    legalApproved: boolean;
    provider: BitcoinProviderType;
    network: BitcoinNetwork;
    requiredConfirmations: number;
    invoiceExpiryMinutes: number;
    operatorJurisdiction: string;
    restrictedJurisdictions: string[];
    regulatoryApprovalStatus: RegulatoryApprovalStatus;
    regulatoryReviewNotes: string;
    disabledReasons: string[];
  };
}

export interface PaymentTransaction {
  id: string;
  orderId: string;
  paymentMethod: PaymentMethod;
  provider: string;
  providerInvoiceId: string;
  currency: string;
  fiatAmount: number;
  btcAmount: string;
  exchangeRateUsd: number | null;
  network: BitcoinNetwork;
  paymentAddress: string;
  paymentUri: string;
  status: PaymentTransactionStatus;
  confirmations: number;
  requiredConfirmations: number;
  txHash: string;
  amountReceivedBtc: string;
  expiresAt: string;
  verifiedAt: string;
  refundStatus: 'none' | 'requested' | 'refunded';
  refundReference: string;
  rawProviderStatus: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminPaymentOverview {
  settings: PaymentSettings;
  envStatus: {
    bitcoinPaymentsEnabledFlag: boolean;
    envProvider: string;
    hasProviderUrl: boolean;
    hasProviderApiKey: boolean;
    hasWebhookSecret: boolean;
  };
  activationCheck: {
    active: boolean;
    reasons: string[];
  };
  transactions: PaymentTransaction[];
  webhookEvents: Array<{
    eventId: string;
    provider: string;
    invoiceId: string;
    orderId: string;
    eventType: string;
    signatureVerified: boolean;
    payloadSummary: string;
    processedAt: string;
  }>;
}

