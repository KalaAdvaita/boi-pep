import React from 'react';
import { useStore } from '../context/StoreContext.tsx';
import { BrandLogo } from './BrandLogo.tsx';

export function Footer() {
  const { homepage, settings, categories, legalPages, navigate } = useStore();
  const topCategories = categories.filter((c) => c.parentId === null).slice(0, 6);

  return (
    <footer className="bg-[#111111] text-white border-t border-[#262626]">
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-14">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
          {/* Column 1: Brand Info */}
          <div className="space-y-4">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigate('/');
              }}
              className="inline-block"
            >
              <BrandLogo
                dark
                logoUrl={settings?.logoUrl}
                siteName={settings?.siteName || 'BIO-PEP'}
              />
            </a>
            <p className="text-xs font-medium tracking-wide text-[#A3C4DC]">
              {settings?.tagline || 'Science. Wellness. Innovation.'}
            </p>
            <p className="text-sm text-[#B8B8B8] leading-relaxed">
              {homepage?.footer.aboutText ||
                'Science-inspired product collections with transparent specifications and compliance controls.'}
            </p>
            {(settings?.contactEmail ||
              settings?.contactPhone ||
              settings?.contactAddress) && (
              <div className="pt-2 space-y-1 text-xs text-[#A0A0A0]">
                {settings.contactAddress && <p>{settings.contactAddress}</p>}
                {settings.contactEmail && <p>{settings.contactEmail}</p>}
                {settings.contactPhone && <p>{settings.contactPhone}</p>}
              </div>
            )}
          </div>

          {/* Column 2: Main Navigation */}
          <div>
            <h3 className="font-display text-sm font-semibold text-white mb-4">
              Main Navigation
            </h3>
            <ul className="space-y-2.5 text-sm text-[#B8B8B8]">
              <li>
                <a
                  href="/"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/');
                  }}
                  className="hover:text-white transition-colors"
                >
                  Home
                </a>
              </li>
              <li>
                <a
                  href="/shop"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/shop');
                  }}
                  className="hover:text-white transition-colors"
                >
                  Shop All Products
                </a>
              </li>
              <li>
                <a
                  href="/account"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/account');
                  }}
                  className="hover:text-white transition-colors"
                >
                  My Account
                </a>
              </li>
              <li>
                <a
                  href="/contact"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/contact');
                  }}
                  className="hover:text-white transition-colors"
                >
                  Contact
                </a>
              </li>
              <li>
                <a
                  href="/#faq"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/');
                    setTimeout(() => {
                      document.getElementById('faq')?.scrollIntoView({ behavior: 'smooth' });
                    }, 80);
                  }}
                  className="hover:text-white transition-colors"
                >
                  FAQ
                </a>
              </li>
              <li>
                <a
                  href="/admin"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/admin');
                  }}
                  className="hover:text-white transition-colors"
                >
                  Admin Dashboard
                </a>
              </li>
            </ul>
          </div>

          {/* Column 3: Collections */}
          <div>
            <h3 className="font-display text-sm font-semibold text-white mb-4">
              Product Collections
            </h3>
            <ul className="space-y-2.5 text-sm text-[#B8B8B8]">
              {topCategories.map((cat) => (
                <li key={cat.id}>
                  <a
                    href={`/shop?category=${encodeURIComponent(cat.slug)}`}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(`/shop?category=${encodeURIComponent(cat.slug)}`);
                    }}
                    className="hover:text-white transition-colors"
                  >
                    {cat.name}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 4: Customer Support & Policies */}
          <div>
            <h3 className="font-display text-sm font-semibold text-white mb-4">
              Support &amp; Policies
            </h3>
            <ul className="space-y-2.5 text-sm text-[#B8B8B8]">
              {legalPages.map((lp) => (
                <li key={lp.slug}>
                  <a
                    href={`/legal/${lp.slug}`}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(`/legal/${lp.slug}`);
                    }}
                    className="hover:text-white transition-colors"
                  >
                    {lp.title}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-[#262626] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#8E8E8E]">
          <p>
            {homepage?.footer.copyrightText ||
              `© ${new Date().getFullYear()} BIO-PEP. All rights reserved.`}
          </p>
          <p>
            Regulatory Notice: Research-only items are excluded from retail checkout.
          </p>
        </div>
      </div>
    </footer>
  );
}
