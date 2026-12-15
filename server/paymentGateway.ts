import crypto from 'node:crypto';
import { db, logActivity } from './db.ts';
import { getPaymentSettings, getSettings } from './helpers.ts';
import { evaluateBitcoinActivation } from './bitcoinPayment.ts';
import type { OrderPaymentStatus, PaymentMethod } from '../src/types.ts';

export interface GatewayCapabilityReport {
  checkoutEnabled: boolean;
  disabledReason: string;
  activeMethods: PaymentMethod[];
  gatewayConfigured: boolean;
}

/**
 * Evaluates whether live checkout order submission & payment processing are permitted.
 * Purchasing remains disabled until:
 * 1) Storewide livePaymentsEnabled is authorized by an administrator, AND
 * 2) At least one legally authorized payment gateway method is enabled.
 */
export function evaluateCheckoutCapability(destinationCountry?: string): GatewayCapabilityReport {
  const settings = getSettings();
  const paySettings = getPaymentSettings();
  const activeMethods: PaymentMethod[] = [];

  if (settings.livePaymentsEnabled) {
    if (paySettings.cardEnabled && Boolean(process.env.PAYMENT_GATEWAY_SECRET?.trim())) {
      activeMethods.push('card');
    }
    if (paySettings.bankTransferEnabled) {
      activeMethods.push('bank_transfer');
    }
    if (evaluateBitcoinActivation(paySettings, destinationCountry).active) {
      activeMethods.push('bitcoin');
    }
  }

  if (!settings.livePaymentsEnabled) {
    return {
      checkoutEnabled: false,
      disabledReason:
        'Purchasing and checkout submission are currently disabled pending regulatory clearance and merchant authorization.',
      activeMethods: [],
      gatewayConfigured: Boolean(process.env.PAYMENT_GATEWAY_SECRET?.trim()),
    };
  }

  if (activeMethods.length === 0) {
    return {
      checkoutEnabled: false,
      disabledReason:
        'No legally authorized payment gateway is currently enabled for this destination market.',
      activeMethods: [],
      gatewayConfigured: Boolean(process.env.PAYMENT_GATEWAY_SECRET?.trim()),
    };
  }

  return {
    checkoutEnabled: true,
    disabledReason: '',
    activeMethods,
    gatewayConfigured: Boolean(process.env.PAYMENT_GATEWAY_SECRET?.trim()),
  };
}

/**
 * Verifies payment authorization server-side before creating an order.
 * Never accepts unverified or simulated payment methods as live payment.
 */
export function authorizeOrderPaymentMethod(
  method: PaymentMethod,
  destinationCountry: string
): { allowed: boolean; error?: string; initialPaymentStatus: OrderPaymentStatus } {
  const settings = getSettings();
  const paySettings = getPaymentSettings();

  if (!settings.livePaymentsEnabled) {
    return {
      allowed: false,
      error:
        'Checkout submission and purchasing are currently disabled pending regulatory clearance and merchant authorization.',
      initialPaymentStatus: 'unpaid',
    };
  }

  if (method === 'sandbox_test') {
    return {
      allowed: false,
      error:
        'Simulated test transactions cannot be submitted as real orders. Enable an authorized payment method once regulatory approval is confirmed.',
      initialPaymentStatus: 'unpaid',
    };
  }

  if (method === 'bitcoin') {
    const gate = evaluateBitcoinActivation(paySettings, destinationCountry);
    if (!gate.active) {
      return {
        allowed: false,
        error: `Bitcoin payments are disabled: ${gate.reasons[0] || 'Pending legal authorization.'}`,
        initialPaymentStatus: 'unpaid',
      };
    }
    return { allowed: true, initialPaymentStatus: 'pending_verification' };
  }

  if (method === 'card') {
    if (!paySettings.cardEnabled || !process.env.PAYMENT_GATEWAY_SECRET?.trim()) {
      return {
        allowed: false,
        error:
          'Card payment gateway is disabled until server credentials and commercial underwriting are completed.',
        initialPaymentStatus: 'unpaid',
      };
    }
    return { allowed: true, initialPaymentStatus: 'pending_verification' };
  }

  if (method === 'bank_transfer') {
    if (!paySettings.bankTransferEnabled) {
      return {
        allowed: false,
        error: 'Bank payment is currently disabled in Payment Settings.',
        initialPaymentStatus: 'unpaid',
      };
    }
    return { allowed: true, initialPaymentStatus: 'pending_verification' };
  }

  return {
    allowed: false,
    error: 'Unsupported payment method.',
    initialPaymentStatus: 'unpaid',
  };
}

/**
 * Strictly server-side payment verification gateway stub.
 * Rejects any client-supplied proof such as screenshots or browser-only claims.
 */
export function verifyGatewayPaymentServerSide(params: {
  orderId: string;
  gatewayReference: string;
  signature: string;
  rawPayload: string;
}): { verified: boolean; reason: string; paymentStatus?: OrderPaymentStatus } {
  const gatewaySecret = process.env.PAYMENT_GATEWAY_SECRET?.trim() || '';
  if (!gatewaySecret) {
    return {
      verified: false,
      reason: 'Payment gateway credentials are not configured on the server.',
    };
  }

  if (!params.gatewayReference || !params.signature || !params.rawPayload) {
    return {
      verified: false,
      reason:
        'Server-signed gateway confirmation payload is required. Client screenshots or manual assertions cannot verify payments.',
    };
  }

  const expectedSig = crypto
    .createHmac('sha256', gatewaySecret)
    .update(params.rawPayload)
    .digest('hex');

  const sigBuf = Buffer.from(params.signature.trim(), 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return {
      verified: false,
      reason: 'Invalid server gateway cryptographic signature.',
    };
  }

  const now = new Date().toISOString();
  const order = db
    .prepare('SELECT id FROM orders WHERE id = ?')
    .get(params.orderId) as { id: string } | undefined;
  if (!order) {
    return { verified: false, reason: 'Order not found.' };
  }

  db.prepare(
    "UPDATE orders SET payment_status = 'paid', status = 'processing', updated_at = ? WHERE id = ?"
  ).run(now, params.orderId);
  db.prepare(
    "UPDATE payment_transactions SET status = 'paid_verified', provider_invoice_id = ?, verified_at = ?, updated_at = ? WHERE order_id = ?"
  ).run(params.gatewayReference, now, now, params.orderId);

  logActivity(
    'gateway_webhook',
    'payment_verified',
    'order',
    params.orderId,
    `Verified ref ${params.gatewayReference}`
  );

  return {
    verified: true,
    reason: 'Payment cryptographically verified by payment gateway.',
    paymentStatus: 'paid',
  };
}
