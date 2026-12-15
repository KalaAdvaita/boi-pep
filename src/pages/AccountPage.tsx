import React, { useEffect, useState } from 'react';
import { LogOut, MapPin, Package, Shield, Trash2, User as UserIcon } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { apiFetch, formatCurrency, getAuthToken } from '../lib/api.ts';
import type { Address, Order } from '../types.ts';

export function AccountPage() {
  const { user, setSession, logout, settings, navigate, notify } = useStore();

  const [authTab, setAuthTab] = useState<'login' | 'register' | 'recover'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newResetPassword, setNewResetPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authMessage, setAuthMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Logged-in dashboard state
  const [activeTab, setActiveTab] = useState<'orders' | 'profile' | 'addresses'>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);

  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [nextPassword, setNextPassword] = useState('');

  const [addrLabel, setAddrLabel] = useState('Primary');
  const [addrFullName, setAddrFullName] = useState('');
  const [addrPhone, setAddrPhone] = useState('');
  const [addrCountry, setAddrCountry] = useState('US');
  const [addrState, setAddrState] = useState('');
  const [addrCity, setAddrCity] = useState('');
  const [addrStreet, setAddrStreet] = useState('');
  const [addrPostal, setAddrPostal] = useState('');
  const [addrDefault, setAddrDefault] = useState(true);

  const loadAccountData = () => {
    apiFetch<Order[]>('/api/account/orders')
      .then(setOrders)
      .catch(() => {});
    apiFetch<Address[]>('/api/account/addresses')
      .then(setAddresses)
      .catch(() => {});
  };

  useEffect(() => {
    if (user) {
      setEditName(user.fullName);
      setEditPhone(user.phone);
      loadAccountData();
    }
  }, [user]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setSubmitting(true);
    try {
      const res = await apiFetch<{ token: string; user: typeof user }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setSession(res.token, res.user);
      notify('Signed in successfully.', 'success');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setSubmitting(true);
    try {
      const res = await apiFetch<{ token: string; user: typeof user }>(
        '/api/auth/register',
        {
          method: 'POST',
          body: JSON.stringify({ email, password, fullName, phone }),
        }
      );
      setSession(res.token, res.user);
      notify('Account created and signed in.', 'success');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthMessage('');
    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setAuthMessage(res.message);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to process recovery.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthMessage('');
    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token: resetToken, newPassword: newResetPassword }),
      });
      setAuthMessage(res.message);
      setResetToken('');
      setNewResetPassword('');
      setAuthTab('login');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ user: NonNullable<typeof user> }>('/api/auth/me', {
        method: 'PUT',
        body: JSON.stringify({ fullName: editName, phone: editPhone }),
      });
      setSession(getAuthToken(), res.user);
      notify('Profile updated.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword: nextPassword }),
      });
      setCurrentPassword('');
      setNextPassword('');
      notify(res.message, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Password change failed.', 'error');
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/account/addresses', {
        method: 'POST',
        body: JSON.stringify({
          label: addrLabel,
          fullName: addrFullName,
          phone: addrPhone,
          country: addrCountry,
          state: addrState,
          city: addrCity,
          street: addrStreet,
          postalCode: addrPostal,
          isDefault: addrDefault,
        }),
      });
      setAddrFullName('');
      setAddrStreet('');
      setAddrCity('');
      setAddrState('');
      setAddrPostal('');
      loadAccountData();
      notify('Address saved.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not save address.', 'error');
    }
  };

  const handleDeleteAddress = async (id: number) => {
    try {
      await apiFetch(`/api/account/addresses/${id}`, { method: 'DELETE' });
      loadAccountData();
      notify('Address removed.', 'info');
    } catch {
      // ignore
    }
  };

  if (!user) {
    return (
      <div className="bg-white min-h-[70vh] py-14 px-4 sm:px-6">
        <div className="max-w-[480px] mx-auto border border-[#E5E5E5] bg-white p-6 sm:p-8">
          <h1 className="font-display text-2xl font-bold text-[#111111] mb-1">
            My Account
          </h1>
          <p className="text-xs text-[#777777] mb-6">
            Sign in or create a BIO-PEP customer account to manage orders and saved addresses.
          </p>

          <div className="grid grid-cols-3 border-b border-[#E5E5E5] mb-6">
            <button
              type="button"
              onClick={() => {
                setAuthTab('login');
                setAuthError('');
              }}
              className={`py-2.5 text-xs font-semibold border-b-2 cursor-pointer ${
                authTab === 'login'
                  ? 'border-[#07558C] text-[#07558C]'
                  : 'border-transparent text-[#777777]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthTab('register');
                setAuthError('');
              }}
              className={`py-2.5 text-xs font-semibold border-b-2 cursor-pointer ${
                authTab === 'register'
                  ? 'border-[#07558C] text-[#07558C]'
                  : 'border-transparent text-[#777777]'
              }`}
            >
              Register
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthTab('recover');
                setAuthError('');
              }}
              className={`py-2.5 text-xs font-semibold border-b-2 cursor-pointer ${
                authTab === 'recover'
                  ? 'border-[#07558C] text-[#07558C]'
                  : 'border-transparent text-[#777777]'
              }`}
            >
              Recovery
            </button>
          </div>

          {authError && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 p-3 mb-4">
              {authError}
            </p>
          )}
          {authMessage && (
            <p className="text-xs text-[#123B5B] bg-[#F5F5F5] border border-[#07558C] p-3 mb-4">
              {authMessage}
            </p>
          )}

          {authTab === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#484848] mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full border border-[#E5E5E5] px-3 py-2.5 text-sm focus:outline-none focus:border-[#07558C]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#484848] mb-1">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full border border-[#E5E5E5] px-3 py-2.5 text-sm focus:outline-none focus:border-[#07558C]"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-[#07558C] hover:bg-[#123B5B] text-white text-xs sm:text-sm font-semibold py-3 cursor-pointer"
              >
                {submitting ? 'Signing In...' : 'Sign In'}
              </button>
            </form>
          )}

          {authTab === 'register' && (
            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#484848] mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full border border-[#E5E5E5] px-3 py-2.5 text-sm focus:outline-none focus:border-[#07558C]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#484848] mb-1">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full border border-[#E5E5E5] px-3 py-2.5 text-sm focus:outline-none focus:border-[#07558C]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#484848] mb-1">
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full border border-[#E5E5E5] px-3 py-2.5 text-sm focus:outline-none focus:border-[#07558C]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#484848] mb-1">
                  Password (min. 8 characters) *
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full border border-[#E5E5E5] px-3 py-2.5 text-sm focus:outline-none focus:border-[#07558C]"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-[#07558C] hover:bg-[#123B5B] text-white text-xs sm:text-sm font-semibold py-3 cursor-pointer"
              >
                {submitting ? 'Creating Account...' : 'Create Account'}
              </button>
            </form>
          )}

          {authTab === 'recover' && (
            <div className="space-y-6">
              <form onSubmit={handleRequestRecovery} className="space-y-3">
                <label className="block text-xs font-medium text-[#484848]">
                  Request Recovery Instructions
                </label>
                <input
                  type="email"
                  required
                  placeholder="Enter your account email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full border border-[#E5E5E5] px-3 py-2.5 text-sm focus:outline-none focus:border-[#07558C]"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full bg-[#07558C] hover:bg-[#123B5B] text-white text-xs font-semibold py-2.5 cursor-pointer"
                >
                  Request Password Reset
                </button>
              </form>

              <form
                onSubmit={handleCompleteReset}
                className="space-y-3 border-t border-[#E5E5E5] pt-5"
              >
                <label className="block text-xs font-medium text-[#484848]">
                  Have a Reset Token?
                </label>
                <input
                  type="text"
                  required
                  placeholder="Reset token"
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  className="w-full border border-[#E5E5E5] px-3 py-2 text-sm"
                />
                <input
                  type="password"
                  required
                  minLength={8}
                  placeholder="New password (min. 8 chars)"
                  value={newResetPassword}
                  onChange={(e) => setNewResetPassword(e.target.value)}
                  className="w-full border border-[#E5E5E5] px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full border border-[#111111] text-[#111111] text-xs font-semibold py-2.5 cursor-pointer"
                >
                  Reset Password
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white min-h-[70vh]">
      <div className="bg-[#F5F5F5] border-b border-[#E5E5E5] py-10 px-4 sm:px-6">
        <div className="max-w-[1240px] mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#111111]">
              Welcome, {user.fullName}
            </h1>
            <p className="text-xs sm:text-sm text-[#777777] mt-1">{user.email}</p>
          </div>
          <div className="flex items-center gap-3">
            {user.role === 'admin' && (
              <button
                type="button"
                onClick={() => navigate('/admin')}
                className="inline-flex items-center gap-2 bg-[#07558C] hover:bg-[#123B5B] text-white text-xs font-semibold px-4 py-2.5 cursor-pointer"
              >
                <Shield size={14} />
                Admin Dashboard
              </button>
            )}
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-2 border border-[#111111] bg-white text-[#111111] text-xs font-semibold px-4 py-2.5 cursor-pointer"
            >
              <LogOut size={14} />
              Sign Out
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 md:grid-cols-4 gap-8 items-start">
        <aside className="border border-[#E5E5E5] p-3 space-y-1">
          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-xs font-semibold cursor-pointer ${
              activeTab === 'orders'
                ? 'bg-[#07558C] text-white'
                : 'text-[#484848] hover:bg-[#F5F5F5]'
            }`}
          >
            <Package size={15} />
            Order History
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('addresses')}
            className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-xs font-semibold cursor-pointer ${
              activeTab === 'addresses'
                ? 'bg-[#07558C] text-white'
                : 'text-[#484848] hover:bg-[#F5F5F5]'
            }`}
          >
            <MapPin size={15} />
            Saved Addresses
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-xs font-semibold cursor-pointer ${
              activeTab === 'profile'
                ? 'bg-[#07558C] text-white'
                : 'text-[#484848] hover:bg-[#F5F5F5]'
            }`}
          >
            <UserIcon size={15} />
            Profile &amp; Security
          </button>
        </aside>

        <div className="md:col-span-3">
          {activeTab === 'orders' && (
            <div className="space-y-4">
              <h2 className="font-display text-lg font-bold text-[#111111]">
                Order History
              </h2>
              {orders.length === 0 ? (
                <div className="border border-[#E5E5E5] bg-[#F5F5F5] p-8 text-center">
                  <p className="text-sm text-[#484848] mb-4">
                    You have not placed any orders yet.
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate('/shop')}
                    className="bg-[#07558C] text-white text-xs font-semibold px-5 py-2.5 cursor-pointer"
                  >
                    Browse Catalog
                  </button>
                </div>
              ) : (
                orders.map((order) => (
                  <div
                    key={order.id}
                    className="border border-[#E5E5E5] p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5E5E5]">
                      <div>
                        <span className="font-mono text-sm font-bold text-[#111111]">
                          {order.id}
                        </span>
                        <span className="text-xs text-[#777777] ml-3">
                          {order.createdAt.slice(0, 10)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-4 text-xs">
                        <span className="font-mono text-[#777777]">
                          Method: {order.paymentMode}
                        </span>
                        {order.paymentReference && (
                          <span className="font-mono text-[#123B5B]">
                            Ref: {order.paymentReference}
                          </span>
                        )}
                        <span className="font-semibold text-[#123B5B] uppercase">
                          Payment: {order.paymentStatus.replace('_', ' ')}
                        </span>
                        <span className="font-semibold text-[#07558C] uppercase">
                          Order: {order.status.replace('_', ' ')}
                        </span>
                        {order.refundStatus !== 'none' && (
                          <span className="font-semibold text-[#C25E00] uppercase">
                            Refund: {order.refundStatus}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5 text-xs text-[#484848]">
                      {order.items.map((item, idx) => (
                        <div key={idx} className="flex justify-between">
                          <span>
                            {item.name} ({formatCurrency(item.unitPrice, order.currency)} × {item.quantity})
                          </span>
                          <span className="tabular-nums font-medium text-[#111111]">
                            {formatCurrency(item.lineTotal, order.currency)}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="pt-2 border-t border-[#F0F0F0] flex justify-between text-sm font-bold text-[#111111]">
                      <span>Total ({order.country})</span>
                      <span className="tabular-nums">
                        {formatCurrency(order.totalAmount, order.currency)}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'addresses' && (
            <div className="space-y-6">
              <h2 className="font-display text-lg font-bold text-[#111111]">
                Saved Shipping Addresses
              </h2>

              {addresses.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {addresses.map((addr) => (
                    <div
                      key={addr.id}
                      className="border border-[#E5E5E5] p-4 flex justify-between items-start gap-3"
                    >
                      <div className="text-xs text-[#484848] space-y-1">
                        <p className="font-bold text-[#111111]">
                          {addr.label} {addr.isDefault ? '(Default)' : ''}
                        </p>
                        <p>{addr.fullName}</p>
                        <p>{addr.street}</p>
                        <p>
                          {addr.city}, {addr.state} {addr.postalCode}
                        </p>
                        <p>{addr.country}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteAddress(addr.id)}
                        aria-label="Delete address"
                        className="text-[#777777] hover:text-red-700 p-1 cursor-pointer"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <form
                onSubmit={handleAddAddress}
                className="border border-[#E5E5E5] p-6 space-y-4 bg-[#F5F5F5]"
              >
                <h3 className="font-display text-sm font-bold text-[#111111]">
                  Add New Address
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    placeholder="Label (e.g. Lab, Office, Home)"
                    value={addrLabel}
                    onChange={(e) => setAddrLabel(e.target.value)}
                    className="bg-white border border-[#E5E5E5] px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Recipient Full Name *"
                    value={addrFullName}
                    onChange={(e) => setAddrFullName(e.target.value)}
                    className="bg-white border border-[#E5E5E5] px-3 py-2 text-sm"
                  />
                  <input
                    type="tel"
                    placeholder="Phone"
                    value={addrPhone}
                    onChange={(e) => setAddrPhone(e.target.value)}
                    className="bg-white border border-[#E5E5E5] px-3 py-2 text-sm"
                  />
                  <select
                    value={addrCountry}
                    onChange={(e) => setAddrCountry(e.target.value)}
                    className="bg-white border border-[#E5E5E5] px-3 py-2 text-sm"
                  >
                    {(settings?.supportedCountries || [
                      { code: 'US', name: 'United States' },
                    ]).map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.name} ({c.code})
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    placeholder="State / Province *"
                    value={addrState}
                    onChange={(e) => setAddrState(e.target.value)}
                    className="bg-white border border-[#E5E5E5] px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    required
                    placeholder="City *"
                    value={addrCity}
                    onChange={(e) => setAddrCity(e.target.value)}
                    className="bg-white border border-[#E5E5E5] px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Street Address *"
                    value={addrStreet}
                    onChange={(e) => setAddrStreet(e.target.value)}
                    className="sm:col-span-2 bg-white border border-[#E5E5E5] px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Postal Code *"
                    value={addrPostal}
                    onChange={(e) => setAddrPostal(e.target.value)}
                    className="bg-white border border-[#E5E5E5] px-3 py-2 text-sm"
                  />
                  <label className="inline-flex items-center gap-2 text-xs text-[#484848]">
                    <input
                      type="checkbox"
                      checked={addrDefault}
                      onChange={(e) => setAddrDefault(e.target.checked)}
                    />
                    Set as default address
                  </label>
                </div>
                <button
                  type="submit"
                  className="bg-[#07558C] hover:bg-[#123B5B] text-white text-xs font-semibold px-5 py-2.5 cursor-pointer"
                >
                  Save Address
                </button>
              </form>
            </div>
          )}

          {activeTab === 'profile' && (
            <div className="space-y-6">
              <form
                onSubmit={handleProfileSave}
                className="border border-[#E5E5E5] p-6 space-y-4"
              >
                <h2 className="font-display text-lg font-bold text-[#111111]">
                  Profile Information
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#484848] mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full border border-[#E5E5E5] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#484848] mb-1">
                      Phone Number
                    </label>
                    <input
                      type="tel"
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                      className="w-full border border-[#E5E5E5] px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="bg-[#07558C] hover:bg-[#123B5B] text-white text-xs font-semibold px-5 py-2.5 cursor-pointer"
                >
                  Save Profile
                </button>
              </form>

              <form
                onSubmit={handlePasswordChange}
                className="border border-[#E5E5E5] p-6 space-y-4"
              >
                <h2 className="font-display text-lg font-bold text-[#111111]">
                  Change Password
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <input
                    type="password"
                    required
                    placeholder="Current Password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full border border-[#E5E5E5] px-3 py-2 text-sm"
                  />
                  <input
                    type="password"
                    required
                    minLength={8}
                    placeholder="New Password (8+ chars)"
                    value={nextPassword}
                    onChange={(e) => setNextPassword(e.target.value)}
                    className="w-full border border-[#E5E5E5] px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="border border-[#111111] text-[#111111] text-xs font-semibold px-5 py-2.5 cursor-pointer"
                >
                  Update Password
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
