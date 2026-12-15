import React, { useState } from 'react';
import { FlaskConical } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { formatCurrency, isProductPurchasable } from '../lib/api.ts';
import type { Product } from '../types.ts';

interface ProductCardProps {
  product: Product;
  lazy?: boolean;
}

export function ProductCard({ product, lazy = true }: ProductCardProps) {
  const { country, navigate, addToCart } = useStore();
  const [imgFailed, setImgFailed] = useState(false);

  const eligibility = isProductPurchasable(product, country);
  const displayPrice =
    product.price !== null
      ? formatCurrency(product.price, product.currency)
      : 'Pricing Not Configured';

  return (
    <article className="bg-white border border-[#E5E5E5] flex flex-col h-full transition-colors hover:border-[#07558C]">
      <a
        href={`/product/${product.slug}`}
        onClick={(e) => {
          e.preventDefault();
          navigate(`/product/${product.slug}`);
        }}
        className="block aspect-[4/3] bg-white border-b border-[#E5E5E5] p-4 overflow-hidden"
      >
        {product.imageUrl && !imgFailed ? (
          <img
            src={product.imageUrl}
            alt={product.name}
            loading={lazy ? 'lazy' : 'eager'}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-contain transition-transform duration-200 hover:scale-[1.03]"
          />
        ) : (
          <div className="w-full h-full bg-[#F5F5F5] flex flex-col items-center justify-center text-center p-4">
            <FlaskConical size={28} className="text-[#777777] mb-2" />
            <span className="text-xs font-medium text-[#484848]">
              Image Pending Upload
            </span>
            <span className="text-[11px] text-[#777777] mt-0.5 font-mono">
              {product.sku}
            </span>
          </div>
        )}
      </a>

      <div className="p-4 flex flex-col flex-1">
        <div className="text-xs text-[#777777] mb-1 truncate">
          {product.categoryName || 'Collection'}
          <span aria-hidden="true"> · </span>
          <span className="font-mono">{product.sku}</span>
        </div>

        <h3 className="font-display text-sm font-semibold text-[#111111] leading-snug line-clamp-2 min-h-[2.5rem] mb-1.5">
          <a
            href={`/product/${product.slug}`}
            onClick={(e) => {
              e.preventDefault();
              navigate(`/product/${product.slug}`);
            }}
            className="hover:text-[#07558C] transition-colors"
          >
            {product.name}
          </a>
        </h3>

        <p className="text-xs text-[#777777] leading-relaxed line-clamp-2 mb-3 flex-1">
          {product.shortDescription}
        </p>

        <div className="pt-2 border-t border-[#F0F0F0] mt-auto">
          <div className="flex items-baseline justify-between gap-2 mb-3">
            <span className="text-sm font-semibold text-[#111111] tabular-nums">
              {displayPrice}
            </span>
            {!eligibility.eligible && (
              <span className="text-[11px] font-medium text-[#777777] truncate">
                {eligibility.label}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2">
            <button
              type="button"
              onClick={() => navigate(`/product/${product.slug}`)}
              className="w-full py-2 px-3 text-[11px] font-bold tracking-wider uppercase border border-[#111111] text-[#111111] hover:bg-[#F5F5F5] transition-colors cursor-pointer whitespace-nowrap"
            >
              VIEW DETAILS
            </button>

            {eligibility.eligible && (
              <button
                type="button"
                onClick={() =>
                  addToCart(
                    product.id,
                    product.variants.length > 0 ? product.variants[0].id : undefined,
                    1,
                    {
                      openDrawer: true,
                      productName: product.name,
                      isApproved: product.status === 'approved',
                    }
                  )
                }
                className="w-full py-2 px-3 text-[11px] font-bold tracking-wider uppercase bg-[#07558C] hover:bg-[#123B5B] text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                ADD TO CART
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
