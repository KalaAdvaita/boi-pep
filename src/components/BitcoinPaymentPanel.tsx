import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Copy,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { apiFetch, formatCurrency } from '../lib/api.ts';
import type { PaymentTransaction } from '../types.ts';

interface QrMatrix {
  size: number;
  pathData: string;
}

interface BitcoinPaymentPanelProps {
  initialTransaction: PaymentTransaction;
  initialQrMatrix: QrMatrix | null;
  customerEmail: string;
  onStatusChange?: (tx: PaymentTransaction) => void;
}

function formatRemaining(expiresAt: string): string {
  if (!expiresAt) return 'N/A';
  const diff = Math.max(0, new Date(expiresAt).getTime() - Date.now());
  const totalSec = Math.floor(diff / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function BitcoinPaymentPanel({
  initialTransaction,
  initialQrMatrix,
  customerEmail,
  onStatusChange,
}: BitcoinPaymentPanelProps) {
  const [tx, setTx] = useState<PaymentTransaction>(initialTransaction);
  const [qrMatrix, setQrMatrix] = useState<QrMatrix | null>(initialQrMatrix);
  const [remaining, setRemaining] = useState<string>(() =>
    formatRemaining(initialTransaction.expiresAt)
  );
  const [copiedField, setCopiedField] = useState<string>('');
  const [polling, setPolling] = useState(false);

  useEffect(() => {
    setTx(initialTransaction);
    setQrMatrix(initialQrMatrix);
  }, [initialTransaction, initialQrMatrix]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setRemaining(formatRemaining(tx.expiresAt));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [tx.expiresAt]);

  const refreshInvoice = async () => {
    setPolling(true);
    try {
      const res = await apiFetch<{
        transaction: PaymentTransaction;
        qrMatrix: QrMatrix | null;
      }>(
        `/api/payments/bitcoin/invoice/${encodeURIComponent(tx.id)}?email=${encodeURIComponent(
          customerEmail
        )}`
      );
      setTx(res.transaction);
      if (res.qrMatrix) setQrMatrix(res.qrMatrix);
      onStatusChange?.(res.transaction);
    } catch {
      // keep existing snapshot if transient network issue
    } finally {
      setPolling(false);
    }
  };

  useEffect(() => {
    if (
      tx.status === 'paid_verified' ||
      tx.status === 'overpaid' ||
      tx.status === 'expired' ||
      tx.status === 'refunded'
    ) {
      return;
    }
    const interval = window.setInterval(() => {
      refreshInvoice();
    }, 10000);
    return () => window.clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tx.id, tx.status]);

  const handleCopy = async (label: string, value: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
      window.setTimeout(() => setCopiedField(''), 2000);
    } catch {
      // clipboard blocked
    }
  };

  const isPaid = tx.status === 'paid_verified';
  const isOverpaid = tx.status === 'overpaid';
  const isUnderpaid = tx.status === 'underpaid';
  const isConfirming = tx.status === 'confirming';
  const isExpired = tx.status === 'expired';

  return (
    <div className="border border-[#E5E5E5] bg-white p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E5E5] pb-4">
        <div>
          <p className="text-[11px] font-bold tracking-wider uppercase text-[#07558C]">
            Bitcoin Payment Invoice · {tx.provider} ({tx.network})
          </p>
          <h2 className="font-display text-lg font-bold text-[#111111] mt-0.5">
            Invoice {tx.providerInvoiceId || tx.id}
          </h2>
        </div>

        <button
          type="button"
          onClick={refreshInvoice}
          disabled={polling}
          className="inline-flex items-center gap-1.5 border border-[#E5E5E5] bg-[#F5F5F5] hover:bg-[#E5E5E5] px-3 py-1.5 text-xs font-semibold text-[#111111] cursor-pointer"
        >
          <RefreshCw size={13} className={polling ? 'animate-spin' : ''} />
          {polling ? 'Checking...' : 'Check Status'}
        </button>
      </div>

      {/* Status Banner */}
      {isPaid && (
        <div className="bg-emerald-50 border border-emerald-200 p-4 flex items-start gap-3">
          <CheckCircle2 size={18} className="text-emerald-700 shrink-0 mt-0.5" />
          <div className="text-xs text-emerald-900 space-y-1">
            <p className="font-bold">Payment Confirmed on Blockchain</p>
            <p>
              Verified {tx.confirmations}/{tx.requiredConfirmations} confirmations. Reference TX:{' '}
              <span className="font-mono">{tx.txHash || 'Recorded'}</span>
            </p>
          </div>
        </div>
      )}

      {isConfirming && (
        <div className="bg-blue-50 border border-[#07558C] p-4 flex items-start gap-3">
          <Clock size={18} className="text-[#07558C] shrink-0 mt-0.5" />
          <div className="text-xs text-[#123B5B] space-y-1">
            <p className="font-bold">Transaction Detected — Awaiting Block Confirmations</p>
            <p>
              Confirmations: {tx.confirmations} of {tx.requiredConfirmations} required before fulfillment unlocks.
            </p>
          </div>
        </div>
      )}

      {isUnderpaid && (
        <div className="bg-amber-50 border border-amber-300 p-4 flex items-start gap-3">
          <AlertTriangle size={18} className="text-amber-700 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-900 space-y-1">
            <p className="font-bold">Partial Payment Detected (Underpaid)</p>
            <p>
              Received {tx.amountReceivedBtc} BTC out of {tx.btcAmount} BTC due. Order remains paused until full verified settlement or support resolution.
            </p>
          </div>
        </div>
      )}

      {isOverpaid && (
        <div className="bg-amber-50 border border-amber-300 p-4 flex items-start gap-3">
          <AlertTriangle size={18} className="text-amber-700 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-900 space-y-1">
            <p className="font-bold">Payment Confirmed (Overpayment Flagged)</p>
            <p>
              Received {tx.amountReceivedBtc} BTC (invoiced {tx.btcAmount} BTC). Excess balance is queued for refund review.
            </p>
          </div>
        </div>
      )}

      {isExpired && (
        <div className="bg-red-50 border border-red-200 p-4 flex items-start gap-3">
          <ShieldAlert size={18} className="text-red-700 shrink-0 mt-0.5" />
          <div className="text-xs text-red-900 space-y-1">
            <p className="font-bold">Bitcoin Invoice Expired</p>
            <p>
              The quoted exchange-rate window has closed. Do not send funds to an expired address; place a fresh checkout invoice instead.
            </p>
          </div>
        </div>
      )}

      {/* Invoice Details + Server QR Vector */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
        <div className="flex flex-col items-center justify-center border border-[#E5E5E5] bg-[#F5F5F5] p-4">
          {qrMatrix && qrMatrix.pathData ? (
            <svg
              viewBox={`0 0 ${qrMatrix.size} ${qrMatrix.size}`}
              className="w-44 h-44 bg-white p-2 border border-[#E5E5E5]"
              role="img"
              aria-label="Bitcoin payment QR code"
            >
              <path d={qrMatrix.pathData} fill="#111111" />
            </svg>
          ) : (
            <div className="w-44 h-44 bg-white border border-[#E5E5E5] flex items-center justify-center text-center px-3 text-[11px] text-[#777777]">
              QR generated only when an authorized provider invoice address is active.
            </div>
          )}
          <span className="text-[11px] text-[#777777] mt-2 tabular-nums">
            {isExpired ? 'Window Closed' : `Expires in ${remaining}`}
          </span>
        </div>

        <div className="md:col-span-2 space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3 bg-[#F5F5F5] border border-[#E5E5E5] p-3">
            <div>
              <p className="text-[#777777]">Order Total</p>
              <p className="font-bold text-sm text-[#111111] tabular-nums">
                {formatCurrency(tx.fiatAmount, tx.currency)}
              </p>
            </div>
            <div>
              <p className="text-[#777777]">Quoted BTC Amount</p>
              <p className="font-bold text-sm font-mono text-[#07558C] tabular-nums">
                {tx.btcAmount ? `${tx.btcAmount} BTC` : 'Pending Quote'}
              </p>
            </div>
            <div>
              <p className="text-[#777777]">Quoted Rate</p>
              <p className="font-medium text-[#111111] tabular-nums">
                {tx.exchangeRateUsd ? `$${tx.exchangeRateUsd.toLocaleString()} / BTC` : 'Provider Quote'}
              </p>
            </div>
            <div>
              <p className="text-[#777777]">Confirmation Progress</p>
              <p className="font-medium text-[#111111] tabular-nums">
                {tx.confirmations} / {tx.requiredConfirmations} Blocks
              </p>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[#111111] mb-1">
              Destination Bitcoin Address
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={tx.paymentAddress || 'No active address issued'}
                className="flex-1 bg-[#F5F5F5] border border-[#E5E5E5] px-3 py-2 font-mono text-xs text-[#111111]"
              />
              {tx.paymentAddress && (
                <button
                  type="button"
                  onClick={() => handleCopy('address', tx.paymentAddress)}
                  className="inline-flex items-center gap-1 border border-[#E5E5E5] bg-white px-3 py-2 text-xs font-semibold hover:border-[#07558C] cursor-pointer"
                >
                  <Copy size={13} />
                  {copiedField === 'address' ? 'Copied' : 'Copy'}
                </button>
              )}
            </div>
          </div>

          {tx.txHash && (
            <div>
              <label className="block font-semibold text-[#111111] mb-1">
                Verified Blockchain Transaction ID
              </label>
              <p className="bg-[#F5F5F5] border border-[#E5E5E5] px-3 py-2 font-mono text-[11px] break-all text-[#111111]">
                {tx.txHash}
              </p>
            </div>
          )}

          <p className="text-[11px] text-[#777777] leading-relaxed">
            Settlement is verified exclusively server-side via cryptographically signed provider notifications and blockchain confirmations. Customer-submitted screenshots or unverified hashes cannot mark an order paid.
          </p>
        </div>
      </div>
    </div>
  );
}
