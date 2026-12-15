import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { apiFetch, setAuthToken } from '../lib/api.ts';
import type {
  CartItem,
  Category,
  HomepageContent,
  SiteSettings,
  User,
  ValidatedCartLine,
} from '../types.ts';

interface LegalSummary {
  slug: string;
  title: string;
  lastUpdated: string;
}

interface BootstrapResponse {
  homepage: HomepageContent;
  settings: SiteSettings;
  categories: Category[];
  legalPages: LegalSummary[];
  user: User | null;
  needsAdminBootstrap: boolean;
}

interface CartValidationSummary {
  lines: ValidatedCartLine[];
  subtotal: number;
  shippingCost: number;
  taxAmount: number;
  totalAmount: number;
  currency: string;
  hasIneligible: boolean;
  validationErrors?: string[];
}

interface AddToCartOptions {
  openDrawer?: boolean;
  productName?: string;
  isApproved?: boolean;
}

interface LastAddedItem {
  productId: number;
  variantId?: string;
  name: string;
  quantity: number;
}

interface ToastMessage {
  id: number;
  text: string;
  type: 'info' | 'success' | 'error';
}

interface StoreContextValue {
  loading: boolean;
  currentPath: string;
  navigate: (to: string) => void;
  homepage: HomepageContent | null;
  settings: SiteSettings | null;
  categories: Category[];
  legalPages: LegalSummary[];
  user: User | null;
  needsAdminBootstrap: boolean;
  country: string;
  setCountry: (code: string) => void;
  cart: CartItem[];
  cartSummary: CartValidationSummary;
  cartValidating: boolean;
  lastAddedItem: LastAddedItem | null;
  cartDrawerOpen: boolean;
  setCartDrawerOpen: (open: boolean) => void;
  addToCart: (
    productId: number,
    variantId?: string,
    quantity?: number,
    options?: AddToCartOptions
  ) => boolean;
  updateCartQuantity: (productId: number, variantId: string | undefined, qty: number) => void;
  removeFromCart: (productId: number, variantId?: string) => void;
  clearCart: () => void;
  setSession: (token: string | null, user: User | null) => void;
  logout: () => Promise<void>;
  refreshBootstrap: () => Promise<void>;
  notify: (text: string, type?: 'info' | 'success' | 'error') => void;
  toasts: ToastMessage[];
  dismissToast: (id: number) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

const CART_STORAGE_KEY = 'biopep_cart_v1';
const CART_ID_STORAGE_KEY = 'biopep_cart_id_v1';
const COUNTRY_STORAGE_KEY = 'biopep_country_v1';

function getOrCreateCartId(): string {
  try {
    const existing = localStorage.getItem(CART_ID_STORAGE_KEY);
    if (existing && /^[A-Za-z0-9_-]{8,80}$/.test(existing)) return existing;
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `cart-${crypto.randomUUID()}`
        : `cart-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(CART_ID_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `cart-${Date.now()}`;
  }
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [currentPath, setCurrentPath] = useState(
    () => window.location.pathname + window.location.search
  );
  const [homepage, setHomepage] = useState<HomepageContent | null>(null);
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [legalPages, setLegalPages] = useState<LegalSummary[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [needsAdminBootstrap, setNeedsAdminBootstrap] = useState(false);

  const [country, setCountryState] = useState<string>(() => {
    try {
      return localStorage.getItem(COUNTRY_STORAGE_KEY) || 'US';
    } catch {
      return 'US';
    }
  });

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  const [cartSummary, setCartSummary] = useState<CartValidationSummary>({
    lines: [],
    subtotal: 0,
    shippingCost: 0,
    taxAmount: 0,
    totalAmount: 0,
    currency: 'USD',
    hasIneligible: false,
    validationErrors: [],
  });
  const [cartValidating, setCartValidating] = useState(false);
  const [lastAddedItem, setLastAddedItem] = useState<LastAddedItem | null>(null);
  const cartIdRef = useRef<string>(getOrCreateCartId());
  const cartHydratedRef = useRef<boolean>(false);

  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback(
    (text: string, type: 'info' | 'success' | 'error' = 'info') => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev.slice(-3), { id, text, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const navigate = useCallback((to: string) => {
    if (to === window.location.pathname + window.location.search) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    window.history.pushState({}, '', to);
    setCurrentPath(window.location.pathname + window.location.search);
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setCurrentPath(window.location.pathname + window.location.search);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const refreshBootstrap = useCallback(async () => {
    try {
      const data = await apiFetch<BootstrapResponse>('/api/bootstrap');
      setHomepage(data.homepage);
      setSettings(data.settings);
      setCategories(data.categories);
      setLegalPages(data.legalPages);
      setUser(data.user);
      setNeedsAdminBootstrap(data.needsAdminBootstrap);

      if (data.settings?.seoTitle) {
        document.title = data.settings.seoTitle;
      }
    } catch (err) {
      console.error('Bootstrap load error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshBootstrap();
  }, [refreshBootstrap]);

  // Hydrate persistent cart from SQLite backend on initial mount
  useEffect(() => {
    let active = true;
    apiFetch<{
      cartId: string;
      items: CartItem[];
      country: string;
      validation: CartValidationSummary;
    }>(
      `/api/cart?cartId=${encodeURIComponent(cartIdRef.current)}&country=${encodeURIComponent(country)}`
    )
      .then((res) => {
        if (!active) return;
        if (res.cartId) {
          cartIdRef.current = res.cartId;
          try {
            localStorage.setItem(CART_ID_STORAGE_KEY, res.cartId);
          } catch {
            // ignore
          }
        }
        setCart((prev) => {
          if (prev.length === 0 && Array.isArray(res.items) && res.items.length > 0) {
            return res.items;
          }
          return prev;
        });
      })
      .catch(() => {
        // silent fallback to localStorage
      })
      .finally(() => {
        if (active) {
          cartHydratedRef.current = true;
        }
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage errors
    }
  }, [cart]);

  const setCountry = useCallback((code: string) => {
    const clean = code.toUpperCase();
    setCountryState(clean);
    try {
      localStorage.setItem(COUNTRY_STORAGE_KEY, clean);
    } catch {
      // ignore
    }
  }, []);

  // Sync cart to DB & re-validate whenever cart or destination country changes
  useEffect(() => {
    let active = true;

    const persistAndValidate = async () => {
      if (cart.length === 0) {
        setCartValidating(false);
        setCartSummary({
          lines: [],
          subtotal: 0,
          shippingCost: 0,
          taxAmount: 0,
          totalAmount: 0,
          currency: settings?.currency || 'USD',
          hasIneligible: false,
          validationErrors: [],
        });
        if (cartHydratedRef.current) {
          apiFetch('/api/cart', {
            method: 'PUT',
            body: JSON.stringify({
              cartId: cartIdRef.current,
              items: [],
              country,
            }),
          }).catch(() => {});
        }
        return;
      }

      setCartValidating(true);
      try {
        if (cartHydratedRef.current) {
          const saved = await apiFetch<{
            cartId: string;
            validation: CartValidationSummary;
          }>('/api/cart', {
            method: 'PUT',
            body: JSON.stringify({
              cartId: cartIdRef.current,
              items: cart,
              country,
            }),
          });
          if (active) {
            if (saved.cartId) cartIdRef.current = saved.cartId;
            setCartSummary(saved.validation);
          }
        } else {
          const validated = await apiFetch<CartValidationSummary>('/api/cart/validate', {
            method: 'POST',
            body: JSON.stringify({ items: cart, country }),
          });
          if (active) setCartSummary(validated);
        }
      } catch {
        // silent fallback
      } finally {
        if (active) setCartValidating(false);
      }
    };

    persistAndValidate();

    return () => {
      active = false;
    };
  }, [cart, country, settings?.currency]);

  const addToCart = useCallback(
    (
      productId: number,
      variantId?: string,
      quantity = 1,
      options?: AddToCartOptions
    ): boolean => {
      if (options?.isApproved === false) {
        notify(
          'Purchasing is currently unavailable pending regulatory verification.',
          'error'
        );
        return false;
      }
      const cleanQty = Math.max(1, Math.min(99, Math.floor(quantity)));
      setCart((prev) => {
        const idx = prev.findIndex(
          (item) => item.productId === productId && item.variantId === variantId
        );
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = {
            ...next[idx],
            quantity: Math.min(99, next[idx].quantity + cleanQty),
          };
          return next;
        }
        return [...prev, { productId, variantId, quantity: cleanQty }];
      });
      setLastAddedItem({
        productId,
        variantId,
        name: options?.productName || 'Product',
        quantity: cleanQty,
      });
      if (options?.openDrawer !== false) {
        setCartDrawerOpen(true);
      }
      notify('Item added to cart.', 'success');
      return true;
    },
    [notify]
  );

  const updateCartQuantity = useCallback(
    (productId: number, variantId: string | undefined, qty: number) => {
      if (qty <= 0) {
        setCart((prev) =>
          prev.filter(
            (i) => !(i.productId === productId && i.variantId === variantId)
          )
        );
        return;
      }
      setCart((prev) =>
        prev.map((i) =>
          i.productId === productId && i.variantId === variantId
            ? { ...i, quantity: Math.min(99, qty) }
            : i
        )
      );
    },
    []
  );

  const removeFromCart = useCallback((productId: number, variantId?: string) => {
    setCart((prev) =>
      prev.filter(
        (i) => !(i.productId === productId && i.variantId === variantId)
      )
    );
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    setLastAddedItem(null);
  }, []);

  const setSession = useCallback(
    (token: string | null, nextUser: User | null) => {
      setAuthToken(token);
      setUser(nextUser);
      if (nextUser?.role === 'admin') {
        setNeedsAdminBootstrap(false);
      }
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setAuthToken(null);
    setUser(null);
    notify('You have been signed out.', 'info');
  }, [notify]);

  return (
    <StoreContext.Provider
      value={{
        loading,
        currentPath,
        navigate,
        homepage,
        settings,
        categories,
        legalPages,
        user,
        needsAdminBootstrap,
        country,
        setCountry,
        cart,
        cartSummary,
        cartValidating,
        lastAddedItem,
        cartDrawerOpen,
        setCartDrawerOpen,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        clearCart,
        setSession,
        logout,
        refreshBootstrap,
        notify,
        toasts,
        dismissToast,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
