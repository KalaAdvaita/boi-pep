import React from 'react';
import { Minus, Plus, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { formatCurrency } from '../lib/api.ts';

export function CartDrawer() {
  const {
    cartDrawerOpen,
    setCartDrawerOpen,
    cartSummary,
    updateCartQuantity,
    removeFromCart,
    navigate,
    country,
  } = useStore();

  if (!cartDrawerOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/45"
        onClick={() => setCartDrawerOpen(false)}
        aria-hidden="true"
      />
      <aside
        aria-label="Shopping Cart Drawer"
        className="relative z-10 w-full max-w-md bg-white h-full flex flex-col border-l border-[#E5E5E5]"
      >
        <div className="px-5 py-4 border-b border-[#E5E5E5] flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-[#111111]">
              Shopping Cart
            </h2>
            <p className="text-xs text-[#777777]">
              Shipping Destination: {country}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCartDrawerOpen(false)}
            aria-label="Close cart drawer"
            className="p-2 text-[#484848] hover:text-[#111111] cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {cartSummary.lines.length === 0 ? (
            <div className="py-16 text-center">
              <p className="text-sm text-[#484848] mb-4">
                Your cart is currently empty.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCartDrawerOpen(false);
                  navigate('/shop');
                }}
                className="bg-[#07558C] hover:bg-[#123B5B] text-white text-xs font-semibold px-5 py-2.5 cursor-pointer"
              >
                Browse Products
              </button>
            </div>
          ) : (
            cartSummary.lines.map((line) => (
              <div
                key={`${line.productId}-${line.variantId || 'default'}`}
                className="border border-[#E5E5E5] p-3 flex gap-3"
              >
                <div className="w-16 h-16 bg-white border border-[#E5E5E5] shrink-0 p-1">
                  {line.imageUrl ? (
                    <img
                      src={line.imageUrl}
                      alt={line.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                  ) : null}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-[#111111] truncate">
                    {line.name}
                  </p>
                  {line.variantLabel && (
                    <p className="text-xs text-[#777777]">{line.variantLabel}</p>
                  )}
                  <div className="flex items-center justify-between gap-2 mt-1 text-xs tabular-nums">
                    <span className="text-[#484848]">
                      {formatCurrency(line.unitPrice, cartSummary.currency)} each
                    </span>
                    <span className="font-semibold text-[#111111]">
                      {formatCurrency(line.lineTotal, cartSummary.currency)}
                    </span>
                  </div>
                  {!line.eligible && (
                    <p className="text-xs text-red-700 mt-1">{line.reason}</p>
                  )}

                  <div className="flex items-center justify-between mt-2.5">
                    <div className="inline-flex items-center border border-[#E5E5E5]">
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
                        className="p-1.5 text-[#484848] hover:bg-[#F5F5F5] cursor-pointer"
                      >
                        <Minus size={13} />
                      </button>
                      <span className="px-2.5 text-xs font-medium tabular-nums">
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
                        className="p-1.5 text-[#484848] hover:bg-[#F5F5F5] cursor-pointer"
                      >
                        <Plus size={13} />
                      </button>
                    </div>
                    <button
                      type="button"
                      aria-label="Remove item"
                      onClick={() => removeFromCart(line.productId, line.variantId)}
                      className="p-1.5 text-[#777777] hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {cartSummary.lines.length > 0 && (
          <div className="border-t border-[#E5E5E5] p-5 bg-[#F5F5F5] space-y-3">
            <div className="flex justify-between text-sm text-[#484848]">
              <span>Subtotal</span>
              <span className="font-semibold text-[#111111] tabular-nums">
                {formatCurrency(cartSummary.subtotal, cartSummary.currency)}
              </span>
            </div>
            <p className="text-xs text-[#777777]">
              Shipping and taxes calculated at checkout.
            </p>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setCartDrawerOpen(false);
                  navigate('/cart');
                }}
                className="py-2.5 px-4 text-xs font-semibold border border-[#111111] bg-white text-[#111111] hover:bg-[#F5F5F5] cursor-pointer"
              >
                View Cart
              </button>
              <button
                type="button"
                disabled={cartSummary.hasIneligible}
                onClick={() => {
                  setCartDrawerOpen(false);
                  navigate('/checkout');
                }}
                className="py-2.5 px-4 text-xs font-semibold bg-[#07558C] hover:bg-[#123B5B] disabled:bg-[#9CA3AF] text-white cursor-pointer"
              >
                Checkout
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
