import type {
  AdminSessionInfo,
  AuditLogRecord,
  BannerRecord,
  CategoryRecord,
  ContactMessageRecord,
  CouponRecord,
  HomepageConfig,
  Order,
  Product,
  ProductReview,
  ShopTheLookOutfit,
  SiteContentConfig,
  StoreConfig,
  UserAccount,
} from '../types/store';

export interface AdminBootstrapPayload {
  configOverrides: Partial<StoreConfig>;
  homepage: HomepageConfig;
  siteContent: SiteContentConfig;
  categories: CategoryRecord[];
  banners: BannerRecord[];
  shopTheLook: ShopTheLookOutfit[];
  coupons: CouponRecord[];
  productOverrides: Product[];
  deletedProductIds: string[];
  orders: Order[];
  customers: (UserAccount & { accountStatus?: 'active' | 'suspended' })[];
  contactMessages: ContactMessageRecord[];
  reviews: ProductReview[];
  deletedReviewIds: string[];
  auditLogs: AuditLogRecord[];
}

export class AdminApiError extends Error {
  status: number;
  retryAfterSec?: number;

  constructor(message: string, status: number, retryAfterSec?: number) {
    super(message);
    this.status = status;
    this.retryAfterSec = retryAfterSec;
  }
}

let clerkTokenGetter: () => Promise<string | null> = async () => null;

export function setClerkTokenGetter(fn: () => Promise<string | null>): void {
  clerkTokenGetter = fn;
}

async function requestJson<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'kova-admin',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (!headers.Authorization) {
    try {
      const token = await clerkTokenGetter();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    } catch {
      // Proceed with cookie-only auth if Clerk token is unavailable
    }
  }
  const res = await fetch(url, {
    ...options,
    credentials: 'include',
    headers,
  });
  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    // Non-JSON response
  }
  if (!res.ok) {
    throw new AdminApiError(
      String(data.error || `Request failed (${res.status}).`),
      res.status,
      typeof data.retryAfterSec === 'number' ? data.retryAfterSec : undefined
    );
  }
  return data as T;
}

export const adminApi = {
  getSession: () => requestJson<AdminSessionInfo>('/api/admin/auth/session'),
  setup: (email: string, password: string) =>
    requestJson<AdminSessionInfo>('/api/admin/auth/setup', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  login: (email: string, password: string) =>
    requestJson<AdminSessionInfo>('/api/admin/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  logout: () =>
    requestJson<{ ok: boolean }>('/api/admin/auth/logout', { method: 'POST' }),
  changePassword: (currentPassword: string, newPassword: string) =>
    requestJson<{ ok: boolean }>('/api/admin/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),
  bootstrap: () => requestJson<AdminBootstrapPayload>('/api/admin/bootstrap'),
  uploadImage: (dataUrl: string) =>
    requestJson<{ ok: boolean; url: string; mime: string; sizeBytes: number }>(
      '/api/admin/upload',
      {
        method: 'POST',
        body: JSON.stringify({ dataUrl }),
      }
    ),
  createProduct: (product: Product) =>
    requestJson<{ ok: boolean; product: Product }>('/api/admin/products', {
      method: 'POST',
      body: JSON.stringify(product),
    }),
  updateProduct: (id: string, product: Product) =>
    requestJson<{ ok: boolean; product: Product }>(`/api/admin/products/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(product),
    }),
  deleteProduct: (id: string) =>
    requestJson<{ ok: boolean }>(`/api/admin/products/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  bulkUpdateInventory: (updates: { id: string; stock: number; snapshot?: Product }[]) =>
    requestJson<{ ok: boolean; updatedCount: number }>('/api/admin/inventory/bulk', {
      method: 'PATCH',
      body: JSON.stringify({ updates }),
    }),
  createCategory: (cat: Partial<CategoryRecord>) =>
    requestJson<{ ok: boolean; category: CategoryRecord }>('/api/admin/categories', {
      method: 'POST',
      body: JSON.stringify(cat),
    }),
  updateCategory: (id: string, cat: Partial<CategoryRecord>) =>
    requestJson<{ ok: boolean; category: CategoryRecord }>(
      `/api/admin/categories/${encodeURIComponent(id)}`,
      { method: 'PUT', body: JSON.stringify(cat) }
    ),
  deleteCategory: (id: string) =>
    requestJson<{ ok: boolean }>(`/api/admin/categories/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  updateOrder: (
    id: string,
    payload: {
      status: Order['status'];
      paymentStatus?: Order['paymentStatus'];
      trackingCode: string;
      shippingNotes?: string;
      snapshot?: Order;
    }
  ) =>
    requestJson<{ ok: boolean; order: Order }>(`/api/admin/orders/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  updateCustomer: (
    uid: string,
    payload: {
      displayName: string;
      email?: string;
      phone: string;
      address: string;
      city: string;
      postalCode: string;
      role: 'admin' | 'customer';
      accountStatus?: 'active' | 'suspended';
    }
  ) =>
    requestJson<{ ok: boolean; customer: UserAccount }>(
      `/api/admin/customers/${encodeURIComponent(uid)}`,
      { method: 'PATCH', body: JSON.stringify(payload) }
    ),
  saveHomepage: (homepage: Partial<HomepageConfig>) =>
    requestJson<{ ok: boolean; homepage: HomepageConfig }>('/api/admin/homepage', {
      method: 'PUT',
      body: JSON.stringify(homepage),
    }),
  createBanner: (banner: Partial<BannerRecord>) =>
    requestJson<{ ok: boolean; banner: BannerRecord }>('/api/admin/banners', {
      method: 'POST',
      body: JSON.stringify(banner),
    }),
  updateBanner: (id: string, banner: Partial<BannerRecord>) =>
    requestJson<{ ok: boolean; banner: BannerRecord }>(
      `/api/admin/banners/${encodeURIComponent(id)}`,
      { method: 'PUT', body: JSON.stringify(banner) }
    ),
  deleteBanner: (id: string) =>
    requestJson<{ ok: boolean }>(`/api/admin/banners/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  createOutfit: (outfit: Partial<ShopTheLookOutfit>) =>
    requestJson<{ ok: boolean; outfit: ShopTheLookOutfit }>('/api/admin/shop-the-look', {
      method: 'POST',
      body: JSON.stringify(outfit),
    }),
  updateOutfit: (id: string, outfit: Partial<ShopTheLookOutfit>) =>
    requestJson<{ ok: boolean; outfit: ShopTheLookOutfit }>(
      `/api/admin/shop-the-look/${encodeURIComponent(id)}`,
      { method: 'PUT', body: JSON.stringify(outfit) }
    ),
  deleteOutfit: (id: string) =>
    requestJson<{ ok: boolean }>(`/api/admin/shop-the-look/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  deleteReview: (productId: string, reviewId: string) =>
    requestJson<{ ok: boolean }>(
      `/api/admin/reviews/${encodeURIComponent(productId)}/${encodeURIComponent(reviewId)}`,
      { method: 'DELETE' }
    ),
  createCoupon: (coupon: Partial<CouponRecord>) =>
    requestJson<{ ok: boolean; coupon: CouponRecord }>('/api/admin/coupons', {
      method: 'POST',
      body: JSON.stringify(coupon),
    }),
  updateCoupon: (id: string, coupon: Partial<CouponRecord>) =>
    requestJson<{ ok: boolean; coupon: CouponRecord }>(
      `/api/admin/coupons/${encodeURIComponent(id)}`,
      { method: 'PUT', body: JSON.stringify(coupon) }
    ),
  deleteCoupon: (id: string) =>
    requestJson<{ ok: boolean }>(`/api/admin/coupons/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  saveContent: (content: Partial<SiteContentConfig>) =>
    requestJson<{ ok: boolean; siteContent: SiteContentConfig }>('/api/admin/content', {
      method: 'PUT',
      body: JSON.stringify(content),
    }),
  saveSettings: (patch: Partial<StoreConfig>) =>
    requestJson<{ ok: boolean; configOverrides: Partial<StoreConfig> }>('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),
  deleteMessage: (id: string) =>
    requestJson<{ ok: boolean }>(`/api/admin/messages/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
};
