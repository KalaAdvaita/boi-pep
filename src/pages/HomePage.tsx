import React, { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { apiFetch } from '../lib/api.ts';
import { ProductCard } from '../components/ProductCard.tsx';
import { JsonLd } from '../components/JsonLd.tsx';
import type { Product } from '../types.ts';

export function HomePage() {
  const { homepage, settings, navigate } = useStore();
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);

  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterConsent, setNewsletterConsent] = useState(false);
  const [newsletterMsg, setNewsletterMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [submittingNews, setSubmittingNews] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch<{ items: Product[] }>('/api/products?limit=8&sort=featured')
      .then((res) => {
        if (active) setProducts(res.items);
      })
      .catch(() => {
        // handled cleanly with empty state
      })
      .finally(() => {
        if (active) setLoadingProducts(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (homepage?.faqSection.items.length && !openFaqId) {
      setOpenFaqId(homepage.faqSection.items[0].id);
    }
  }, [homepage, openFaqId]);

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewsletterMsg(null);
    if (!newsletterEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newsletterEmail.trim())) {
      setNewsletterMsg({
        type: 'error',
        text: 'Please enter a valid email address.',
      });
      return;
    }
    if (!newsletterConsent) {
      setNewsletterMsg({
        type: 'error',
        text: 'Please check the consent box to subscribe.',
      });
      return;
    }

    setSubmittingNews(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/newsletter', {
        method: 'POST',
        body: JSON.stringify({
          email: newsletterEmail.trim(),
          consent: newsletterConsent,
        }),
      });
      setNewsletterMsg({ type: 'success', text: res.message });
      setNewsletterEmail('');
      setNewsletterConsent(false);
    } catch (err) {
      setNewsletterMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Subscription failed.',
      });
    } finally {
      setSubmittingNews(false);
    }
  };

  if (!homepage) {
    return (
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-24 text-center text-sm text-[#777777]">
        Loading storefront...
      </div>
    );
  }

  return (
    <div>
      <JsonLd
        id="jsonld-org"
        data={{
          '@context': 'https://schema.org',
          '@type': 'Organization',
          name: settings?.siteName || 'BIO-PEP',
          url: window.location.origin,
          description: settings?.seoDescription || homepage.heroDescription,
        }}
      />

      {/* SECTION 1 — HERO */}
      <section className="bg-[#484848] text-white py-20 sm:py-28 px-4 sm:px-6">
        <div className="max-w-[820px] mx-auto text-center">
          <h1
            className="font-display text-3xl sm:text-5xl font-bold tracking-tight leading-tight mb-5"
            style={{ textWrap: 'balance' }}
          >
            {homepage.heroHeadline}
          </h1>
          <p className="text-base sm:text-lg text-[#E5E5E5] leading-relaxed max-w-[640px] mx-auto mb-8">
            {homepage.heroDescription}
          </p>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="bg-[#07558C] hover:bg-[#123B5B] text-white text-xs sm:text-sm font-semibold tracking-wider px-8 py-3.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            {homepage.heroButtonText}
          </button>
        </div>
      </section>

      {/* SECTION 2 — TRUST AND SERVICE BENEFITS */}
      <section className="bg-[#F5F5F5] border-b border-[#E5E5E5]">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-10">
          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#E5E5E5]">
            {homepage.trustBenefits.map((item) => (
              <div key={item.id} className="py-5 md:py-2 md:px-8 first:md:pl-0 last:md:pr-0">
                <h2 className="font-display text-xs font-bold tracking-wider text-[#123B5B] mb-2">
                  {item.title}
                </h2>
                <p className="text-xs sm:text-sm text-[#484848] leading-relaxed">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 3 — FEATURED PRODUCT COLLECTIONS */}
      <section className="bg-white py-16 px-4 sm:px-6 border-b border-[#E5E5E5]">
        <div className="max-w-[1240px] mx-auto">
          <div className="text-center max-w-[640px] mx-auto mb-10">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111111] mb-2">
              {homepage.featuredCollectionsTitle}
            </h2>
            <p className="text-sm text-[#777777]">
              {homepage.featuredCollectionsSubtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {homepage.featuredCollections.map((col) => (
              <div
                key={col.id}
                className="border border-[#E5E5E5] bg-white p-6 flex flex-col justify-between"
              >
                <div>
                  <h3 className="font-display text-base font-semibold text-[#111111] mb-2">
                    {col.title}
                  </h3>
                  <p className="text-sm text-[#777777] leading-relaxed mb-6">
                    {col.description}
                  </p>
                </div>
                <div>
                  <button
                    type="button"
                    onClick={() => navigate(col.link)}
                    className="bg-[#07558C] hover:bg-[#123B5B] text-white text-xs font-semibold px-5 py-2.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {col.buttonText}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 4 — PRODUCT CATALOG GRID */}
      <section className="bg-white py-16 px-4 sm:px-6 border-b border-[#E5E5E5]">
        <div className="max-w-[1240px] mx-auto">
          <div className="text-center max-w-[640px] mx-auto mb-10">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111111] mb-2">
              Product Catalog
            </h2>
            <p className="text-sm text-[#777777]">
              Browse products dynamically organized by regulatory status and destination eligibility.
            </p>
          </div>

          {loadingProducts ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div
                  key={idx}
                  className="border border-[#E5E5E5] h-80 bg-[#F5F5F5]"
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
              {products.map((product, index) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  lazy={index >= 4}
                />
              ))}
            </div>
          )}

          <div className="mt-10 text-center">
            <button
              type="button"
              onClick={() => navigate('/shop')}
              className="bg-[#07558C] hover:bg-[#123B5B] text-white text-xs sm:text-sm font-semibold tracking-wider px-8 py-3 transition-colors cursor-pointer whitespace-nowrap"
            >
              VIEW ALL PRODUCTS
            </button>
          </div>
        </div>
      </section>

      {/* SECTION 5 — WHY BIO-PEP? */}
      <section className="bg-[#F5F5F5] py-16 px-4 sm:px-6 border-b border-[#E5E5E5]">
        <div className="max-w-[1240px] mx-auto grid grid-cols-1 lg:grid-cols-2 gap-10 items-stretch">
          <div className="bg-white border border-[#E5E5E5] overflow-hidden min-h-[280px]">
            <img
              src={homepage.whySection.imageUrl}
              alt="BIO-PEP scientific laboratory instrumentation and glassware"
              loading="lazy"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>

          <div className="flex flex-col justify-center">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111111] mb-4">
              {homepage.whySection.heading}
            </h2>
            <div className="space-y-3 text-sm sm:text-base text-[#484848] leading-relaxed mb-6">
              {homepage.whySection.paragraphs.map((p, idx) => (
                <p key={idx}>{p}</p>
              ))}
            </div>
            <ul className="space-y-2.5 mb-7">
              {homepage.whySection.bullets.map((bullet, idx) => (
                <li
                  key={idx}
                  className="text-sm text-[#111111] flex items-start gap-2.5"
                >
                  <span
                    aria-hidden="true"
                    className="mt-1.5 w-1.5 h-1.5 bg-[#07558C] shrink-0"
                  />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>
            <div>
              <a
                href={homepage.whySection.linkTarget}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(homepage.whySection.linkTarget);
                }}
                className="text-sm font-semibold text-[#07558C] hover:text-[#123B5B] underline underline-offset-4"
              >
                {homepage.whySection.linkLabel}
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 6 — BULK SAVINGS AND COLLECTIONS */}
      <section className="bg-[#111111] text-white py-16 px-4 sm:px-6">
        <div className="max-w-[1240px] mx-auto">
          <div className="text-center max-w-[640px] mx-auto mb-10">
            <h2 className="font-display text-2xl sm:text-3xl font-bold mb-2">
              {homepage.promoSection.heading}
            </h2>
            <p className="text-sm text-[#CCCCCC]">
              {homepage.promoSection.subtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {homepage.promoSection.cards
              .filter((c) => c.enabled)
              .map((card) => (
                <div
                  key={card.id}
                  style={{ backgroundColor: card.bgColor }}
                  className="rounded-md p-7 flex flex-col justify-between text-white"
                >
                  <div>
                    <h3 className="font-display text-base font-bold tracking-wide mb-3">
                      {card.title}
                    </h3>
                    <p className="text-sm text-white/90 leading-relaxed mb-6">
                      {card.description}
                    </p>
                  </div>
                  <div>
                    <button
                      type="button"
                      onClick={() => navigate(card.link)}
                      className="bg-white text-[#111111] hover:bg-[#F5F5F5] text-xs font-semibold px-5 py-2.5 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {card.buttonText}
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </div>
      </section>

      {/* SECTION 7 — FREQUENTLY ASKED QUESTIONS */}
      <section id="faq" className="bg-white py-16 px-4 sm:px-6 border-b border-[#E5E5E5]">
        <div className="max-w-[820px] mx-auto">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111111] text-center mb-10">
            {homepage.faqSection.heading}
          </h2>

          <div className="border-t border-[#E5E5E5]">
            {homepage.faqSection.items.map((faq) => {
              const isOpen = openFaqId === faq.id;
              return (
                <div key={faq.id} className="border-b border-[#E5E5E5]">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                    className="w-full py-4 text-left flex items-center justify-between gap-4 cursor-pointer"
                  >
                    <span className="font-display text-sm sm:text-base font-semibold text-[#111111]">
                      {faq.question}
                    </span>
                    <ChevronDown
                      size={18}
                      className={`shrink-0 text-[#484848] transition-transform duration-150 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="pb-5 text-sm text-[#484848] leading-relaxed">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 8 — NEWSLETTER */}
      <section className="bg-[#07558C] text-white py-14 px-4 sm:px-6">
        <div className="max-w-[680px] mx-auto text-center">
          <h2 className="font-display text-2xl sm:text-3xl font-bold mb-2">
            {homepage.newsletterSection.heading}
          </h2>
          <p className="text-sm text-white/90 mb-7">
            {homepage.newsletterSection.description}
          </p>

          <form onSubmit={handleNewsletterSubmit} className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="email"
                required
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder="Enter your email address"
                aria-label="Email address"
                className="flex-1 bg-white text-[#111111] px-4 py-3 text-sm focus:outline-none"
              />
              <button
                type="submit"
                disabled={submittingNews}
                className="bg-[#111111] hover:bg-[#123B5B] text-white text-sm font-semibold px-7 py-3 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                {submittingNews ? 'Submitting...' : homepage.newsletterSection.buttonText}
              </button>
            </div>

            <label className="inline-flex items-start gap-2.5 text-left text-xs text-white/90 cursor-pointer">
              <input
                type="checkbox"
                checked={newsletterConsent}
                onChange={(e) => setNewsletterConsent(e.target.checked)}
                className="mt-0.5 accent-[#111111]"
              />
              <span>{homepage.newsletterSection.consentLabel}</span>
            </label>

            {newsletterMsg && (
              <p
                role="status"
                className={`text-xs font-medium py-2 px-3 ${
                  newsletterMsg.type === 'success'
                    ? 'bg-[#123B5B] text-white'
                    : 'bg-red-900/80 text-white'
                }`}
              >
                {newsletterMsg.text}
              </p>
            )}
          </form>
        </div>
      </section>
    </div>
  );
}
