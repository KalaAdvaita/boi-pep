import React, { useCallback, useEffect, useState } from 'react';
import {
  Bitcoin,
  FileText,
  FolderTree,
  Home,
  Mail,
  Package,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Upload,
} from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { apiFetch, formatCurrency, getProductStatusLabel } from '../lib/api.ts';
import type {
  AdminOverview,
  AdminPaymentOverview,
  BitcoinNetwork,
  BitcoinProviderType,
  Category,
  HomepageContent,
  LegalPage,
  Order,
  OrderPaymentStatus,
  PaymentSettings,
  Product,
  ProductStatus,
  RegulatoryApprovalStatus,
  SiteSettings,
} from '../types.ts';

type AdminTab =
  | 'overview'
  | 'products'
  | 'categories'
  | 'homepage'
  | 'orders'
  | 'payments'
  | 'settings'
  | 'inbox';

export function AdminPage() {
  const {
    user,
    needsAdminBootstrap,
    setSession,
    refreshBootstrap,
    homepage,
    settings,
    notify,
  } = useStore();

  // Bootstrap / Login state
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState('BIO-PEP Administrator');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [legalPages, setLegalPages] = useState<Record<string, LegalPage>>({});
  const [activeLegalSlug, setActiveLegalSlug] = useState('privacy-policy');
  const [inbox, setInbox] = useState<{
    contacts: Array<{
      id: number;
      name: string;
      email: string;
      subject: string;
      message: string;
      created_at: string;
    }>;
    subscribers: Array<{ id: number; email: string; created_at: string }>;
  }>({ contacts: [], subscribers: [] });

  // Product editor state
  const [editingProduct, setEditingProduct] = useState<Partial<Product> | null>(null);
  // Category editor state
  const [editingCategory, setEditingCategory] = useState<Partial<Category> | null>(null);
  // Homepage CMS draft
  const [hpDraft, setHpDraft] = useState<HomepageContent | null>(null);
  // Settings draft
  const [settingsDraft, setSettingsDraft] = useState<SiteSettings | null>(null);
  // Payment Settings & Monitor state
  const [paymentOverview, setPaymentOverview] = useState<AdminPaymentOverview | null>(null);
  const [payDraft, setPayDraft] = useState<PaymentSettings | null>(null);
  const [currenciesInput, setCurrenciesInput] = useState('USD');
  const [restrictedJurisdictionsInput, setRestrictedJurisdictionsInput] = useState('NP');
  const [savingPayments, setSavingPayments] = useState(false);

  // Order search & filters
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');
  const [orderPaymentFilter, setOrderPaymentFilter] = useState('all');

  const loadAdminData = useCallback(async () => {
    try {
      const [ov, prods, cats, ords, leg, msgs, payOv] = await Promise.all([
        apiFetch<AdminOverview>('/api/admin/overview'),
        apiFetch<Product[]>('/api/admin/products'),
        apiFetch<Category[]>('/api/admin/categories'),
        apiFetch<Order[]>('/api/admin/orders'),
        apiFetch<Record<string, LegalPage>>('/api/admin/legal'),
        apiFetch<{
          contacts: Array<{
            id: number;
            name: string;
            email: string;
            subject: string;
            message: string;
            created_at: string;
          }>;
          subscribers: Array<{ id: number; email: string; created_at: string }>;
        }>('/api/admin/messages'),
        apiFetch<AdminPaymentOverview>('/api/admin/payment-settings'),
      ]);
      setOverview(ov);
      setProducts(prods);
      setCategories(cats);
      setOrders(ords);
      setLegalPages(leg);
      setInbox(msgs);
      setPaymentOverview(payOv);
      setPayDraft(structuredClone(payOv.settings));
      setCurrenciesInput(payOv.settings.supportedCurrencies.join(', '));
      setRestrictedJurisdictionsInput(payOv.settings.restrictedJurisdictions.join(', '));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed loading admin data.', 'error');
    }
  }, [notify]);

  useEffect(() => {
    if (user?.role === 'admin') {
      loadAdminData();
    }
  }, [user, loadAdminData]);

  useEffect(() => {
    if (homepage && !hpDraft) setHpDraft(structuredClone(homepage));
  }, [homepage, hpDraft]);

  useEffect(() => {
    if (settings && !settingsDraft) setSettingsDraft(structuredClone(settings));
  }, [settings, settingsDraft]);

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      const res = await apiFetch<{ token: string; user: NonNullable<typeof user> }>(
        '/api/admin/bootstrap',
        {
          method: 'POST',
          body: JSON.stringify({
            email: authEmail,
            password: authPassword,
            fullName: authName,
          }),
        }
      );
      setSession(res.token, res.user);
      await refreshBootstrap();
      notify('Administrator account initialized.', 'success');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Bootstrap failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      const res = await apiFetch<{ token: string; user: NonNullable<typeof user> }>(
        '/api/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({ email: authEmail, password: authPassword }),
        }
      );
      if (res.user.role !== 'admin') {
        setAuthError('This account does not have administrator privileges.');
        setAuthBusy(false);
        return;
      }
      setSession(res.token, res.user);
      notify('Signed in to Admin Dashboard.', 'success');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Invalid credentials.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleFileUpload = async (
    file: File,
    onUrl: (url: string) => void
  ): Promise<void> => {
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await apiFetch<{ url: string }>('/api/admin/upload', {
          method: 'POST',
          body: JSON.stringify({
            filename: file.name,
            mimeType: file.type,
            dataBase64: String(reader.result || ''),
          }),
        });
        onUrl(res.url);
        notify('File uploaded securely.', 'success');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Upload failed.', 'error');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    try {
      if (editingProduct.id) {
        await apiFetch(`/api/admin/products/${editingProduct.id}`, {
          method: 'PUT',
          body: JSON.stringify(editingProduct),
        });
        notify('Product updated.', 'success');
      } else {
        await apiFetch('/api/admin/products', {
          method: 'POST',
          body: JSON.stringify(editingProduct),
        });
        notify('Product created.', 'success');
      }
      setEditingProduct(null);
      await loadAdminData();
      await refreshBootstrap();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save product.', 'error');
    }
  };

  const handleDeleteProduct = async (id: number) => {
    try {
      await apiFetch(`/api/admin/products/${id}`, { method: 'DELETE' });
      notify('Product deleted.', 'info');
      await loadAdminData();
      await refreshBootstrap();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCategory) return;
    try {
      if (editingCategory.id) {
        await apiFetch(`/api/admin/categories/${editingCategory.id}`, {
          method: 'PUT',
          body: JSON.stringify(editingCategory),
        });
        notify('Category updated.', 'success');
      } else {
        await apiFetch('/api/admin/categories', {
          method: 'POST',
          body: JSON.stringify(editingCategory),
        });
        notify('Category created.', 'success');
      }
      setEditingCategory(null);
      await loadAdminData();
      await refreshBootstrap();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save category.', 'error');
    }
  };

  const handleDeleteCategory = async (id: number) => {
    try {
      await apiFetch(`/api/admin/categories/${id}`, { method: 'DELETE' });
      notify('Category deleted.', 'info');
      await loadAdminData();
      await refreshBootstrap();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  const handleUpdateOrder = async (
    id: string,
    status: Order['status'],
    paymentStatus: OrderPaymentStatus,
    refundStatus: Order['refundStatus']
  ) => {
    try {
      await apiFetch(`/api/admin/orders/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify({ status, paymentStatus, refundStatus }),
      });
      notify(`Order ${id} updated.`, 'success');
      await loadAdminData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Order update failed.', 'error');
    }
  };

  const handleSaveHomepage = async () => {
    if (!hpDraft) return;
    try {
      await apiFetch('/api/admin/homepage', {
        method: 'PUT',
        body: JSON.stringify(hpDraft),
      });
      await refreshBootstrap();
      notify('Homepage content saved.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed.', 'error');
    }
  };

  const handleSaveSettings = async () => {
    if (!settingsDraft) return;
    try {
      await apiFetch('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(settingsDraft),
      });
      await refreshBootstrap();
      notify('Website settings saved.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed.', 'error');
    }
  };

  const handleSaveLegal = async (slug: string) => {
    const page = legalPages[slug];
    if (!page) return;
    try {
      await apiFetch(`/api/admin/legal/${encodeURIComponent(slug)}`, {
        method: 'PUT',
        body: JSON.stringify(page),
      });
      await refreshBootstrap();
      notify(`${page.title} updated.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed.', 'error');
    }
  };

  const handleSavePaymentSettings = async () => {
    if (!payDraft) return;
    setSavingPayments(true);
    try {
      const payload: PaymentSettings = {
        ...payDraft,
        supportedCurrencies: currenciesInput
          .split(',')
          .map((c) => c.trim().toUpperCase())
          .filter(Boolean),
        restrictedJurisdictions: restrictedJurisdictionsInput
          .split(',')
          .map((c) => c.trim().toUpperCase())
          .filter(Boolean),
      };
      await apiFetch('/api/admin/payment-settings', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      await loadAdminData();
      notify('Payment & Bitcoin compliance settings saved.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save payment settings.', 'error');
    } finally {
      setSavingPayments(false);
    }
  };

  const handleInitiatePaymentRefund = async (paymentId: string) => {
    try {
      await apiFetch(`/api/admin/payments/${encodeURIComponent(paymentId)}/refund`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Admin initiated refund request' }),
      });
      notify(`Refund workflow initiated for ${paymentId}.`, 'info');
      await loadAdminData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to initiate refund.', 'error');
    }
  };

  // Auth Gate
  if (!user || user.role !== 'admin') {
    return (
      <div className="bg-white min-h-[75vh] py-16 px-4 sm:px-6">
        <div className="max-w-[460px] mx-auto border border-[#E5E5E5] p-6 sm:p-8 bg-white">
          <div className="flex items-center gap-2.5 mb-2">
            <ShieldCheck size={22} className="text-[#07558C]" />
            <h1 className="font-display text-xl font-bold text-[#111111]">
              {needsAdminBootstrap
                ? 'First-Run Administrator Setup'
                : 'Administrator Sign In'}
            </h1>
          </div>
          <p className="text-xs text-[#777777] mb-6 leading-relaxed">
            {needsAdminBootstrap
              ? 'No administrator account is configured yet. Create the initial administrator credential below to unlock the BIO-PEP Admin Dashboard.'
              : 'Sign in with an authorized administrator account to manage products, compliance rules, orders, and storefront content.'}
          </p>

          {authError && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 p-3 mb-4">
              {authError}
            </p>
          )}

          <form
            onSubmit={needsAdminBootstrap ? handleBootstrap : handleAdminLogin}
            className="space-y-4"
          >
            {needsAdminBootstrap && (
              <div>
                <label className="block text-xs font-medium text-[#484848] mb-1">
                  Administrator Name
                </label>
                <input
                  type="text"
                  required
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                  className="w-full border border-[#E5E5E5] px-3 py-2.5 text-sm"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-[#484848] mb-1">
                Admin Email *
              </label>
              <input
                type="email"
                required
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                className="w-full border border-[#E5E5E5] px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#484848] mb-1">
                Password {needsAdminBootstrap ? '(min. 8 characters)' : ''} *
              </label>
              <input
                type="password"
                required
                minLength={needsAdminBootstrap ? 8 : 1}
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                className="w-full border border-[#E5E5E5] px-3 py-2.5 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={authBusy}
              className="w-full bg-[#07558C] hover:bg-[#123B5B] text-white text-xs sm:text-sm font-semibold py-3 cursor-pointer"
            >
              {authBusy
                ? 'Authenticating...'
                : needsAdminBootstrap
                  ? 'Initialize Admin Account'
                  : 'Sign In to Admin'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const tabs: Array<{ id: AdminTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Overview', icon: <ShieldCheck size={15} /> },
    { id: 'products', label: 'Products', icon: <Package size={15} /> },
    { id: 'categories', label: 'Categories', icon: <FolderTree size={15} /> },
    { id: 'homepage', label: 'Homepage CMS', icon: <Home size={15} /> },
    { id: 'orders', label: 'Orders', icon: <ShoppingBag size={15} /> },
    { id: 'payments', label: 'Payment Settings', icon: <Bitcoin size={15} /> },
    { id: 'settings', label: 'Settings & Legal', icon: <Settings size={15} /> },
    { id: 'inbox', label: 'Inbox & Subscribers', icon: <Mail size={15} /> },
  ];

  const supportedCountries = settingsDraft?.supportedCountries || [
    { code: 'US', name: 'United States' },
  ];

  return (
    <div className="bg-[#F5F5F5] min-h-[80vh]">
      <div className="bg-[#123B5B] text-white py-6 px-4 sm:px-6">
        <div className="max-w-[1320px] mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold">
              BIO-PEP Admin Dashboard
            </h1>
            <p className="text-xs text-[#BFD8EA]">
              Signed in as {user.email}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold cursor-pointer transition-colors ${
                  tab === t.id
                    ? 'bg-white text-[#111111]'
                    : 'bg-[#07558C] text-white hover:bg-[#0964A3]'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8">
        {/* TAB 1: OVERVIEW */}
        {tab === 'overview' && overview && (
          <div className="space-y-8">
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-4">
              {[
                { label: 'Total Products', val: overview.totalProducts },
                { label: 'Categories', val: overview.totalCategories },
                { label: 'Total Orders', val: overview.totalOrders },
                { label: 'Customers', val: overview.totalCustomers },
                { label: 'Pending Orders', val: overview.pendingOrders },
                { label: 'Completed Orders', val: overview.completedOrders },
                {
                  label: 'Total Sales (Paid)',
                  val: formatCurrency(
                    overview.totalSales ?? 0,
                    settingsDraft?.currency || settings?.currency || 'USD'
                  ),
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="bg-white border border-[#E5E5E5] p-4"
                >
                  <p className="text-xs text-[#777777] mb-1">{stat.label}</p>
                  <p className="font-display text-xl sm:text-2xl font-bold text-[#111111] tabular-nums">
                    {stat.val}
                  </p>
                </div>
              ))}
            </div>

            {overview.configWarnings && overview.configWarnings.length > 0 && (
              <div className="bg-amber-50 border border-amber-300 p-4 text-xs text-amber-950 space-y-1">
                <p className="font-bold">Optional Environment Notice (Non-Blocking)</p>
                <ul className="list-disc pl-4 space-y-0.5">
                  {overview.configWarnings.map((w, idx) => (
                    <li key={idx}>{w}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="bg-white border border-[#E5E5E5] p-6">
              <h2 className="font-display text-base font-bold text-[#111111] mb-4">
                Recent Activity
              </h2>
              {overview.recentActivity.length === 0 ? (
                <p className="text-xs text-[#777777]">No recorded events yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#E5E5E5] text-[#777777]">
                        <th className="py-2 pr-4">Timestamp</th>
                        <th className="py-2 pr-4">Actor</th>
                        <th className="py-2 pr-4">Action</th>
                        <th className="py-2 pr-4">Target</th>
                        <th className="py-2">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0F0F0]">
                      {overview.recentActivity.map((act) => (
                        <tr key={act.id}>
                          <td className="py-2.5 pr-4 font-mono text-[#777777] whitespace-nowrap">
                            {act.createdAt.slice(0, 19).replace('T', ' ')}
                          </td>
                          <td className="py-2.5 pr-4">{act.actorEmail}</td>
                          <td className="py-2.5 pr-4 font-semibold text-[#07558C]">
                            {act.action}
                          </td>
                          <td className="py-2.5 pr-4 font-mono">
                            {act.targetType}:{act.targetId}
                          </td>
                          <td className="py-2.5 text-[#484848]">{act.details}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: PRODUCTS */}
        {tab === 'products' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#111111]">
                Product Management ({products.length})
              </h2>
              <button
                type="button"
                onClick={() =>
                  setEditingProduct({
                    sku: '',
                    name: '',
                    slug: '',
                    categoryId: categories[0]?.id || 1,
                    shortDescription: '',
                    detailedDescription: '',
                    price: 0,
                    currency: settingsDraft?.currency || 'USD',
                    inventory: 0,
                    status: 'pending_review',
                    regulatoryStatus: 'Pending Verification — Retail Checkout Disabled',
                    featured: false,
                    imageUrl: '',
                    gallery: [],
                    variants: [],
                    specifications: [],
                    documentation: [],
                    importantInfo: '',
                    warnings: '',
                    allowedCountries: ['US'],
                    restrictedCountries: [],
                  })
                }
                className="inline-flex items-center gap-1.5 bg-[#07558C] hover:bg-[#123B5B] text-white text-xs font-semibold px-4 py-2.5 cursor-pointer"
              >
                <Plus size={15} />
                Add Product
              </button>
            </div>

            {editingProduct && (
              <form
                onSubmit={handleSaveProduct}
                className="bg-white border border-[#07558C] p-6 space-y-5"
              >
                <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-3">
                  <h3 className="font-display text-base font-bold text-[#111111]">
                    {editingProduct.id ? 'Edit Product' : 'New Product'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setEditingProduct(null)}
                    className="text-xs text-[#777777] hover:text-[#111111] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#484848] mb-1">
                      Product Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={editingProduct.name || ''}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, name: e.target.value })
                      }
                      className="w-full border border-[#E5E5E5] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#484848] mb-1">
                      SKU *
                    </label>
                    <input
                      type="text"
                      required
                      value={editingProduct.sku || ''}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, sku: e.target.value })
                      }
                      className="w-full border border-[#E5E5E5] px-3 py-2 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#484848] mb-1">
                      Category *
                    </label>
                    <select
                      value={editingProduct.categoryId || ''}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          categoryId: Number(e.target.value),
                        })
                      }
                      className="w-full bg-white border border-[#E5E5E5] px-3 py-2 text-sm"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#484848] mb-1">
                      Price (leave blank if unpriced)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={editingProduct.price ?? ''}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          price: e.target.value === '' ? null : Number(e.target.value),
                        })
                      }
                      className="w-full border border-[#E5E5E5] px-3 py-2 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#484848] mb-1">
                      Inventory
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={editingProduct.inventory ?? 0}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          inventory: Number(e.target.value),
                        })
                      }
                      className="w-full border border-[#E5E5E5] px-3 py-2 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#484848] mb-1">
                      Compliance Status
                    </label>
                    <select
                      value={editingProduct.status || 'pending_review'}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          status: e.target.value as ProductStatus,
                        })
                      }
                      className="w-full bg-white border border-[#E5E5E5] px-3 py-2 text-sm"
                    >
                      <option value="approved">Approved for Sale</option>
                      <option value="approved_display">Approved for Display (No Checkout)</option>
                      <option value="pending_review">Pending Verification</option>
                      <option value="restricted">Restricted</option>
                      <option value="research_only">Research-Use Only (No Checkout)</option>
                      <option value="suspended">Suspended</option>
                      <option value="draft">Draft (Hidden)</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#484848] mb-1">
                      Regulatory Status Label
                    </label>
                    <input
                      type="text"
                      value={editingProduct.regulatoryStatus || ''}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          regulatoryStatus: e.target.value,
                        })
                      }
                      className="w-full border border-[#E5E5E5] px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="flex items-end pb-2">
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-[#111111]">
                      <input
                        type="checkbox"
                        checked={Boolean(editingProduct.featured)}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            featured: e.target.checked,
                          })
                        }
                      />
                      Featured on Homepage
                    </label>
                  </div>
                </div>

                {/* Image Upload & URL */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#484848] mb-1">
                      Primary Image URL or Upload
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={editingProduct.imageUrl || ''}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            imageUrl: e.target.value,
                          })
                        }
                        placeholder="/uploads/... or /src/assets/images/..."
                        className="flex-1 border border-[#E5E5E5] px-3 py-2 text-sm"
                      />
                      <label className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#F5F5F5] border border-[#E5E5E5] text-xs font-semibold cursor-pointer hover:bg-[#E5E5E5]">
                        <Upload size={14} />
                        Upload
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              handleFileUpload(f, (url) =>
                                setEditingProduct((prev) =>
                                  prev ? { ...prev, imageUrl: url } : prev
                                )
                              );
                            }
                          }}
                        />
                      </label>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#484848] mb-1">
                      Attach Documentation (PDF)
                    </label>
                    <div className="flex items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#F5F5F5] border border-[#E5E5E5] text-xs font-semibold cursor-pointer hover:bg-[#E5E5E5]">
                        <FileText size={14} />
                        Upload PDF Document
                        <input
                          type="file"
                          accept="application/pdf"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              handleFileUpload(f, (url) =>
                                setEditingProduct((prev) =>
                                  prev
                                    ? {
                                        ...prev,
                                        documentation: [
                                          ...(prev.documentation || []),
                                          { title: f.name, url, type: 'PDF' },
                                        ],
                                      }
                                    : prev
                                )
                              );
                            }
                          }}
                        />
                      </label>
                      <span className="text-xs text-[#777777]">
                        {(editingProduct.documentation || []).length} attached
                      </span>
                    </div>
                  </div>
                </div>

                {/* Descriptions & Warnings */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#484848] mb-1">
                      Short Description
                    </label>
                    <textarea
                      rows={2}
                      value={editingProduct.shortDescription || ''}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          shortDescription: e.target.value,
                        })
                      }
                      className="w-full border border-[#E5E5E5] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#484848] mb-1">
                      Detailed Description
                    </label>
                    <textarea
                      rows={2}
                      value={editingProduct.detailedDescription || ''}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          detailedDescription: e.target.value,
                        })
                      }
                      className="w-full border border-[#E5E5E5] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#484848] mb-1">
                      Important Information
                    </label>
                    <textarea
                      rows={2}
                      value={editingProduct.importantInfo || ''}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          importantInfo: e.target.value,
                        })
                      }
                      className="w-full border border-[#E5E5E5] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#484848] mb-1">
                      Warnings &amp; Disclaimers
                    </label>
                    <textarea
                      rows={2}
                      value={editingProduct.warnings || ''}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          warnings: e.target.value,
                        })
                      }
                      className="w-full border border-[#E5E5E5] px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                {/* Country Eligibility */}
                <div>
                  <label className="block text-xs font-bold tracking-wider text-[#111111] mb-2">
                    ALLOWED DESTINATION COUNTRIES
                  </label>
                  <div className="flex flex-wrap gap-3">
                    {supportedCountries.map((c) => {
                      const allowed = (editingProduct.allowedCountries || []).includes(
                        c.code
                      );
                      return (
                        <label
                          key={c.code}
                          className="inline-flex items-center gap-1.5 text-xs text-[#484848]"
                        >
                          <input
                            type="checkbox"
                            checked={allowed}
                            onChange={(e) => {
                              const current = new Set(
                                editingProduct.allowedCountries || []
                              );
                              if (e.target.checked) current.add(c.code);
                              else current.delete(c.code);
                              setEditingProduct({
                                ...editingProduct,
                                allowedCountries: Array.from(current),
                              });
                            }}
                          />
                          {c.name} ({c.code})
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingProduct(null)}
                    className="border border-[#E5E5E5] px-5 py-2.5 text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="bg-[#07558C] hover:bg-[#123B5B] text-white px-6 py-2.5 text-xs font-semibold cursor-pointer"
                  >
                    Save Product
                  </button>
                </div>
              </form>
            )}

            <div className="bg-white border border-[#E5E5E5] overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E5E5E5] bg-[#F5F5F5] text-[#484848]">
                    <th className="py-3 px-4">SKU</th>
                    <th className="py-3 px-4">Name</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Price</th>
                    <th className="py-3 px-4">Stock</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F0F0]">
                  {products.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3 px-4 font-mono">{p.sku}</td>
                      <td className="py-3 px-4 font-semibold text-[#111111]">
                        <div>{p.name}</div>
                        {p.regulatoryStatus.toLowerCase().includes('review') ||
                        p.regulatoryStatus.toLowerCase().includes('mismatch') ||
                        p.regulatoryStatus.toLowerCase().includes('anomaly') ? (
                          <span className="inline-block mt-0.5 text-[10px] font-medium text-[#C25E00]">
                            {p.regulatoryStatus}
                          </span>
                        ) : null}
                      </td>
                      <td className="py-3 px-4 text-[#484848]">{p.categoryName}</td>
                      <td className="py-3 px-4 tabular-nums">
                        {p.price !== null
                          ? formatCurrency(p.price, p.currency)
                          : '—'}
                      </td>
                      <td className="py-3 px-4 tabular-nums">{p.inventory}</td>
                      <td className="py-3 px-4 font-medium">
                        {getProductStatusLabel(p.status)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => setEditingProduct(structuredClone(p))}
                          className="text-[#07558C] font-semibold hover:underline cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(p.id)}
                          className="text-red-700 font-semibold hover:underline cursor-pointer"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: CATEGORIES */}
        {tab === 'categories' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#111111]">
                Category Management
              </h2>
              <button
                type="button"
                onClick={() =>
                  setEditingCategory({
                    name: '',
                    slug: '',
                    parentId: null,
                    description: '',
                    imageUrl: '',
                    sortOrder: categories.length + 1,
                  })
                }
                className="inline-flex items-center gap-1.5 bg-[#07558C] hover:bg-[#123B5B] text-white text-xs font-semibold px-4 py-2.5 cursor-pointer"
              >
                <Plus size={15} />
                Add Category
              </button>
            </div>

            {editingCategory && (
              <form
                onSubmit={handleSaveCategory}
                className="bg-white border border-[#07558C] p-6 space-y-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <input
                    type="text"
                    required
                    placeholder="Category Name *"
                    value={editingCategory.name || ''}
                    onChange={(e) =>
                      setEditingCategory({ ...editingCategory, name: e.target.value })
                    }
                    className="border border-[#E5E5E5] px-3 py-2 text-sm"
                  />
                  <select
                    value={editingCategory.parentId ?? ''}
                    onChange={(e) =>
                      setEditingCategory({
                        ...editingCategory,
                        parentId: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                    className="bg-white border border-[#E5E5E5] px-3 py-2 text-sm"
                  >
                    <option value="">Top-Level Category</option>
                    {categories
                      .filter((c) => c.id !== editingCategory.id)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          Subcategory of: {c.name}
                        </option>
                      ))}
                  </select>
                  <input
                    type="number"
                    placeholder="Sort Order"
                    value={editingCategory.sortOrder ?? 0}
                    onChange={(e) =>
                      setEditingCategory({
                        ...editingCategory,
                        sortOrder: Number(e.target.value),
                      })
                    }
                    className="border border-[#E5E5E5] px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <textarea
                  rows={2}
                  placeholder="Category description"
                  value={editingCategory.description || ''}
                  onChange={(e) =>
                    setEditingCategory({
                      ...editingCategory,
                      description: e.target.value,
                    })
                  }
                  className="w-full border border-[#E5E5E5] px-3 py-2 text-sm"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingCategory(null)}
                    className="border border-[#E5E5E5] px-4 py-2 text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="bg-[#07558C] text-white px-5 py-2 text-xs font-semibold cursor-pointer"
                  >
                    Save Category
                  </button>
                </div>
              </form>
            )}

            <div className="bg-white border border-[#E5E5E5] divide-y divide-[#E5E5E5]">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#111111]">
                      {cat.parentId ? '↳ ' : ''}
                      {cat.name}{' '}
                      <span className="text-xs font-normal text-[#777777] font-mono">
                        ({cat.slug})
                      </span>
                    </p>
                    <p className="text-xs text-[#777777]">{cat.description}</p>
                  </div>
                  <div className="flex items-center gap-4 text-xs">
                    <span className="tabular-nums text-[#484848]">
                      Order: {cat.sortOrder} · {cat.productCount ?? 0} products
                    </span>
                    <button
                      type="button"
                      onClick={() => setEditingCategory(structuredClone(cat))}
                      className="text-[#07558C] font-semibold hover:underline cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCategory(cat.id)}
                      className="text-red-700 font-semibold hover:underline cursor-pointer"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: HOMEPAGE CMS */}
        {tab === 'homepage' && hpDraft && (
          <div className="bg-white border border-[#E5E5E5] p-6 space-y-6">
            <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-4">
              <h2 className="font-display text-lg font-bold text-[#111111]">
                Homepage Content Management
              </h2>
              <button
                type="button"
                onClick={handleSaveHomepage}
                className="bg-[#07558C] hover:bg-[#123B5B] text-white text-xs font-semibold px-6 py-2.5 cursor-pointer"
              >
                Publish Homepage Changes
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-[#111111] mb-1">
                  Top Announcement Bar
                </label>
                <input
                  type="text"
                  value={hpDraft.announcementBar}
                  onChange={(e) =>
                    setHpDraft({ ...hpDraft, announcementBar: e.target.value })
                  }
                  className="w-full border border-[#E5E5E5] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#111111] mb-1">
                  Hero Headline
                </label>
                <input
                  type="text"
                  value={hpDraft.heroHeadline}
                  onChange={(e) =>
                    setHpDraft({ ...hpDraft, heroHeadline: e.target.value })
                  }
                  className="w-full border border-[#E5E5E5] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#111111] mb-1">
                  Hero Button Text
                </label>
                <input
                  type="text"
                  value={hpDraft.heroButtonText}
                  onChange={(e) =>
                    setHpDraft({ ...hpDraft, heroButtonText: e.target.value })
                  }
                  className="w-full border border-[#E5E5E5] px-3 py-2 text-sm"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-[#111111] mb-1">
                  Hero Description
                </label>
                <textarea
                  rows={2}
                  value={hpDraft.heroDescription}
                  onChange={(e) =>
                    setHpDraft({ ...hpDraft, heroDescription: e.target.value })
                  }
                  className="w-full border border-[#E5E5E5] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="border-t border-[#E5E5E5] pt-5 space-y-4">
              <h3 className="font-display text-sm font-bold text-[#111111]">
                Promotional Cards (Explore BIO-PEP Collections)
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {hpDraft.promoSection.cards.map((card, idx) => (
                  <div key={card.id} className="border border-[#E5E5E5] p-4 space-y-2.5">
                    <input
                      type="text"
                      value={card.title}
                      onChange={(e) => {
                        const cards = [...hpDraft.promoSection.cards];
                        cards[idx] = { ...card, title: e.target.value };
                        setHpDraft({
                          ...hpDraft,
                          promoSection: { ...hpDraft.promoSection, cards },
                        });
                      }}
                      className="w-full border border-[#E5E5E5] px-2.5 py-1.5 text-xs font-semibold"
                    />
                    <textarea
                      rows={2}
                      value={card.description}
                      onChange={(e) => {
                        const cards = [...hpDraft.promoSection.cards];
                        cards[idx] = { ...card, description: e.target.value };
                        setHpDraft({
                          ...hpDraft,
                          promoSection: { ...hpDraft.promoSection, cards },
                        });
                      }}
                      className="w-full border border-[#E5E5E5] px-2.5 py-1.5 text-xs"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={card.buttonText}
                        onChange={(e) => {
                          const cards = [...hpDraft.promoSection.cards];
                          cards[idx] = { ...card, buttonText: e.target.value };
                          setHpDraft({
                            ...hpDraft,
                            promoSection: { ...hpDraft.promoSection, cards },
                          });
                        }}
                        className="border border-[#E5E5E5] px-2 py-1 text-xs"
                      />
                      <input
                        type="text"
                        value={card.bgColor}
                        onChange={(e) => {
                          const cards = [...hpDraft.promoSection.cards];
                          cards[idx] = { ...card, bgColor: e.target.value };
                          setHpDraft({
                            ...hpDraft,
                            promoSection: { ...hpDraft.promoSection, cards },
                          });
                        }}
                        className="border border-[#E5E5E5] px-2 py-1 text-xs font-mono"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-[#E5E5E5] pt-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-[#111111]">
                  FAQ Accordion Items
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    setHpDraft({
                      ...hpDraft,
                      faqSection: {
                        ...hpDraft.faqSection,
                        items: [
                          ...hpDraft.faqSection.items,
                          {
                            id: `faq-${Date.now()}`,
                            question: 'New question',
                            answer: 'Answer text',
                          },
                        ],
                      },
                    })
                  }
                  className="text-xs font-semibold text-[#07558C] hover:underline cursor-pointer"
                >
                  + Add FAQ
                </button>
              </div>

              {hpDraft.faqSection.items.map((faq, idx) => (
                <div
                  key={faq.id}
                  className="border border-[#E5E5E5] p-3 space-y-2 relative"
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={faq.question}
                      onChange={(e) => {
                        const items = [...hpDraft.faqSection.items];
                        items[idx] = { ...faq, question: e.target.value };
                        setHpDraft({
                          ...hpDraft,
                          faqSection: { ...hpDraft.faqSection, items },
                        });
                      }}
                      className="flex-1 border border-[#E5E5E5] px-2.5 py-1.5 text-xs font-semibold"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const items = hpDraft.faqSection.items.filter(
                          (f) => f.id !== faq.id
                        );
                        setHpDraft({
                          ...hpDraft,
                          faqSection: { ...hpDraft.faqSection, items },
                        });
                      }}
                      className="text-red-700 p-1 cursor-pointer"
                      aria-label="Delete FAQ"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={faq.answer}
                    onChange={(e) => {
                      const items = [...hpDraft.faqSection.items];
                      items[idx] = { ...faq, answer: e.target.value };
                      setHpDraft({
                        ...hpDraft,
                        faqSection: { ...hpDraft.faqSection, items },
                      });
                    }}
                    className="w-full border border-[#E5E5E5] px-2.5 py-1.5 text-xs"
                  />
                </div>
              ))}
            </div>

            <div className="border-t border-[#E5E5E5] pt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#111111] mb-1">
                  Footer About Text
                </label>
                <textarea
                  rows={2}
                  value={hpDraft.footer.aboutText}
                  onChange={(e) =>
                    setHpDraft({
                      ...hpDraft,
                      footer: { ...hpDraft.footer, aboutText: e.target.value },
                    })
                  }
                  className="w-full border border-[#E5E5E5] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#111111] mb-1">
                  Footer Copyright
                </label>
                <input
                  type="text"
                  value={hpDraft.footer.copyrightText}
                  onChange={(e) =>
                    setHpDraft({
                      ...hpDraft,
                      footer: { ...hpDraft.footer, copyrightText: e.target.value },
                    })
                  }
                  className="w-full border border-[#E5E5E5] px-3 py-2 text-xs"
                />
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: ORDERS */}
        {tab === 'orders' && (() => {
          const storeCurrency = settingsDraft?.currency || settings?.currency || 'USD';
          const q = orderSearch.trim().toLowerCase();
          const filteredOrders = orders.filter((order) => {
            if (orderStatusFilter !== 'all' && order.status !== orderStatusFilter) {
              return false;
            }
            if (orderPaymentFilter !== 'all' && order.paymentStatus !== orderPaymentFilter) {
              return false;
            }
            if (!q) return true;
            const itemMatch = order.items.some(
              (item) =>
                item.name.toLowerCase().includes(q) ||
                item.sku.toLowerCase().includes(q)
            );
            return (
              order.id.toLowerCase().includes(q) ||
              order.customerName.toLowerCase().includes(q) ||
              order.customerEmail.toLowerCase().includes(q) ||
              order.customerPhone.toLowerCase().includes(q) ||
              (order.paymentReference || '').toLowerCase().includes(q) ||
              itemMatch
            );
          });

          return (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-lg font-bold text-[#111111]">
                  Order Management ({filteredOrders.length}
                  {filteredOrders.length !== orders.length ? ` of ${orders.length}` : ''})
                </h2>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-white border border-[#E5E5E5] p-4">
                  <p className="text-xs text-[#777777] mb-1">Total Orders</p>
                  <p className="font-display text-xl font-bold text-[#111111] tabular-nums">
                    {overview?.totalOrders ?? orders.length}
                  </p>
                </div>
                <div className="bg-white border border-[#E5E5E5] p-4">
                  <p className="text-xs text-[#777777] mb-1">Pending Orders</p>
                  <p className="font-display text-xl font-bold text-[#111111] tabular-nums">
                    {overview?.pendingOrders ?? orders.filter((o) => o.status === 'pending').length}
                  </p>
                </div>
                <div className="bg-white border border-[#E5E5E5] p-4">
                  <p className="text-xs text-[#777777] mb-1">Completed Orders</p>
                  <p className="font-display text-xl font-bold text-[#111111] tabular-nums">
                    {overview?.completedOrders ??
                      orders.filter((o) => o.status === 'completed').length}
                  </p>
                </div>
                <div className="bg-white border border-[#E5E5E5] p-4">
                  <p className="text-xs text-[#777777] mb-1">Total Sales (Verified Paid Only)</p>
                  <p className="font-display text-xl font-bold text-[#07558C] tabular-nums">
                    {formatCurrency(overview?.totalSales ?? 0, storeCurrency)}
                  </p>
                </div>
              </div>

              <div className="bg-white border border-[#E5E5E5] p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
                <div className="md:col-span-2 relative">
                  <Search
                    size={15}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#777777]"
                  />
                  <input
                    type="search"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="Search Order ID, customer name, email, SKU, or product..."
                    aria-label="Search orders"
                    className="w-full border border-[#E5E5E5] pl-9 pr-3 py-2 text-xs focus:outline-none focus:border-[#07558C]"
                  />
                </div>
                <select
                  aria-label="Filter by order status"
                  value={orderStatusFilter}
                  onChange={(e) => setOrderStatusFilter(e.target.value)}
                  className="bg-white border border-[#E5E5E5] px-3 py-2 text-xs"
                >
                  <option value="all">All Order Statuses</option>
                  <option value="pending">Order: Pending</option>
                  <option value="payment_pending">Order: Payment Pending</option>
                  <option value="paid">Order: Paid</option>
                  <option value="processing">Order: Processing</option>
                  <option value="shipped">Order: Shipped</option>
                  <option value="completed">Order: Completed</option>
                  <option value="cancelled">Order: Cancelled</option>
                  <option value="refunded">Order: Refunded</option>
                </select>
                <select
                  aria-label="Filter by payment status"
                  value={orderPaymentFilter}
                  onChange={(e) => setOrderPaymentFilter(e.target.value)}
                  className="bg-white border border-[#E5E5E5] px-3 py-2 text-xs"
                >
                  <option value="all">All Payment Statuses</option>
                  <option value="unpaid">Payment: Unpaid</option>
                  <option value="pending_verification">Payment: Pending Verification</option>
                  <option value="paid">Payment: Paid</option>
                  <option value="failed">Payment: Failed</option>
                  <option value="refunded">Payment: Refunded</option>
                </select>
              </div>

              {filteredOrders.length === 0 ? (
                <div className="bg-white border border-[#E5E5E5] p-10 text-center text-sm text-[#777777]">
                  {orders.length === 0
                    ? 'No orders placed yet.'
                    : 'No orders match the current search or status filters.'}
                </div>
              ) : (
                filteredOrders.map((order) => (
                  <div
                    key={order.id}
                    className="bg-white border border-[#E5E5E5] p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E5E5E5] pb-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-sm font-bold text-[#111111]">
                            {order.id}
                          </span>
                          <span className="text-[11px] font-mono text-[#777777]">
                            {order.createdAt.slice(0, 19).replace('T', ' ')}
                          </span>
                          <span className="text-[11px] font-semibold uppercase px-2 py-0.5 bg-[#F5F5F5] border border-[#E5E5E5] text-[#123B5B]">
                            {order.paymentMode}
                          </span>
                          <span
                            className={`text-[11px] font-semibold uppercase px-2 py-0.5 border ${
                              order.paymentStatus === 'paid'
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                : order.paymentStatus === 'failed'
                                  ? 'bg-red-50 border-red-200 text-red-700'
                                  : 'bg-amber-50 border-amber-200 text-amber-900'
                            }`}
                          >
                            Payment: {order.paymentStatus.replace('_', ' ')}
                          </span>
                        </div>
                        <p className="text-xs text-[#484848]">
                          {order.customerName} · {order.customerEmail} · {order.customerPhone}
                          {order.paymentReference ? (
                            <span className="ml-2 font-mono text-[#123B5B]">
                              · Ref: {order.paymentReference}
                            </span>
                          ) : null}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <select
                          aria-label={`Order status for ${order.id}`}
                          value={order.status}
                          onChange={(e) =>
                            handleUpdateOrder(
                              order.id,
                              e.target.value as Order['status'],
                              order.paymentStatus,
                              order.refundStatus
                            )
                          }
                          className="border border-[#E5E5E5] px-2.5 py-1.5 bg-white"
                        >
                          <option value="pending">Order: Pending</option>
                          <option value="payment_pending">Order: Payment Pending</option>
                          <option value="paid">Order: Paid</option>
                          <option value="processing">Order: Processing</option>
                          <option value="shipped">Order: Shipped</option>
                          <option value="completed">Order: Completed</option>
                          <option value="cancelled">Order: Cancelled</option>
                          <option value="refunded">Order: Refunded</option>
                        </select>
                        <select
                          aria-label={`Payment status for ${order.id}`}
                          value={order.paymentStatus}
                          onChange={(e) =>
                            handleUpdateOrder(
                              order.id,
                              order.status,
                              e.target.value as OrderPaymentStatus,
                              order.refundStatus
                            )
                          }
                          className="border border-[#E5E5E5] px-2.5 py-1.5 bg-white"
                        >
                          <option value="unpaid">Payment: Unpaid</option>
                          <option value="pending_verification">
                            Payment: Pending Verification
                          </option>
                          <option value="paid">Payment: Paid</option>
                          <option value="failed">Payment: Failed</option>
                          <option value="refunded">Payment: Refunded</option>
                        </select>
                        <select
                          aria-label={`Refund status for ${order.id}`}
                          value={order.refundStatus}
                          onChange={(e) =>
                            handleUpdateOrder(
                              order.id,
                              order.status,
                              order.paymentStatus,
                              e.target.value as Order['refundStatus']
                            )
                          }
                          className="border border-[#E5E5E5] px-2.5 py-1.5 bg-white"
                        >
                          <option value="none">Refund: None</option>
                          <option value="requested">Refund: Requested</option>
                          <option value="refunded">Refund: Refunded</option>
                        </select>
                      </div>
                    </div>

                    <div className="text-xs text-[#484848] space-y-1.5">
                      {order.items.map((item, idx) => (
                        <div key={idx} className="flex flex-wrap justify-between gap-2">
                          <span>
                            <span className="font-mono text-[#777777]">{item.sku}</span> —{' '}
                            {item.name}
                            {item.variantLabel ? ` (${item.variantLabel})` : ''} ·{' '}
                            <span className="tabular-nums">
                              {formatCurrency(item.unitPrice, order.currency)} × {item.quantity}
                            </span>
                            {item.regulatoryStatus && (
                              <span className="ml-2 inline-block text-[10px] font-semibold uppercase px-1.5 py-0.5 bg-[#F5F5F5] border border-[#E5E5E5] text-[#123B5B]">
                                {item.regulatoryStatus}
                              </span>
                            )}
                          </span>
                          <span className="tabular-nums font-medium text-[#111111] shrink-0">
                            {formatCurrency(item.lineTotal, order.currency)}
                          </span>
                        </div>
                      ))}
                    </div>

                    {order.notes && (
                      <p className="text-xs text-[#484848] bg-[#F5F5F5] px-3 py-2 border border-[#E5E5E5]">
                        <span className="font-semibold">Notes:</span> {order.notes}
                      </p>
                    )}

                    <div className="text-xs text-[#777777] flex flex-wrap justify-between gap-2 pt-2 border-t border-[#F0F0F0]">
                      <div className="space-y-0.5">
                        <p>
                          <span className="font-semibold text-[#484848]">Ship to:</span>{' '}
                          {order.street}, {order.city}, {order.state} {order.postalCode},{' '}
                          {order.country}
                        </p>
                        {order.billing && (
                          <p>
                            <span className="font-semibold text-[#484848]">Billing:</span>{' '}
                            {order.billing.fullName} · {order.billing.street},{' '}
                            {order.billing.city}, {order.billing.state} {order.billing.postalCode},{' '}
                            {order.billing.country}
                          </p>
                        )}
                        <p>
                          <span className="font-semibold text-[#484848]">Payment Reference:</span>{' '}
                          <span className="font-mono text-[#111111]">
                            {order.paymentReference || '—'}
                          </span>
                        </p>
                      </div>
                      <span className="tabular-nums space-x-3 self-end">
                        <span>
                          Subtotal: {formatCurrency(order.subtotal, order.currency)}
                        </span>
                        <span>
                          Shipping: {formatCurrency(order.shippingCost, order.currency)}
                        </span>
                        <span>Tax: {formatCurrency(order.taxAmount, order.currency)}</span>
                        <span className="font-bold text-[#111111]">
                          Total: {formatCurrency(order.totalAmount, order.currency)}
                        </span>
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          );
        })()}

        {/* TAB 6: PAYMENT SETTINGS & TRANSACTIONS */}
        {tab === 'payments' && paymentOverview && payDraft && (
          <div className="space-y-6">
            {/* Server Feature Flag & Environment Readiness Banner */}
            <div className="bg-white border border-[#E5E5E5] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E5E5] pb-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#111111]">
                    Payment &amp; Bitcoin Integration Settings
                  </h2>
                  <p className="text-xs text-[#777777] mt-0.5">
                    Server-enforced payment method authorization, legal compliance gates, and provider configuration.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSavePaymentSettings}
                  disabled={savingPayments}
                  className="bg-[#07558C] hover:bg-[#123B5B] text-white text-xs font-semibold px-6 py-2.5 cursor-pointer"
                >
                  {savingPayments ? 'Saving...' : 'Save Payment Settings'}
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
                <div className="border border-[#E5E5E5] bg-[#F5F5F5] p-3">
                  <p className="text-[#777777]">Server Feature Flag</p>
                  <p
                    className={`font-mono font-bold mt-0.5 ${
                      paymentOverview.envStatus.bitcoinPaymentsEnabledFlag
                        ? 'text-emerald-700'
                        : 'text-[#C25E00]'
                    }`}
                  >
                    BITCOIN_PAYMENTS_ENABLED=
                    {String(paymentOverview.envStatus.bitcoinPaymentsEnabledFlag)}
                  </p>
                </div>
                <div className="border border-[#E5E5E5] bg-[#F5F5F5] p-3">
                  <p className="text-[#777777]">Env Provider</p>
                  <p className="font-mono font-semibold text-[#111111] mt-0.5">
                    {paymentOverview.envStatus.envProvider}
                  </p>
                </div>
                <div className="border border-[#E5E5E5] bg-[#F5F5F5] p-3">
                  <p className="text-[#777777]">Provider URL Set</p>
                  <p className="font-semibold text-[#111111] mt-0.5">
                    {paymentOverview.envStatus.hasProviderUrl ? 'Yes' : 'No'}
                  </p>
                </div>
                <div className="border border-[#E5E5E5] bg-[#F5F5F5] p-3">
                  <p className="text-[#777777]">API Key Configured</p>
                  <p className="font-semibold text-[#111111] mt-0.5">
                    {paymentOverview.envStatus.hasProviderApiKey ? 'Configured (Hidden)' : 'Missing'}
                  </p>
                </div>
                <div className="border border-[#E5E5E5] bg-[#F5F5F5] p-3">
                  <p className="text-[#777777]">Webhook Secret</p>
                  <p className="font-semibold text-[#111111] mt-0.5">
                    {paymentOverview.envStatus.hasWebhookSecret ? 'Configured (Hidden)' : 'Missing'}
                  </p>
                </div>
              </div>

              {!paymentOverview.activationCheck.active && (
                <div className="bg-amber-50 border border-amber-300 p-4 text-xs text-amber-950 space-y-1">
                  <p className="font-bold">
                    Bitcoin Checkout Status: DISABLED (Enforced Server-Side)
                  </p>
                  <ul className="list-disc pl-4 space-y-0.5">
                    {paymentOverview.activationCheck.reasons.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Legal Authorization & Provider Controls */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-[#E5E5E5] p-6 space-y-4">
                <h3 className="font-display text-base font-bold text-[#111111]">
                  Legal &amp; Jurisdiction Activation Controls
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="block font-medium text-[#484848] mb-1">
                      Operator Jurisdiction Code
                    </label>
                    <input
                      type="text"
                      value={payDraft.operatorJurisdiction}
                      onChange={(e) =>
                        setPayDraft({
                          ...payDraft,
                          operatorJurisdiction: e.target.value.toUpperCase(),
                        })
                      }
                      className="w-full border border-[#E5E5E5] px-3 py-2 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-[#484848] mb-1">
                      Restricted Jurisdictions (comma-separated)
                    </label>
                    <input
                      type="text"
                      value={restrictedJurisdictionsInput}
                      onChange={(e) => setRestrictedJurisdictionsInput(e.target.value)}
                      className="w-full border border-[#E5E5E5] px-3 py-2 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-[#484848] mb-1">
                      Regulatory Approval Status
                    </label>
                    <select
                      value={payDraft.regulatoryApprovalStatus}
                      onChange={(e) =>
                        setPayDraft({
                          ...payDraft,
                          regulatoryApprovalStatus: e.target.value as RegulatoryApprovalStatus,
                        })
                      }
                      className="w-full bg-white border border-[#E5E5E5] px-3 py-2 text-sm"
                    >
                      <option value="pending_legal_review">Pending Legal Review</option>
                      <option value="restricted_jurisdiction">Restricted Jurisdiction</option>
                      <option value="approved_with_counsel">Approved With Legal Counsel</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium text-[#484848] mb-1">
                      Legal Counsel Sign-Off Date
                    </label>
                    <input
                      type="date"
                      value={payDraft.legalCounselSignoffDate}
                      onChange={(e) =>
                        setPayDraft({
                          ...payDraft,
                          legalCounselSignoffDate: e.target.value,
                        })
                      }
                      className="w-full border border-[#E5E5E5] px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-medium text-[#484848] mb-1">
                      Regulatory Review Notes
                    </label>
                    <textarea
                      rows={3}
                      value={payDraft.regulatoryReviewNotes}
                      onChange={(e) =>
                        setPayDraft({
                          ...payDraft,
                          regulatoryReviewNotes: e.target.value,
                        })
                      }
                      className="w-full border border-[#E5E5E5] px-3 py-2 text-xs"
                    />
                  </div>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#111111]">
                  <input
                    type="checkbox"
                    checked={payDraft.bitcoinLegalApproved}
                    onChange={(e) =>
                      setPayDraft({ ...payDraft, bitcoinLegalApproved: e.target.checked })
                    }
                  />
                  Formal Legal Counsel Authorization Confirmed (still requires BITCOIN_PAYMENTS_ENABLED=true on server)
                </label>
              </div>

              <div className="bg-white border border-[#E5E5E5] p-6 space-y-4">
                <h3 className="font-display text-base font-bold text-[#111111]">
                  Payment Methods &amp; Bitcoin Provider Settings
                </h3>

                <div className="space-y-2.5 border-b border-[#E5E5E5] pb-4 text-xs">
                  <label className="flex items-center gap-2 font-medium text-[#111111]">
                    <input
                      type="checkbox"
                      checked={payDraft.cardEnabled}
                      onChange={(e) =>
                        setPayDraft({ ...payDraft, cardEnabled: e.target.checked })
                      }
                    />
                    Enable Credit / Debit Card Checkout (requires Live Payments authorization)
                  </label>
                  <label className="flex items-center gap-2 font-medium text-[#111111]">
                    <input
                      type="checkbox"
                      checked={payDraft.bankTransferEnabled}
                      onChange={(e) =>
                        setPayDraft({
                          ...payDraft,
                          bankTransferEnabled: e.target.checked,
                        })
                      }
                    />
                    Enable Bank Payment (Wire / Transfer)
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="block font-medium text-[#484848] mb-1">
                      Bitcoin Payment Provider
                    </label>
                    <select
                      value={payDraft.bitcoinProvider}
                      onChange={(e) =>
                        setPayDraft({
                          ...payDraft,
                          bitcoinProvider: e.target.value as BitcoinProviderType,
                        })
                      }
                      className="w-full bg-white border border-[#E5E5E5] px-3 py-2 text-sm"
                    >
                      <option value="unconfigured">Unconfigured (Disabled)</option>
                      <option value="btcpay">BTCPay Server (Authorized)</option>
                      <option value="coinbase_commerce">Coinbase Commerce</option>
                      <option value="opennode">OpenNode</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium text-[#484848] mb-1">
                      Blockchain Network
                    </label>
                    <select
                      value={payDraft.bitcoinNetwork}
                      onChange={(e) =>
                        setPayDraft({
                          ...payDraft,
                          bitcoinNetwork: e.target.value as BitcoinNetwork,
                        })
                      }
                      className="w-full bg-white border border-[#E5E5E5] px-3 py-2 text-sm"
                    >
                      <option value="bitcoin_mainnet">Bitcoin Mainnet</option>
                      <option value="bitcoin_testnet">Bitcoin Testnet</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium text-[#484848] mb-1">
                      Required Confirmations
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={payDraft.requiredConfirmations}
                      onChange={(e) =>
                        setPayDraft({
                          ...payDraft,
                          requiredConfirmations: Number(e.target.value),
                        })
                      }
                      className="w-full border border-[#E5E5E5] px-3 py-2 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-[#484848] mb-1">
                      Invoice Expiry (Minutes)
                    </label>
                    <input
                      type="number"
                      min={5}
                      max={120}
                      value={payDraft.invoiceExpiryMinutes}
                      onChange={(e) =>
                        setPayDraft({
                          ...payDraft,
                          invoiceExpiryMinutes: Number(e.target.value),
                        })
                      }
                      className="w-full border border-[#E5E5E5] px-3 py-2 text-sm tabular-nums"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-medium text-[#484848] mb-1">
                      Supported Settlement Currencies (comma-separated)
                    </label>
                    <input
                      type="text"
                      value={currenciesInput}
                      onChange={(e) => setCurrenciesInput(e.target.value)}
                      className="w-full border border-[#E5E5E5] px-3 py-2 text-sm font-mono"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Payment Transactions Table */}
            <div className="bg-white border border-[#E5E5E5] p-6 space-y-4">
              <h3 className="font-display text-base font-bold text-[#111111]">
                Payment Transactions ({paymentOverview.transactions.length})
              </h3>
              {paymentOverview.transactions.length === 0 ? (
                <p className="text-xs text-[#777777]">
                  No payment transactions recorded yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#E5E5E5] bg-[#F5F5F5] text-[#484848]">
                        <th className="py-2.5 px-3">Payment ID</th>
                        <th className="py-2.5 px-3">Order ID</th>
                        <th className="py-2.5 px-3">Method / Provider</th>
                        <th className="py-2.5 px-3">Amount</th>
                        <th className="py-2.5 px-3">TX Reference</th>
                        <th className="py-2.5 px-3">Confirmations</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3">Refund</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0F0F0]">
                      {paymentOverview.transactions.map((tx) => (
                        <tr key={tx.id}>
                          <td className="py-2.5 px-3 font-mono font-semibold text-[#111111]">
                            {tx.id}
                          </td>
                          <td className="py-2.5 px-3 font-mono">{tx.orderId}</td>
                          <td className="py-2.5 px-3">
                            {tx.paymentMethod} ({tx.provider})
                          </td>
                          <td className="py-2.5 px-3 tabular-nums">
                            {formatCurrency(tx.fiatAmount, tx.currency)}
                            {tx.btcAmount ? ` (${tx.btcAmount} BTC)` : ''}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px]">
                            {tx.txHash || tx.providerInvoiceId || '—'}
                          </td>
                          <td className="py-2.5 px-3 tabular-nums">
                            {tx.confirmations} / {tx.requiredConfirmations}
                          </td>
                          <td className="py-2.5 px-3 font-semibold uppercase text-[#07558C]">
                            {tx.status}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            {tx.refundStatus !== 'none' ? (
                              <span className="font-mono text-[#C25E00]">
                                {tx.refundStatus} {tx.refundReference ? `(${tx.refundReference})` : ''}
                              </span>
                            ) : tx.status === 'paid_verified' || tx.status === 'overpaid' ? (
                              <button
                                type="button"
                                onClick={() => handleInitiatePaymentRefund(tx.id)}
                                className="text-[#07558C] font-semibold hover:underline cursor-pointer"
                              >
                                Initiate Refund
                              </button>
                            ) : (
                              <span className="text-[#777777]">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Verified Webhook Audit Log */}
            <div className="bg-white border border-[#E5E5E5] p-6 space-y-3">
              <h3 className="font-display text-base font-bold text-[#111111]">
                Verified Provider Webhook Audit Log ({paymentOverview.webhookEvents.length})
              </h3>
              {paymentOverview.webhookEvents.length === 0 ? (
                <p className="text-xs text-[#777777]">
                  No provider webhook events received yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#E5E5E5] bg-[#F5F5F5] text-[#484848]">
                        <th className="py-2 px-3">Timestamp</th>
                        <th className="py-2 px-3">Event ID</th>
                        <th className="py-2 px-3">Provider</th>
                        <th className="py-2 px-3">Order</th>
                        <th className="py-2 px-3">Summary</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0F0F0]">
                      {paymentOverview.webhookEvents.map((ev) => (
                        <tr key={ev.eventId}>
                          <td className="py-2 px-3 font-mono text-[#777777]">
                            {ev.processedAt.slice(0, 19).replace('T', ' ')}
                          </td>
                          <td className="py-2 px-3 font-mono">{ev.eventId}</td>
                          <td className="py-2 px-3">{ev.provider}</td>
                          <td className="py-2 px-3 font-mono">{ev.orderId}</td>
                          <td className="py-2 px-3">{ev.payloadSummary}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 7: SETTINGS & LEGAL */}
        {tab === 'settings' && settingsDraft && (
          <div className="space-y-8">
            <div className="bg-white border border-[#E5E5E5] p-6 space-y-5">
              <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-4">
                <h2 className="font-display text-lg font-bold text-[#111111]">
                  Website Settings
                </h2>
                <button
                  type="button"
                  onClick={handleSaveSettings}
                  className="bg-[#07558C] hover:bg-[#123B5B] text-white text-xs font-semibold px-6 py-2.5 cursor-pointer"
                >
                  Save Settings
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#484848] mb-1">
                    Website Name
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.siteName}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, siteName: e.target.value })
                    }
                    className="w-full border border-[#E5E5E5] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#484848] mb-1">
                    Currency
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.currency}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        currency: e.target.value.toUpperCase(),
                      })
                    }
                    className="w-full border border-[#E5E5E5] px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#484848] mb-1">
                    Custom Logo Upload / URL
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={settingsDraft.logoUrl}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, logoUrl: e.target.value })
                      }
                      className="flex-1 border border-[#E5E5E5] px-3 py-2 text-sm"
                    />
                    <label className="px-3 py-2 bg-[#F5F5F5] border border-[#E5E5E5] text-xs font-semibold cursor-pointer">
                      Upload
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) {
                            handleFileUpload(f, (url) =>
                              setSettingsDraft((s) => (s ? { ...s, logoUrl: url } : s))
                            );
                          }
                        }}
                      />
                    </label>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#484848] mb-1">
                    Contact Email (blank until configured)
                  </label>
                  <input
                    type="email"
                    value={settingsDraft.contactEmail}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, contactEmail: e.target.value })
                    }
                    className="w-full border border-[#E5E5E5] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#484848] mb-1">
                    Contact Phone
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.contactPhone}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, contactPhone: e.target.value })
                    }
                    className="w-full border border-[#E5E5E5] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#484848] mb-1">
                    Contact Address
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.contactAddress}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        contactAddress: e.target.value,
                      })
                    }
                    className="w-full border border-[#E5E5E5] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#484848] mb-1">
                    Flat Shipping Rate
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={settingsDraft.flatShippingRate}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        flatShippingRate: Number(e.target.value),
                      })
                    }
                    className="w-full border border-[#E5E5E5] px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#484848] mb-1">
                    Free Shipping Threshold
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={settingsDraft.freeShippingThreshold}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        freeShippingThreshold: Number(e.target.value),
                      })
                    }
                    className="w-full border border-[#E5E5E5] px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#484848] mb-1">
                    Tax Rate (%)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={settingsDraft.taxRatePercent}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        taxRatePercent: Number(e.target.value),
                      })
                    }
                    className="w-full border border-[#E5E5E5] px-3 py-2 text-sm tabular-nums"
                  />
                </div>
              </div>
            </div>

            <div className="bg-white border border-[#E5E5E5] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E5E5] pb-4">
                <h2 className="font-display text-lg font-bold text-[#111111]">
                  Legal &amp; Compliance Pages Editor
                </h2>
                <select
                  value={activeLegalSlug}
                  onChange={(e) => setActiveLegalSlug(e.target.value)}
                  className="bg-white border border-[#E5E5E5] px-3 py-2 text-xs font-semibold"
                >
                  {Object.values(legalPages).map((lp) => (
                    <option key={lp.slug} value={lp.slug}>
                      {lp.title}
                    </option>
                  ))}
                </select>
              </div>

              {legalPages[activeLegalSlug] && (
                <div className="space-y-3">
                  <textarea
                    rows={10}
                    value={legalPages[activeLegalSlug].content}
                    onChange={(e) =>
                      setLegalPages({
                        ...legalPages,
                        [activeLegalSlug]: {
                          ...legalPages[activeLegalSlug],
                          content: e.target.value,
                        },
                      })
                    }
                    className="w-full border border-[#E5E5E5] p-3 text-xs sm:text-sm font-sans leading-relaxed"
                  />
                  <button
                    type="button"
                    onClick={() => handleSaveLegal(activeLegalSlug)}
                    className="bg-[#07558C] hover:bg-[#123B5B] text-white text-xs font-semibold px-6 py-2.5 cursor-pointer"
                  >
                    Save {legalPages[activeLegalSlug].title}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 7: INBOX */}
        {tab === 'inbox' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#E5E5E5] p-6 space-y-4">
              <h2 className="font-display text-base font-bold text-[#111111]">
                Contact Form Submissions ({inbox.contacts.length})
              </h2>
              {inbox.contacts.length === 0 ? (
                <p className="text-xs text-[#777777]">No messages received.</p>
              ) : (
                <div className="space-y-3">
                  {inbox.contacts.map((m) => (
                    <div key={m.id} className="border border-[#E5E5E5] p-4 space-y-1">
                      <p className="text-xs font-bold text-[#111111]">{m.subject}</p>
                      <p className="text-xs text-[#777777]">
                        From: {m.name} ({m.email}) · {m.created_at.slice(0, 10)}
                      </p>
                      <p className="text-xs text-[#484848] pt-1">{m.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white border border-[#E5E5E5] p-6 space-y-4">
              <h2 className="font-display text-base font-bold text-[#111111]">
                Newsletter Subscribers ({inbox.subscribers.length})
              </h2>
              {inbox.subscribers.length === 0 ? (
                <p className="text-xs text-[#777777]">No subscribers yet.</p>
              ) : (
                <ul className="divide-y divide-[#E5E5E5] text-xs">
                  {inbox.subscribers.map((s) => (
                    <li key={s.id} className="py-2.5 flex justify-between">
                      <span className="font-medium text-[#111111]">{s.email}</span>
                      <span className="text-[#777777]">{s.created_at.slice(0, 10)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
