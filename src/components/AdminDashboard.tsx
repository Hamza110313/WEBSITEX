import { useCallback, useEffect, useState } from 'react';
import {
  Boxes,
  ExternalLink,
  FileText,
  FolderKanban,
  Home,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Settings,
  Shield,
  Shirt,
  Star,
  Tag,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useKovaClerk } from '../contexts/ClerkContext';
import { useStore } from '../contexts/StoreContext';
import type {
  AdminSessionInfo,
  AuditLogRecord,
  BannerRecord,
  CategoryRecord,
  ContactMessageRecord,
  CouponRecord,
  HomepageConfig,
  Order,
  OrderPaymentStatus,
  OrderStatus,
  Product,
  ProductReview,
  ShopTheLookOutfit,
  SiteContentConfig,
  StoreConfig,
  UserAccount,
} from '../types/store';
import {
  ADMIN_STORAGE_KEYS,
  createAdminBackupPayload,
  isPlainObject,
  parseAdminBackupPayload,
  safeGetItem,
  safeSetItem,
  STORE_STORAGE_KEYS,
  subscribeToStorageSync,
} from '../lib/storage';
import { AdminApiError, adminApi } from '../utils/adminApi';
import { AdminBannersTab } from './admin/AdminBannersTab';
import { AdminCategoriesTab } from './admin/AdminCategoriesTab';
import { AdminContentTab } from './admin/AdminContentTab';
import { AdminCouponsTab } from './admin/AdminCouponsTab';
import { AdminCustomersTab } from './admin/AdminCustomersTab';
import { AdminHomepageTab } from './admin/AdminHomepageTab';
import { AdminInventoryTab } from './admin/AdminInventoryTab';
import { AdminOrdersTab } from './admin/AdminOrdersTab';
import { AdminOverviewTab } from './admin/AdminOverviewTab';
import { AdminProductsTab } from './admin/AdminProductsTab';
import { AdminReviewsTab } from './admin/AdminReviewsTab';
import { AdminSettingsTab } from './admin/AdminSettingsTab';
import { AdminShopTheLookTab } from './admin/AdminShopTheLookTab';
import { ConfirmDialog } from './admin/AdminUiPrimitives';
import { AdminUsersTab } from './admin/AdminUsersTab';

type NavSectionId =
  | 'overview'
  | 'products'
  | 'categories'
  | 'orders'
  | 'customers'
  | 'inventory'
  | 'homepage'
  | 'banners'
  | 'shop-the-look'
  | 'reviews'
  | 'coupons'
  | 'content'
  | 'users'
  | 'settings';

const SIDEBAR_ITEMS: { id: NavSectionId; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Dashboard Overview', icon: LayoutDashboard },
  { id: 'products', label: 'Products Management', icon: Boxes },
  { id: 'categories', label: 'Categories Management', icon: FolderKanban },
  { id: 'orders', label: 'Orders Management', icon: Package },
  { id: 'customers', label: 'Customers Management', icon: Users },
  { id: 'inventory', label: 'Inventory Management', icon: Layers },
  { id: 'homepage', label: 'Homepage Management', icon: Home },
  { id: 'banners', label: 'Banners Management', icon: ImageIcon },
  { id: 'shop-the-look', label: 'Shop the Look Management', icon: Shirt },
  { id: 'reviews', label: 'Reviews Management', icon: Star },
  { id: 'coupons', label: 'Discounts and Coupons', icon: Tag },
  { id: 'content', label: 'Website Content Management', icon: FileText },
  { id: 'users', label: 'User Management', icon: Shield },
  { id: 'settings', label: 'Settings', icon: Settings },
];

interface AdminDashboardProps {
  sessionInfo: AdminSessionInfo;
  onSessionExpired: () => void;
  onLoggedOut: () => void;
  onViewStorefront: () => void;
}

export function AdminDashboard({
  sessionInfo,
  onSessionExpired,
  onLoggedOut,
  onViewStorefront,
}: AdminDashboardProps) {
  const { isAdmin: isFirebaseAdmin } = useAuth();
  const clerk = useKovaClerk();
  const {
    config,
    products: storeProducts,
    orders: storeOrders,
    customers: storeCustomers,
    reviews: storeReviews,
    contactMessages: storeMessages,
    refreshCms,
    saveProduct: saveFirestoreProduct,
    deleteProduct: deleteFirestoreProduct,
    updateOrderStatus: updateFirestoreOrder,
    updateCustomerAccount: updateFirestoreCustomer,
    saveStoreConfig: saveFirestoreConfig,
    showToast,
  } = useStore();

  const [section, setSection] = useState<NavSectionId>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [loading, setLoading] = useState(true);
  const [prefsLoaded, setPrefsLoaded] = useState(false);

  const [homepage, setHomepage] = useState<HomepageConfig | null>(null);
  const [siteContent, setSiteContent] = useState<SiteContentConfig | null>(null);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [banners, setBanners] = useState<BannerRecord[]>([]);
  const [outfits, setOutfits] = useState<ShopTheLookOutfit[]>([]);
  const [coupons, setCoupons] = useState<CouponRecord[]>([]);
  const [serverProducts, setServerProducts] = useState<Product[]>([]);
  const [deletedProductIds, setDeletedProductIds] = useState<string[]>([]);
  const [serverOrders, setServerOrders] = useState<Order[]>([]);
  const [serverCustomers, setServerCustomers] = useState<
    (UserAccount & { accountStatus?: 'active' | 'suspended' })[]
  >([]);
  const [serverMessages, setServerMessages] = useState<ContactMessageRecord[]>([]);
  const [serverReviews, setServerReviews] = useState<ProductReview[]>([]);
  const [deletedReviewIds, setDeletedReviewIds] = useState<string[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);

  // Restore last selected admin tab strictly after mount (SSR-safe, zero hydration mismatch)
  useEffect(() => {
    const savedPrefs = safeGetItem<{ lastSection?: string }>(
      ADMIN_STORAGE_KEYS.prefs,
      {},
      { validate: isPlainObject }
    );
    const validIds = new Set(SIDEBAR_ITEMS.map((i) => i.id));
    if (savedPrefs.lastSection && validIds.has(savedPrefs.lastSection as NavSectionId)) {
      setSection(savedPrefs.lastSection as NavSectionId);
    }
    setPrefsLoaded(true);
  }, []);

  useEffect(() => {
    if (!prefsLoaded) return;
    safeSetItem(ADMIN_STORAGE_KEYS.prefs, { lastSection: section }, { emitEvent: false });
  }, [section, prefsLoaded]);

  const handleApiError = useCallback(
    (err: unknown) => {
      if (err instanceof AdminApiError && err.status === 401) {
        showToast('Your admin session expired. Please sign in again.');
        onSessionExpired();
        return;
      }
      showToast(err instanceof Error ? err.message : 'Action failed. Please try again.');
    },
    [onSessionExpired, showToast]
  );

  const loadBootstrap = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminApi.bootstrap();
      setHomepage(data.homepage);
      setSiteContent(data.siteContent);
      setCategories(data.categories);
      setBanners(data.banners);
      setOutfits(data.shopTheLook);
      setCoupons(data.coupons);
      setServerProducts(data.productOverrides);
      setDeletedProductIds(data.deletedProductIds);
      setServerOrders(data.orders);
      setServerCustomers(data.customers);
      setServerMessages(data.contactMessages);
      setServerReviews(data.reviews);
      setDeletedReviewIds(data.deletedReviewIds);
      setAuditLogs(data.auditLogs);

      // Persist non-sensitive backup snapshot in versioned localStorage (never credentials)
      safeSetItem(ADMIN_STORAGE_KEYS.snapshot, {
        homepage: data.homepage,
        siteContent: data.siteContent,
        categories: data.categories,
        banners: data.banners,
        shopTheLook: data.shopTheLook,
        coupons: data.coupons,
        productOverrides: data.productOverrides,
      });
    } catch (err) {
      handleApiError(err);
    } finally {
      setLoading(false);
    }
  }, [handleApiError]);

  useEffect(() => {
    void loadBootstrap();
  }, [loadBootstrap]);

  // Cross-tab sync when another admin tab updates snapshot or CMS
  useEffect(() => {
    return subscribeToStorageSync(
      [STORE_STORAGE_KEYS.cmsUpdatedAt],
      () => {
        void loadBootstrap();
      }
    );
  }, [loadBootstrap]);

  // Merge catalog/orders/customers/reviews/messages cleanly (no duplicates, no fake data)
  const mergedProducts = (() => {
    const deleted = new Set(deletedProductIds);
    const map = new Map<string, Product>();
    for (const p of storeProducts) {
      if (!deleted.has(p.id)) map.set(p.id, p);
    }
    for (const p of serverProducts) {
      if (!deleted.has(p.id)) map.set(p.id, p);
    }
    return Array.from(map.values());
  })();

  const mergedOrders = (() => {
    const map = new Map<string, Order>();
    for (const o of storeOrders) map.set(o.id, o);
    for (const o of serverOrders) map.set(o.id, o);
    return Array.from(map.values()).sort((a, b) => b.createdAtMs - a.createdAtMs);
  })();

  const mergedCustomers = (() => {
    const map = new Map<string, UserAccount & { accountStatus?: 'active' | 'suspended' }>();
    for (const c of storeCustomers) map.set(c.uid, c);
    for (const c of serverCustomers) map.set(c.uid, c);
    return Array.from(map.values());
  })();

  const mergedMessages = (() => {
    const map = new Map<string, ContactMessageRecord>();
    for (const m of storeMessages) map.set(m.id, m);
    for (const m of serverMessages) map.set(m.id, m);
    return Array.from(map.values()).sort((a, b) => b.createdAtMs - a.createdAtMs);
  })();

  const mergedReviews = (() => {
    const deleted = new Set(deletedReviewIds);
    const map = new Map<string, ProductReview>();
    for (const r of storeReviews) {
      if (!deleted.has(r.id)) map.set(r.id, r);
    }
    for (const r of serverReviews) {
      if (!deleted.has(r.id)) map.set(r.id, r);
    }
    return Array.from(map.values()).sort((a, b) => b.createdAtMs - a.createdAtMs);
  })();

  const handleSaveProduct = async (product: Product, isNew: boolean) => {
    try {
      const res = isNew
        ? await adminApi.createProduct(product)
        : await adminApi.updateProduct(product.id, product);
      if (isFirebaseAdmin) {
        await saveFirestoreProduct(res.product, isNew).catch(() => {});
      }
      await refreshCms(true);
      await loadBootstrap();
      showToast(isNew ? `Added "${res.product.name}".` : `Updated "${res.product.name}".`);
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    try {
      await adminApi.deleteProduct(id);
      if (isFirebaseAdmin) {
        await deleteFirestoreProduct(id).catch(() => {});
      }
      await refreshCms(true);
      await loadBootstrap();
      showToast('Product removed.');
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleBulkInventory = async (updates: { id: string; stock: number; snapshot: Product }[]) => {
    try {
      await adminApi.bulkUpdateInventory(updates);
      await refreshCms(true);
      await loadBootstrap();
      showToast(`Updated stock for ${updates.length} product(s).`);
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleSaveCategory = async (cat: Partial<CategoryRecord>, isNew: boolean) => {
    try {
      if (isNew || !cat.id) {
        await adminApi.createCategory(cat);
        showToast(`Created category "${cat.name}".`);
      } else {
        await adminApi.updateCategory(cat.id, cat);
        showToast(`Updated category "${cat.name}".`);
      }
      await refreshCms(true);
      await loadBootstrap();
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleDeleteCategory = async (id: string) => {
    try {
      await adminApi.deleteCategory(id);
      await refreshCms(true);
      await loadBootstrap();
      showToast('Category deleted.');
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleUpdateOrder = async (
    orderId: string,
    payload: {
      status: OrderStatus;
      paymentStatus: OrderPaymentStatus;
      trackingCode: string;
      shippingNotes?: string;
    },
    snapshot: Order
  ) => {
    try {
      await adminApi.updateOrder(orderId, { ...payload, snapshot });
      if (isFirebaseAdmin) {
        await updateFirestoreOrder(orderId, payload.status, payload.trackingCode).catch(() => {});
      }
      await loadBootstrap();
      showToast(`Order ${snapshot.orderNumber} updated.`);
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleSaveCustomer = async (
    uid: string,
    patch: {
      displayName: string;
      email?: string;
      phone: string;
      address: string;
      city: string;
      postalCode: string;
      role: 'admin' | 'customer';
      accountStatus?: 'active' | 'suspended';
    }
  ) => {
    try {
      await adminApi.updateCustomer(uid, patch);
      if (isFirebaseAdmin) {
        await updateFirestoreCustomer(uid, {
          displayName: patch.displayName,
          phone: patch.phone,
          address: patch.address,
          city: patch.city,
          postalCode: patch.postalCode,
          role: patch.role,
        }).catch(() => {});
      }
      await loadBootstrap();
      showToast(`Saved customer "${patch.displayName}".`);
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleSaveHomepage = async (patch: Partial<HomepageConfig>) => {
    try {
      await adminApi.saveHomepage(patch);
      await refreshCms(true);
      await loadBootstrap();
      showToast('Homepage configuration saved.');
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleSaveBanner = async (banner: Partial<BannerRecord>, isNew: boolean) => {
    try {
      if (isNew || !banner.id) {
        await adminApi.createBanner(banner);
        showToast('Banner created.');
      } else {
        await adminApi.updateBanner(banner.id, banner);
        showToast('Banner updated.');
      }
      await refreshCms(true);
      await loadBootstrap();
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleDeleteBanner = async (id: string) => {
    try {
      await adminApi.deleteBanner(id);
      await refreshCms(true);
      await loadBootstrap();
      showToast('Banner deleted.');
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleSaveOutfit = async (outfit: Partial<ShopTheLookOutfit>, isNew: boolean) => {
    try {
      if (isNew || !outfit.id) {
        await adminApi.createOutfit(outfit);
        showToast('Shop the Look outfit created.');
      } else {
        await adminApi.updateOutfit(outfit.id, outfit);
        showToast('Shop the Look outfit updated.');
      }
      await refreshCms(true);
      await loadBootstrap();
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleDeleteOutfit = async (id: string) => {
    try {
      await adminApi.deleteOutfit(id);
      await refreshCms(true);
      await loadBootstrap();
      showToast('Outfit deleted.');
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleDeleteReview = async (productId: string, reviewId: string) => {
    try {
      await adminApi.deleteReview(productId, reviewId);
      await refreshCms(true);
      await loadBootstrap();
      showToast('Review removed.');
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleDeleteMessage = async (id: string) => {
    try {
      await adminApi.deleteMessage(id);
      await loadBootstrap();
      showToast('Inquiry deleted.');
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleSaveCoupon = async (coupon: Partial<CouponRecord>, isNew: boolean) => {
    try {
      if (isNew || !coupon.id) {
        await adminApi.createCoupon(coupon);
        showToast(`Created coupon "${coupon.code}".`);
      } else {
        await adminApi.updateCoupon(coupon.id, coupon);
        showToast(`Updated coupon "${coupon.code}".`);
      }
      await refreshCms(true);
      await loadBootstrap();
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleDeleteCoupon = async (id: string) => {
    try {
      await adminApi.deleteCoupon(id);
      await refreshCms(true);
      await loadBootstrap();
      showToast('Coupon deleted.');
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleSaveContent = async (patch: Partial<SiteContentConfig>) => {
    try {
      await adminApi.saveContent(patch);
      await refreshCms(true);
      await loadBootstrap();
      showToast('Website content saved.');
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleSaveSettings = async (patch: Partial<StoreConfig>) => {
    try {
      await adminApi.saveSettings(patch);
      if (isFirebaseAdmin) {
        await saveFirestoreConfig(patch).catch(() => {});
      }
      await refreshCms(true);
      await loadBootstrap();
      showToast('Store settings saved.');
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleLogout = async () => {
    try {
      await adminApi.logout();
      if (sessionInfo.authProvider === 'clerk' && clerk.isSignedIn) {
        await clerk.signOutClerk();
      }
    } finally {
      setConfirmLogout(false);
      onLoggedOut();
    }
  };

  const currentNavLabel = SIDEBAR_ITEMS.find((i) => i.id === section)?.label || 'Dashboard';

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="p-5 border-b border-[#27272A] flex items-center justify-between gap-2">
        <div>
          <p className="font-display text-lg font-bold tracking-tight text-white">KOVA</p>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[#9E9C95]">
            Admin Console
          </p>
        </div>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close sidebar"
          className="lg:hidden w-8 h-8 rounded hover:bg-white/10 text-white flex items-center justify-center cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <nav
        aria-label="Admin sidebar navigation"
        className="flex-1 overflow-y-auto py-3 px-2.5 space-y-0.5"
      >
        {SIDEBAR_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSection(item.id);
                setMobileNavOpen(false);
              }}
              className={`w-full text-left px-3 py-2.5 rounded-md text-xs font-medium flex items-center gap-2.5 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#1B4332] text-white'
                  : 'text-[#C9C7C0] hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-2.5 border-t border-[#27272A] space-y-1">
        <button
          type="button"
          onClick={onViewStorefront}
          className="w-full text-left px-3 py-2 rounded-md text-xs text-[#C9C7C0] hover:bg-white/10 hover:text-white flex items-center gap-2.5 cursor-pointer"
        >
          <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>View Storefront</span>
        </button>
        <button
          type="button"
          onClick={() => setConfirmLogout(true)}
          className="w-full text-left px-3 py-2.5 rounded-md text-xs font-semibold text-red-300 hover:bg-red-500/15 hover:text-red-200 flex items-center gap-2.5 cursor-pointer"
        >
          <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAFAFA] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-[#141413] sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-[#141413] h-full flex flex-col">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-[#E5E4E0] px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open admin menu"
              className="lg:hidden w-9 h-9 rounded-md border border-[#E5E4E0] flex items-center justify-center cursor-pointer"
            >
              <Menu className="w-4 h-4" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#1B4332]">
                KOVA Atelier Admin
              </p>
              <h1 className="font-display text-base sm:text-lg font-semibold text-[#141413] truncate">
                {currentNavLabel}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span className="hidden sm:inline text-xs text-[#63625E] truncate max-w-[200px]">
              {sessionInfo.adminEmail}
            </span>
            <button
              type="button"
              onClick={() => setConfirmLogout(true)}
              className="h-9 px-3 rounded-md border border-[#E5E4E0] hover:border-red-600 hover:text-red-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto min-w-0">
          {loading ? (
            <div className="py-20 text-center text-sm text-[#63625E]">
              Loading admin workspace...
            </div>
          ) : (
            <>
              {section === 'overview' && (
                <AdminOverviewTab
                  products={mergedProducts}
                  orders={mergedOrders}
                  customers={mergedCustomers}
                  auditLogs={auditLogs}
                  onNavigate={(t) => setSection(t as NavSectionId)}
                />
              )}
              {section === 'products' && (
                <AdminProductsTab
                  products={mergedProducts}
                  categories={categories}
                  onSave={handleSaveProduct}
                  onDelete={handleDeleteProduct}
                  onNotify={showToast}
                />
              )}
              {section === 'categories' && (
                <AdminCategoriesTab
                  categories={categories}
                  onSave={handleSaveCategory}
                  onDelete={handleDeleteCategory}
                  onNotify={showToast}
                />
              )}
              {section === 'orders' && (
                <AdminOrdersTab orders={mergedOrders} onUpdateOrder={handleUpdateOrder} />
              )}
              {section === 'customers' && (
                <AdminCustomersTab
                  customers={mergedCustomers}
                  orders={mergedOrders}
                  onSaveCustomer={handleSaveCustomer}
                />
              )}
              {section === 'inventory' && (
                <AdminInventoryTab
                  products={mergedProducts}
                  onBulkUpdate={handleBulkInventory}
                />
              )}
              {section === 'homepage' && homepage && (
                <AdminHomepageTab
                  homepage={homepage}
                  products={mergedProducts}
                  onSave={handleSaveHomepage}
                  onNotify={showToast}
                />
              )}
              {section === 'banners' && (
                <AdminBannersTab
                  banners={banners}
                  onSave={handleSaveBanner}
                  onDelete={handleDeleteBanner}
                  onNotify={showToast}
                />
              )}
              {section === 'shop-the-look' && (
                <AdminShopTheLookTab
                  outfits={outfits}
                  products={mergedProducts}
                  onSave={handleSaveOutfit}
                  onDelete={handleDeleteOutfit}
                  onNotify={showToast}
                />
              )}
              {section === 'reviews' && (
                <AdminReviewsTab
                  reviews={mergedReviews}
                  messages={mergedMessages}
                  products={mergedProducts}
                  onDeleteReview={handleDeleteReview}
                  onDeleteMessage={handleDeleteMessage}
                />
              )}
              {section === 'coupons' && (
                <AdminCouponsTab
                  coupons={coupons}
                  config={config}
                  onSaveCoupon={handleSaveCoupon}
                  onDeleteCoupon={handleDeleteCoupon}
                  onSaveGlobalDiscount={handleSaveSettings}
                />
              )}
              {section === 'content' && siteContent && (
                <AdminContentTab
                  content={siteContent}
                  onSave={handleSaveContent}
                  onNotify={showToast}
                />
              )}
              {section === 'users' && (
                <AdminUsersTab
                  users={mergedCustomers}
                  auditLogs={auditLogs}
                  onChangeRole={(u, role) =>
                    handleSaveCustomer(u.uid, {
                      displayName: u.displayName,
                      email: u.email,
                      phone: u.phone,
                      address: u.address,
                      city: u.city,
                      postalCode: u.postalCode,
                      role,
                      accountStatus: u.accountStatus,
                    })
                  }
                />
              )}
              {section === 'settings' && (
                <AdminSettingsTab
                  config={config}
                  sessionInfo={sessionInfo}
                  onSaveSettings={handleSaveSettings}
                  onExportBackup={() => {
                    const backup = createAdminBackupPayload({
                      storeConfig: {
                        siteName: config.siteName,
                        shippingFee: config.shippingFee,
                        freeShippingThreshold: config.freeShippingThreshold,
                        whatsappNumber: config.whatsappNumber,
                        globalDiscountPercent: config.globalDiscountPercent,
                        aiAssistantEnabled: config.aiAssistantEnabled,
                        aiRecommendationMode: config.aiRecommendationMode,
                        aiWelcomeMessage: config.aiWelcomeMessage,
                      },
                      homepage: homepage as unknown as Record<string, unknown> | null,
                      siteContent: siteContent as unknown as Record<string, unknown> | null,
                      categories: categories as unknown as Record<string, unknown>[],
                      banners: banners as unknown as Record<string, unknown>[],
                      shopTheLook: outfits as unknown as Record<string, unknown>[],
                      coupons: coupons as unknown as Record<string, unknown>[],
                      products: serverProducts as unknown as Record<string, unknown>[],
                    });
                    const blob = new Blob([JSON.stringify(backup, null, 2)], {
                      type: 'application/json',
                    });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `kova-admin-backup-${new Date().toISOString().slice(0, 10)}.json`;
                    document.body.appendChild(a);
                    a.click();
                    a.remove();
                    URL.revokeObjectURL(url);
                    showToast('Admin backup JSON downloaded.');
                  }}
                  onImportBackup={async (rawJson: string) => {
                    const parsed = parseAdminBackupPayload(rawJson);
                    if (!parsed.ok) {
                      throw new Error(parsed.error);
                    }
                    const d = parsed.payload.data;
                    let restoredCount = 0;
                    if (d.storeConfig) {
                      await adminApi.saveSettings(d.storeConfig as Partial<StoreConfig>);
                      restoredCount += 1;
                    }
                    if (d.homepage) {
                      await adminApi.saveHomepage(d.homepage as Partial<HomepageConfig>);
                      restoredCount += 1;
                    }
                    if (d.siteContent) {
                      await adminApi.saveContent(d.siteContent as Partial<SiteContentConfig>);
                      restoredCount += 1;
                    }
                    for (const cat of d.categories ?? []) {
                      const id = typeof cat.id === 'string' ? cat.id : '';
                      if (id && categories.some((existing) => existing.id === id)) {
                        await adminApi.updateCategory(id, cat as Partial<CategoryRecord>);
                      } else {
                        await adminApi.createCategory(cat as Partial<CategoryRecord>);
                      }
                      restoredCount += 1;
                    }
                    for (const banner of d.banners ?? []) {
                      const id = typeof banner.id === 'string' ? banner.id : '';
                      if (id && banners.some((existing) => existing.id === id)) {
                        await adminApi.updateBanner(id, banner as Partial<BannerRecord>);
                      } else {
                        await adminApi.createBanner(banner as Partial<BannerRecord>);
                      }
                      restoredCount += 1;
                    }
                    for (const outfit of d.shopTheLook ?? []) {
                      const id = typeof outfit.id === 'string' ? outfit.id : '';
                      if (id && outfits.some((existing) => existing.id === id)) {
                        await adminApi.updateOutfit(id, outfit as Partial<ShopTheLookOutfit>);
                      } else {
                        await adminApi.createOutfit(outfit as Partial<ShopTheLookOutfit>);
                      }
                      restoredCount += 1;
                    }
                    for (const coupon of d.coupons ?? []) {
                      const id = typeof coupon.id === 'string' ? coupon.id : '';
                      if (id && coupons.some((existing) => existing.id === id)) {
                        await adminApi.updateCoupon(id, coupon as Partial<CouponRecord>);
                      } else {
                        await adminApi.createCoupon(coupon as Partial<CouponRecord>);
                      }
                      restoredCount += 1;
                    }
                    for (const prod of d.products ?? []) {
                      const p = prod as unknown as Product;
                      if (p.id && serverProducts.some((existing) => existing.id === p.id)) {
                        await adminApi.updateProduct(p.id, p);
                      } else {
                        await adminApi.createProduct(p);
                      }
                      restoredCount += 1;
                    }
                    await refreshCms(true);
                    await loadBootstrap();
                    showToast(`Restored ${restoredCount} item(s) from backup.`);
                    return restoredCount;
                  }}
                  onNotify={showToast}
                />
              )}
            </>
          )}
        </main>
      </div>

      <ConfirmDialog
        open={confirmLogout}
        title="Sign Out of Admin Console"
        description="Are you sure you want to end your current administrator session?"
        confirmLabel="Logout"
        destructive
        onCancel={() => setConfirmLogout(false)}
        onConfirm={() => void handleLogout()}
      />
    </div>
  );
}
