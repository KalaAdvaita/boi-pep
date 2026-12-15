import crypto from 'node:crypto';
import QRCode from 'qrcode';
import { db, logActivity } from './db.ts';
import { getPaymentSettings, getSettings, mapPaymentTxRow } from './helpers.ts';
import type {
  BitcoinNetwork,
  BitcoinProviderType,
  PaymentSettings,
  PaymentTransaction,
  PaymentTransactionStatus,
  PublicPaymentConfig,
} from '../src/types.ts';

/**
 * Hard server-side activation feature flag.
 * Remains false unless explicitly set to 'true' in server environment variables
 * AND verified alongside legal, jurisdictional, and provider checks below.
 */
export const BITCOIN_PAYMENTS_ENABLED: boolean =
  process.env.BITCOIN_PAYMENTS_ENABLED === 'true';

const ALLOWED_PROVIDER_HOSTS: Record<Exclude<BitcoinProviderType, 'unconfigured'>, string[]> = {
  btcpay: [], // validated strictly via HTTPS + public non-private host allowlist
  coinbase_commerce: ['api.commerce.coinbase.com'],
  opennode: ['api.opennode.com', 'dev-api.opennode.com'],
};

function isPrivateOrLoopbackHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    h === 'localhost' ||
    h === '0.0.0.0' ||
    h === '::1' ||
    h.endsWith('.local') ||
    h.endsWith('.internal')
  ) {
    return true;
  }
  if (/^127\./.test(h)) return true;
  if (/^10\./.test(h)) return true;
  if (/^192\.168\./.test(h)) return true;
  if (/^169\.254\./.test(h)) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(h)) return true;
  if (/^(fc|fd|fe80)/i.test(h)) return true;
  return false;
}

export function assertSafeProviderUrl(
  rawUrl: string,
  provider: Exclude<BitcoinProviderType, 'unconfigured'>
): URL {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:') {
    throw new Error('Bitcoin payment provider URL must use HTTPS.');
  }
  if (isPrivateOrLoopbackHost(parsed.hostname)) {
    throw new Error('Private or loopback provider hostnames are prohibited.');
  }
  const hostAllowlist = ALLOWED_PROVIDER_HOSTS[provider];
  if (hostAllowlist.length > 0 && !hostAllowlist.includes(parsed.hostname.toLowerCase())) {
    throw new Error(`Unexpected host for provider ${provider}.`);
  }
  return parsed;
}

export function getBitcoinEnvStatus() {
  return {
    bitcoinPaymentsEnabledFlag: BITCOIN_PAYMENTS_ENABLED,
    envProvider: process.env.BITCOIN_PROVIDER?.trim() || 'unconfigured',
    hasProviderUrl: Boolean(process.env.BITCOIN_PROVIDER_URL?.trim()),
    hasProviderApiKey: Boolean(process.env.BITCOIN_PROVIDER_API_KEY?.trim()),
    hasWebhookSecret: Boolean(process.env.BITCOIN_WEBHOOK_SECRET?.trim()),
  };
}

export function evaluateBitcoinActivation(
  paymentSettings: PaymentSettings,
  destinationCountry?: string
): { active: boolean; reasons: string[] } {
  const reasons: string[] = [];

  if (!BITCOIN_PAYMENTS_ENABLED) {
    reasons.push(
      'Server feature flag BITCOIN_PAYMENTS_ENABLED is set to false.'
    );
  }

  const opJurisdiction = (paymentSettings.operatorJurisdiction || 'NP').trim().toUpperCase();
  const restrictedSet = new Set(
    (paymentSettings.restrictedJurisdictions || ['NP']).map((c) => c.trim().toUpperCase())
  );

  if (opJurisdiction === 'NP' || restrictedSet.has(opJurisdiction)) {
    reasons.push(
      `Bitcoin payments remain disabled for operator jurisdiction (${opJurisdiction}) pending legal change and formal authorization.`
    );
  }

  if (destinationCountry) {
    const destCode = destinationCountry.trim().toUpperCase();
    if (restrictedSet.has(destCode)) {
      reasons.push(
        `Bitcoin payments are disabled for destination jurisdiction (${destCode}).`
      );
    }
  }

  if (
    !paymentSettings.bitcoinLegalApproved ||
    paymentSettings.regulatoryApprovalStatus !== 'approved_with_counsel'
  ) {
    reasons.push(
      'Independent legal review and regulatory sign-off have not approved Bitcoin acceptance.'
    );
  }

  if (paymentSettings.bitcoinProvider === 'unconfigured') {
    reasons.push('No authorized Bitcoin payment provider is configured.');
  } else {
    if (!process.env.BITCOIN_PROVIDER_API_KEY?.trim()) {
      reasons.push('Server environment secret BITCOIN_PROVIDER_API_KEY is not configured.');
    }
    if (!process.env.BITCOIN_WEBHOOK_SECRET?.trim()) {
      reasons.push('Server environment secret BITCOIN_WEBHOOK_SECRET is not configured.');
    }
    if (
      paymentSettings.bitcoinProvider === 'btcpay' &&
      !process.env.BITCOIN_PROVIDER_URL?.trim()
    ) {
      reasons.push('BITCOIN_PROVIDER_URL is required for BTCPay Server.');
    }
  }

  return {
    active: reasons.length === 0,
    reasons,
  };
}

export function getPublicPaymentConfig(destinationCountry?: string): PublicPaymentConfig {
  const siteSettings = getSettings();
  const paySettings = getPaymentSettings();
  const btcCheck = evaluateBitcoinActivation(paySettings, destinationCountry);
  const cardReady = Boolean(
    siteSettings.livePaymentsEnabled &&
      paySettings.cardEnabled &&
      process.env.PAYMENT_GATEWAY_SECRET?.trim()
  );
  const bankReady = Boolean(
    siteSettings.livePaymentsEnabled && paySettings.bankTransferEnabled
  );
  const checkoutEnabled = Boolean(
    siteSettings.livePaymentsEnabled && (cardReady || bankReady || btcCheck.active)
  );
  const disabledReason = !siteSettings.livePaymentsEnabled
    ? 'Purchasing and checkout submission are currently disabled pending regulatory clearance and merchant authorization.'
    : !checkoutEnabled
      ? 'No legally authorized payment gateway is currently enabled for this destination market.'
      : '';

  return {
    checkoutEnabled,
    disabledReason,
    sandboxMode: siteSettings.paymentSandboxMode && !siteSettings.livePaymentsEnabled,
    cardEnabled: cardReady,
    bankTransferEnabled: bankReady,
    supportedCurrencies: paySettings.supportedCurrencies,
    bitcoin: {
      serverFlagEnabled: BITCOIN_PAYMENTS_ENABLED,
      active: btcCheck.active,
      legalApproved: paySettings.bitcoinLegalApproved,
      provider: paySettings.bitcoinProvider,
      network: paySettings.bitcoinNetwork,
      requiredConfirmations: paySettings.requiredConfirmations,
      invoiceExpiryMinutes: paySettings.invoiceExpiryMinutes,
      operatorJurisdiction: paySettings.operatorJurisdiction,
      restrictedJurisdictions: paySettings.restrictedJurisdictions,
      regulatoryApprovalStatus: paySettings.regulatoryApprovalStatus,
      regulatoryReviewNotes: paySettings.regulatoryReviewNotes,
      disabledReasons: btcCheck.reasons,
    },
  };
}

function btcToSatoshis(btcStr: string): bigint {
  const clean = btcStr.trim();
  if (!/^\d+(\.\d+)?$/.test(clean)) return 0n;
  const [whole, frac = ''] = clean.split('.');
  const paddedFrac = (frac + '00000000').slice(0, 8);
  return BigInt(whole) * 100_000_000n + BigInt(paddedFrac);
}

export async function generateQrMatrixPaths(uri: string): Promise<{
  size: number;
  pathData: string;
}> {
  if (!uri || (!uri.startsWith('bitcoin:') && !uri.startsWith('https:'))) {
    return { size: 0, pathData: '' };
  }
  const qr = QRCode.create(uri, { errorCorrectionLevel: 'M' });
  const size = qr.modules.size;
  const parts: string[] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (qr.modules.get(x, y)) {
        parts.push(`M${x},${y}h1v1h-1z`);
      }
    }
  }
  return { size, pathData: parts.join('') };
}

interface ProviderInvoiceResult {
  providerInvoiceId: string;
  paymentAddress: string;
  paymentUri: string;
  btcAmount: string;
  exchangeRateUsd: number | null;
  expiresAt: string;
  rawProviderStatus: string;
}

async function dispatchProviderInvoice(params: {
  orderId: string;
  fiatAmount: number;
  currency: string;
  settings: PaymentSettings;
}): Promise<ProviderInvoiceResult> {
  const { orderId, fiatAmount, currency, settings } = params;
  const provider = settings.bitcoinProvider;
  if (provider === 'unconfigured') {
    throw new Error('No Bitcoin payment provider configured.');
  }

  const apiKey = process.env.BITCOIN_PROVIDER_API_KEY?.trim() || '';
  if (!apiKey) {
    throw new Error('Server provider API credential missing.');
  }

  const defaultExpiry = new Date(
    Date.now() + settings.invoiceExpiryMinutes * 60 * 1000
  ).toISOString();

  if (provider === 'opennode') {
    const base =
      process.env.BITCOIN_PROVIDER_URL?.trim() ||
      (settings.bitcoinNetwork === 'bitcoin_testnet'
        ? 'https://dev-api.opennode.com'
        : 'https://api.opennode.com');
    const url = assertSafeProviderUrl(`${base.replace(/\/+$/, '')}/v1/charges`, 'opennode');

    const resp = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: fiatAmount,
        currency,
        order_id: orderId,
        description: `BIO-PEP Order ${orderId}`,
      }),
    });

    if (!resp.ok) {
      throw new Error(`OpenNode invoice creation failed (${resp.status}).`);
    }
    const json = (await resp.json()) as {
      data?: {
        id?: string;
        status?: string;
        chain_invoice?: { address?: string };
        amount?: number;
        fiat_value?: number;
        expires_at?: number;
      };
    };
    const d = json.data;
    const address = d?.chain_invoice?.address || '';
    if (!d?.id || !address || typeof d.amount !== 'number') {
      throw new Error('OpenNode response missing invoice address or BTC amount.');
    }
    const btcAmount = (d.amount / 100_000_000).toFixed(8);
    return {
      providerInvoiceId: d.id,
      paymentAddress: address,
      paymentUri: `bitcoin:${address}?amount=${btcAmount}`,
      btcAmount,
      exchangeRateUsd: d.amount > 0 ? Number((fiatAmount / Number(btcAmount)).toFixed(2)) : null,
      expiresAt: d.expires_at ? new Date(d.expires_at * 1000).toISOString() : defaultExpiry,
      rawProviderStatus: d.status || 'unpaid',
    };
  }

  if (provider === 'coinbase_commerce') {
    const url = assertSafeProviderUrl(
      'https://api.commerce.coinbase.com/charges',
      'coinbase_commerce'
    );
    const resp = await fetch(url, {
      method: 'POST',
      headers: {
        'X-CC-Api-Key': apiKey,
        'X-CC-Version': '2018-03-22',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: `BIO-PEP Order ${orderId}`,
        pricing_type: 'fixed_price',
        local_price: { amount: fiatAmount.toFixed(2), currency },
        metadata: { order_id: orderId },
      }),
    });
    if (!resp.ok) {
      throw new Error(`Coinbase Commerce charge failed (${resp.status}).`);
    }
    const json = (await resp.json()) as {
      data?: {
        id?: string;
        code?: string;
        expires_at?: string;
        addresses?: { bitcoin?: string };
        pricing?: { bitcoin?: { amount?: string } };
      };
    };
    const d = json.data;
    const address = d?.addresses?.bitcoin || '';
    const btcAmount = d?.pricing?.bitcoin?.amount || '';
    if (!d?.id || !address || !btcAmount) {
      throw new Error('Provider response missing Bitcoin payment address or amount.');
    }
    return {
      providerInvoiceId: d.id,
      paymentAddress: address,
      paymentUri: `bitcoin:${address}?amount=${btcAmount}`,
      btcAmount,
      exchangeRateUsd: Number(btcAmount) > 0 ? Number((fiatAmount / Number(btcAmount)).toFixed(2)) : null,
      expiresAt: d.expires_at || defaultExpiry,
      rawProviderStatus: 'NEW',
    };
  }

  // BTCPay Server Greenfield API
  const rawBase = process.env.BITCOIN_PROVIDER_URL?.trim() || '';
  const storeId = process.env.BITCOIN_BTCPAY_STORE_ID?.trim() || '';
  if (!rawBase || !storeId) {
    throw new Error('BTCPay Server URL and store configuration are required.');
  }
  const baseUrl = assertSafeProviderUrl(rawBase, 'btcpay');
  const invoiceUrl = new URL(
    `/api/v1/stores/${encodeURIComponent(storeId)}/invoices`,
    baseUrl
  );

  const resp = await fetch(invoiceUrl, {
    method: 'POST',
    headers: {
      Authorization: `token ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: fiatAmount.toFixed(2),
      currency,
      metadata: { orderId },
      checkout: {
        expirationMinutes: settings.invoiceExpiryMinutes,
        paymentMethods: ['BTC'],
      },
    }),
  });
  if (!resp.ok) {
    throw new Error(`BTCPay invoice creation failed (${resp.status}).`);
  }
  const inv = (await resp.json()) as {
    id?: string;
    expirationTime?: number;
    status?: string;
  };
  if (!inv.id) {
    throw new Error('BTCPay invoice creation returned empty ID.');
  }

  const pmUrl = new URL(
    `/api/v1/stores/${encodeURIComponent(storeId)}/invoices/${encodeURIComponent(inv.id)}/payment-methods`,
    baseUrl
  );
  const pmResp = await fetch(pmUrl, {
    headers: { Authorization: `token ${apiKey}` },
  });
  if (!pmResp.ok) {
    throw new Error('Unable to retrieve BTCPay BTC payment method details.');
  }
  const methods = (await pmResp.json()) as Array<{
    paymentMethod?: string;
    destination?: string;
    paymentLink?: string;
    due?: string;
    rate?: string;
  }>;
  const btcMethod = methods.find((m) => m.paymentMethod === 'BTC');
  if (!btcMethod?.destination || !btcMethod?.due) {
    throw new Error('BTCPay BTC payment method not active on store.');
  }

  return {
    providerInvoiceId: inv.id,
    paymentAddress: btcMethod.destination,
    paymentUri: btcMethod.paymentLink || `bitcoin:${btcMethod.destination}?amount=${btcMethod.due}`,
    btcAmount: btcMethod.due,
    exchangeRateUsd: btcMethod.rate ? Number(btcMethod.rate) : null,
    expiresAt: inv.expirationTime
      ? new Date(inv.expirationTime * 1000).toISOString()
      : defaultExpiry,
    rawProviderStatus: inv.status || 'New',
  };
}

export async function createBitcoinPaymentInvoice(params: {
  orderId: string;
  fiatAmount: number;
  currency: string;
  destinationCountry: string;
}): Promise<PaymentTransaction> {
  const paySettings = getPaymentSettings();
  const gate = evaluateBitcoinActivation(paySettings, params.destinationCountry);

  if (!gate.active) {
    throw new Error(
      gate.reasons[0] ||
        'Bitcoin payment acceptance is disabled pending legal authorization.'
    );
  }

  const providerResult = await dispatchProviderInvoice({
    orderId: params.orderId,
    fiatAmount: params.fiatAmount,
    currency: params.currency,
    settings: paySettings,
  });

  const paymentId = `PAY-${new Date().getFullYear()}-${crypto.randomInt(100000, 999999)}`;
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO payment_transactions (
      id, order_id, payment_method, provider, provider_invoice_id, currency,
      fiat_amount, btc_amount, exchange_rate_usd, network, payment_address,
      payment_uri, status, confirmations, required_confirmations, tx_hash,
      amount_received_btc, expires_at, verified_at, refund_status,
      refund_reference, raw_provider_status, created_at, updated_at
    ) VALUES (?, ?, 'bitcoin', ?, ?, ?, ?, ?, ?, ?, ?, ?, 'awaiting_payment', 0, ?, '', '0', ?, '', 'none', '', ?, ?, ?)`
  ).run(
    paymentId,
    params.orderId,
    paySettings.bitcoinProvider,
    providerResult.providerInvoiceId,
    params.currency,
    params.fiatAmount,
    providerResult.btcAmount,
    providerResult.exchangeRateUsd,
    paySettings.bitcoinNetwork,
    providerResult.paymentAddress,
    providerResult.paymentUri,
    paySettings.requiredConfirmations,
    providerResult.expiresAt,
    providerResult.rawProviderStatus,
    now,
    now
  );

  logActivity(
    'system',
    'btc_invoice_created',
    'payment',
    paymentId,
    `Order ${params.orderId} via ${paySettings.bitcoinProvider} (${providerResult.providerInvoiceId})`
  );

  const row = db
    .prepare('SELECT * FROM payment_transactions WHERE id = ?')
    .get(paymentId) as Record<string, unknown>;
  return mapPaymentTxRow(row);
}

export function verifyWebhookSignature(
  rawBody: Buffer,
  signatureHeader: string,
  secret: string
): boolean {
  if (!secret || !signatureHeader || !rawBody.length) return false;
  const cleanedSig = signatureHeader.trim().replace(/^sha256=/i, '');
  const expectedHex = crypto
    .createHmac('sha256', secret)
    .update(rawBody)
    .digest('hex');

  const sigBuf = Buffer.from(cleanedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedHex, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expectedBuf);
}

export function processBitcoinWebhook(params: {
  provider: string;
  eventId: string;
  eventType: string;
  invoiceId: string;
  network: BitcoinNetwork;
  destinationAddress?: string;
  receivedBtc: string;
  confirmations: number;
  txHash: string;
  rawStatus: string;
}): { ok: boolean; duplicate?: boolean; status?: PaymentTransactionStatus; reason?: string } {
  const paySettings = getPaymentSettings();
  const gate = evaluateBitcoinActivation(paySettings);
  if (!gate.active) {
    return {
      ok: false,
      reason: 'Bitcoin payment processing is currently disabled server-side.',
    };
  }

  const txRow = db
    .prepare(
      'SELECT * FROM payment_transactions WHERE provider_invoice_id = ? AND provider = ?'
    )
    .get(params.invoiceId, params.provider) as Record<string, unknown> | undefined;

  if (!txRow) {
    return { ok: false, reason: 'Invoice not found for specified provider.' };
  }

  const tx = mapPaymentTxRow(txRow);

  if (params.network !== tx.network) {
    return {
      ok: false,
      reason: `Network mismatch: expected ${tx.network}, received ${params.network}.`,
    };
  }

  if (
    params.destinationAddress &&
    tx.paymentAddress &&
    params.destinationAddress.trim() !== tx.paymentAddress.trim()
  ) {
    return { ok: false, reason: 'Destination payment address mismatch.' };
  }

  const now = new Date().toISOString();

  db.exec('BEGIN');
  try {
    const dupInsert = db
      .prepare(
        `INSERT OR IGNORE INTO payment_webhook_events (
          event_id, provider, invoice_id, order_id, event_type,
          signature_verified, payload_summary, processed_at
        ) VALUES (?, ?, ?, ?, ?, 1, ?, ?)`
      )
      .run(
        params.eventId,
        params.provider,
        params.invoiceId,
        tx.orderId,
        params.eventType,
        `${params.rawStatus} | ${params.receivedBtc} BTC | conf=${params.confirmations}`,
        now
      );

    if (Number(dupInsert.changes) === 0) {
      db.exec('COMMIT');
      return { ok: true, duplicate: true, status: tx.status };
    }

    const expectedSats = btcToSatoshis(tx.btcAmount);
    const receivedSats = btcToSatoshis(params.receivedBtc);
    const isExpired = Boolean(tx.expiresAt && now > tx.expiresAt && receivedSats === 0n);

    let nextStatus: PaymentTransactionStatus = tx.status;
    let verifiedAt = tx.verifiedAt;
    let nextOrderStatus: string | null = null;

    if (tx.status === 'paid_verified' || tx.status === 'refunded') {
      // Prevent duplicate settlement once verified
      nextStatus = tx.status;
    } else if (isExpired) {
      nextStatus = 'expired';
    } else if (receivedSats > 0n && receivedSats < expectedSats) {
      nextStatus = 'underpaid';
    } else if (receivedSats >= expectedSats && expectedSats > 0n) {
      if (params.confirmations >= tx.requiredConfirmations) {
        nextStatus = receivedSats > expectedSats ? 'overpaid' : 'paid_verified';
        verifiedAt = now;
        nextOrderStatus = 'processing';
      } else {
        nextStatus = 'confirming';
      }
    } else if (params.rawStatus.toLowerCase().includes('expired')) {
      nextStatus = 'expired';
    }

    db.prepare(
      `UPDATE payment_transactions
       SET status = ?, confirmations = ?, tx_hash = ?, amount_received_btc = ?,
           verified_at = ?, raw_provider_status = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      nextStatus,
      Math.max(0, Math.floor(params.confirmations)),
      params.txHash || tx.txHash,
      params.receivedBtc || tx.amountReceivedBtc,
      verifiedAt,
      params.rawStatus,
      now,
      tx.id
    );

    if (nextOrderStatus) {
      db.prepare(
        "UPDATE orders SET status = ?, payment_status = 'paid', updated_at = ? WHERE id = ?"
      ).run(nextOrderStatus, now, tx.orderId);
    }

    logActivity(
      'webhook',
      `btc_${nextStatus}`,
      'payment',
      tx.id,
      `Order ${tx.orderId} · conf=${params.confirmations}/${tx.requiredConfirmations} · tx=${params.txHash || 'none'}`
    );

    db.exec('COMMIT');
    return { ok: true, status: nextStatus };
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function expireStaleBitcoinInvoices(): void {
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE payment_transactions
     SET status = 'expired', updated_at = ?
     WHERE payment_method = 'bitcoin'
       AND status IN ('awaiting_payment')
       AND expires_at != ''
       AND expires_at < ?`
  ).run(now, now);
}

export async function initiateBitcoinRefund(
  paymentId: string,
  actorEmail: string,
  reason: string
): Promise<PaymentTransaction> {
  const row = db
    .prepare('SELECT * FROM payment_transactions WHERE id = ?')
    .get(paymentId) as Record<string, unknown> | undefined;

  if (!row) {
    throw new Error('Payment transaction not found.');
  }

  const tx = mapPaymentTxRow(row);
  if (tx.status !== 'paid_verified' && tx.status !== 'overpaid') {
    throw new Error('Only confirmed paid or overpaid transactions can initiate a refund.');
  }

  const now = new Date().toISOString();
  const refundRef = `REF-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

  db.exec('BEGIN');
  db.prepare(
    `UPDATE payment_transactions
     SET refund_status = 'requested', status = 'refund_requested', refund_reference = ?, updated_at = ?
     WHERE id = ?`
  ).run(refundRef, now, tx.id);

  db.prepare(
    "UPDATE orders SET refund_status = 'requested', updated_at = ? WHERE id = ?"
  ).run(now, tx.orderId);

  logActivity(
    actorEmail,
    'payment_refund_requested',
    'payment',
    tx.id,
    `Ref ${refundRef}: ${reason || 'Admin initiated'}`
  );
  db.exec('COMMIT');

  const updated = db
    .prepare('SELECT * FROM payment_transactions WHERE id = ?')
    .get(tx.id) as Record<string, unknown>;
  return mapPaymentTxRow(updated);
}
