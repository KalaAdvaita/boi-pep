import React from 'react';
import { X } from 'lucide-react';
import { StoreProvider, useStore } from './context/StoreContext.tsx';
import { Header } from './components/Header.tsx';
import { Footer } from './components/Footer.tsx';
import { CartDrawer } from './components/CartDrawer.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { ShopPage } from './pages/ShopPage.tsx';
import { ProductDetailPage } from './pages/ProductDetailPage.tsx';
import { CartPage } from './pages/CartPage.tsx';
import { CheckoutPage } from './pages/CheckoutPage.tsx';
import { AccountPage } from './pages/AccountPage.tsx';
import { ContactPage } from './pages/ContactPage.tsx';
import { LegalPageView } from './pages/LegalPageView.tsx';
import { AdminPage } from './pages/AdminPage.tsx';

function RouterView() {
  const { currentPath } = useStore();
  const path = currentPath.split('?')[0].replace(/\/+$/, '') || '/';

  if (path === '/') return <HomePage />;
  if (path === '/shop') return <ShopPage />;
  if (path.startsWith('/category/')) {
    return <ShopPage initialCategorySlug={decodeURIComponent(path.slice(10))} />;
  }
  if (path.startsWith('/product/')) {
    return <ProductDetailPage slug={decodeURIComponent(path.slice(9))} />;
  }
  if (path === '/cart') return <CartPage />;
  if (path === '/checkout') return <CheckoutPage />;
  if (path === '/account' || path === '/login' || path === '/register') {
    return <AccountPage />;
  }
  if (path === '/contact') return <ContactPage />;
  if (path === '/admin') return <AdminPage />;
  if (path.startsWith('/legal/')) {
    return <LegalPageView slug={decodeURIComponent(path.slice(7))} />;
  }

  return <HomePage />;
}

function ToastRegion() {
  const { toasts, dismissToast } = useStore();
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-xs w-full px-4 sm:px-0"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`px-4 py-3 text-xs font-medium text-white flex items-center justify-between gap-3 border ${
            t.type === 'error'
              ? 'bg-red-800 border-red-900'
              : t.type === 'success'
                ? 'bg-[#07558C] border-[#123B5B]'
                : 'bg-[#111111] border-[#333333]'
          }`}
        >
          <span>{t.text}</span>
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            aria-label="Dismiss notification"
            className="text-white/80 hover:text-white cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <div className="min-h-screen flex flex-col bg-white text-[#111111]">
        <Header />
        <main className="flex-1">
          <RouterView />
        </main>
        <Footer />
        <CartDrawer />
        <ToastRegion />
      </div>
    </StoreProvider>
  );
}
