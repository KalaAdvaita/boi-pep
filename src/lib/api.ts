let authToken: string | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

export async function apiFetch<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await res.json()
    : await res.text();

  if (!res.ok) {
    const message =
      typeof data === 'object' && data && 'error' in data
        ? String((data as { error: unknown }).error)
        : `Request failed (${res.status})`;
    throw new Error(message);
  }

  return data as T;
}

export function formatCurrency(amount: number | null | undefined, currency = 'USD'): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) {
    return '';
  }
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `$${amount.toFixed(2)}`;
  }
}

export function getProductStatusLabel(status: string): string {
  switch (status) {
    case 'approved':
      return 'Approved for Sale';
    case 'approved_display':
      return 'Approved for Display';
    case 'pending_review':
      return 'Pending Verification';
    case 'restricted':
      return 'Restricted';
    case 'research_only':
      return 'Research-Use Only';
    case 'suspended':
      return 'Suspended';
    case 'draft':
      return 'Draft';
    default:
      return status;
  }
}

export function isProductPurchasable(
  product: {
    status: string;
    price: number | null;
    inventory: number;
    allowedCountries: string[];
    restrictedCountries: string[];
  },
  countryCode: string
): { eligible: boolean; label: string } {
  if (product.status === 'approved_display') {
    return { eligible: false, label: 'Approved for Display' };
  }
  if (product.status === 'restricted') {
    return { eligible: false, label: 'Restricted' };
  }
  if (product.status === 'research_only') {
    return { eligible: false, label: 'Research-Use Only' };
  }
  if (product.status === 'pending_review') {
    return { eligible: false, label: 'Pending Verification' };
  }
  if (product.status === 'suspended') {
    return { eligible: false, label: 'Suspended' };
  }
  if (product.status !== 'approved') {
    return { eligible: false, label: 'Unavailable' };
  }
  if (product.price === null) {
    return { eligible: false, label: 'Price Not Configured' };
  }
  const code = countryCode.toUpperCase();
  if (
    product.restrictedCountries.includes(code) ||
    (!product.allowedCountries.includes('*') &&
      !product.allowedCountries.includes(code))
  ) {
    return { eligible: false, label: `Restricted in ${code}` };
  }
  if (product.inventory <= 0) {
    return { eligible: false, label: 'Out of Stock' };
  }
  return { eligible: true, label: 'Approved for Sale' };
}
