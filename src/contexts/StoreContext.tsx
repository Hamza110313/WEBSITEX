import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  getEffectivePrice,
  INITIAL_STORE_CONFIG,
  REMOVED_LEGACY_MEN_IDS,
  STORE_CONFIG_ID,
} from '../data/catalogConfig';
import { OperationType } from '../types/firebaseTypes';
import {
  AiAnalyticsEvent,
  AiRecommendationMode,
  CartItem,
  ContactMessageRecord,
  Order,
  OrderStatus,
  PaymentMethod,
  Product,
  ProductReview,
  PublicCmsSnapshot,
  StoreConfig,
  StoreView,
  UserAccount,
} from '../types/store';
import {
  isArrayOfRecords,
  isStringArray,
  LEGACY_STORE_STORAGE_KEYS,
  safeGetItem,
  safeSetItem,
  STORE_STORAGE_KEYS,
  subscribeToStorageSync,
} from '../lib/storage';
import { useAuth } from './AuthContext';

const LOCAL_CART_KEY = STORE_STORAGE_KEYS.cart;
const LOCAL_WISHLIST_KEY = STORE_STORAGE_KEYS.wishlist;
const LOCAL_ORDERS_KEY = STORE_STORAGE_KEYS.orders;
const LOCAL_AI_EVENTS_KEY = STORE_STORAGE_KEYS.aiEvents;

const VALID_AI_MODES: AiRecommendationMode[] = [
  'balanced',
  'budget-first',
  'trending-first',
  'new-arrivals',
];

let catalogSeedPromise: Promise<typeof import('../data/catalog')> | null = null;
function loadCatalogSeed() {
  if (!catalogSeedPromise) {
    catalogSeedPromise = import('../data/catalog');
  }
  return catalogSeedPromise;
}

function normalizeGalleryUrls(
  rawGallery: unknown,
  imageUrl: string,
  hoverImageUrl: string,
  seedById: Map<string, Product>,
  fallbackId?: string
): string[] {
  if (Array.isArray(rawGallery)) {
    const cleaned = rawGallery
      .map((u) => String(u || '').trim().slice(0, 150000))
      .filter(Boolean)
      .slice(0, 6);
    if (cleaned.length >= 2) return cleaned;
    if (cleaned.length === 1) {
      return [cleaned[0], hoverImageUrl || cleaned[0], cleaned[0]];
    }
  }
  const seedMatch = fallbackId ? seedById.get(fallbackId) : undefined;
  if (seedMatch && seedMatch.galleryUrls.length > 0) {
    return seedMatch.galleryUrls;
  }
  const primary = imageUrl || '/src/assets/images/men_heavy_tee_1794914189727.jpg';
  const secondary = hoverImageUrl || primary;
  return [primary, secondary, primary];
}

function buildConfigFromDoc(d: Record<string, unknown>): StoreConfig {
  const isUsdSeed = Number(d.freeShippingThreshold ?? 0) < 1000;
  const mode = VALID_AI_MODES.includes(d.aiRecommendationMode as AiRecommendationMode)
    ? (d.aiRecommendationMode as AiRecommendationMode)
    : INITIAL_STORE_CONFIG.aiRecommendationMode;
  return {
    id: STORE_CONFIG_ID,
    siteName: String(d.siteName || INITIAL_STORE_CONFIG.siteName),
    announcementText: isUsdSeed
      ? INITIAL_STORE_CONFIG.announcementText
      : String(d.announcementText ?? INITIAL_STORE_CONFIG.announcementText),
    featuredSeasonTitle: String(
      d.featuredSeasonTitle || INITIAL_STORE_CONFIG.featuredSeasonTitle
    ),
    globalDiscountPercent: isUsdSeed
      ? INITIAL_STORE_CONFIG.globalDiscountPercent
      : Number(d.globalDiscountPercent ?? INITIAL_STORE_CONFIG.globalDiscountPercent),
    promoCode: String(d.promoCode ?? INITIAL_STORE_CONFIG.promoCode),
    promoCodePercent: Number(d.promoCodePercent ?? INITIAL_STORE_CONFIG.promoCodePercent),
    freeShippingThreshold: isUsdSeed
      ? INITIAL_STORE_CONFIG.freeShippingThreshold
      : Number(d.freeShippingThreshold ?? INITIAL_STORE_CONFIG.freeShippingThreshold),
    shippingFee: isUsdSeed
      ? INITIAL_STORE_CONFIG.shippingFee
      : Number(d.shippingFee ?? INITIAL_STORE_CONFIG.shippingFee),
    whatsappNumber: String(d.whatsappNumber || INITIAL_STORE_CONFIG.whatsappNumber),
    aiAssistantEnabled: d.aiAssistantEnabled !== false,
    aiRecommendationMode: mode,
    aiWelcomeMessage: isUsdSeed
      ? INITIAL_STORE_CONFIG.aiWelcomeMessage
      : String(d.aiWelcomeMessage || INITIAL_STORE_CONFIG.aiWelcomeMessage),
  };
}

function configsEqual(a: StoreConfig, b: StoreConfig): boolean {
  return (
    a.siteName === b.siteName &&
    a.announcementText === b.announcementText &&
    a.featuredSeasonTitle === b.featuredSeasonTitle &&
    a.globalDiscountPercent === b.globalDiscountPercent &&
    a.promoCode === b.promoCode &&
    a.promoCodePercent === b.promoCodePercent &&
    a.freeShippingThreshold === b.freeShippingThreshold &&
    a.shippingFee === b.shippingFee &&
    a.whatsappNumber === b.whatsappNumber &&
    a.aiAssistantEnabled === b.aiAssistantEnabled &&
    a.aiRecommendationMode === b.aiRecommendationMode &&
    a.aiWelcomeMessage === b.aiWelcomeMessage
  );
}

function buildProductsFromDocs(
  docs: { id: string; data: () => Record<string, unknown> }[],
  seedProducts: Product[],
  toMillisFn?: (val: unknown) => number
): Product[] {
  const seedById = new Map(seedProducts.map((p) => [p.id, p]));
  const rows: Product[] = docs.map((docSnap) => {
    const d = docSnap.data();
    const id = String(d.id || docSnap.id);
    const seedMatch = seedById.get(id);
    const rawPrice = Number(d.price || 0);
    const rawDiscount = Number(d.discountPercent || 0);
    const isUnmigratedUsd = rawPrice > 0 && rawPrice < 1000;
    const resolvedPrice = isUnmigratedUsd
      ? seedMatch
        ? seedMatch.price
        : Math.min(100000, Math.max(400, Math.round((rawPrice * 100) / 400) * 400))
      : rawPrice;
    const resolvedDiscount = isUnmigratedUsd ? Math.max(25, rawDiscount) : rawDiscount;
    const imageUrl = String(d.imageUrl || '');
    const rawHover = String(d.hoverImageUrl || imageUrl || '');
    const useSeedLookbook =
      Boolean(seedMatch) &&
      rawHover === imageUrl &&
      seedMatch!.hoverImageUrl !== seedMatch!.imageUrl;
    const hoverImageUrl = useSeedLookbook ? seedMatch!.hoverImageUrl : rawHover;
    const galleryUrls = useSeedLookbook
      ? seedMatch!.galleryUrls
      : normalizeGalleryUrls(d.galleryUrls, imageUrl, hoverImageUrl, seedById, id);
    return {
      id,
      sku: String(d.sku || ''),
      name: String(d.name || ''),
      department:
        d.department === 'Women' || d.department === 'Kids' || d.department === 'Beauty'
          ? d.department
          : 'Men',
      category: String(d.category || 'Apparel'),
      price: resolvedPrice,
      discountPercent: resolvedDiscount,
      stock: Number(d.stock || 0),
      sizes: Array.isArray(d.sizes) ? d.sizes.map(String) : ['M'],
      colors: Array.isArray(d.colors) ? d.colors.map(String) : ['Black'],
      description: String(d.description || ''),
      fabric: String(d.fabric || ''),
      imageUrl: galleryUrls[0] || imageUrl,
      hoverImageUrl: galleryUrls[1] || hoverImageUrl,
      galleryUrls,
      isNewArrival: Boolean(d.isNewArrival),
      isTrending: Boolean(d.isTrending),
      isBestSeller: Boolean(d.isBestSeller),
      status: d.status === 'archived' ? 'archived' : 'active',
      updatedAtMs: toMillisFn ? toMillisFn(d.updatedAt) : seedMatch?.updatedAtMs ?? Date.now(),
    };
  });
  const filteredRows = rows.filter((r) => !REMOVED_LEGACY_MEN_IDS.has(r.id));
  const existingIds = new Set(filteredRows.map((r) => r.id));
  const missingSeeds = seedProducts.filter((p) => !existingIds.has(p.id));
  return [...filteredRows, ...missingSeeds];
}

function productsMatchCatalog(a: Product[], b: Product[]): boolean {
  if (a.length !== b.length) return false;
  const bMap = new Map(b.map((p) => [p.id, p]));
  for (const item of a) {
    const other = bMap.get(item.id);
    if (!other) return false;
    if (
      item.name !== other.name ||
      item.price !== other.price ||
      item.discountPercent !== other.discountPercent ||
      item.stock !== other.stock ||
      item.status !== other.status ||
      item.imageUrl !== other.imageUrl ||
      item.category !== other.category ||
      item.department !== other.department ||
      item.sizes.length !== other.sizes.length ||
      item.colors.length !== other.colors.length
    ) {
      return false;
    }
  }
  return true;
}

interface StoreContextValue {
  config: StoreConfig;
  cms: PublicCmsSnapshot | null;
  refreshCms: (broadcast?: boolean) => Promise<void>;
  products: Product[];
  activeProducts: Product[];
  orders: Order[];
  reviews: ProductReview[];
  contactMessages: ContactMessageRecord[];
  customers: UserAccount[];
  aiEvents: AiAnalyticsEvent[];
  cart: CartItem[];
  wishlistIds: string[];
  compareIds: string[];
  activeView: StoreView;
  setActiveView: (view: StoreView) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  addToCart: (product: Product, size: string, color: string, quantity?: number) => void;
  updateCartQuantity: (key: string, delta: number) => void;
  removeFromCart: (key: string) => void;
  clearCart: () => void;
  toggleWishlist: (productId: string, productName?: string) => void;
  toggleCompare: (productId: string, productName?: string) => void;
  clearCompare: () => void;
  loadProductReviews: (productId: string) => Promise<void>;
  submitProductReview: (productId: string, rating: number, comment: string) => Promise<void>;
  placeOrder: (payload: {
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    address: string;
    city: string;
    postalCode: string;
    paymentMethod: PaymentMethod;
    promoCodeApplied: string;
  }) => Promise<Order>;
  updateOrderStatus: (orderId: string, status: OrderStatus, trackingCode: string) => Promise<void>;
  updateCustomerAccount: (
    uid: string,
    patch: {
      displayName: string;
      phone: string;
      address: string;
      city: string;
      postalCode: string;
      role: 'admin' | 'customer';
    }
  ) => Promise<void>;
  saveStoreConfig: (patch: Partial<StoreConfig>) => Promise<void>;
  saveProduct: (product: Product, isNew?: boolean) => Promise<void>;
  deleteProduct: (productId: string) => Promise<void>;
  submitContactMessage: (payload: {
    name: string;
    email: string;
    subject: string;
    message: string;
  }) => Promise<void>;
  subscribeNewsletter: (email: string) => Promise<void>;
  logAiEvent: (
    eventType: 'search' | 'product_click' | 'add_to_cart',
    queryText: string,
    product?: Product,
    amountUsd?: number
  ) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function sanitizeId(raw: string, prefix = 'item'): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9_\-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 56);
  return cleaned.length >= 2 ? cleaned : `${prefix}-${Date.now().toString(36)}`;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const { user, authReady, account, isAdmin, syncWishlistToAccount } = useAuth();

  const [config, setConfig] = useState<StoreConfig>(INITIAL_STORE_CONFIG);
  const [cms, setCms] = useState<PublicCmsSnapshot | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [contactMessages, setContactMessages] = useState<ContactMessageRecord[]>([]);
  const [customers, setCustomers] = useState<UserAccount[]>([]);
  const [aiEvents, setAiEvents] = useState<AiAnalyticsEvent[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [compareIds, setCompareIds] = useState<string[]>([]);

  const [activeView, setActiveView] = useState<StoreView>('home');
  const [searchQuery, setSearchQuery] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isStorageHydrated, setIsStorageHydrated] = useState(false);
  const toastTimerRef = useRef<number | null>(null);
  const seededOnceRef = useRef(false);
  const skipPersistRef = useRef<Set<string>>(new Set());

  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    setToastMessage(msg);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 3200);
  }, []);

  // Hydrate persisted client state strictly after mount (SSR-safe, no hydration mismatches)
  useEffect(() => {
    const savedOrders = safeGetItem<Order[]>(LOCAL_ORDERS_KEY, [], {
      legacyKey: LEGACY_STORE_STORAGE_KEYS.orders,
      validate: (v): v is Order[] => isArrayOfRecords(v),
    });
    const savedAiEvents = safeGetItem<AiAnalyticsEvent[]>(LOCAL_AI_EVENTS_KEY, [], {
      legacyKey: LEGACY_STORE_STORAGE_KEYS.aiEvents,
      validate: (v): v is AiAnalyticsEvent[] => isArrayOfRecords(v),
    });
    const savedCart = safeGetItem<CartItem[]>(LOCAL_CART_KEY, [], {
      legacyKey: LEGACY_STORE_STORAGE_KEYS.cart,
      validate: (v): v is CartItem[] => isArrayOfRecords(v),
    });
    const savedWishlist = safeGetItem<string[]>(LOCAL_WISHLIST_KEY, [], {
      legacyKey: LEGACY_STORE_STORAGE_KEYS.wishlist,
      validate: isStringArray,
    });

    if (savedOrders.length > 0) setOrders((prev) => (prev.length > 0 ? prev : savedOrders));
    if (savedAiEvents.length > 0) setAiEvents(savedAiEvents);
    if (savedCart.length > 0) setCart(savedCart);
    if (savedWishlist.length > 0) setWishlistIds(savedWishlist);
    setIsStorageHydrated(true);

    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isStorageHydrated) return;
    if (skipPersistRef.current.has(LOCAL_CART_KEY)) {
      skipPersistRef.current.delete(LOCAL_CART_KEY);
      return;
    }
    safeSetItem(LOCAL_CART_KEY, cart);
  }, [cart, isStorageHydrated]);

  useEffect(() => {
    if (!isStorageHydrated) return;
    if (skipPersistRef.current.has(LOCAL_WISHLIST_KEY)) {
      skipPersistRef.current.delete(LOCAL_WISHLIST_KEY);
      return;
    }
    safeSetItem(LOCAL_WISHLIST_KEY, wishlistIds);
  }, [wishlistIds, isStorageHydrated]);

  useEffect(() => {
    if (!isStorageHydrated) return;
    if (skipPersistRef.current.has(LOCAL_ORDERS_KEY)) {
      skipPersistRef.current.delete(LOCAL_ORDERS_KEY);
      return;
    }
    safeSetItem(LOCAL_ORDERS_KEY, orders.slice(0, 30));
  }, [orders, isStorageHydrated]);

  useEffect(() => {
    if (!isStorageHydrated) return;
    if (skipPersistRef.current.has(LOCAL_AI_EVENTS_KEY)) {
      skipPersistRef.current.delete(LOCAL_AI_EVENTS_KEY);
      return;
    }
    safeSetItem(LOCAL_AI_EVENTS_KEY, aiEvents.slice(0, 120));
  }, [aiEvents, isStorageHydrated]);

  useEffect(() => {
    if (account?.wishlistIds && account.wishlistIds.length > 0) {
      setWishlistIds((prev) => Array.from(new Set([...prev, ...account.wishlistIds])).slice(0, 50));
    }
  }, [account]);

  useEffect(() => {
    let cancelled = false;
    let started = false;
    let fallbackTimer: number | null = null;
    const events = ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const;

    const hydrateSeedCatalog = () => {
      if (cancelled || started) return;
      started = true;
      cleanup();
      void loadCatalogSeed().then((mod) => {
        if (cancelled) return;
        setProducts((prev) => (prev.length > 0 ? prev : mod.INITIAL_PRODUCTS));
        setReviews((prev) => (prev.length > 0 ? prev : mod.INITIAL_REVIEWS));
        setOrders((prev) => (prev.length > 0 ? prev : mod.INITIAL_DEMO_ORDERS));
      });
    };

    const cleanup = () => {
      if (fallbackTimer !== null) {
        window.clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
      for (const ev of events) {
        window.removeEventListener(ev, hydrateSeedCatalog);
      }
    };

    if (
      activeView !== 'home' ||
      Boolean(searchQuery) ||
      Boolean(user?.emailVerified) ||
      cart.length > 0 ||
      wishlistIds.length > 0
    ) {
      hydrateSeedCatalog();
    } else {
      for (const ev of events) {
        window.addEventListener(ev, hydrateSeedCatalog, { once: true, passive: true });
      }
      fallbackTimer = window.setTimeout(hydrateSeedCatalog, 4500);
    }

    return () => {
      cancelled = true;
      cleanup();
    };
  }, [activeView, searchQuery, user?.emailVerified, cart.length, wishlistIds.length]);

  // Bootstrap storeConfig + INITIAL_PRODUCTS once admin signs in
  useEffect(() => {
    if (!authReady || !user || !isAdmin || seededOnceRef.current) return;
    seededOnceRef.current = true;

    const bootstrapCatalog = async () => {
      try {
        const [
          { collection, doc, getDoc, getDocs, query, serverTimestamp, where, writeBatch },
          { getFullFirestore },
        ] = await Promise.all([import('firebase/firestore'), import('../firebase')]);
        const db = await getFullFirestore();

        const cfgRef = doc(db, 'storeConfig', STORE_CONFIG_ID);
        const [cfgSnap, existingProdsSnap] = await Promise.all([
          getDoc(cfgRef),
          getDocs(query(collection(db, 'products'), where('status', 'in', ['active', 'archived']))),
        ]);

        const batch = writeBatch(db);
        let hasWrites = false;

        if (!cfgSnap.exists()) {
          batch.set(cfgRef, {
            ...INITIAL_STORE_CONFIG,
            updatedByUid: user.uid,
            updatedAt: serverTimestamp(),
          });
          hasWrites = true;
        } else {
          const d = cfgSnap.data();
          const isUsdSeed = Number(d.freeShippingThreshold ?? 0) < 1000;
          if (d.aiAssistantEnabled === undefined || isUsdSeed) {
            batch.update(cfgRef, {
              siteName: String(d.siteName || INITIAL_STORE_CONFIG.siteName).slice(0, 60),
              announcementText: isUsdSeed
                ? INITIAL_STORE_CONFIG.announcementText
                : String(d.announcementText ?? INITIAL_STORE_CONFIG.announcementText).slice(
                    0,
                    180
                  ),
              featuredSeasonTitle: String(
                d.featuredSeasonTitle || INITIAL_STORE_CONFIG.featuredSeasonTitle
              ).slice(0, 120),
              globalDiscountPercent: isUsdSeed
                ? INITIAL_STORE_CONFIG.globalDiscountPercent
                : Number(d.globalDiscountPercent ?? INITIAL_STORE_CONFIG.globalDiscountPercent),
              promoCode: String(d.promoCode ?? INITIAL_STORE_CONFIG.promoCode).slice(0, 24),
              promoCodePercent: Number(
                d.promoCodePercent ?? INITIAL_STORE_CONFIG.promoCodePercent
              ),
              freeShippingThreshold: isUsdSeed
                ? INITIAL_STORE_CONFIG.freeShippingThreshold
                : Number(
                    d.freeShippingThreshold ?? INITIAL_STORE_CONFIG.freeShippingThreshold
                  ),
              shippingFee: isUsdSeed
                ? INITIAL_STORE_CONFIG.shippingFee
                : Number(d.shippingFee ?? INITIAL_STORE_CONFIG.shippingFee),
              whatsappNumber: String(
                d.whatsappNumber || INITIAL_STORE_CONFIG.whatsappNumber
              ).slice(0, 24),
              aiAssistantEnabled:
                typeof d.aiAssistantEnabled === 'boolean'
                  ? d.aiAssistantEnabled
                  : INITIAL_STORE_CONFIG.aiAssistantEnabled,
              aiRecommendationMode: VALID_AI_MODES.includes(
                d.aiRecommendationMode as AiRecommendationMode
              )
                ? (d.aiRecommendationMode as AiRecommendationMode)
                : INITIAL_STORE_CONFIG.aiRecommendationMode,
              aiWelcomeMessage: isUsdSeed
                ? INITIAL_STORE_CONFIG.aiWelcomeMessage
                : String(d.aiWelcomeMessage || INITIAL_STORE_CONFIG.aiWelcomeMessage).slice(
                    0,
                    240
                  ),
              updatedByUid: user.uid,
              updatedAt: serverTimestamp(),
            });
            hasWrites = true;
          }
        }

        const existingMap = new Map(existingProdsSnap.docs.map((d) => [d.id, d.data()]));
        const { INITIAL_PRODUCTS } = await loadCatalogSeed();
        const seedIds = new Set(INITIAL_PRODUCTS.map((p) => p.id));

        for (const prod of INITIAL_PRODUCTS) {
          const existing = existingMap.get(prod.id);
          if (!existing) {
            batch.set(doc(db, 'products', prod.id), {
              id: prod.id,
              sku: prod.sku,
              name: prod.name,
              department: prod.department,
              category: prod.category,
              price: prod.price,
              discountPercent: prod.discountPercent,
              stock: prod.stock,
              sizes: prod.sizes,
              colors: prod.colors,
              description: prod.description,
              fabric: prod.fabric,
              imageUrl: prod.imageUrl,
              hoverImageUrl: prod.hoverImageUrl,
              galleryUrls: prod.galleryUrls,
              isNewArrival: prod.isNewArrival,
              isTrending: prod.isTrending,
              isBestSeller: prod.isBestSeller,
              status: prod.status,
              updatedByUid: user.uid,
              updatedAt: serverTimestamp(),
            });
            hasWrites = true;
          } else {
            const needsGallery =
              !Array.isArray(existing.galleryUrls) ||
              existing.galleryUrls.length < 2 ||
              (existing.hoverImageUrl === existing.imageUrl &&
                prod.hoverImageUrl !== prod.imageUrl);
            const isUsdPrice = Number(existing.price ?? 0) < 1000;
            const needsDiscount = Number(existing.discountPercent ?? 0) < 25;
            if (needsGallery || isUsdPrice || needsDiscount) {
              const patch: Record<string, unknown> = {
                updatedByUid: user.uid,
                updatedAt: serverTimestamp(),
              };
              if (needsGallery) {
                patch.galleryUrls = prod.galleryUrls;
                patch.hoverImageUrl = prod.hoverImageUrl;
              }
              if (isUsdPrice) patch.price = prod.price;
              if (isUsdPrice || needsDiscount) patch.discountPercent = 25;
              batch.update(doc(db, 'products', prod.id), patch);
              hasWrites = true;
            }
          }
        }

        for (const [docId, existing] of existingMap.entries()) {
          if (REMOVED_LEGACY_MEN_IDS.has(docId)) {
            batch.delete(doc(db, 'products', docId));
            hasWrites = true;
            continue;
          }
          if (seedIds.has(docId)) continue;
          const existingPrice = Number(existing.price ?? 0);
          const existingDiscount = Number(existing.discountPercent ?? 0);
          if (existingPrice < 1000 || existingDiscount < 25) {
            const convertedPrice =
              existingPrice < 1000
                ? Math.min(100000, Math.max(400, Math.round((existingPrice * 100) / 400) * 400))
                : existingPrice;
            batch.update(doc(db, 'products', docId), {
              price: convertedPrice,
              discountPercent: Math.max(25, existingDiscount),
              updatedByUid: user.uid,
              updatedAt: serverTimestamp(),
            });
            hasWrites = true;
          }
        }

        if (hasWrites) {
          await batch.commit();
        }
      } catch (error) {
        const { handleFirestoreError } = await import('../firebase');
        handleFirestoreError(error, OperationType.WRITE, `storeConfig/${STORE_CONFIG_ID}`);
      }
    };

    void bootstrapCatalog();
  }, [authReady, user, isAdmin]);

  // Public catalog sync:
  // - For anonymous guests, sync once via lightweight firebase/firestore/lite REST (avoids 400KB+ WebChannel SDK on first load)
  // - For verified signed-in users, upgrade seamlessly to real-time onSnapshot listeners
  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;
    let unsubCfg: (() => void) | undefined;
    let unsubProds: (() => void) | undefined;

    if (!user?.emailVerified) {
      const syncLite = async () => {
        try {
          const [{ collection, doc, getDoc, getDocs, query, where }, { getFirestoreLite }] =
            await Promise.all([import('firebase/firestore/lite'), import('../firebaseApp')]);
          const db = await getFirestoreLite();
          if (cancelled) return;
          const [cfgSnap, prodsSnap] = await Promise.all([
            getDoc(doc(db, 'storeConfig', STORE_CONFIG_ID)),
            getDocs(
              query(collection(db, 'products'), where('status', 'in', ['active', 'archived']))
            ),
          ]);
          if (cancelled) return;
          if (cfgSnap.exists()) {
            const nextCfg = buildConfigFromDoc(cfgSnap.data() as Record<string, unknown>);
            setConfig((prev) => (configsEqual(prev, nextCfg) ? prev : nextCfg));
          }
          if (!prodsSnap.empty) {
            const { INITIAL_PRODUCTS } = await loadCatalogSeed();
            if (cancelled) return;
            const nextProducts = buildProductsFromDocs(
              prodsSnap.docs.map((d) => ({ id: d.id, data: () => d.data() as Record<string, unknown> })),
              INITIAL_PRODUCTS
            );
            setProducts((prev) => (productsMatchCatalog(prev, nextProducts) ? prev : nextProducts));
          }
        } catch {
          // Guest fallback continues seamlessly with bundled INITIAL_PRODUCTS & INITIAL_STORE_CONFIG
        }
      };

      let syncStarted = false;
      let fallbackTimer: number | null = null;
      const events = ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const;

      const triggerGuestSync = () => {
        if (cancelled || syncStarted) return;
        syncStarted = true;
        cleanupListeners();
        void syncLite();
      };

      const cleanupListeners = () => {
        if (fallbackTimer !== null) {
          window.clearTimeout(fallbackTimer);
          fallbackTimer = null;
        }
        for (const ev of events) {
          window.removeEventListener(ev, triggerGuestSync);
        }
      };

      const armGuestSync = () => {
        if (cancelled || syncStarted) return;
        for (const ev of events) {
          window.addEventListener(ev, triggerGuestSync, { once: true, passive: true });
        }
        fallbackTimer = window.setTimeout(triggerGuestSync, 8000);
      };

      if (document.readyState === 'complete') {
        armGuestSync();
      } else {
        window.addEventListener('load', armGuestSync, { once: true });
      }

      return () => {
        cancelled = true;
        window.removeEventListener('load', armGuestSync);
        cleanupListeners();
      };
    }

    const startRealtime = async () => {
      try {
        const [
          { collection, doc, onSnapshot, query, Timestamp, where },
          { getFullFirestore, handleFirestoreError },
        ] = await Promise.all([import('firebase/firestore'), import('../firebase')]);
        const db = await getFullFirestore();
        if (cancelled) return;

        unsubCfg = onSnapshot(
          doc(db, 'storeConfig', STORE_CONFIG_ID),
          (snap) => {
            if (!snap.exists()) return;
            const nextCfg = buildConfigFromDoc(snap.data() as Record<string, unknown>);
            setConfig((prev) => (configsEqual(prev, nextCfg) ? prev : nextCfg));
          },
          (error) => {
            handleFirestoreError(error, OperationType.GET, `storeConfig/${STORE_CONFIG_ID}`);
          }
        );

        const [{ INITIAL_PRODUCTS }] = await Promise.all([loadCatalogSeed()]);
        if (cancelled) return;

        const productsQ = query(
          collection(db, 'products'),
          where('status', 'in', ['active', 'archived'])
        );
        unsubProds = onSnapshot(
          productsQ,
          (snap) => {
            if (snap.empty) return;
            const nextProducts = buildProductsFromDocs(
              snap.docs.map((d) => ({ id: d.id, data: () => d.data() as Record<string, unknown> })),
              INITIAL_PRODUCTS,
              (val) => (val instanceof Timestamp ? val.toMillis() : Date.now())
            );
            setProducts((prev) => (productsMatchCatalog(prev, nextProducts) ? prev : nextProducts));
          },
          (error) => {
            handleFirestoreError(error, OperationType.LIST, 'products');
          }
        );
      } catch (error) {
        const { handleFirestoreError } = await import('../firebase');
        handleFirestoreError(error, OperationType.GET, 'products');
      }
    };

    void startRealtime();
    return () => {
      cancelled = true;
      unsubCfg?.();
      unsubProds?.();
    };
  }, [authReady, user]);

  // Auth-gated listeners (orders, contactMessages, aiEvents, users)
  useEffect(() => {
    if (!authReady || !user?.emailVerified) return;

    let cancelled = false;
    const unsubs: (() => void)[] = [];

    const setupAuthListeners = async () => {
      const [
        { collection, onSnapshot, query, Timestamp, where },
        { getFullFirestore, handleFirestoreError },
      ] = await Promise.all([import('firebase/firestore'), import('../firebase')]);
      const db = await getFullFirestore();
      if (cancelled) return;

      const ordersQ = isAdmin
        ? query(collection(db, 'orders'), where('total', '>=', 0))
        : query(collection(db, 'orders'), where('customerUid', '==', user.uid));

      unsubs.push(
        onSnapshot(
          ordersQ,
          (snap) => {
            if (snap.empty) return;
            const fsOrders: Order[] = snap.docs.map((docSnap) => {
              const d = docSnap.data();
              return {
                id: String(d.id || docSnap.id),
                orderNumber: String(d.orderNumber || ''),
                customerUid: String(d.customerUid || ''),
                customerName: String(d.customerName || ''),
                customerEmail: String(d.customerEmail || ''),
                customerPhone: String(d.customerPhone || ''),
                address: String(d.address || ''),
                city: String(d.city || ''),
                postalCode: String(d.postalCode || ''),
                paymentMethod: (d.paymentMethod as PaymentMethod) || 'Card',
                items: Array.isArray(d.items) ? d.items : [],
                subtotal: Number(d.subtotal || 0),
                discountTotal: Number(d.discountTotal || 0),
                shippingFee: Number(d.shippingFee || 0),
                total: Number(d.total || 0),
                status: (d.status as OrderStatus) || 'confirmed',
                trackingCode: String(d.trackingCode || ''),
                createdAtMs: d.createdAt instanceof Timestamp ? d.createdAt.toMillis() : Date.now(),
              };
            });
            setOrders((prev) => {
              const merged = new Map<string, Order>();
              for (const o of prev) merged.set(o.orderNumber, o);
              for (const o of fsOrders) merged.set(o.orderNumber, o);
              return Array.from(merged.values()).sort((a, b) => b.createdAtMs - a.createdAtMs);
            });
          },
          (error) => {
            handleFirestoreError(error, OperationType.LIST, 'orders');
          }
        )
      );

      if (isAdmin) {
        const msgQ = query(collection(db, 'contactMessages'), where('createdAt', '!=', null));
        unsubs.push(
          onSnapshot(
            msgQ,
            (snap) => {
              const rows: ContactMessageRecord[] = snap.docs.map((docSnap) => {
                const d = docSnap.data();
                return {
                  id: String(d.id || docSnap.id),
                  senderUid: String(d.senderUid || ''),
                  name: String(d.name || ''),
                  email: String(d.email || ''),
                  subject: String(d.subject || ''),
                  message: String(d.message || ''),
                  createdAtMs:
                    d.createdAt instanceof Timestamp ? d.createdAt.toMillis() : Date.now(),
                };
              });
              rows.sort((a, b) => b.createdAtMs - a.createdAtMs);
              setContactMessages(rows);
            },
            (error) => {
              handleFirestoreError(error, OperationType.LIST, 'contactMessages');
            }
          )
        );

        const aiQ = query(collection(db, 'aiEvents'), where('createdAt', '!=', null));
        unsubs.push(
          onSnapshot(
            aiQ,
            (snap) => {
              if (snap.empty) return;
              const fsEvents: AiAnalyticsEvent[] = snap.docs.map((docSnap) => {
                const d = docSnap.data();
                const eventType =
                  d.eventType === 'product_click' || d.eventType === 'add_to_cart'
                    ? d.eventType
                    : 'search';
                return {
                  id: String(d.id || docSnap.id),
                  actorUid: String(d.actorUid || ''),
                  eventType,
                  queryText: String(d.queryText || ''),
                  productId: String(d.productId || ''),
                  productName: String(d.productName || ''),
                  amountUsd: Number(d.amountUsd || 0),
                  createdAtMs:
                    d.createdAt instanceof Timestamp ? d.createdAt.toMillis() : Date.now(),
                };
              });
              setAiEvents((prev) => {
                const map = new Map(prev.map((e) => [e.id, e]));
                for (const e of fsEvents) map.set(e.id, e);
                return Array.from(map.values()).sort((a, b) => b.createdAtMs - a.createdAtMs);
              });
            },
            (error) => {
              handleFirestoreError(error, OperationType.LIST, 'aiEvents');
            }
          )
        );

        const usersQ = query(
          collection(db, 'users'),
          where('role', 'in', ['admin', 'customer'])
        );
        unsubs.push(
          onSnapshot(
            usersQ,
            (snap) => {
              const rows: UserAccount[] = snap.docs.map((docSnap) => {
                const d = docSnap.data();
                return {
                  uid: String(d.uid || docSnap.id),
                  displayName: String(d.displayName || 'Customer'),
                  email: String(d.email || ''),
                  phone: String(d.phone || ''),
                  address: String(d.address || ''),
                  city: String(d.city || ''),
                  postalCode: String(d.postalCode || ''),
                  role: d.role === 'admin' ? 'admin' : 'customer',
                  wishlistIds: Array.isArray(d.wishlistIds)
                    ? d.wishlistIds.map(String).slice(0, 50)
                    : [],
                };
              });
              setCustomers(rows);
            },
            (error) => {
              handleFirestoreError(error, OperationType.LIST, 'users');
            }
          )
        );
      }
    };

    void setupAuthListeners();
    return () => {
      cancelled = true;
      unsubs.forEach((u) => u());
    };
  }, [authReady, user, isAdmin]);

  const refreshCms = useCallback(async (broadcast = false) => {
    try {
      const res = await fetch('/api/store/public', { cache: 'no-store' });
      if (!res.ok) return;
      const snap = (await res.json()) as PublicCmsSnapshot;
      setCms(snap);
      if (snap.configOverrides && Object.keys(snap.configOverrides).length > 0) {
        setConfig((prev) => ({
          ...prev,
          ...snap.configOverrides,
          id: STORE_CONFIG_ID,
        }));
      }
      if (
        (Array.isArray(snap.productOverrides) && snap.productOverrides.length > 0) ||
        (Array.isArray(snap.deletedProductIds) && snap.deletedProductIds.length > 0)
      ) {
        const deletedSet = new Set(snap.deletedProductIds || []);
        setProducts((prev) => {
          const map = new Map<string, Product>();
          for (const p of prev) {
            if (!deletedSet.has(p.id)) map.set(p.id, p);
          }
          for (const p of snap.productOverrides || []) {
            if (!deletedSet.has(p.id)) map.set(p.id, p);
          }
          return Array.from(map.values());
        });
      }
      if (broadcast) {
        safeSetItem(STORE_STORAGE_KEYS.cmsUpdatedAt, Date.now());
      }
    } catch {
      // Public CMS snapshot is progressive enhancement; storefront keeps bundled defaults on transient errors
    }
  }, []);

  // Cross-tab & in-tab storage sync so storefront and admin updates reflect immediately
  useEffect(() => {
    return subscribeToStorageSync(
      [
        LOCAL_CART_KEY,
        LOCAL_WISHLIST_KEY,
        LOCAL_ORDERS_KEY,
        LOCAL_AI_EVENTS_KEY,
        STORE_STORAGE_KEYS.cmsUpdatedAt,
      ],
      (key) => {
        if (key === STORE_STORAGE_KEYS.cmsUpdatedAt) {
          void refreshCms(false);
          return;
        }
        if (key === LOCAL_CART_KEY) {
          skipPersistRef.current.add(LOCAL_CART_KEY);
          setCart(
            safeGetItem<CartItem[]>(LOCAL_CART_KEY, [], {
              validate: (v): v is CartItem[] => isArrayOfRecords(v),
            })
          );
        } else if (key === LOCAL_WISHLIST_KEY) {
          skipPersistRef.current.add(LOCAL_WISHLIST_KEY);
          setWishlistIds(
            safeGetItem<string[]>(LOCAL_WISHLIST_KEY, [], { validate: isStringArray })
          );
        } else if (key === LOCAL_ORDERS_KEY) {
          skipPersistRef.current.add(LOCAL_ORDERS_KEY);
          setOrders(
            safeGetItem<Order[]>(LOCAL_ORDERS_KEY, [], {
              validate: (v): v is Order[] => isArrayOfRecords(v),
            })
          );
        } else if (key === LOCAL_AI_EVENTS_KEY) {
          skipPersistRef.current.add(LOCAL_AI_EVENTS_KEY);
          setAiEvents(
            safeGetItem<AiAnalyticsEvent[]>(LOCAL_AI_EVENTS_KEY, [], {
              validate: (v): v is AiAnalyticsEvent[] => isArrayOfRecords(v),
            })
          );
        }
      }
    );
  }, [refreshCms]);

  // Load managed storefront overrides after initial load (non-blocking)
  useEffect(() => {
    let timer: number | null = null;
    const run = () => {
      void refreshCms();
    };
    if (document.readyState === 'complete') {
      timer = window.setTimeout(run, 150);
    } else {
      window.addEventListener('load', run, { once: true });
    }
    return () => {
      if (timer !== null) window.clearTimeout(timer);
      window.removeEventListener('load', run);
    };
  }, [refreshCms]);

  const activeProducts = useMemo(() => {
    const deletedSet = new Set(cms?.deletedProductIds || []);
    const overrideMap = new Map((cms?.productOverrides || []).map((p) => [p.id, p]));
    const merged = new Map<string, Product>();
    for (const p of products) {
      if (!deletedSet.has(p.id)) merged.set(p.id, p);
    }
    for (const [id, p] of overrideMap.entries()) {
      if (!deletedSet.has(id)) merged.set(id, p);
    }
    return Array.from(merged.values()).filter((p) => p.status === 'active');
  }, [products, cms]);

  const addToCart = useCallback(
    (product: Product, size: string, color: string, quantity = 1) => {
      const key = `${product.id}__${size}__${color}`;
      setCart((prev) => {
        const idx = prev.findIndex((c) => c.key === key);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = { ...copy[idx], quantity: copy[idx].quantity + quantity };
          return copy;
        }
        return [...prev, { key, product, size, color, quantity }];
      });
      showToast(`${product.name} (${size}) added to shopping bag.`);
    },
    [showToast]
  );

  const updateCartQuantity = useCallback((key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.key === key ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0)
    );
  }, []);

  const removeFromCart = useCallback((key: string) => {
    setCart((prev) => prev.filter((c) => c.key !== key));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const toggleWishlist = useCallback(
    (productId: string, productName?: string) => {
      setWishlistIds((prev) => {
        const exists = prev.includes(productId);
        const next = exists
          ? prev.filter((id) => id !== productId)
          : [productId, ...prev].slice(0, 50);
        void syncWishlistToAccount(next);
        showToast(
          exists
            ? `Removed ${productName || 'item'} from wishlist.`
            : `Saved ${productName || 'item'} to wishlist.`
        );
        return next;
      });
    },
    [syncWishlistToAccount, showToast]
  );

  const toggleCompare = useCallback(
    (productId: string, productName?: string) => {
      setCompareIds((prev) => {
        if (prev.includes(productId)) {
          showToast(`Removed ${productName || 'item'} from comparison.`);
          return prev.filter((id) => id !== productId);
        }
        if (prev.length >= 4) {
          showToast('You can compare up to 4 products side-by-side.');
          return prev;
        }
        showToast(`Added ${productName || 'item'} to price comparison.`);
        return [...prev, productId];
      });
    },
    [showToast]
  );

  const clearCompare = useCallback(() => setCompareIds([]), []);

  const loadProductReviews = useCallback(async (productId: string) => {
    const revPath = `products/${productId}/reviews`;
    try {
      const [{ collection, getDocs, limit, query, where }, { getFirestoreLite }] = await Promise.all([
        import('firebase/firestore/lite'),
        import('../firebaseApp'),
      ]);
      const db = await getFirestoreLite();
      const snap = await getDocs(
        query(
          collection(db, 'products', productId, 'reviews'),
          where('rating', '>=', 1),
          where('rating', '<=', 5),
          limit(50)
        )
      );
      if (snap.empty) return;
      const fetched: ProductReview[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: String(d.id || docSnap.id),
          productId: String(d.productId || productId),
          authorUid: String(d.authorUid || ''),
          authorName: String(d.authorName || 'Customer'),
          rating: Number(d.rating || 5),
          comment: String(d.comment || ''),
          createdAtMs: Date.now(),
        };
      });
      setReviews((prev) => {
        const map = new Map(prev.map((r) => [r.id, r]));
        for (const r of fetched) map.set(r.id, r);
        return Array.from(map.values()).sort((a, b) => b.createdAtMs - a.createdAtMs);
      });
    } catch (error) {
      const { handleFirestoreError } = await import('../firebase');
      handleFirestoreError(error, OperationType.LIST, revPath);
    }
  }, []);

  const submitProductReview = useCallback(
    async (productId: string, rating: number, comment: string) => {
      if (!user?.emailVerified) {
        throw new Error('Please sign in with Google to submit a verified product review.');
      }
      const cleanComment = comment.trim().slice(0, 400);
      if (cleanComment.length < 2) {
        throw new Error('Please write a short review comment.');
      }
      const cleanRating = Math.min(5, Math.max(1, Math.round(rating)));
      const revId = `rev-${Date.now().toString(36)}`;
      const revRecord: ProductReview = {
        id: revId,
        productId,
        authorUid: user.uid,
        authorName: (account?.displayName || user.displayName || 'Customer').slice(0, 80),
        rating: cleanRating,
        comment: cleanComment,
        createdAtMs: Date.now(),
      };
      setReviews((prev) => [revRecord, ...prev]);
      const revPath = `products/${productId}/reviews/${revId}`;
      try {
        const [{ doc, serverTimestamp, setDoc }, { getFullFirestore }] = await Promise.all([
          import('firebase/firestore'),
          import('../firebase'),
        ]);
        const db = await getFullFirestore();
        await setDoc(doc(db, 'products', productId, 'reviews', revId), {
          id: revRecord.id,
          productId: revRecord.productId,
          authorUid: revRecord.authorUid,
          authorName: revRecord.authorName,
          rating: revRecord.rating,
          comment: revRecord.comment,
          createdAt: serverTimestamp(),
        });
      } catch (error) {
        const { handleFirestoreError } = await import('../firebase');
        handleFirestoreError(error, OperationType.CREATE, revPath);
      }
      void fetch('/api/store/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(revRecord),
      }).catch(() => {});
      showToast('Thank you—your rating and review are published.');
    },
    [user, account, showToast]
  );

  const placeOrder = useCallback(
    async (payload: {
      customerName: string;
      customerEmail: string;
      customerPhone: string;
      address: string;
      city: string;
      postalCode: string;
      paymentMethod: PaymentMethod;
      promoCodeApplied: string;
    }): Promise<Order> => {
      if (cart.length === 0) {
        throw new Error('Your shopping bag is empty.');
      }

      const lineItems = cart.slice(0, 30).map((item) => ({
        productId: item.product.id,
        name: item.product.name,
        department: item.product.department,
        size: item.size,
        color: item.color,
        quantity: item.quantity,
        unitPrice: getEffectivePrice(item.product, config.globalDiscountPercent),
        imageUrl: item.product.imageUrl,
      }));

      const subtotal = lineItems.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
      const enteredCode = payload.promoCodeApplied.trim().toUpperCase();
      const matchedCoupon = enteredCode
        ? cms?.activeCoupons?.find(
            (c) => c.code.toUpperCase() === enteredCode && subtotal >= (c.minOrderAmount || 0)
          )
        : undefined;
      const codeMatches =
        !matchedCoupon &&
        config.promoCode.trim().length > 0 &&
        enteredCode === config.promoCode.trim().toUpperCase();
      const discountTotal = matchedCoupon
        ? matchedCoupon.discountType === 'fixed'
          ? Math.min(subtotal, Math.round(matchedCoupon.discountValue))
          : Math.round(subtotal * (matchedCoupon.discountValue / 100))
        : codeMatches
          ? Math.round(subtotal * (config.promoCodePercent / 100))
          : 0;
      const afterPromo = Math.max(0, subtotal - discountTotal);
      const shippingFee = afterPromo >= config.freeShippingThreshold ? 0 : config.shippingFee;
      const total = afterPromo + shippingFee;

      const orderId = `ord-${Date.now().toString(36)}`;
      const randNum = Math.floor(2100 + Math.random() * 7800);
      const orderNumber = `KV-${randNum}`;
      const trackingCode = `KOVA-EXP-${randNum}9`;

      const newOrder: Order = {
        id: orderId,
        orderNumber,
        customerUid: user?.uid || 'guest-browser',
        customerName: payload.customerName.trim().slice(0, 80),
        customerEmail: payload.customerEmail.trim().slice(0, 120),
        customerPhone: payload.customerPhone.trim().slice(0, 32),
        address: payload.address.trim().slice(0, 200),
        city: payload.city.trim().slice(0, 80),
        postalCode: payload.postalCode.trim().slice(0, 24),
        paymentMethod: payload.paymentMethod,
        items: lineItems,
        subtotal,
        discountTotal,
        shippingFee,
        total,
        status: 'confirmed',
        trackingCode,
        createdAtMs: Date.now(),
      };

      setOrders((prev) => [newOrder, ...prev]);

      setProducts((prev) =>
        prev.map((p) => {
          const orderedQty = lineItems
            .filter((l) => l.productId === p.id)
            .reduce((s, l) => s + l.quantity, 0);
          return orderedQty > 0 ? { ...p, stock: Math.max(0, p.stock - orderedQty) } : p;
        })
      );

      if (user?.emailVerified) {
        const orderPath = `orders/${orderId}`;
        try {
          const [{ doc, serverTimestamp, setDoc }, { getFullFirestore }] = await Promise.all([
            import('firebase/firestore'),
            import('../firebase'),
          ]);
          const db = await getFullFirestore();
          await setDoc(doc(db, 'orders', orderId), {
            ...newOrder,
            customerUid: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          const { handleFirestoreError } = await import('../firebase');
          handleFirestoreError(error, OperationType.CREATE, orderPath);
        }
      }

      void fetch('/api/store/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...newOrder,
          promoCodeApplied: payload.promoCodeApplied,
        }),
      }).catch(() => {});

      setCart([]);
      showToast(`Order ${orderNumber} confirmed.`);
      return newOrder;
    },
    [cart, config, cms, user, showToast]
  );

  const updateOrderStatus = useCallback(
    async (orderId: string, status: OrderStatus, trackingCode: string) => {
      if (!isAdmin) {
        throw new Error('Admin access required to update customer orders.');
      }
      const cleanTracking = trackingCode.trim().slice(0, 48) || 'KOVA-EXP-PENDING';
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId ? { ...o, status, trackingCode: cleanTracking } : o
        )
      );
      const orderPath = `orders/${orderId}`;
      try {
        const [{ doc, serverTimestamp, updateDoc }, { getFullFirestore }] = await Promise.all([
          import('firebase/firestore'),
          import('../firebase'),
        ]);
        const db = await getFullFirestore();
        await updateDoc(doc(db, 'orders', orderId), {
          status,
          trackingCode: cleanTracking,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        const { handleFirestoreError } = await import('../firebase');
        handleFirestoreError(error, OperationType.UPDATE, orderPath);
      }
      showToast(`Order updated to "${status}".`);
    },
    [isAdmin, showToast]
  );

  const updateCustomerAccount = useCallback(
    async (
      uid: string,
      patch: {
        displayName: string;
        phone: string;
        address: string;
        city: string;
        postalCode: string;
        role: 'admin' | 'customer';
      }
    ) => {
      if (!isAdmin || !user?.emailVerified) {
        throw new Error('Admin access required to update customer accounts.');
      }
      const clean = {
        displayName: (patch.displayName.trim() || 'Customer').slice(0, 80),
        phone: patch.phone.trim().slice(0, 32),
        address: patch.address.trim().slice(0, 200),
        city: patch.city.trim().slice(0, 80),
        postalCode: patch.postalCode.trim().slice(0, 24),
        role: patch.role === 'admin' ? ('admin' as const) : ('customer' as const),
      };
      setCustomers((prev) => prev.map((c) => (c.uid === uid ? { ...c, ...clean } : c)));
      const userPath = `users/${uid}`;
      try {
        const [{ doc, serverTimestamp, updateDoc }, { getFullFirestore }] = await Promise.all([
          import('firebase/firestore'),
          import('../firebase'),
        ]);
        const db = await getFullFirestore();
        await updateDoc(doc(db, 'users', uid), {
          ...clean,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        const { handleFirestoreError } = await import('../firebase');
        handleFirestoreError(error, OperationType.UPDATE, userPath);
      }
      showToast(`Updated customer profile for ${clean.displayName}.`);
    },
    [isAdmin, user, showToast]
  );

  const saveStoreConfig = useCallback(
    async (patch: Partial<StoreConfig>) => {
      if (!isAdmin || !user?.emailVerified) {
        throw new Error('Admin sign-in is required to update store discounts and settings.');
      }
      const modeCandidate = patch.aiRecommendationMode ?? config.aiRecommendationMode;
      const cleanMode: AiRecommendationMode = VALID_AI_MODES.includes(modeCandidate)
        ? modeCandidate
        : 'balanced';
      const cleanWelcome =
        (patch.aiWelcomeMessage ?? config.aiWelcomeMessage).trim().slice(0, 240);

      const merged: StoreConfig = {
        ...config,
        ...patch,
        id: STORE_CONFIG_ID,
        siteName: (patch.siteName ?? config.siteName).trim().slice(0, 60) || 'KOVA Atelier',
        announcementText: (patch.announcementText ?? config.announcementText).trim().slice(0, 180),
        featuredSeasonTitle:
          (patch.featuredSeasonTitle ?? config.featuredSeasonTitle).trim().slice(0, 120) ||
          'Seasonal Collection',
        globalDiscountPercent: Math.min(
          80,
          Math.max(0, Number(patch.globalDiscountPercent ?? config.globalDiscountPercent))
        ),
        promoCode: (patch.promoCode ?? config.promoCode).trim().toUpperCase().slice(0, 24),
        promoCodePercent: Math.min(
          80,
          Math.max(0, Number(patch.promoCodePercent ?? config.promoCodePercent))
        ),
        freeShippingThreshold: Math.max(
          0,
          Number(patch.freeShippingThreshold ?? config.freeShippingThreshold)
        ),
        shippingFee: Math.max(0, Number(patch.shippingFee ?? config.shippingFee)),
        whatsappNumber: (() => {
          const cleaned = (patch.whatsappNumber ?? config.whatsappNumber).trim().slice(0, 24);
          return cleaned.length >= 7 ? cleaned : INITIAL_STORE_CONFIG.whatsappNumber;
        })(),
        aiAssistantEnabled: patch.aiAssistantEnabled ?? config.aiAssistantEnabled,
        aiRecommendationMode: cleanMode,
        aiWelcomeMessage:
          cleanWelcome.length >= 4 ? cleanWelcome : INITIAL_STORE_CONFIG.aiWelcomeMessage,
      };

      setConfig(merged);
      const cfgPath = `storeConfig/${STORE_CONFIG_ID}`;
      try {
        const [{ doc, serverTimestamp, setDoc }, { getFullFirestore }] = await Promise.all([
          import('firebase/firestore'),
          import('../firebase'),
        ]);
        const db = await getFullFirestore();
        await setDoc(doc(db, 'storeConfig', STORE_CONFIG_ID), {
          ...merged,
          updatedByUid: user.uid,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        const { handleFirestoreError } = await import('../firebase');
        handleFirestoreError(error, OperationType.WRITE, cfgPath);
      }
      showToast('Store settings saved.');
    },
    [isAdmin, user, config, showToast]
  );

  const saveProduct = useCallback(
    async (product: Product, isNew = false) => {
      if (!isAdmin || !user?.emailVerified) {
        throw new Error('Admin sign-in is required to manage products.');
      }
      const cleanId = sanitizeId(product.id || product.name, 'prod');
      const fallbackImg = '/src/assets/images/men_heavy_tee_1794914189727.jpg';
      const rawGallery = Array.isArray(product.galleryUrls) ? product.galleryUrls : [];
      const cleanedGallery = rawGallery
        .map((u) => u.trim().slice(0, 150000))
        .filter(Boolean)
        .slice(0, 6);
      const primaryImg = (cleanedGallery[0] || product.imageUrl.trim() || fallbackImg).slice(
        0,
        150000
      );
      const secondaryImg = (
        cleanedGallery[1] ||
        product.hoverImageUrl.trim() ||
        primaryImg
      ).slice(0, 150000);
      const thirdImg = (cleanedGallery[2] || primaryImg).slice(0, 150000);
      const galleryUrls =
        cleanedGallery.length >= 3 ? cleanedGallery : [primaryImg, secondaryImg, thirdImg];

      const clean: Product = {
        ...product,
        id: cleanId,
        sku: (product.sku.trim() || `KV-${Date.now().toString(36).toUpperCase()}`).slice(0, 40),
        name: (product.name.trim() || 'Untitled Piece').slice(0, 120),
        category: (product.category.trim() || 'Apparel').slice(0, 48),
        price: Math.min(100000, Math.max(1, Number(product.price || 1))),
        discountPercent: Math.min(85, Math.max(0, Number(product.discountPercent || 0))),
        stock: Math.min(10000, Math.max(0, Math.round(Number(product.stock || 0)))),
        sizes: product.sizes.length > 0 ? product.sizes.slice(0, 8) : ['M'],
        colors: product.colors.length > 0 ? product.colors.slice(0, 8) : ['Black'],
        description: (product.description.trim() || 'Tailored atelier garment.').slice(0, 600),
        fabric: (product.fabric.trim() || 'Organic Cotton').slice(0, 120),
        imageUrl: primaryImg,
        hoverImageUrl: secondaryImg,
        galleryUrls,
        updatedAtMs: Date.now(),
      };

      setProducts((prev) => {
        const idx = prev.findIndex((p) => p.id === cleanId);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = clean;
          return copy;
        }
        return [clean, ...prev];
      });

      const prodPath = `products/${cleanId}`;
      try {
        const [{ doc, serverTimestamp, setDoc }, { getFullFirestore }] = await Promise.all([
          import('firebase/firestore'),
          import('../firebase'),
        ]);
        const db = await getFullFirestore();
        await setDoc(doc(db, 'products', cleanId), {
          id: clean.id,
          sku: clean.sku,
          name: clean.name,
          department: clean.department,
          category: clean.category,
          price: clean.price,
          discountPercent: clean.discountPercent,
          stock: clean.stock,
          sizes: clean.sizes,
          colors: clean.colors,
          description: clean.description,
          fabric: clean.fabric,
          imageUrl: clean.imageUrl,
          hoverImageUrl: clean.hoverImageUrl,
          galleryUrls: clean.galleryUrls,
          isNewArrival: clean.isNewArrival,
          isTrending: clean.isTrending,
          isBestSeller: clean.isBestSeller,
          status: clean.status,
          updatedByUid: user.uid,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        const { handleFirestoreError } = await import('../firebase');
        handleFirestoreError(error, OperationType.WRITE, prodPath);
      }

      showToast(isNew ? `Added "${clean.name}" to catalog.` : `Updated "${clean.name}".`);
    },
    [isAdmin, user, showToast]
  );

  const deleteProduct = useCallback(
    async (productId: string) => {
      if (!isAdmin || !user?.emailVerified) {
        throw new Error('Admin sign-in is required to delete products.');
      }
      setProducts((prev) => prev.filter((p) => p.id !== productId));
      const prodPath = `products/${productId}`;
      try {
        const [{ deleteDoc, doc }, { getFullFirestore }] = await Promise.all([
          import('firebase/firestore'),
          import('../firebase'),
        ]);
        const db = await getFullFirestore();
        await deleteDoc(doc(db, 'products', productId));
      } catch (error) {
        const { handleFirestoreError } = await import('../firebase');
        handleFirestoreError(error, OperationType.DELETE, prodPath);
      }
      showToast('Product removed from catalog.');
    },
    [isAdmin, user, showToast]
  );

  const submitContactMessage = useCallback(
    async (payload: { name: string; email: string; subject: string; message: string }) => {
      const msgId = `msg-${Date.now().toString(36)}`;
      const record: ContactMessageRecord = {
        id: msgId,
        senderUid: user?.uid || 'guest-browser',
        name: payload.name.trim().slice(0, 80),
        email: payload.email.trim().slice(0, 120),
        subject: payload.subject.trim().slice(0, 120),
        message: payload.message.trim().slice(0, 800),
        createdAtMs: Date.now(),
      };
      setContactMessages((prev) => [record, ...prev]);

      if (user?.emailVerified) {
        const msgPath = `contactMessages/${msgId}`;
        try {
          const [{ doc, serverTimestamp, setDoc }, { getFullFirestore }] = await Promise.all([
            import('firebase/firestore'),
            import('../firebase'),
          ]);
          const db = await getFullFirestore();
          await setDoc(doc(db, 'contactMessages', msgId), {
            ...record,
            senderUid: user.uid,
            createdAt: serverTimestamp(),
          });
        } catch (error) {
          const { handleFirestoreError } = await import('../firebase');
          handleFirestoreError(error, OperationType.CREATE, msgPath);
        }
      }
      void fetch('/api/store/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(record),
      }).catch(() => {});
      showToast('Your message has been received by our Atelier concierge.');
    },
    [user, showToast]
  );

  const subscribeNewsletter = useCallback(
    async (email: string) => {
      const cleanEmail = email.trim().slice(0, 120);
      if (!cleanEmail.includes('@')) {
        throw new Error('Please enter a valid email address.');
      }
      if (user?.emailVerified) {
        const subId = `sub-${Date.now().toString(36)}`;
        const subPath = `newsletter/${subId}`;
        try {
          const [{ doc, serverTimestamp, setDoc }, { getFullFirestore }] = await Promise.all([
            import('firebase/firestore'),
            import('../firebase'),
          ]);
          const db = await getFullFirestore();
          await setDoc(doc(db, 'newsletter', subId), {
            id: subId,
            email: cleanEmail,
            subscribedByUid: user.uid,
            createdAt: serverTimestamp(),
          });
        } catch (error) {
          const { handleFirestoreError } = await import('../firebase');
          handleFirestoreError(error, OperationType.CREATE, subPath);
        }
      }
      showToast(`Subscribed ${cleanEmail} to seasonal drops.`);
    },
    [user, showToast]
  );

  const logAiEvent = useCallback(
    (
      eventType: 'search' | 'product_click' | 'add_to_cart',
      queryText: string,
      product?: Product,
      amountUsd = 0
    ) => {
      const evId = `aiev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      const record: AiAnalyticsEvent = {
        id: evId,
        actorUid: user?.uid || 'guest-browser',
        eventType,
        queryText: queryText.trim().slice(0, 200),
        productId: (product?.id || '').slice(0, 64),
        productName: (product?.name || '').slice(0, 120),
        amountUsd: Math.max(0, Number(amountUsd || 0)),
        createdAtMs: Date.now(),
      };

      setAiEvents((prev) => [record, ...prev].slice(0, 120));

      if (user?.emailVerified) {
        const evPath = `aiEvents/${evId}`;
        void Promise.all([import('firebase/firestore'), import('../firebase')])
          .then(async ([{ doc, serverTimestamp, setDoc }, { getFullFirestore }]) => {
            const db = await getFullFirestore();
            return setDoc(doc(db, 'aiEvents', evId), {
              id: record.id,
              actorUid: user.uid,
              eventType: record.eventType,
              queryText: record.queryText,
              productId: record.productId,
              productName: record.productName,
              amountUsd: record.amountUsd,
              createdAt: serverTimestamp(),
            });
          })
          .catch(async (error) => {
            const { handleFirestoreError } = await import('../firebase');
            handleFirestoreError(error, OperationType.CREATE, evPath);
          });
      }
    },
    [user]
  );

  const contextValue = useMemo<StoreContextValue>(
    () => ({
      config,
      cms,
      refreshCms,
      products,
      activeProducts,
      orders,
      reviews,
      contactMessages,
      customers,
      aiEvents,
      cart,
      wishlistIds,
      compareIds,
      activeView,
      setActiveView,
      searchQuery,
      setSearchQuery,
      toastMessage,
      showToast,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      toggleWishlist,
      toggleCompare,
      clearCompare,
      loadProductReviews,
      submitProductReview,
      placeOrder,
      updateOrderStatus,
      updateCustomerAccount,
      saveStoreConfig,
      saveProduct,
      deleteProduct,
      submitContactMessage,
      subscribeNewsletter,
      logAiEvent,
    }),
    [
      config,
      cms,
      refreshCms,
      products,
      activeProducts,
      orders,
      reviews,
      contactMessages,
      customers,
      aiEvents,
      cart,
      wishlistIds,
      compareIds,
      activeView,
      searchQuery,
      toastMessage,
      showToast,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      toggleWishlist,
      toggleCompare,
      clearCompare,
      loadProductReviews,
      submitProductReview,
      placeOrder,
      updateOrderStatus,
      updateCustomerAccount,
      saveStoreConfig,
      saveProduct,
      deleteProduct,
      submitContactMessage,
      subscribeNewsletter,
      logAiEvent,
    ]
  );

  return <StoreContext.Provider value={contextValue}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
