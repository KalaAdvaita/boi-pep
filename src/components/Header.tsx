import React, { useState } from 'react';
import {
  Menu,
  Search,
  ShoppingBag,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { formatCurrency } from '../lib/api.ts';
import { BrandLogo } from './BrandLogo.tsx';

export function Header() {
  const {
    homepage,
    settings,
    currentPath,
    navigate,
    cart,
    cartSummary,
    user,
    setCartDrawerOpen,
  } = useStore();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const itemCount = cart.reduce((acc, item) => acc + item.quantity, 0);
  const pathOnly = currentPath.split('?')[0];

  const navItems = [
    { label: 'HOME', path: '/' },
    { label: 'SHOP', path: '/shop' },
    { label: 'MY ACCOUNT', path: '/account' },
    { label: 'CART', path: '/cart' },
    { label: 'CHECKOUT', path: '/checkout' },
    { label: 'CONTACT', path: '/contact' },
  ];

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    setSearchOpen(false);
    setMobileOpen(false);
    navigate(q ? `/shop?search=${encodeURIComponent(q)}` : '/shop');
  };

  return (
    <>
      {homepage?.announcementBar && (
        <div className="bg-[#0B4F81] text-white text-[11px] font-semibold tracking-wider py-2 px-4 text-center uppercase">
          {homepage.announcementBar}
        </div>
      )}

      <header className="sticky top-0 z-40 bg-white border-b border-[#E5E5E5]">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="lg:hidden p-2 -ml-2 text-[#111111] hover:text-[#07558C] transition-colors focus-visible:outline-2 focus-visible:outline-[#07558C]"
            >
              {mobileOpen ? <X size={22} /> : <Menu size={22} />}
            </button>

            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                setMobileOpen(false);
                navigate('/');
              }}
              className="focus-visible:outline-2 focus-visible:outline-[#07558C]"
            >
              <BrandLogo
                logoUrl={settings?.logoUrl}
                siteName={settings?.siteName || 'BIO-PEP'}
              />
            </a>
          </div>

          <nav
            aria-label="Primary Navigation"
            className="hidden lg:flex items-center gap-6"
          >
            {navItems.map((item) => {
              const active =
                item.path === '/'
                  ? pathOnly === '/'
                  : pathOnly.startsWith(item.path);
              return (
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(item.path);
                  }}
                  className={`font-display text-xs font-semibold tracking-wider whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                    active
                      ? 'text-[#07558C] border-[#07558C]'
                      : 'text-[#484848] border-transparent hover:text-[#07558C]'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 sm:gap-4 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Search catalog"
              className="p-2 text-[#484848] hover:text-[#07558C] transition-colors cursor-pointer"
            >
              <Search size={18} />
            </button>

            <a
              href={user?.role === 'admin' ? '/admin' : '/account'}
              onClick={(e) => {
                e.preventDefault();
                navigate(user?.role === 'admin' ? '/admin' : '/account');
              }}
              aria-label="Account"
              className="p-2 text-[#484848] hover:text-[#07558C] transition-colors flex items-center gap-1.5"
            >
              <UserIcon size={18} />
              {user && (
                <span className="hidden xl:inline text-xs font-semibold text-[#123B5B] max-w-[100px] truncate">
                  {user.role === 'admin' ? 'Admin' : user.fullName.split(' ')[0]}
                </span>
              )}
            </a>

            <button
              type="button"
              onClick={() => setCartDrawerOpen(true)}
              aria-label={`Shopping cart with ${itemCount} items`}
              className="p-1.5 text-[#111111] hover:text-[#07558C] transition-colors flex items-center gap-2 cursor-pointer"
            >
              <span className="hidden sm:inline text-xs font-semibold tabular-nums text-[#484848]">
                {formatCurrency(
                  cartSummary.subtotal,
                  settings?.currency || cartSummary.currency
                )}
              </span>
              <span className="relative inline-flex items-center">
                <ShoppingBag size={19} />
                <span className="ml-1 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[11px] font-bold bg-[#07558C] text-white tabular-nums">
                  {itemCount}
                </span>
              </span>
            </button>
          </div>
        </div>

        {searchOpen && (
          <div className="border-t border-[#E5E5E5] bg-[#F5F5F5] px-4 sm:px-6 py-3">
            <form
              onSubmit={handleSearchSubmit}
              className="max-w-[720px] mx-auto flex items-center gap-2"
            >
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search products by name, SKU, or category..."
                autoFocus
                className="flex-1 bg-white border border-[#E5E5E5] px-3.5 py-2 text-sm text-[#111111] focus:outline-none focus:border-[#07558C]"
              />
              <button
                type="submit"
                className="bg-[#07558C] hover:bg-[#123B5B] text-white text-xs font-semibold px-5 py-2.5 whitespace-nowrap cursor-pointer transition-colors"
              >
                SEARCH
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="p-2 text-[#777777] hover:text-[#111111] cursor-pointer"
              >
                <X size={18} />
              </button>
            </form>
          </div>
        )}

        {mobileOpen && (
          <div className="lg:hidden border-t border-[#E5E5E5] bg-white px-4 py-4">
            <p className="text-xs text-[#777777] mb-3 font-medium">
              {settings?.tagline || 'Science. Wellness. Innovation.'}
            </p>
            <nav className="flex flex-col divide-y divide-[#E5E5E5]">
              {navItems.map((item) => (
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => {
                    e.preventDefault();
                    setMobileOpen(false);
                    navigate(item.path);
                  }}
                  className="py-3 text-xs font-semibold tracking-wider text-[#111111] hover:text-[#07558C]"
                >
                  {item.label}
                </a>
              ))}
              <a
                href="/admin"
                onClick={(e) => {
                  e.preventDefault();
                  setMobileOpen(false);
                  navigate('/admin');
                }}
                className="py-3 text-xs font-semibold tracking-wider text-[#07558C]"
              >
                ADMIN DASHBOARD
              </a>
            </nav>
          </div>
        )}
      </header>
    </>
  );
}
