import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  FlaskConical,
  Maximize2,
  ShieldAlert,
  ShoppingCart,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { apiFetch, formatCurrency, isProductPurchasable } from '../lib/api.ts';
import { ProductCard } from '../components/ProductCard.tsx';
import { JsonLd } from '../components/JsonLd.tsx';
import type { Product } from '../types.ts';

interface ProductDetailPageProps {
  slug: string;
}

export function ProductDetailPage({ slug }: ProductDetailPageProps) {
  const { settings, country, setCountry, cart, addToCart, navigate } = useStore();
  const [product, setProduct] = useState<Product | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [activeImage, setActiveImage] = useState('');
  const [zoomOpen, setZoomOpen] = useState(false);
  const [selectedVariantId, setSelectedVariantId] = useState<string | undefined>(
    undefined
  );
  const [quantity, setQuantity] = useState(1);
  const [justAddedQty, setJustAddedQty] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setNotFound(false);

    apiFetch<{ product: Product; related: Product[] }>(
      `/api/products/${encodeURIComponent(slug)}`
    )
      .then((res) => {
        if (!active) return;
        setProduct(res.product);
        setRelated(res.related);
        setActiveImage(res.product.imageUrl || res.product.gallery[0] || '');
        setSelectedVariantId(
          res.product.variants.length > 0 ? res.product.variants[0].id : undefined
        );
        setQuantity(1);
        setJustAddedQty(null);
        if (res.product.metaTitle) {
          document.title = res.product.metaTitle;
        }
      })
      .catch(() => {
        if (active) setNotFound(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="max-w-[1140px] mx-auto px-4 sm:px-6 py-20 text-center text-sm text-[#777777]">
        Loading product details...
      </div>
    );
  }

  if (notFound || !product) {
    return (
      <div className="max-w-[760px] mx-auto px-4 sm:px-6 py-20 text-center">
        <h1 className="font-display text-2xl font-bold text-[#111111] mb-3">
          Product Not Found
        </h1>
        <p className="text-sm text-[#777777] mb-6">
          The requested product record is unavailable or has been moved.
        </p>
        <button
          type="button"
          onClick={() => navigate('/shop')}
          className="bg-[#07558C] hover:bg-[#123B5B] text-white text-xs font-semibold px-6 py-3 cursor-pointer"
        >
          RETURN TO SHOP
        </button>
      </div>
    );
  }

  const galleryImages = Array.from(
    new Set([product.imageUrl, ...product.gallery].filter(Boolean))
  );
  const activeVariant = product.variants.find((v) => v.id === selectedVariantId);
  const unitPrice =
    product.price !== null
      ? Math.max(0, product.price + (activeVariant?.priceDelta ?? 0))
      : null;
  const effectiveStock = activeVariant ? activeVariant.inventory : product.inventory;
  const eligibility = isProductPurchasable(
    { ...product, inventory: effectiveStock },
    country
  );
  const inCartQuantity = cart
    .filter((i) => i.productId === product.id && i.variantId === selectedVariantId)
    .reduce((sum, i) => sum + i.quantity, 0);

  return (
    <div className="bg-white">
      <JsonLd
        id={`jsonld-product-${product.id}`}
        data={{
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: product.name,
          sku: product.sku,
          description: product.shortDescription,
          image: product.imageUrl
            ? `${window.location.origin}${product.imageUrl}`
            : undefined,
          category: product.categoryName,
          ...(unitPrice !== null
            ? {
                offers: {
                  '@type': 'Offer',
                  price: unitPrice.toFixed(2),
                  priceCurrency: product.currency,
                  availability: eligibility.eligible
                    ? 'https://schema.org/InStock'
                    : 'https://schema.org/OutOfStock',
                },
              }
            : {}),
        }}
      />

      <div className="max-w-[1140px] mx-auto px-4 sm:px-6 py-10">
        {/* TOP 2-COLUMN SECTION MATCHING REFERENCE PDF */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* LEFT: Square Image Container + Thumbnails */}
          <div className="lg:col-span-6 space-y-3">
            <div className="relative border border-[#E5E5E5] bg-white aspect-square p-8 flex items-center justify-center">
              {activeImage ? (
                <img
                  src={activeImage}
                  alt={product.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="text-center text-[#777777]">
                  <FlaskConical size={36} className="mx-auto mb-2" />
                  <p className="text-xs">No image uploaded yet</p>
                </div>
              )}
              {activeImage && (
                <button
                  type="button"
                  onClick={() => setZoomOpen(true)}
                  aria-label="Zoom product image"
                  className="absolute bottom-3 left-3 p-2 bg-white border border-[#E5E5E5] text-[#484848] hover:text-[#07558C] cursor-pointer"
                >
                  <Maximize2 size={15} />
                </button>
              )}
            </div>

            {galleryImages.length > 1 && (
              <div className="grid grid-cols-4 gap-3">
                {galleryImages.map((imgUrl, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveImage(imgUrl)}
                    className={`border bg-white aspect-square p-2 cursor-pointer ${
                      activeImage === imgUrl
                        ? 'border-[#07558C] border-2'
                        : 'border-[#E5E5E5]'
                    }`}
                  >
                    <img
                      src={imgUrl}
                      alt={`${product.name} view ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* RIGHT: Purchase & Compliance Module */}
          <div className="lg:col-span-6 space-y-4">
            {/* Breadcrumb */}
            <nav
              aria-label="Breadcrumb"
              className="text-[11px] uppercase tracking-wider text-[#777777] flex items-center gap-1.5 flex-wrap"
            >
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/');
                }}
                className="hover:text-[#07558C]"
              >
                HOME
              </a>
              <span>/</span>
              {product.categoryName && (
                <a
                  href={`/shop?category=${encodeURIComponent(product.categorySlug || '')}`}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(
                      `/shop?category=${encodeURIComponent(product.categorySlug || '')}`
                    );
                  }}
                  className="hover:text-[#07558C]"
                >
                  {product.categoryName.toUpperCase()}
                </a>
              )}
            </nav>

            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#111111] leading-tight">
              {product.name}
            </h1>

            <div className="text-xl font-bold text-[#111111] tabular-nums">
              {unitPrice !== null
                ? formatCurrency(unitPrice, product.currency)
                : 'Pricing Not Configured'}
            </div>

            <p className="text-sm text-[#484848] leading-relaxed">
              {product.shortDescription}
            </p>

            {(eligibility.eligible || product.status === 'approved') && (
              <p className="text-xs font-medium text-[#484848] tabular-nums">
                {eligibility.eligible
                  ? `${effectiveStock} in stock · Approved for ${country}`
                  : eligibility.label}
              </p>
            )}

            {/* Variant Selector */}
            {product.variants.length > 0 && (
              <div className="pt-1">
                <label className="block text-[11px] font-bold tracking-wider uppercase text-[#111111] mb-2">
                  FORMAT
                </label>
                <div className="flex flex-wrap gap-2">
                  {product.variants.map((variant) => (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => setSelectedVariantId(variant.id)}
                      className={`px-3.5 py-2 text-xs font-semibold border cursor-pointer transition-colors ${
                        selectedVariantId === variant.id
                          ? 'border-[#07558C] bg-[#07558C] text-white'
                          : 'border-[#E5E5E5] bg-white text-[#111111] hover:border-[#07558C]'
                      }`}
                    >
                      {variant.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Quantity Stepper + ADD TO CART + VIEW CART */}
            <div className="space-y-3 pt-2">
              <div className="flex flex-wrap items-center gap-3">
                <div
                  className={`inline-flex items-center border border-[#E5E5E5] ${
                    eligibility.eligible ? 'bg-white' : 'bg-[#F5F5F5] opacity-60'
                  }`}
                >
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    disabled={!eligibility.eligible}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="px-3.5 py-2.5 text-sm font-medium text-[#111111] hover:bg-[#F5F5F5] cursor-pointer disabled:cursor-not-allowed"
                  >
                    −
                  </button>
                  <span className="px-4 py-2.5 text-sm font-semibold tabular-nums">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    disabled={!eligibility.eligible}
                    onClick={() =>
                      setQuantity((q) => Math.min(Math.max(1, effectiveStock), q + 1))
                    }
                    className="px-3.5 py-2.5 text-sm font-medium text-[#111111] hover:bg-[#F5F5F5] cursor-pointer disabled:cursor-not-allowed"
                  >
                    +
                  </button>
                </div>
                <button
                  type="button"
                  disabled={!eligibility.eligible}
                  onClick={() => {
                    const ok = addToCart(product.id, selectedVariantId, quantity, {
                      openDrawer: false,
                      productName: product.name,
                      isApproved: product.status === 'approved',
                    });
                    if (ok) setJustAddedQty(quantity);
                  }}
                  className="bg-[#07558C] hover:bg-[#123B5B] disabled:bg-[#9CA3AF] text-white text-xs font-bold tracking-wider uppercase px-8 py-3 transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                >
                  ADD TO CART
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/cart')}
                  className="inline-flex items-center gap-1.5 border border-[#111111] bg-white hover:bg-[#F5F5F5] text-[#111111] text-xs font-bold tracking-wider uppercase px-5 py-3 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ShoppingCart size={14} />
                  VIEW CART{inCartQuantity > 0 ? ` (${inCartQuantity})` : ''}
                </button>
              </div>

              {!eligibility.eligible && (
                <div className="border border-[#E5E5E5] bg-[#F5F5F5] p-4 flex items-center gap-3">
                  <ShieldAlert size={18} className="text-[#123B5B] shrink-0" />
                  <p className="text-xs font-semibold text-[#111111]">
                    {product.status !== 'approved'
                      ? 'Purchasing is currently unavailable pending regulatory verification.'
                      : `Currently unavailable for checkout in ${country} (${eligibility.label}).`}
                  </p>
                </div>
              )}

              {eligibility.eligible && (justAddedQty !== null || inCartQuantity > 0) && (
                <div
                  role="status"
                  className="border border-emerald-200 bg-emerald-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2 text-xs text-emerald-900 font-medium">
                    <CheckCircle2 size={16} className="text-emerald-700 shrink-0" />
                    <span>
                      {justAddedQty !== null
                        ? `Added ${justAddedQty} × ${product.name} to your cart (${inCartQuantity} total in cart).`
                        : `${inCartQuantity} × ${product.name} currently in your cart.`}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => navigate('/cart')}
                      className="text-xs font-bold text-[#07558C] hover:underline cursor-pointer"
                    >
                      View Cart
                    </button>
                    <span className="text-[#CBD5E1]">|</span>
                    <button
                      type="button"
                      onClick={() => navigate('/shop')}
                      className="text-xs font-semibold text-[#484848] hover:underline cursor-pointer"
                    >
                      Continue Shopping
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Destination Eligibility Selector */}
            <div className="border border-[#E5E5E5] bg-[#FAFAFA] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#111111]">
                  Destination Country
                </span>
                <select
                  aria-label="Destination Country"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="bg-white border border-[#E5E5E5] px-2.5 py-1 text-xs font-medium text-[#111111]"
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
              {eligibility.eligible ? (
                <p className="text-xs text-[#484848] leading-relaxed">
                  Approved for regional catalog availability in {country}. Live payment processing remains subject to merchant authorization controls.
                </p>
              ) : product.status === 'approved' ? (
                <p className="text-xs text-[#484848] leading-relaxed">
                  Regional eligibility for {country}: {eligibility.label}.
                </p>
              ) : (
                <p className="text-xs text-[#777777] leading-relaxed">
                  Select your destination country to verify regional catalog availability.
                </p>
              )}
            </div>

            {/* SKU & Category Metadata */}
            <div className="border-t border-[#E5E5E5] pt-3 space-y-1 text-xs text-[#777777]">
              <p>
                SKU:{' '}
                <span className="text-[#111111] font-mono">
                  {product.sku}
                  {activeVariant?.skuSuffix || ''}
                </span>
              </p>
              <p>
                Category:{' '}
                <span className="text-[#111111]">
                  {product.categoryName || 'Uncategorized'}
                </span>
              </p>
            </div>
          </div>
        </div>

        {/* DESCRIPTION SECTION MATCHING REFERENCE PDF */}
        <div className="mt-14 border-t border-[#E5E5E5]">
          <div className="pt-2 pb-4">
            <span className="inline-block border-t-2 border-[#07558C] -mt-[9px] pt-3 text-xs font-bold tracking-wider uppercase text-[#111111]">
              DESCRIPTION
            </span>
          </div>

          <div className="max-w-[920px] space-y-7 py-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[#111111] mb-2">
                {product.name} — Product Overview
              </h2>
              <p className="text-sm text-[#484848] leading-relaxed whitespace-pre-line">
                {product.detailedDescription || product.shortDescription}
              </p>
            </div>

            <div>
              <h3 className="font-display text-base font-bold text-[#111111] mb-2">
                Why Choose BIO-PEP?
              </h3>
              <ul className="space-y-1.5 text-sm text-[#484848] list-disc pl-5">
                <li>Transparent technical specifications and SKU tracking.</li>
                <li>Consistent BIO-PEP packaging and verified label identification.</li>
                <li>Product-level and country-level compliance controls.</li>
                <li>Server-validated inventory and checkout safeguards.</li>
              </ul>
            </div>

            {/* Technical Specifications & Data Table */}
            <div>
              <h3 className="font-display text-base font-bold text-[#111111] mb-3">
                {product.name} Technical Specifications &amp; Data
              </h3>
              <div className="border border-[#E5E5E5]">
                <div className="grid grid-cols-3 bg-[#F5F5F5] border-b border-[#E5E5E5] px-4 py-2.5 text-[11px] font-bold tracking-wider uppercase text-[#484848]">
                  <span>TECHNICAL PARAMETER</span>
                  <span className="col-span-2">DETAILS</span>
                </div>
                <div className="divide-y divide-[#E5E5E5] text-xs sm:text-sm">
                  {(product.specifications.length > 0
                    ? product.specifications.filter(
                        (spec) =>
                          spec.key !== 'Verification Status' &&
                          spec.key !== 'Regulatory Status' &&
                          spec.key !== 'Manual Review Flag'
                      )
                    : [
                        { key: 'Product Name', value: product.name },
                        { key: 'SKU / Product ID', value: product.sku },
                        {
                          key: 'Category',
                          value: product.categoryName || 'Catalog',
                        },
                      ]
                  ).map((spec, idx) => (
                    <div key={idx} className="grid grid-cols-3 px-4 py-2.5">
                      <span className="text-[#484848] font-medium">
                        {spec.key}
                      </span>
                      <span className="col-span-2 text-[#111111]">
                        {spec.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Explore More Products */}
            {related.length > 0 && (
              <div className="pt-4">
                <h3 className="font-display text-base font-bold text-[#111111] mb-3">
                  Explore More Products
                </h3>
                <ul className="space-y-1.5 text-sm text-[#07558C] list-disc pl-5">
                  {related.map((rel) => (
                    <li key={rel.id}>
                      <a
                        href={`/product/${rel.slug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(`/product/${rel.slug}`);
                        }}
                        className="hover:underline"
                      >
                        {rel.name}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        {/* Related Products Grid */}
        {related.length > 0 && (
          <div className="mt-14 pt-10 border-t border-[#E5E5E5]">
            <h2 className="font-display text-xl font-bold text-[#111111] mb-6">
              Related Products
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
              {related.map((rel) => (
                <ProductCard key={rel.id} product={rel} />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Image Zoom Lightbox */}
      {zoomOpen && activeImage && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setZoomOpen(false)}
        >
          <div
            className="relative bg-white max-w-2xl w-full p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomOpen(false)}
              aria-label="Close zoomed image"
              className="absolute top-3 right-3 p-2 text-[#484848] hover:text-[#111111] cursor-pointer"
            >
              <X size={20} />
            </button>
            <img
              src={activeImage}
              alt={product.name}
              referrerPolicy="no-referrer"
              className="w-full max-h-[75vh] object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
