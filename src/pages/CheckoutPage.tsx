import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bitcoin,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CreditCard,
  FlaskConical,
  Lock,
} from 'lucide-react';
import { BitcoinPaymentPanel } from '../components/BitcoinPaymentPanel.tsx';
import { useStore } from '../context/StoreContext.tsx';
import { apiFetch, formatCurrency } from '../lib/api.ts';
import type {
  Address,
  Order,
  PaymentMethod,
  PaymentTransaction,
  PublicPaymentConfig,
} from '../types.ts';

interface QrMatrix {
  size: number;
  pathData: string;
}

export function CheckoutPage() {
  const {
    cart,
    cartSummary,
    cartValidating,
    settings,
    country,
    setCountry,
    user,
    clearCart,
    navigate,
    notify,
  } = useStore();

  const [customerName, setCustomerName] = useState(user?.fullName || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');
  const [state, setState] = useState('');
  const [city, setCity] = useState('');
  const [street, setStreet] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [notes, setNotes] = useState('');
  const [billingSameAsShipping, setBillingSameAsShipping] = useState(true);
  const [billingName, setBillingName] = useState('');
  const [billingEmail, setBillingEmail] = useState('');
  const [billingPhone, setBillingPhone] = useState('');
  const [billingCountry, setBillingCountry] = useState(country || 'US');
  const [billingState, setBillingState] = useState('');
  const [billingCity, setBillingCity] = useState('');
  const [billingStreet, setBillingStreet] = useState('');
  const [billingPostalCode, setBillingPostalCode] = useState('');
  const [savedAddresses, setSavedAddresses] = useState<Address[]>([]);
  const [idempotencyKey] = useState(() =>
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? `ord-${crypto.randomUUID()}`
      : `ord-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  );

  const [paymentConfig, setPaymentConfig] = useState<PublicPaymentConfig | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('card');
  const [showBtcDetails, setShowBtcDetails] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [paymentTx, setPaymentTx] = useState<PaymentTransaction | null>(null);
  const [qrMatrix, setQrMatrix] = useState<QrMatrix | null>(null);

  const clearFieldError = (field: string) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  useEffect(() => {
    apiFetch<PublicPaymentConfig>(
      `/api/payments/config?country=${encodeURIComponent(country || 'US')}`
    )
      .then((cfg) => {
        setPaymentConfig(cfg);
        setPaymentMethod((prev) => {
          if (prev === 'bitcoin' && cfg.bitcoin.active) return 'bitcoin';
          if (prev === 'card' && cfg.cardEnabled) return 'card';
          if (prev === 'bank_transfer' && cfg.bankTransferEnabled) return 'bank_transfer';
          if (cfg.cardEnabled) return 'card';
          if (cfg.bankTransferEnabled) return 'bank_transfer';
          if (cfg.bitcoin.active) return 'bitcoin';
          if (cfg.sandboxMode) return 'sandbox_test';
          return 'card';
        });
      })
      .catch(() => {});
  }, [country]);

  useEffect(() => {
    if (!user) return;
    setCustomerName((v) => v || user.fullName);
    setCustomerEmail((v) => v || user.email);
    setCustomerPhone((v) => v || user.phone);
    apiFetch<Address[]>('/api/account/addresses')
      .then((list) => {
        setSavedAddresses(list);
        const def = list.find((a) => a.isDefault) || list[0];
        if (def) {
          setCountry(def.country);
          setState(def.state);
          setCity(def.city);
          setStreet(def.street);
          setPostalCode(def.postalCode);
          if (def.phone) setCustomerPhone(def.phone);
        }
      })
      .catch(() => {});
  }, [user, setCountry]);

  const methodEnabled = (method: PaymentMethod): boolean => {
    if (!paymentConfig || !paymentConfig.checkoutEnabled) return false;
    if (method === 'card') return paymentConfig.cardEnabled;
    if (method === 'bank_transfer') return paymentConfig.bankTransferEnabled;
    if (method === 'bitcoin') return paymentConfig.bitcoin.active;
    return paymentConfig.sandboxMode;
  };

  const canSubmitSelectedMethod = methodEnabled(paymentMethod);

  const validateCheckoutForm = (): Record<string, string> => {
    const errors: Record<string, string> = {};
    if (customerName.trim().length < 2) {
      errors.customerName = 'Full name must be at least 2 characters.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim())) {
      errors.customerEmail = 'Please enter a valid email address.';
    }
    if (customerPhone.replace(/[^0-9]/g, '').length < 7) {
      errors.customerPhone = 'Please enter a valid phone number (at least 7 digits).';
    }
    if (!/^[A-Za-z]{2}$/.test(country.trim())) {
      errors.country = 'Please select a destination country.';
    }
    if (state.trim().length < 2) {
      errors.state = 'State or province is required.';
    }
    if (city.trim().length < 2) {
      errors.city = 'City is required.';
    }
    if (street.trim().length < 4) {
      errors.street = 'Please enter a complete street address.';
    }
    if (postalCode.trim().length < 3) {
      errors.postalCode = 'Please enter a valid postal or ZIP code.';
    }
    if (!billingSameAsShipping) {
      if (billingName.trim().length < 2) {
        errors.billingName = 'Billing full name must be at least 2 characters.';
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(billingEmail.trim())) {
        errors.billingEmail = 'Please enter a valid billing email address.';
      }
      if (billingPhone.replace(/[^0-9]/g, '').length < 7) {
        errors.billingPhone = 'Please enter a valid billing phone number.';
      }
      if (!/^[A-Za-z]{2}$/.test(billingCountry.trim())) {
        errors.billingCountry = 'Please select a billing country.';
      }
      if (billingState.trim().length < 2) {
        errors.billingState = 'Billing state or province is required.';
      }
      if (billingCity.trim().length < 2) {
        errors.billingCity = 'Billing city is required.';
      }
      if (billingStreet.trim().length < 4) {
        errors.billingStreet = 'Please enter a complete billing street address.';
      }
      if (billingPostalCode.trim().length < 3) {
        errors.billingPostalCode = 'Please enter a valid billing postal or ZIP code.';
      }
    }
    return errors;
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const validation = validateCheckoutForm();
    setFieldErrors(validation);
    if (Object.keys(validation).length > 0) {
      setError('Please correct the highlighted shipping and contact fields.');
      return;
    }

    if (cartSummary.hasIneligible || cartSummary.lines.length === 0) {
      setError('Please ensure all cart items are eligible before submitting.');
      return;
    }
    if (!paymentConfig?.checkoutEnabled) {
      setError(
        paymentConfig?.disabledReason ||
          'Checkout and payment processing are currently disabled pending regulatory verification and live gateway authorization.'
      );
      return;
    }
    if (!canSubmitSelectedMethod) {
      setError(
        'Selected payment method is currently disabled pending authorization.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<{
        order: Order;
        paymentTransaction?: PaymentTransaction | null;
        qrMatrix?: QrMatrix | null;
      }>('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          idempotencyKey,
          customerName: customerName.trim(),
          customerEmail: customerEmail.trim(),
          customerPhone: customerPhone.trim(),
          country: country.trim().toUpperCase(),
          state: state.trim(),
          city: city.trim(),
          street: street.trim(),
          postalCode: postalCode.trim(),
          billingSameAsShipping,
          billing: billingSameAsShipping
            ? undefined
            : {
                fullName: billingName.trim(),
                email: billingEmail.trim(),
                phone: billingPhone.trim(),
                country: billingCountry.trim().toUpperCase(),
                state: billingState.trim(),
                city: billingCity.trim(),
                street: billingStreet.trim(),
                postalCode: billingPostalCode.trim(),
              },
          notes: notes.trim(),
          paymentMethod,
          items: cart,
        }),
      });
      setConfirmedOrder(res.order);
      setPaymentTx(res.paymentTransaction || null);
      setQrMatrix(res.qrMatrix || null);
      clearCart();
      notify(
        res.paymentTransaction?.paymentMethod === 'bitcoin'
          ? `Bitcoin invoice generated for order ${res.order.id}.`
          : `Order ${res.order.id} created (${res.order.paymentStatus}).`,
        'info'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to place order.');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    const isVerifiedPaid =
      confirmedOrder.paymentStatus === 'paid' &&
      (!paymentTx || paymentTx.status === 'paid_verified');
    return (
      <div className="max-w-[820px] mx-auto px-4 sm:px-6 py-14 space-y-6">
        <div className="border border-[#E5E5E5] bg-white p-8 space-y-6">
          <div className="flex items-start gap-3">
            {isVerifiedPaid ? (
              <CheckCircle2 size={26} className="text-emerald-700 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle size={26} className="text-[#07558C] shrink-0 mt-0.5" />
            )}
            <div>
              <h1 className="font-display text-2xl font-bold text-[#111111]">
                {isVerifiedPaid
                  ? `Order Paid & Confirmed — ${confirmedOrder.id}`
                  : `Order Recorded (${confirmedOrder.paymentStatus.replace('_', ' ')}) — ${confirmedOrder.id}`}
              </h1>
              <p className="text-sm text-[#484848] mt-1">
                {isVerifiedPaid
                  ? 'Server-verified payment confirmed. Your order is queued for processing.'
                  : paymentTx?.paymentMethod === 'bitcoin'
                    ? 'Awaiting server-verified Bitcoin blockchain confirmation before payment is marked paid.'
                    : 'Order recorded with unpaid/pending payment verification status. No live payment confirmation has occurred.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-b border-[#E5E5E5] py-5 text-xs sm:text-sm">
            <div>
              <p className="font-bold text-[#111111] mb-1">Customer</p>
              <p className="text-[#484848]">{confirmedOrder.customerName}</p>
              <p className="text-[#484848]">{confirmedOrder.customerEmail}</p>
              <p className="text-[#484848]">{confirmedOrder.customerPhone}</p>
              {confirmedOrder.paymentReference && (
                <p className="text-xs font-mono text-[#123B5B] mt-1">
                  Ref: {confirmedOrder.paymentReference}
                </p>
              )}
            </div>
            <div>
              <p className="font-bold text-[#111111] mb-1">Shipping Destination</p>
              <p className="text-[#484848]">{confirmedOrder.street}</p>
              <p className="text-[#484848]">
                {confirmedOrder.city}, {confirmedOrder.state} {confirmedOrder.postalCode}
              </p>
              <p className="text-[#484848]">{confirmedOrder.country}</p>
            </div>
            <div>
              <p className="font-bold text-[#111111] mb-1">Billing Information</p>
              {confirmedOrder.billing ? (
                <>
                  <p className="text-[#484848]">{confirmedOrder.billing.fullName}</p>
                  <p className="text-[#484848]">{confirmedOrder.billing.street}</p>
                  <p className="text-[#484848]">
                    {confirmedOrder.billing.city}, {confirmedOrder.billing.state}{' '}
                    {confirmedOrder.billing.postalCode} ({confirmedOrder.billing.country})
                  </p>
                </>
              ) : (
                <p className="text-[#484848]">Same as shipping address</p>
              )}
            </div>
          </div>

          <div className="space-y-2 text-sm">
            {confirmedOrder.items.map((item, idx) => (
              <div key={idx} className="flex justify-between text-[#484848]">
                <span>
                  {item.name} ({formatCurrency(item.unitPrice, confirmedOrder.currency)} × {item.quantity})
                </span>
                <span className="tabular-nums font-medium text-[#111111]">
                  {formatCurrency(item.lineTotal, confirmedOrder.currency)}
                </span>
              </div>
            ))}
            <div className="border-t border-[#E5E5E5] pt-2.5 flex justify-between font-bold text-[#111111]">
              <span>Grand Total</span>
              <span className="tabular-nums">
                {formatCurrency(confirmedOrder.totalAmount, confirmedOrder.currency)}
              </span>
            </div>
          </div>

          {paymentTx && paymentTx.paymentMethod === 'bitcoin' && (
            <BitcoinPaymentPanel
              initialTransaction={paymentTx}
              initialQrMatrix={qrMatrix}
              customerEmail={confirmedOrder.customerEmail}
              onStatusChange={(updated) => setPaymentTx(updated)}
            />
          )}

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('/shop')}
              className="bg-[#07558C] hover:bg-[#123B5B] text-white text-xs font-semibold px-6 py-3 cursor-pointer"
            >
              Continue Shopping
            </button>
            {user && (
              <button
                type="button"
                onClick={() => navigate('/account')}
                className="border border-[#111111] text-[#111111] text-xs font-semibold px-6 py-3 cursor-pointer"
              >
                View Order History
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white min-h-[70vh]">
      <div className="bg-[#F5F5F5] border-b border-[#E5E5E5] py-10 px-4 sm:px-6">
        <div className="max-w-[1240px] mx-auto">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#111111]">
            Checkout
          </h1>
          <p className="text-sm text-[#777777] mt-1">
            Server-validated inventory, compliance, jurisdiction controls, and tax calculation.
          </p>
        </div>
      </div>

      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-10">
        {cartSummary.lines.length === 0 ? (
          <div className="border border-[#E5E5E5] bg-[#F5F5F5] p-12 text-center">
            <p className="text-sm text-[#484848] mb-4">
              Your cart is empty. Add eligible products before proceeding to checkout.
            </p>
            <button
              type="button"
              onClick={() => navigate('/shop')}
              className="bg-[#07558C] text-white text-xs font-semibold px-6 py-3 cursor-pointer"
            >
              Shop Products
            </button>
          </div>
        ) : (
          <form
            noValidate
            onSubmit={handleSubmitOrder}
            className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start"
          >
            <div className="lg:col-span-2 space-y-6">
              {savedAddresses.length > 0 && (
                <div className="border border-[#E5E5E5] bg-[#F5F5F5] p-4">
                  <label className="block text-xs font-bold tracking-wider text-[#111111] mb-2">
                    USE SAVED ADDRESS
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {savedAddresses.map((addr) => (
                      <button
                        key={addr.id}
                        type="button"
                        onClick={() => {
                          setCustomerName(addr.fullName);
                          if (addr.phone) setCustomerPhone(addr.phone);
                          setCountry(addr.country);
                          setState(addr.state);
                          setCity(addr.city);
                          setStreet(addr.street);
                          setPostalCode(addr.postalCode);
                          setFieldErrors({});
                        }}
                        className="px-3 py-1.5 text-xs border border-[#E5E5E5] bg-white hover:border-[#07558C] cursor-pointer"
                      >
                        {addr.label}: {addr.street}, {addr.city}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="border border-[#E5E5E5] p-6 space-y-4">
                <h2 className="font-display text-base font-bold text-[#111111]">
                  Customer &amp; Shipping Information
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="chk-name" className="block text-xs font-medium text-[#484848] mb-1">
                      Full Name *
                    </label>
                    <input
                      id="chk-name"
                      type="text"
                      required
                      aria-invalid={Boolean(fieldErrors.customerName)}
                      value={customerName}
                      onChange={(e) => {
                        setCustomerName(e.target.value);
                        clearFieldError('customerName');
                      }}
                      className={`w-full border px-3 py-2.5 text-sm focus:outline-none ${
                        fieldErrors.customerName
                          ? 'border-red-500 focus:border-red-600'
                          : 'border-[#E5E5E5] focus:border-[#07558C]'
                      }`}
                    />
                    {fieldErrors.customerName && (
                      <p className="text-xs text-red-700 mt-1">{fieldErrors.customerName}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="chk-email" className="block text-xs font-medium text-[#484848] mb-1">
                      Email Address *
                    </label>
                    <input
                      id="chk-email"
                      type="email"
                      required
                      aria-invalid={Boolean(fieldErrors.customerEmail)}
                      value={customerEmail}
                      onChange={(e) => {
                        setCustomerEmail(e.target.value);
                        clearFieldError('customerEmail');
                      }}
                      className={`w-full border px-3 py-2.5 text-sm focus:outline-none ${
                        fieldErrors.customerEmail
                          ? 'border-red-500 focus:border-red-600'
                          : 'border-[#E5E5E5] focus:border-[#07558C]'
                      }`}
                    />
                    {fieldErrors.customerEmail && (
                      <p className="text-xs text-red-700 mt-1">{fieldErrors.customerEmail}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="chk-phone" className="block text-xs font-medium text-[#484848] mb-1">
                      Phone Number *
                    </label>
                    <input
                      id="chk-phone"
                      type="tel"
                      required
                      aria-invalid={Boolean(fieldErrors.customerPhone)}
                      value={customerPhone}
                      onChange={(e) => {
                        setCustomerPhone(e.target.value);
                        clearFieldError('customerPhone');
                      }}
                      className={`w-full border px-3 py-2.5 text-sm focus:outline-none ${
                        fieldErrors.customerPhone
                          ? 'border-red-500 focus:border-red-600'
                          : 'border-[#E5E5E5] focus:border-[#07558C]'
                      }`}
                    />
                    {fieldErrors.customerPhone && (
                      <p className="text-xs text-red-700 mt-1">{fieldErrors.customerPhone}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="chk-country" className="block text-xs font-medium text-[#484848] mb-1">
                      Destination Country *
                    </label>
                    <select
                      id="chk-country"
                      value={country}
                      aria-invalid={Boolean(fieldErrors.country)}
                      onChange={(e) => {
                        setCountry(e.target.value);
                        clearFieldError('country');
                      }}
                      className={`w-full bg-white border px-3 py-2.5 text-sm focus:outline-none ${
                        fieldErrors.country
                          ? 'border-red-500 focus:border-red-600'
                          : 'border-[#E5E5E5] focus:border-[#07558C]'
                      }`}
                    >
                      {(settings?.supportedCountries || [
                        { code: 'US', name: 'United States' },
                      ]).map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.name} ({c.code})
                        </option>
                      ))}
                    </select>
                    {fieldErrors.country && (
                      <p className="text-xs text-red-700 mt-1">{fieldErrors.country}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="chk-state" className="block text-xs font-medium text-[#484848] mb-1">
                      Province / State *
                    </label>
                    <input
                      id="chk-state"
                      type="text"
                      required
                      aria-invalid={Boolean(fieldErrors.state)}
                      value={state}
                      onChange={(e) => {
                        setState(e.target.value);
                        clearFieldError('state');
                      }}
                      className={`w-full border px-3 py-2.5 text-sm focus:outline-none ${
                        fieldErrors.state
                          ? 'border-red-500 focus:border-red-600'
                          : 'border-[#E5E5E5] focus:border-[#07558C]'
                      }`}
                    />
                    {fieldErrors.state && (
                      <p className="text-xs text-red-700 mt-1">{fieldErrors.state}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="chk-city" className="block text-xs font-medium text-[#484848] mb-1">
                      City *
                    </label>
                    <input
                      id="chk-city"
                      type="text"
                      required
                      aria-invalid={Boolean(fieldErrors.city)}
                      value={city}
                      onChange={(e) => {
                        setCity(e.target.value);
                        clearFieldError('city');
                      }}
                      className={`w-full border px-3 py-2.5 text-sm focus:outline-none ${
                        fieldErrors.city
                          ? 'border-red-500 focus:border-red-600'
                          : 'border-[#E5E5E5] focus:border-[#07558C]'
                      }`}
                    />
                    {fieldErrors.city && (
                      <p className="text-xs text-red-700 mt-1">{fieldErrors.city}</p>
                    )}
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="chk-street" className="block text-xs font-medium text-[#484848] mb-1">
                      Street Address *
                    </label>
                    <input
                      id="chk-street"
                      type="text"
                      required
                      aria-invalid={Boolean(fieldErrors.street)}
                      value={street}
                      onChange={(e) => {
                        setStreet(e.target.value);
                        clearFieldError('street');
                      }}
                      className={`w-full border px-3 py-2.5 text-sm focus:outline-none ${
                        fieldErrors.street
                          ? 'border-red-500 focus:border-red-600'
                          : 'border-[#E5E5E5] focus:border-[#07558C]'
                      }`}
                    />
                    {fieldErrors.street && (
                      <p className="text-xs text-red-700 mt-1">{fieldErrors.street}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="chk-postal" className="block text-xs font-medium text-[#484848] mb-1">
                      Postal Code *
                    </label>
                    <input
                      id="chk-postal"
                      type="text"
                      required
                      aria-invalid={Boolean(fieldErrors.postalCode)}
                      value={postalCode}
                      onChange={(e) => {
                        setPostalCode(e.target.value);
                        clearFieldError('postalCode');
                      }}
                      className={`w-full border px-3 py-2.5 text-sm focus:outline-none ${
                        fieldErrors.postalCode
                          ? 'border-red-500 focus:border-red-600'
                          : 'border-[#E5E5E5] focus:border-[#07558C]'
                      }`}
                    />
                    {fieldErrors.postalCode && (
                      <p className="text-xs text-red-700 mt-1">{fieldErrors.postalCode}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="chk-notes" className="block text-xs font-medium text-[#484848] mb-1">
                      Order Notes (Optional)
                    </label>
                    <input
                      id="chk-notes"
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className="w-full border border-[#E5E5E5] px-3 py-2.5 text-sm focus:outline-none focus:border-[#07558C]"
                    />
                  </div>
                </div>
              </div>

              {/* Billing Information */}
              <div className="border border-[#E5E5E5] p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-base font-bold text-[#111111]">
                    Billing Information
                  </h2>
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-[#111111] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={billingSameAsShipping}
                      onChange={(e) => {
                        setBillingSameAsShipping(e.target.checked);
                        if (e.target.checked) {
                          setFieldErrors((prev) => {
                            const next = { ...prev };
                            delete next.billingName;
                            delete next.billingEmail;
                            delete next.billingPhone;
                            delete next.billingCountry;
                            delete next.billingState;
                            delete next.billingCity;
                            delete next.billingStreet;
                            delete next.billingPostalCode;
                            return next;
                          });
                        }
                      }}
                    />
                    Billing address is the same as shipping address
                  </label>
                </div>

                {billingSameAsShipping ? (
                  <p className="text-xs text-[#777777]">
                    Billing details will use the customer and shipping address provided above. Never enter card numbers or bank secrets on this form.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="chk-bill-name" className="block text-xs font-medium text-[#484848] mb-1">
                        Billing Full Name *
                      </label>
                      <input
                        id="chk-bill-name"
                        type="text"
                        aria-invalid={Boolean(fieldErrors.billingName)}
                        value={billingName}
                        onChange={(e) => {
                          setBillingName(e.target.value);
                          clearFieldError('billingName');
                        }}
                        className={`w-full border px-3 py-2.5 text-sm focus:outline-none ${
                          fieldErrors.billingName
                            ? 'border-red-500 focus:border-red-600'
                            : 'border-[#E5E5E5] focus:border-[#07558C]'
                        }`}
                      />
                      {fieldErrors.billingName && (
                        <p className="text-xs text-red-700 mt-1">{fieldErrors.billingName}</p>
                      )}
                    </div>
                    <div>
                      <label htmlFor="chk-bill-email" className="block text-xs font-medium text-[#484848] mb-1">
                        Billing Email *
                      </label>
                      <input
                        id="chk-bill-email"
                        type="email"
                        aria-invalid={Boolean(fieldErrors.billingEmail)}
                        value={billingEmail}
                        onChange={(e) => {
                          setBillingEmail(e.target.value);
                          clearFieldError('billingEmail');
                        }}
                        className={`w-full border px-3 py-2.5 text-sm focus:outline-none ${
                          fieldErrors.billingEmail
                            ? 'border-red-500 focus:border-red-600'
                            : 'border-[#E5E5E5] focus:border-[#07558C]'
                        }`}
                      />
                      {fieldErrors.billingEmail && (
                        <p className="text-xs text-red-700 mt-1">{fieldErrors.billingEmail}</p>
                      )}
                    </div>
                    <div>
                      <label htmlFor="chk-bill-phone" className="block text-xs font-medium text-[#484848] mb-1">
                        Billing Phone *
                      </label>
                      <input
                        id="chk-bill-phone"
                        type="tel"
                        aria-invalid={Boolean(fieldErrors.billingPhone)}
                        value={billingPhone}
                        onChange={(e) => {
                          setBillingPhone(e.target.value);
                          clearFieldError('billingPhone');
                        }}
                        className={`w-full border px-3 py-2.5 text-sm focus:outline-none ${
                          fieldErrors.billingPhone
                            ? 'border-red-500 focus:border-red-600'
                            : 'border-[#E5E5E5] focus:border-[#07558C]'
                        }`}
                      />
                      {fieldErrors.billingPhone && (
                        <p className="text-xs text-red-700 mt-1">{fieldErrors.billingPhone}</p>
                      )}
                    </div>
                    <div>
                      <label htmlFor="chk-bill-country" className="block text-xs font-medium text-[#484848] mb-1">
                        Billing Country *
                      </label>
                      <select
                        id="chk-bill-country"
                        value={billingCountry}
                        onChange={(e) => {
                          setBillingCountry(e.target.value);
                          clearFieldError('billingCountry');
                        }}
                        className="w-full bg-white border border-[#E5E5E5] px-3 py-2.5 text-sm focus:outline-none focus:border-[#07558C]"
                      >
                        {(settings?.supportedCountries || [
                          { code: 'US', name: 'United States' },
                        ]).map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.name} ({c.code})
                          </option>
                        ))}
                      </select>
                      {fieldErrors.billingCountry && (
                        <p className="text-xs text-red-700 mt-1">{fieldErrors.billingCountry}</p>
                      )}
                    </div>
                    <div>
                      <label htmlFor="chk-bill-state" className="block text-xs font-medium text-[#484848] mb-1">
                        Billing State / Province *
                      </label>
                      <input
                        id="chk-bill-state"
                        type="text"
                        aria-invalid={Boolean(fieldErrors.billingState)}
                        value={billingState}
                        onChange={(e) => {
                          setBillingState(e.target.value);
                          clearFieldError('billingState');
                        }}
                        className={`w-full border px-3 py-2.5 text-sm focus:outline-none ${
                          fieldErrors.billingState
                            ? 'border-red-500 focus:border-red-600'
                            : 'border-[#E5E5E5] focus:border-[#07558C]'
                        }`}
                      />
                      {fieldErrors.billingState && (
                        <p className="text-xs text-red-700 mt-1">{fieldErrors.billingState}</p>
                      )}
                    </div>
                    <div>
                      <label htmlFor="chk-bill-city" className="block text-xs font-medium text-[#484848] mb-1">
                        Billing City *
                      </label>
                      <input
                        id="chk-bill-city"
                        type="text"
                        aria-invalid={Boolean(fieldErrors.billingCity)}
                        value={billingCity}
                        onChange={(e) => {
                          setBillingCity(e.target.value);
                          clearFieldError('billingCity');
                        }}
                        className={`w-full border px-3 py-2.5 text-sm focus:outline-none ${
                          fieldErrors.billingCity
                            ? 'border-red-500 focus:border-red-600'
                            : 'border-[#E5E5E5] focus:border-[#07558C]'
                        }`}
                      />
                      {fieldErrors.billingCity && (
                        <p className="text-xs text-red-700 mt-1">{fieldErrors.billingCity}</p>
                      )}
                    </div>
                    <div>
                      <label htmlFor="chk-bill-street" className="block text-xs font-medium text-[#484848] mb-1">
                        Billing Street Address *
                      </label>
                      <input
                        id="chk-bill-street"
                        type="text"
                        aria-invalid={Boolean(fieldErrors.billingStreet)}
                        value={billingStreet}
                        onChange={(e) => {
                          setBillingStreet(e.target.value);
                          clearFieldError('billingStreet');
                        }}
                        className={`w-full border px-3 py-2.5 text-sm focus:outline-none ${
                          fieldErrors.billingStreet
                            ? 'border-red-500 focus:border-red-600'
                            : 'border-[#E5E5E5] focus:border-[#07558C]'
                        }`}
                      />
                      {fieldErrors.billingStreet && (
                        <p className="text-xs text-red-700 mt-1">{fieldErrors.billingStreet}</p>
                      )}
                    </div>
                    <div>
                      <label htmlFor="chk-bill-postal" className="block text-xs font-medium text-[#484848] mb-1">
                        Billing Postal Code *
                      </label>
                      <input
                        id="chk-bill-postal"
                        type="text"
                        aria-invalid={Boolean(fieldErrors.billingPostalCode)}
                        value={billingPostalCode}
                        onChange={(e) => {
                          setBillingPostalCode(e.target.value);
                          clearFieldError('billingPostalCode');
                        }}
                        className={`w-full border px-3 py-2.5 text-sm focus:outline-none ${
                          fieldErrors.billingPostalCode
                            ? 'border-red-500 focus:border-red-600'
                            : 'border-[#E5E5E5] focus:border-[#07558C]'
                        }`}
                      />
                      {fieldErrors.billingPostalCode && (
                        <p className="text-xs text-red-700 mt-1">{fieldErrors.billingPostalCode}</p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Payment Method Selection */}
              <div className="border border-[#E5E5E5] p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-bold text-[#111111]">
                      Payment Method
                    </h2>
                    <p className="text-xs text-[#777777] mt-0.5">
                      Payment options are enforced server-side according to commercial and legal authorization.
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#123B5B] bg-[#F5F5F5] border border-[#E5E5E5] px-2.5 py-1">
                    <Lock size={12} />
                    Verified Server Controls
                  </span>
                </div>

                {paymentConfig && !paymentConfig.checkoutEnabled && (
                  <div className="border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 space-y-1">
                    <p className="font-bold">
                      Checkout &amp; Live Payment Processing Currently Disabled
                    </p>
                    <p>{paymentConfig.disabledReason}</p>
                  </div>
                )}

                <div className="space-y-3">
                  {/* 1. Credit / Debit Card */}
                  <label
                    className={`flex items-start gap-3 border p-4 transition-colors ${
                      methodEnabled('card')
                        ? paymentMethod === 'card'
                          ? 'border-[#07558C] bg-[#F5F8FB] cursor-pointer'
                          : 'border-[#E5E5E5] bg-white hover:border-[#07558C] cursor-pointer'
                        : 'border-[#E5E5E5] bg-[#F5F5F5] opacity-75 cursor-not-allowed'
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="card"
                      disabled={!methodEnabled('card')}
                      checked={paymentMethod === 'card'}
                      onChange={() => setPaymentMethod('card')}
                      className="mt-1"
                    />
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#111111]">
                          <CreditCard size={16} className="text-[#07558C]" />
                          Credit / Debit Card
                        </span>
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-[#777777]">
                          {methodEnabled('card')
                            ? 'Authorized'
                            : 'Disabled Pending Authorization'}
                        </span>
                      </div>
                      <p className="text-xs text-[#484848] mt-1">
                        {methodEnabled('card')
                          ? 'Processed via authorized merchant payment gateway.'
                          : 'Credit and debit card processing is disabled until commercial and legal merchant underwriting is completed.'}
                      </p>
                    </div>
                  </label>

                  {/* 2. Bank Payment */}
                  <label
                    className={`flex items-start gap-3 border p-4 transition-colors ${
                      methodEnabled('bank_transfer')
                        ? paymentMethod === 'bank_transfer'
                          ? 'border-[#07558C] bg-[#F5F8FB] cursor-pointer'
                          : 'border-[#E5E5E5] bg-white hover:border-[#07558C] cursor-pointer'
                        : 'border-[#E5E5E5] bg-[#F5F5F5] opacity-75 cursor-not-allowed'
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="bank_transfer"
                      disabled={!methodEnabled('bank_transfer')}
                      checked={paymentMethod === 'bank_transfer'}
                      onChange={() => setPaymentMethod('bank_transfer')}
                      className="mt-1"
                    />
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#111111]">
                          <Building2 size={16} className="text-[#07558C]" />
                          Bank Payment (Wire / Transfer)
                        </span>
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-[#777777]">
                          {methodEnabled('bank_transfer') ? 'Supported' : 'Currently Unavailable'}
                        </span>
                      </div>
                      <p className="text-xs text-[#484848] mt-1">
                        {methodEnabled('bank_transfer')
                          ? 'Order will await verified bank settlement reference prior to fulfillment.'
                          : 'Direct bank settlement is disabled in store payment settings where unsupported.'}
                      </p>
                    </div>
                  </label>

                  {/* 3. Pay with Bitcoin (BTC) */}
                  <div
                    className={`border transition-colors ${
                      methodEnabled('bitcoin')
                        ? paymentMethod === 'bitcoin'
                          ? 'border-[#07558C] bg-[#F5F8FB]'
                          : 'border-[#E5E5E5] bg-white'
                        : 'border-[#E5E5E5] bg-[#F5F5F5]'
                    }`}
                  >
                    <label
                      className={`flex items-start gap-3 p-4 ${
                        methodEnabled('bitcoin')
                          ? 'cursor-pointer'
                          : 'opacity-80 cursor-not-allowed'
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="bitcoin"
                        disabled={!methodEnabled('bitcoin')}
                        checked={paymentMethod === 'bitcoin'}
                        onChange={() => setPaymentMethod('bitcoin')}
                        className="mt-1"
                      />
                      <div className="flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#111111]">
                            <Bitcoin size={16} className="text-[#07558C]" />
                            Pay with Bitcoin (BTC)
                          </span>
                          <span
                            className={`text-[11px] font-semibold uppercase tracking-wide ${
                              methodEnabled('bitcoin')
                                ? 'text-emerald-700'
                                : 'text-[#C25E00]'
                            }`}
                          >
                            {methodEnabled('bitcoin')
                              ? `Active · ${paymentConfig?.bitcoin.provider}`
                              : 'Disabled Pending Legal Authorization'}
                          </span>
                        </div>
                        <p className="text-xs text-[#484848] mt-1">
                          {methodEnabled('bitcoin')
                            ? `Generates a unique time-locked invoice (${paymentConfig?.bitcoin.invoiceExpiryMinutes} min) requiring ${paymentConfig?.bitcoin.requiredConfirmations} blockchain confirmations.`
                            : 'Bitcoin payments are disabled by default (BITCOIN_PAYMENTS_ENABLED = false) and restricted for Nepal (NP) operations pending applicable cryptocurrency regulatory authorization.'}
                        </p>
                      </div>
                    </label>

                    <div className="border-t border-[#E5E5E5] px-4 py-2.5 bg-white flex items-center justify-between">
                      <span className="text-[11px] text-[#777777]">
                        Server Flag:{' '}
                        <span className="font-mono font-semibold text-[#111111]">
                          BITCOIN_PAYMENTS_ENABLED=
                          {String(paymentConfig?.bitcoin.serverFlagEnabled ?? false)}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowBtcDetails((v) => !v)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#07558C] hover:underline cursor-pointer"
                      >
                        <span>Architecture &amp; Compliance Status</span>
                        {showBtcDetails ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                      </button>
                    </div>

                    {showBtcDetails && paymentConfig && (
                      <div className="border-t border-[#E5E5E5] bg-[#F9FAFB] p-4 space-y-2.5 text-xs">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          <div>
                            <p className="text-[#777777]">Provider</p>
                            <p className="font-mono font-semibold text-[#111111]">
                              {paymentConfig.bitcoin.provider}
                            </p>
                          </div>
                          <div>
                            <p className="text-[#777777]">Network</p>
                            <p className="font-mono font-semibold text-[#111111]">
                              {paymentConfig.bitcoin.network}
                            </p>
                          </div>
                          <div>
                            <p className="text-[#777777]">Confirmations</p>
                            <p className="font-semibold text-[#111111] tabular-nums">
                              {paymentConfig.bitcoin.requiredConfirmations} Blocks
                            </p>
                          </div>
                          <div>
                            <p className="text-[#777777]">Invoice Expiry</p>
                            <p className="font-semibold text-[#111111] tabular-nums">
                              {paymentConfig.bitcoin.invoiceExpiryMinutes} Minutes
                            </p>
                          </div>
                        </div>

                        {paymentConfig.bitcoin.disabledReasons.length > 0 && (
                          <div className="border-t border-[#E5E5E5] pt-2.5 space-y-1">
                            <p className="font-semibold text-[#111111]">
                              Active Activation Gates:
                            </p>
                            <ul className="list-disc pl-4 space-y-0.5 text-[#484848]">
                              {paymentConfig.bitcoin.disabledReasons.map((reason, idx) => (
                                <li key={idx}>{reason}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* 4. Sandbox / Test Mode */}
                  {paymentConfig?.sandboxMode && (
                    <label
                      className={`flex items-start gap-3 border p-4 cursor-pointer transition-colors ${
                        paymentMethod === 'sandbox_test'
                          ? 'border-[#07558C] bg-[#F5F8FB]'
                          : 'border-[#E5E5E5] bg-white hover:border-[#07558C]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="sandbox_test"
                        checked={paymentMethod === 'sandbox_test'}
                        onChange={() => setPaymentMethod('sandbox_test')}
                        className="mt-1"
                      />
                      <div className="flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#111111]">
                            <FlaskConical size={16} className="text-[#07558C]" />
                            Sandbox / Test Order Mode
                          </span>
                          <span className="text-[11px] font-semibold uppercase tracking-wide text-[#07558C]">
                            Test Validation Only
                          </span>
                        </div>
                        <p className="text-xs text-[#484848] mt-1">
                          Records a test order marked Awaiting Verification. No real funds, cards, or cryptocurrency addresses are processed.
                        </p>
                      </div>
                    </label>
                  )}
                </div>
              </div>
            </div>

            {/* Order Summary */}
            <div className="border border-[#E5E5E5] bg-[#F5F5F5] p-6 space-y-4">
              <h2 className="font-display text-base font-bold text-[#111111]">
                Order Summary
              </h2>
              <div className="space-y-3 border-b border-[#E5E5E5] pb-4">
                {cartSummary.lines.map((line) => (
                  <div
                    key={`${line.productId}-${line.variantId || 'default'}`}
                    className="flex justify-between gap-2 text-xs"
                  >
                    <div>
                      <p className="font-medium text-[#111111]">
                        {line.name}
                        {line.variantLabel ? ` (${line.variantLabel})` : ''}
                      </p>
                      <p className="text-[#777777] tabular-nums mt-0.5">
                        {formatCurrency(line.unitPrice, cartSummary.currency)} × {line.quantity}
                      </p>
                      {!line.eligible && (
                        <p className="text-red-700 mt-0.5">{line.reason}</p>
                      )}
                    </div>
                    <span className="tabular-nums font-semibold text-[#111111] shrink-0">
                      {formatCurrency(line.lineTotal, cartSummary.currency)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-[#484848]">
                  <span>Subtotal</span>
                  <span className="tabular-nums">
                    {formatCurrency(cartSummary.subtotal, cartSummary.currency)}
                  </span>
                </div>
                <div className="flex justify-between text-[#484848]">
                  <span>Shipping</span>
                  <span className="tabular-nums">
                    {cartSummary.shippingCost === 0
                      ? 'Free'
                      : formatCurrency(cartSummary.shippingCost, cartSummary.currency)}
                  </span>
                </div>
                <div className="flex justify-between text-[#484848]">
                  <span>Applicable Tax</span>
                  <span className="tabular-nums">
                    {formatCurrency(cartSummary.taxAmount, cartSummary.currency)}
                  </span>
                </div>
                <div className="border-t border-[#E5E5E5] pt-3 flex justify-between text-base font-bold text-[#111111]">
                  <span>Grand Total</span>
                  <span className="tabular-nums">
                    {formatCurrency(cartSummary.totalAmount, cartSummary.currency)}
                  </span>
                </div>
              </div>

              {error && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 p-3">
                  {error}
                </p>
              )}

              <div className="space-y-2.5 pt-1">
                <button
                  type="submit"
                  disabled={
                    submitting ||
                    cartValidating ||
                    cartSummary.hasIneligible ||
                    !paymentConfig?.checkoutEnabled ||
                    !canSubmitSelectedMethod
                  }
                  className="w-full py-3 px-6 bg-[#07558C] hover:bg-[#123B5B] disabled:bg-[#9CA3AF] text-white text-xs sm:text-sm font-semibold cursor-pointer disabled:cursor-not-allowed"
                >
                  {submitting
                    ? 'Validating & Placing Order...'
                    : !paymentConfig?.checkoutEnabled
                      ? 'Checkout Disabled Pending Authorization'
                      : paymentMethod === 'bitcoin'
                        ? 'Generate Bitcoin Payment Invoice'
                        : 'Place Order'}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/cart')}
                  className="w-full py-2.5 px-6 border border-[#111111] bg-white hover:bg-[#F5F5F5] text-[#111111] text-xs font-semibold cursor-pointer"
                >
                  Back to Cart
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
