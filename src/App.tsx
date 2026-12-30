import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Scale,
  Truck,
  X,
} from 'lucide-react';
import type { SortOption } from './components/CatalogSection';
import { DeferredSection } from './components/DeferredSection';
import { Navbar } from './components/Navbar';
import { ResilientImage } from './components/ResilientImage';
import { WelcomePage } from './components/WelcomePage';
import { useAuth } from './contexts/AuthContext';
import { useKovaClerk } from './contexts/ClerkContext';
import { StoreProvider, useStore } from './contexts/StoreContext';
import { buildWhatsappUrl } from './utils/whatsapp';
import { BEAUTY_HERO_IMAGE, formatPkr } from './data/catalogConfig';
import { AdminSessionInfo, Department, Product, StoreView } from './types/store';
import { adminApi } from './utils/adminApi';
import { sanitizeSafeUrl } from './utils/safeUrl';
import { ADMIN_STORAGE_KEYS, safeRemoveItem, safeSetItem } from './lib/storage';

const AiShoppingAssistant = lazy(() =>
  import('./components/AiShoppingAssistant').then((m) => ({ default: m.AiShoppingAssistant }))
);
const CatalogSection = lazy(() =>
  import('./components/CatalogSection').then((m) => ({ default: m.CatalogSection }))
);
const ContactView = lazy(() =>
  import('./components/AboutContactView').then((m) => ({ default: m.ContactView }))
);
const DepartmentHeroSection = lazy(() =>
  import('./components/DepartmentHeroSection').then((m) => ({ default: m.DepartmentHeroSection }))
);
const EditorialSection = lazy(() =>
  import('./components/EditorialSection').then((m) => ({ default: m.EditorialSection }))
);
const AdminDashboard = lazy(() =>
  import('./components/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const AdminLoginPage = lazy(() =>
  import('./components/admin/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage }))
);
const ClerkRoutePage = lazy(() =>
  import('./components/ClerkAuthModal').then((m) => ({ default: m.ClerkRoutePage }))
);
const ShopTheLookSection = lazy(() =>
  import('./components/ShopTheLookSection').then((m) => ({ default: m.ShopTheLookSection }))
);
const AuthView = lazy(() =>
  import('./components/AuthView').then((m) => ({ default: m.AuthView }))
);
const CartDrawer = lazy(() =>
  import('./components/CartDrawer').then((m) => ({ default: m.CartDrawer }))
);
const CompareModal = lazy(() =>
  import('./components/CompareModal').then((m) => ({ default: m.CompareModal }))
);
const FlipLookbookGallery = lazy(() =>
  import('./components/FlipLookbookGallery').then((m) => ({ default: m.FlipLookbookGallery }))
);
const OrderTrackingModal = lazy(() =>
  import('./components/OrderTrackingModal').then((m) => ({ default: m.OrderTrackingModal }))
);
const ProductModal = lazy(() =>
  import('./components/ProductModal').then((m) => ({ default: m.ProductModal }))
);
const WhatsAppWidget = lazy(() =>
  import('./components/WhatsAppWidget').then((m) => ({ default: m.WhatsAppWidget }))
);
const WishlistDrawer = lazy(() =>
  import('./components/WishlistDrawer').then((m) => ({ default: m.WishlistDrawer }))
);

const FEATURED_DEPARTMENTS: {
  id: StoreView;
  department: Department;
  title: string;
  subtitle: string;
  imageUrl: string;
}[] = [
  {
    id: 'men',
    department: 'Men',
    title: 'Menswear',
    subtitle: 'Outerwear, heavyweight tees, selvedge trousers & leather shoes',
    imageUrl: '/src/assets/images/model_men_overcoat_1794916344618.jpg',
  },
  {
    id: 'women',
    department: 'Women',
    title: 'Womenswear',
    subtitle: 'Silk-linen dresses, trench coats, tailored blazers & calfskin bags',
    imageUrl: '/src/assets/images/model_women_trench_1794916345013.jpg',
  },
  {
    id: 'kids',
    department: 'Kids',
    title: 'Teens',
    subtitle: 'Boys & girls separates, heavyweight fleece & everyday essentials',
    imageUrl: '/assets/aistudio/image_2ad85211.png',
  },
  {
    id: 'beauty',
    department: 'Beauty',
    title: 'Beauty & Makeup',
    subtitle: 'Velvet lipsticks, silk foundation, eyeshadow palettes & vegan brushes',
    imageUrl: BEAUTY_HERO_IMAGE,
  },
];

function StoreShell() {
  const { authMessage, clearAuthMessage } = useAuth();
  const clerk = useKovaClerk();
  const {
    config,
    cms,
    activeProducts,
    compareIds,
    clearCompare,
    addToCart,
    activeView,
    setActiveView,
    searchQuery,
    setSearchQuery,
    toastMessage,
    showToast,
  } = useStore();

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [cartInitialStep, setCartInitialStep] = useState<'bag' | 'checkout'>('bag');
  const [pendingCheckoutAfterClerk, setPendingCheckoutAfterClerk] = useState(false);
  const [wishlistOpen, setWishlistOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [trackingOpen, setTrackingOpen] = useState(false);
  const [trackingOrderNumber, setTrackingOrderNumber] = useState('KV-2041');
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);
  const [showIntro, setShowIntro] = useState(() => {
    if (typeof window === 'undefined') return true;
    return !window.location.pathname.startsWith('/admin');
  });

  const handleBuyNow = useCallback(
    (product: Product, size: string, color: string) => {
      addToCart(product, size, color, 1);
      if (clerk.enabled && (!clerk.loaded || !clerk.isSignedIn)) {
        setPendingCheckoutAfterClerk(true);
        setSelectedProduct(null);
        setCompareOpen(false);
        setCartOpen(false);
        setCartInitialStep('bag');
        clerk.openAuthModal('sign-up');
        showToast('Please sign up to continue to checkout.');
        return;
      }
      setCartInitialStep('checkout');
      setCartOpen(true);
    },
    [addToCart, clerk, showToast]
  );

  // Resume straight into checkout as soon as buyer finishes Clerk sign-up/sign-in
  useEffect(() => {
    if (!pendingCheckoutAfterClerk) return;
    if (clerk.enabled && clerk.loaded && clerk.isSignedIn) {
      setPendingCheckoutAfterClerk(false);
      setCartInitialStep('checkout');
      setCartOpen(true);
    }
  }, [pendingCheckoutAfterClerk, clerk.enabled, clerk.loaded, clerk.isSignedIn]);

  // Interactive Catalog Filters
  const [deptFilter, setDeptFilter] = useState<'All' | Department>('All');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [sizeFilter, setSizeFilter] = useState<string>('All');
  const [colorFilter, setColorFilter] = useState<string>('All');
  const [maxPrice, setMaxPrice] = useState<number>(30000);
  const [saleOnly, setSaleOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [filtersOpenMobile, setFiltersOpenMobile] = useState(false);
  const [catalogActivated, setCatalogActivated] = useState(false);
  const [editorialActivated, setEditorialActivated] = useState(false);
  const [widgetsReady, setWidgetsReady] = useState(false);
  const promoVideoRef = useRef<HTMLVideoElement | null>(null);
  const promoSrc = '/assets/aistudio/Creating_winter_clothing_promoti__40f7bc9b_515441c6.mp4';

  const playPromoMuted = useCallback(() => {
    const vid = promoVideoRef.current;
    if (!vid) return;
    vid.muted = true;
    vid.defaultMuted = true;
    vid.volume = 0;
    vid.play().catch(() => {});
  }, []);

  const handleWelcomeEnterStart = useCallback(() => {
    playPromoMuted();
  }, [playPromoMuted]);

  useEffect(() => {
    if (showIntro || activeView !== 'home') return;
    playPromoMuted();
  }, [showIntro, activeView, playPromoMuted]);

  useEffect(() => {
    if (!showIntro) {
      setWidgetsReady(true);
      return;
    }
    if (widgetsReady) return;
    let timer: number | null = null;
    const events = ['pointerdown', 'keydown', 'touchstart', 'scroll'] as const;
    const enable = () => {
      setWidgetsReady(true);
    };
    for (const ev of events) {
      window.addEventListener(ev, enable, { once: true, passive: true });
    }
    timer = window.setTimeout(enable, 3500);
    return () => {
      if (timer !== null) window.clearTimeout(timer);
      for (const ev of events) {
        window.removeEventListener(ev, enable);
      }
    };
  }, [showIntro, widgetsReady]);

  // Sync top-level navigation view into catalog filters cleanly
  useEffect(() => {
    setCategoryFilter('All');
    if (activeView === 'men') {
      setDeptFilter('Men');
      setSaleOnly(false);
    } else if (activeView === 'women') {
      setDeptFilter('Women');
      setSaleOnly(false);
    } else if (activeView === 'kids') {
      setDeptFilter('Kids');
      setSaleOnly(false);
    } else if (activeView === 'beauty') {
      setDeptFilter('Beauty');
      setSaleOnly(false);
    } else if (activeView === 'home') {
      setDeptFilter('All');
      setSaleOnly(false);
    }
  }, [activeView]);

  const navigateToAdmin = useCallback((target: '/admin/login' | '/admin/dashboard') => {
    if (window.location.pathname !== target) {
      window.history.pushState({}, '', target);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  }, []);

  useEffect(() => {
    if (activeView === 'admin') {
      setActiveView('home');
      navigateToAdmin('/admin/dashboard');
    }
  }, [activeView, setActiveView, navigateToAdmin]);

  const resetAllFilters = () => {
    setDeptFilter('All');
    setCategoryFilter('All');
    setSizeFilter('All');
    setColorFilter('All');
    setMaxPrice(30000);
    setSaleOnly(false);
    setSearchQuery('');
    setSortBy('featured');
  };

  const handleOpenTracking = (orderNum?: string) => {
    if (orderNum) setTrackingOrderNumber(orderNum);
    setTrackingOpen(true);
  };

  const scrollToCatalog = () => {
    setCatalogActivated(true);
    window.requestAnimationFrame(() => {
      const el =
        document.getElementById('catalog-section') || document.getElementById('catalog-anchor');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-[#141413] overflow-x-clip">
      {showIntro && (
        <WelcomePage
          onEnterStart={handleWelcomeEnterStart}
          onEnterStore={() => setShowIntro(false)}
        />
      )}
      <Navbar
        onOpenCart={() => {
          setCartInitialStep('bag');
          setCartOpen(true);
        }}
        onOpenWishlist={() => setWishlistOpen(true)}
        onOpenAccount={() => {
          setActiveView('auth');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenTracking={() => handleOpenTracking()}
      />

      {authMessage && (
        <div className="bg-[#FAF3ED] border-b border-[#E5E4E0] px-4 py-2.5">
          <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2 text-xs text-[#9E2A2B]">
            <span className="min-w-0 break-words">{authMessage}</span>
            <button
              type="button"
              onClick={clearAuthMessage}
              className="underline font-semibold shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 min-w-0">
        {activeView === 'contact' && (
          <Suspense fallback={<div className="p-12 text-center text-sm text-[#63625E]">Loading contact concierge...</div>}>
            <ContactView />
          </Suspense>
        )}
        {activeView === 'auth' && (
          <Suspense fallback={<div className="p-12 text-center text-sm text-[#63625E]">Loading account portal...</div>}>
            <AuthView
              onBackToShop={() => {
                setActiveView('home');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onTrackOrder={(orderNumber) => handleOpenTracking(orderNumber)}
              onOpenAdmin={() => {
                navigateToAdmin('/admin/dashboard');
              }}
              onOpenWishlist={() => setWishlistOpen(true)}
            />
          </Suspense>
        )}
        {activeView !== 'contact' && activeView !== 'admin' && activeView !== 'auth' && (
          <>
            {activeView !== 'home' && (
              <Suspense fallback={<div className="min-h-[320px]" />}>
                <DepartmentHeroSection
                  activeView={activeView}
                  categoryFilter={categoryFilter}
                  setCategoryFilter={setCategoryFilter}
                  scrollToCatalog={scrollToCatalog}
                />
              </Suspense>
            )}

            {/* KOVA Winter Campaign Opening Video (Start of Home Page) */}
            {activeView === 'home' && cms?.homepage?.showPromoVideo !== false && (
              <section
                aria-label="KOVA Winter Campaign Film"
                className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-6"
              >
                <div className="aspect-video max-h-[540px] w-full rounded-md overflow-hidden border border-[#E5E4E0] bg-[#0e100f]">
                  <video
                    ref={promoVideoRef}
                    src={promoSrc}
                    poster={
                      sanitizeSafeUrl(cms?.homepage?.promoVideoPosterUrl) ||
                      '/assets/opt/kova-promo-poster.webp'
                    }
                    muted
                    autoPlay={!showIntro}
                    loop
                    playsInline
                    preload="none"
                    aria-label="KOVA Winter Collection promotional campaign video"
                    className="w-full h-full object-cover"
                  />
                </div>
              </section>
            )}

            {/* Editorial Collection Hero Header (Home Only) */}
            {activeView === 'home' && (
              <section className="relative overflow-hidden border-y border-[#E5E4E0] bg-white">
                <ResilientImage
                  src={
                    sanitizeSafeUrl(cms?.homepage?.heroImageUrl, true) ||
                    '/assets/aistudio/image_7c715dd5.png'
                  }
                  alt="KOVA Atelier Autumn and Winter Family Collection"
                  loading="eager"
                  sizes="100vw"
                  className="absolute inset-0 w-full h-full object-cover object-[70%_18%]"
                />
                <div
                  className="absolute inset-0 bg-gradient-to-r from-white/95 via-white/85 to-white/25 sm:via-white/75 sm:to-white/10"
                  aria-hidden="true"
                />
                <div className="relative z-10 max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 lg:py-16">
                  <div className="max-w-xl space-y-5 sm:space-y-6 min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1B4332]">
                      {cms?.homepage?.heroEyebrow ||
                        `${config.siteName || 'KOVA Atelier'} · Men, Women & Teens`}
                    </p>
                    <h1 className="font-display text-3xl sm:text-5xl lg:text-[54px] font-bold tracking-tight text-[#141413] leading-[1.06] break-words">
                      {cms?.homepage?.heroTitle ||
                        config.featuredSeasonTitle ||
                        'Autumn / Winter Architectural Collection'}
                    </h1>
                    <p className="text-sm sm:text-base text-[#63625E] leading-relaxed max-w-lg">
                      {cms?.homepage?.heroSubtitle ||
                        'Architectural tailoring crafted in double-faced virgin wool, washed silk, and organic Supima cotton—engineered for enduring daily wear across every generation.'}
                    </p>

                    <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={scrollToCatalog}
                        className="h-12 px-5 sm:px-6 rounded-md bg-[#1B4332] hover:bg-[#143326] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                      >
                        <span>{cms?.homepage?.heroCtaLabel || 'Shop Collection'}</span>
                        <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditorialActivated(true);
                          window.requestAnimationFrame(() => {
                            const el = document.getElementById('editorial-models-section');
                            if (el) el.scrollIntoView({ behavior: 'smooth' });
                          });
                        }}
                        className="h-12 px-5 rounded-md border border-[#141413] bg-white hover:bg-[#F3F2EF] text-[#141413] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                      >
                        <span>
                          {cms?.homepage?.heroSecondaryCtaLabel || 'Explore Models & Lookbook'}
                        </span>
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4 pt-5 border-t border-[#E5E4E0]">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#141413]">Free Shipping</p>
                        <p className="text-xs text-[#63625E] mt-0.5 tabular-nums">
                          Over {formatPkr(config.freeShippingThreshold)}
                        </p>
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#141413]">Extra Savings</p>
                        <p className="text-xs text-[#63625E] mt-0.5 font-mono truncate">
                          {config.promoCode || 'KOVA15'}
                        </p>
                      </div>
                      <div className="col-span-2 sm:col-span-1 min-w-0">
                        <p className="text-xs font-semibold text-[#141413]">Order Tracking</p>
                        <button
                          type="button"
                          onClick={() => handleOpenTracking()}
                          className="text-xs text-[#1B4332] hover:underline font-medium mt-0.5 cursor-pointer"
                        >
                          Track Package
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* Featured Collections: Men, Women, Teens, Beauty (Home Only) */}
            {activeView === 'home' && cms?.homepage?.showFeaturedCollections !== false && (
              <DeferredSection minHeight="360px" rootMargin="200px">
                <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
                  <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#63625E]">
                        Shop by Department
                      </p>
                      <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#141413] mt-1">
                        Featured Collections
                      </h2>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                    {FEATURED_DEPARTMENTS.map((dept) => (
                      <button
                        key={dept.id}
                        type="button"
                        onClick={() => {
                          setActiveView(dept.id);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="group text-left bg-white border border-[#E5E4E0] hover:border-[#141413] rounded-md overflow-hidden transition-colors cursor-pointer"
                      >
                        <div className="aspect-[4/3] bg-[#F3F2EF] overflow-hidden">
                          <ResilientImage
                            src={dept.imageUrl}
                            alt={dept.title}
                            loading="lazy"
                            sizes="(max-width: 640px) 94vw, (max-width: 1024px) 48vw, 25vw"
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                          />
                        </div>
                        <div className="p-5 flex items-start justify-between gap-4">
                          <div>
                            <h3 className="font-display text-xl font-semibold text-[#141413]">
                              {dept.title}
                            </h3>
                            <p className="text-xs text-[#63625E] mt-1 leading-relaxed">
                              {dept.subtitle}
                            </p>
                          </div>
                          <ArrowRight
                            className="w-4 h-4 text-[#141413] shrink-0 mt-1 group-hover:translate-x-1 transition-transform"
                            aria-hidden="true"
                          />
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              </DeferredSection>
            )}

            {/* Custom Promotional Banners Managed in Admin */}
            {activeView === 'home' &&
              cms?.banners?.filter((b) => b.placement === 'home_mid' || b.placement === 'home_top')
                .map((banner) => (
                  <section
                    key={banner.id}
                    className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pb-8"
                  >
                    <div className="relative overflow-hidden rounded-md border border-[#E5E4E0] bg-[#141413] text-white min-h-[220px] flex items-center">
                      {sanitizeSafeUrl(banner.imageUrl, true) && (
                        <ResilientImage
                          src={sanitizeSafeUrl(banner.imageUrl, true)}
                          alt={banner.title}
                          loading="lazy"
                          className="absolute inset-0 w-full h-full object-cover opacity-55"
                        />
                      )}
                      <div className="relative z-10 p-6 sm:p-10 max-w-xl space-y-3">
                        <h2 className="font-display text-2xl sm:text-3xl font-semibold">
                          {banner.title}
                        </h2>
                        {banner.subtitle && (
                          <p className="text-xs sm:text-sm text-[#E5E4E0] leading-relaxed">
                            {banner.subtitle}
                          </p>
                        )}
                        {banner.ctaLabel && (
                          <a
                            href={sanitizeSafeUrl(banner.ctaLink) || '#catalog-anchor'}
                            className="inline-flex h-10 px-5 rounded-md bg-white text-[#141413] text-xs font-semibold items-center gap-2 hover:bg-[#F3F2EF]"
                          >
                            <span>{banner.ctaLabel}</span>
                            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </div>
                  </section>
                ))}

            {/* Atelier Models & Editorial Lookbook (Home Only) */}
            {activeView === 'home' && cms?.homepage?.showEditorialLookbook !== false && (
              <DeferredSection
                id="editorial-models-section"
                minHeight="620px"
                rootMargin="250px"
                forceMount={editorialActivated}
              >
                <Suspense fallback={<div className="min-h-[620px]" />}>
                  <EditorialSection
                    onSelectDepartmentCatalog={(view) => {
                      setActiveView(view);
                      scrollToCatalog();
                    }}
                    scrollToCatalog={scrollToCatalog}
                  />
                </Suspense>
              </DeferredSection>
            )}

            {/* Admin-Managed Shop the Look Outfits */}
            {activeView === 'home' &&
              cms?.homepage?.showShopTheLook !== false &&
              (cms?.shopTheLook?.length || 0) > 0 && (
                <Suspense fallback={null}>
                  <ShopTheLookSection
                    outfits={cms!.shopTheLook}
                    products={activeProducts}
                    globalDiscountPercent={config.globalDiscountPercent}
                    onInspectProduct={setSelectedProduct}
                    onAddToCart={addToCart}
                  />
                </Suspense>
              )}

            {/* Interactive GSAP Flip Studio Capsule Grid (Home Only) */}
            {activeView === 'home' && activeProducts.length > 0 && (
              <DeferredSection minHeight="520px" rootMargin="450px">
                <Suspense fallback={<div className="h-[520px] max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8" />}>
                  <FlipLookbookGallery
                    products={activeProducts}
                    onSelectProduct={setSelectedProduct}
                  />
                </Suspense>
              </DeferredSection>
            )}

            <DeferredSection
              id="catalog-anchor"
              minHeight="840px"
              rootMargin="400px"
              forceMount={
                catalogActivated ||
                activeView !== 'home' ||
                Boolean(searchQuery) ||
                deptFilter !== 'All' ||
                categoryFilter !== 'All' ||
                sizeFilter !== 'All' ||
                colorFilter !== 'All' ||
                saleOnly ||
                maxPrice < 30000 ||
                filtersOpenMobile
              }
            >
              <Suspense fallback={<div className="min-h-[840px]" />}>
                <CatalogSection
                  deptFilter={deptFilter}
                  setDeptFilter={setDeptFilter}
                  categoryFilter={categoryFilter}
                  setCategoryFilter={setCategoryFilter}
                  sizeFilter={sizeFilter}
                  setSizeFilter={setSizeFilter}
                  colorFilter={colorFilter}
                  setColorFilter={setColorFilter}
                  maxPrice={maxPrice}
                  setMaxPrice={setMaxPrice}
                  saleOnly={saleOnly}
                  setSaleOnly={setSaleOnly}
                  sortBy={sortBy}
                  setSortBy={setSortBy}
                  filtersOpenMobile={filtersOpenMobile}
                  setFiltersOpenMobile={setFiltersOpenMobile}
                  resetAllFilters={resetAllFilters}
                  scrollToCatalog={scrollToCatalog}
                  onSelectProduct={setSelectedProduct}
                  onBuyNow={handleBuyNow}
                />
              </Suspense>
            </DeferredSection>
          </>
        )}
      </main>

      {/* Editorial Footer */}
      <DeferredSection minHeight="320px" rootMargin="350px">
        <footer className="bg-[#141413] text-[#FAFAFA] border-t border-[#27272A] [contain:layout_style]">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            <div className="space-y-3">
              <p className="font-display text-2xl font-bold tracking-tight">
                {(cms?.siteContent?.siteName || 'KOVA').split(' ')[0]}
              </p>
              <p className="text-xs text-[#C9C7C0] leading-relaxed">
                {cms?.siteContent?.footerTagline ||
                  'Modern architectural clothing for Men, Women, and Teens—crafted from organic cotton, virgin merino wool, and Belgian linen.'}
              </p>
              <div className="flex items-center gap-2 text-xs text-[#D8F3DC] pt-1">
                <Truck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Worldwide tracked shipping &amp; 30-day returns</span>
              </div>
              {(cms?.siteContent?.instagramUrl ||
                cms?.siteContent?.facebookUrl ||
                cms?.siteContent?.tiktokUrl) && (
                <div className="flex flex-wrap gap-3 pt-1 text-xs text-[#C9C7C0]">
                  {sanitizeSafeUrl(cms?.siteContent?.instagramUrl) && (
                    <a
                      href={sanitizeSafeUrl(cms?.siteContent?.instagramUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-white hover:underline"
                    >
                      Instagram
                    </a>
                  )}
                  {sanitizeSafeUrl(cms?.siteContent?.facebookUrl) && (
                    <a
                      href={sanitizeSafeUrl(cms?.siteContent?.facebookUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-white hover:underline"
                    >
                      Facebook
                    </a>
                  )}
                  {sanitizeSafeUrl(cms?.siteContent?.tiktokUrl) && (
                    <a
                      href={sanitizeSafeUrl(cms?.siteContent?.tiktokUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-white hover:underline"
                    >
                      TikTok
                    </a>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#9E9C95]">Shop</p>
              <ul className="space-y-2 text-sm text-[#E5E4E0]">
                {(
                  [
                    ['men', 'Men Clothing & Shoes'],
                    ['women', 'Women Dresses & Bags'],
                    ['kids', 'Teens Apparel & Essentials'],
                    ['beauty', 'Beauty & Makeup Atelier'],
                  ] as [StoreView, string][]
                ).map(([viewId, label]) => (
                  <li key={viewId}>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveView(viewId);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="hover:text-white hover:underline cursor-pointer text-left"
                    >
                      {label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#9E9C95]">
                Customer Care
              </p>
              <ul className="space-y-2 text-sm text-[#E5E4E0]">
                <li>
                  <button
                    type="button"
                    onClick={() => handleOpenTracking()}
                    className="hover:text-white hover:underline cursor-pointer"
                  >
                    Track Your Order
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveView('auth');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="hover:text-white hover:underline cursor-pointer"
                  >
                    Sign In / Register &amp; Orders
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setWishlistOpen(true)}
                    className="hover:text-white hover:underline cursor-pointer"
                  >
                    Saved Wishlist
                  </button>
                </li>
                <li>
                  <a
                    href={buildWhatsappUrl(
                      config.whatsappNumber,
                      `Hello ${config.siteName}, I have a question about an item or order.`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-white hover:underline"
                  >
                    WhatsApp Concierge
                  </a>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveView('contact');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="hover:text-white hover:underline cursor-pointer"
                  >
                    Contact Concierge
                  </button>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#9E9C95]">
                Payment &amp; Fulfillment
              </p>
              <p className="text-xs text-[#C9C7C0] leading-relaxed">
                Accepting Major Credit &amp; Debit Cards, Cash on Delivery, and Direct Bank Transfer.
                Complimentary express shipping over {formatPkr(config.freeShippingThreshold)}.
              </p>
              <p className="text-xs text-[#9E9C95] pt-2">
                Need help? Demo tracking ID: <span className="font-mono text-white">KV-2041</span>
              </p>
            </div>
          </div>

          <div className="border-t border-[#27272A] px-4 sm:px-6 lg:px-8 pt-4 pb-20 sm:pb-4">
            <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left text-xs text-[#9E9C95]">
              <span>
                &copy; {new Date().getFullYear()}{' '}
                {cms?.siteContent?.footerCopyright || 'KOVA Atelier. All rights reserved.'}
              </span>
              <div className="flex flex-wrap items-center justify-center gap-4">
                <button
                  type="button"
                  onClick={() => setLegalModal('privacy')}
                  className="hover:text-white hover:underline cursor-pointer"
                >
                  Privacy Policy
                </button>
                <button
                  type="button"
                  onClick={() => setLegalModal('terms')}
                  className="hover:text-white hover:underline cursor-pointer"
                >
                  Terms &amp; Conditions
                </button>
                <button
                  type="button"
                  onClick={() => navigateToAdmin('/admin/login')}
                  className="hover:text-white hover:underline cursor-pointer"
                >
                  Admin
                </button>
              </div>
            </div>
          </div>
        </footer>
      </DeferredSection>

      {/* Modals & Slide-Over Drawers (Lazy Mounted) */}
      <Suspense fallback={null}>
        {cartOpen && (
          <CartDrawer
            isOpen={cartOpen}
            initialStep={cartInitialStep}
            onClose={() => {
              setCartOpen(false);
              setCartInitialStep('bag');
            }}
            onTrackOrder={(orderNumber) => {
              setCartOpen(false);
              setCartInitialStep('bag');
              handleOpenTracking(orderNumber);
            }}
          />
        )}

        {wishlistOpen && (
          <WishlistDrawer
            isOpen={wishlistOpen}
            onClose={() => setWishlistOpen(false)}
            onInspectProduct={(product) => {
              setWishlistOpen(false);
              setSelectedProduct(product);
            }}
          />
        )}

        {compareOpen && (
          <CompareModal
            isOpen={compareOpen}
            onClose={() => setCompareOpen(false)}
            onInspectProduct={setSelectedProduct}
            onBuyNow={handleBuyNow}
          />
        )}

        {selectedProduct && (
          <ProductModal
            product={selectedProduct}
            onClose={() => setSelectedProduct(null)}
            onInspectProduct={setSelectedProduct}
            onRequestSignIn={() => {
              setSelectedProduct(null);
              setActiveView('auth');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onBuyNow={handleBuyNow}
          />
        )}

        {trackingOpen && (
          <OrderTrackingModal
            isOpen={trackingOpen}
            initialOrderNumber={trackingOrderNumber}
            onClose={() => setTrackingOpen(false)}
          />
        )}
      </Suspense>

      {widgetsReady && (
        <Suspense fallback={null}>
          <WhatsAppWidget />
          <AiShoppingAssistant
            onInspectProduct={setSelectedProduct}
            onOpenCartAfterAdd={() => {
              setCartInitialStep('bag');
              setCartOpen(true);
            }}
            onBuyNow={handleBuyNow}
          />
        </Suspense>
      )}

      {/* Floating Comparison Bar */}
      {compareIds.length > 0 && (
        <div className="fixed bottom-20 sm:bottom-5 left-1/2 -translate-x-1/2 z-30 w-[calc(100vw-1.5rem)] sm:w-auto max-w-md bg-[#141413] text-white px-3.5 sm:px-4 py-2.5 rounded-lg shadow-xl border border-white/15 flex items-center justify-between sm:justify-start gap-2.5 sm:gap-3 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <Scale className="w-4 h-4 text-[#D8F3DC] shrink-0" aria-hidden="true" />
            <span className="font-medium whitespace-nowrap tabular-nums truncate">
              {compareIds.length} item{compareIds.length === 1 ? '' : 's'} selected
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              className="h-8 px-3 rounded bg-[#1B4332] hover:bg-[#255A44] text-white font-semibold whitespace-nowrap cursor-pointer"
            >
              Compare
            </button>
            <button
              type="button"
              onClick={clearCompare}
              aria-label="Clear comparison list"
              className="w-7 h-7 flex items-center justify-center text-[#C9C7C0] hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Non-intrusive Store Status Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 left-3 right-3 sm:left-auto sm:right-5 z-50 sm:max-w-sm bg-[#141413] text-white px-4 py-3 rounded-md shadow-lg border border-[#27272A] flex items-center gap-3 text-xs font-medium"
        >
          <span className="flex-1 min-w-0 break-words">{toastMessage}</span>
          <button
            type="button"
            onClick={() => showToast('')}
            aria-label="Close notification"
            className="text-[#9E9C95] hover:text-white shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
      {/* Privacy Policy & Terms Modal */}
      {legalModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#E5E4E0] rounded-lg max-w-lg w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between gap-2 border-b border-[#E5E4E0] pb-3">
              <h2 className="font-display text-xl font-semibold text-[#141413]">
                {legalModal === 'privacy' ? 'Privacy Policy' : 'Terms & Conditions'}
              </h2>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                aria-label="Close legal policy"
                className="w-8 h-8 rounded hover:bg-[#F3F2EF] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <p className="text-sm text-[#63625E] leading-relaxed whitespace-pre-line">
              {legalModal === 'privacy'
                ? cms?.siteContent?.privacyPolicy ||
                  'We collect only the order, contact, and account details needed to fulfill your purchases and support inquiries.'
                : cms?.siteContent?.termsAndConditions ||
                  'Orders ship within 1–3 business days. Unused items may be returned within 30 days of delivery.'}
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="h-9 px-4 rounded-md bg-[#141413] text-white text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function AdminRouteGate({ onBackToStore }: { onBackToStore: () => void }) {
  const clerk = useKovaClerk();
  const [pathname, setPathname] = useState(() => window.location.pathname);
  const [sessionInfo, setSessionInfo] = useState<AdminSessionInfo | null>(null);
  const [checking, setChecking] = useState(true);
  const [clerkTimedOut, setClerkTimedOut] = useState(false);

  const navigate = useCallback((nextPath: string, replace = false) => {
    if (replace) {
      window.history.replaceState({}, '', nextPath);
    } else {
      window.history.pushState({}, '', nextPath);
    }
    setPathname(nextPath);
  }, []);

  useEffect(() => {
    const onPop = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    if (!clerk.enabled || clerk.loaded) {
      setClerkTimedOut(false);
      return;
    }
    const timer = window.setTimeout(() => setClerkTimedOut(true), 4000);
    return () => window.clearTimeout(timer);
  }, [clerk.enabled, clerk.loaded]);

  useEffect(() => {
    if (clerk.enabled && !clerk.loaded && !clerkTimedOut) {
      setChecking(true);
      return;
    }
    let active = true;
    setChecking(true);
    adminApi
      .getSession()
      .then((info) => {
        if (!active) return;
        setSessionInfo(info);
        if (info.authenticated) {
          safeSetItem(ADMIN_STORAGE_KEYS.sessionHint, {
            email: info.adminEmail,
            lastSignInAt: Date.now(),
          });
          if (pathname === '/admin/login') navigate('/admin/dashboard', true);
        } else {
          safeRemoveItem(ADMIN_STORAGE_KEYS.sessionHint);
          if (pathname !== '/admin/login') navigate('/admin/login', true);
        }
      })
      .catch((err: unknown) => {
        if (!active) return;
        const msg =
          err && typeof err === 'object' && 'status' in err && (err as { status: number }).status === 404
            ? 'Authentication API endpoint was not found (404). Ensure the backend API function is deployed.'
            : 'Unable to reach the authentication server. Please try again.';
        setSessionInfo({
          authenticated: false,
          needsSetup: false,
          adminEmail: '',
          configError: msg,
        });
        if (pathname !== '/admin/login') navigate('/admin/login', true);
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, [pathname, navigate, clerk.enabled, clerk.loaded, clerk.isSignedIn, clerkTimedOut]);

  if (checking) {
    return (
      <div className="min-h-screen bg-[#FAFAFA] flex items-center justify-center text-sm text-[#63625E]">
        Verifying administrator session...
      </div>
    );
  }

  if (sessionInfo?.authenticated && pathname.startsWith('/admin/dashboard')) {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#FAFAFA] flex items-center justify-center text-sm text-[#63625E]">
            Loading admin dashboard...
          </div>
        }
      >
        <AdminDashboard
          sessionInfo={sessionInfo}
          onSessionExpired={() => {
            safeRemoveItem(ADMIN_STORAGE_KEYS.sessionHint);
            setSessionInfo({
              authenticated: false,
              needsSetup: false,
              adminEmail: sessionInfo.adminEmail,
            });
            navigate('/admin/login', true);
          }}
          onLoggedOut={() => {
            safeRemoveItem(ADMIN_STORAGE_KEYS.sessionHint);
            setSessionInfo({
              authenticated: false,
              needsSetup: false,
              adminEmail: sessionInfo.adminEmail,
            });
            navigate('/admin/login', true);
          }}
          onViewStorefront={onBackToStore}
        />
      </Suspense>
    );
  }

  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAFAFA] flex items-center justify-center text-sm text-[#63625E]">
          Loading sign-in...
        </div>
      }
    >
      <AdminLoginPage
        initialSession={sessionInfo}
        onAuthenticated={(info) => {
          safeSetItem(ADMIN_STORAGE_KEYS.sessionHint, {
            email: info.adminEmail,
            lastSignInAt: Date.now(),
          });
          setSessionInfo(info);
          navigate('/admin/dashboard', true);
        }}
        onBackToStore={onBackToStore}
      />
    </Suspense>
  );
}

export default function App() {
  const clerk = useKovaClerk();
  const [pathname, setPathname] = useState(() =>
    typeof window === 'undefined' ? '/' : window.location.pathname
  );

  useEffect(() => {
    const onPop = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const goHome = useCallback(() => {
    window.history.pushState({}, '', '/');
    window.dispatchEvent(new PopStateEvent('popstate'));
    setPathname('/');
  }, []);

  const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/');
  const clerkRouteMode =
    pathname === '/sign-in' || pathname.startsWith('/sign-in/')
      ? 'sign-in'
      : pathname === '/sign-up' || pathname.startsWith('/sign-up/')
        ? 'sign-up'
        : pathname === '/sso-callback' || pathname.startsWith('/sso-callback/')
          ? 'sso-callback'
          : null;

  return (
    <StoreProvider>
      {isAdminRoute ? (
        <AdminRouteGate onBackToStore={goHome} />
      ) : clerkRouteMode && clerk.enabled ? (
        <Suspense
          fallback={
            <div className="min-h-screen bg-[#FAFAFA] flex items-center justify-center text-sm text-[#63625E]">
              Loading secure authentication...
            </div>
          }
        >
          <ClerkRoutePage mode={clerkRouteMode} loaded={clerk.loaded} onBackToStore={goHome} />
        </Suspense>
      ) : (
        <StoreShell />
      )}
    </StoreProvider>
  );
}
