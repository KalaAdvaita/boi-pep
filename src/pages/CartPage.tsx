import React from 'react';
import { Loader2, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { formatCurrency } from '../lib/api.ts';

export function CartPage() {
  const {
    cartSummary,
    cartValidating,
    settings,
    country,
    setCountry,
    updateCartQuantity,
    removeFromCart,
    navigate,
  } = useStore();

  return (
    <div className="bg-white min-h-[70vh]">
      <div className="bg-[#F5F5F5] border-b border-[#E5E5E5] py-10 px-4 sm:px-6">
        <div className="max-w-[1240px] mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#111111]">
              Shopping Cart
            </h1>
            <p className="text-sm text-[#777777] mt-1">
              Review unit prices, item quantities, destination eligibility, and estimated totals.
            </p>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            {cartValidating && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#07558C]">
                <Loader2 size={14} className="animate-spin" />
                Updating totals...
              </span>
            )}
            <div className="flex items-center gap-2">
              <label htmlFor="cart-country" className="text-xs font-semibold text-[#484848]">
                Destination:
              </label>
              <select
                id="cart-country"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="bg-white border border-[#E5E5E5] px-3 py-2 text-xs font-medium"
              >
                {(settings?.supportedCountries || [
                  { code: 'US', name: 'United States' },
                ]).map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-10">
        {cartSummary.lines.length === 0 ? (
          <div className="border border-[#E5E5E5] bg-[#F5F5F5] p-12 text-center space-y-4">
            <ShoppingBag size={30} className="mx-auto text-[#777777]" />
            <p className="text-sm text-[#484848]">
              Your shopping cart is empty.
            </p>
            <button
              type="button"
              onClick={() => navigate('/shop')}
              className="bg-[#07558C] hover:bg-[#123B5B] text-white text-xs font-semibold px-6 py-3 cursor-pointer"
            >
              Continue Shopping
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
            <div className="lg:col-span-2 border border-[#E5E5E5] divide-y divide-[#E5E5E5]">
              <div className="hidden md:grid md:grid-cols-12 bg-[#F5F5F5] px-5 py-3 text-[11px] font-bold tracking-wider uppercase text-[#484848]">
                <span className="col-span-5">Product</span>
                <span className="col-span-2 text-right">Unit Price</span>
                <span className="col-span-2 text-center">Quantity</span>
                <span className="col-span-2 text-right">Subtotal</span>
                <span className="col-span-1 text-right">Remove</span>
              </div>

              {cartSummary.lines.map((line) => (
                <div
                  key={`${line.productId}-${line.variantId || 'default'}`}
                  className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 md:items-center gap-4"
                >
                  <div className="md:col-span-5 flex items-center gap-4 min-w-0">
                    <div className="w-20 h-20 border border-[#E5E5E5] p-2 bg-white shrink-0">
                      {line.imageUrl && (
                        <img
                          src={line.imageUrl}
                          alt={line.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain"
                        />
                      )}
                    </div>
                    <div className="min-w-0">
                      <a
                        href={`/product/${line.slug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(`/product/${line.slug}`);
                        }}
                        className="font-display text-sm font-semibold text-[#111111] hover:text-[#07558C] block truncate"
                      >
                        {line.name}
                      </a>
                      <p className="text-xs text-[#777777] mt-0.5 font-mono">
                        {line.sku}
                        {line.variantLabel ? ` · ${line.variantLabel}` : ''}
                      </p>
                      <p className="text-xs text-[#484848] mt-1 md:hidden tabular-nums">
                        Unit Price: {formatCurrency(line.unitPrice, cartSummary.currency)}
                      </p>
                      {!line.eligible && (
                        <p className="text-xs text-red-700 font-medium mt-1.5">
                          {line.reason}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="hidden md:block md:col-span-2 text-right text-sm text-[#484848] tabular-nums">
                    {formatCurrency(line.unitPrice, cartSummary.currency)}
                  </div>

                  <div className="md:col-span-2 flex items-center justify-between md:justify-center">
                    <span className="text-xs font-medium text-[#777777] md:hidden">
                      Quantity
                    </span>
                    <div className="inline-flex items-center border border-[#E5E5E5] bg-white">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        onClick={() =>
                          updateCartQuantity(
                            line.productId,
                            line.variantId,
                            line.quantity - 1
                          )
                        }
                        className="p-2 hover:bg-[#F5F5F5] cursor-pointer"
                      >
                        <Minus size={14} />
                      </button>
                      <span className="px-3 text-xs font-semibold tabular-nums">
                        {line.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        onClick={() =>
                          updateCartQuantity(
                            line.productId,
                            line.variantId,
                            line.quantity + 1
                          )
                        }
                        className="p-2 hover:bg-[#F5F5F5] cursor-pointer"
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                  </div>

                  <div className="md:col-span-2 flex items-center justify-between md:justify-end">
                    <span className="text-xs font-medium text-[#777777] md:hidden">
                      Subtotal
                    </span>
                    <span className="text-sm font-semibold text-[#111111] tabular-nums">
                      {formatCurrency(line.lineTotal, cartSummary.currency)}
                    </span>
                  </div>

                  <div className="md:col-span-1 flex justify-end">
                    <button
                      type="button"
                      aria-label={`Remove ${line.name}`}
                      onClick={() => removeFromCart(line.productId, line.variantId)}
                      className="p-2 text-[#777777] hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="border border-[#E5E5E5] bg-[#F5F5F5] p-6 space-y-4">
              <h2 className="font-display text-base font-bold text-[#111111]">
                Order Summary
              </h2>
              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between text-[#484848]">
                  <span>Subtotal</span>
                  <span className="tabular-nums font-medium text-[#111111]">
                    {formatCurrency(cartSummary.subtotal, cartSummary.currency)}
                  </span>
                </div>
                <div className="flex justify-between text-[#484848]">
                  <span>Estimated Shipping</span>
                  <span className="tabular-nums font-medium text-[#111111]">
                    {cartSummary.shippingCost === 0
                      ? 'Free'
                      : formatCurrency(cartSummary.shippingCost, cartSummary.currency)}
                  </span>
                </div>
                <div className="flex justify-between text-[#484848]">
                  <span>Estimated Tax</span>
                  <span className="tabular-nums font-medium text-[#111111]">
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

              {(cartSummary.hasIneligible ||
                (cartSummary.validationErrors &&
                  cartSummary.validationErrors.length > 0)) && (
                <div className="text-xs text-red-700 bg-red-50 border border-red-200 p-3 space-y-1">
                  <p className="font-semibold">
                    Remove ineligible or out-of-stock items before proceeding to checkout.
                  </p>
                  {cartSummary.validationErrors?.map((err, i) => (
                    <p key={i}>{err}</p>
                  ))}
                </div>
              )}

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  disabled={cartSummary.hasIneligible || cartValidating}
                  onClick={() => navigate('/checkout')}
                  className="w-full py-3 px-6 bg-[#07558C] hover:bg-[#123B5B] disabled:bg-[#9CA3AF] text-white text-xs sm:text-sm font-semibold cursor-pointer"
                >
                  Proceed to Checkout
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/shop')}
                  className="w-full py-2.5 px-6 border border-[#111111] bg-white hover:bg-[#F5F5F5] text-[#111111] text-xs font-semibold cursor-pointer"
                >
                  Continue Shopping
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
