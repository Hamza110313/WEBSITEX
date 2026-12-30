import { FormEvent, lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, SlidersHorizontal, Tag } from 'lucide-react';
import { DeferredSection } from './DeferredSection';
import { ProductCard } from './ProductCard';
import {
  COLOR_HEX_MAP,
  DEPARTMENT_CATEGORIES,
  formatDepartmentLabel,
  formatPkr,
  getEffectiveDiscountPercent,
  getEffectivePrice,
  TESTIMONIALS,
} from '../data/catalog';
import { useStore } from '../contexts/StoreContext';
import { Department, Product } from '../types/store';

const SeamlessGallery = lazy(() =>
  import('./SeamlessGallery').then((m) => ({ default: m.SeamlessGallery }))
);

export type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'discount';
const SIZE_FILTER_OPTIONS = ['All', 'XS', 'S', 'M', 'L', 'XL', 'XXL'];

interface CatalogSectionProps {
  deptFilter: 'All' | Department;
  setDeptFilter: (dept: 'All' | Department) => void;
  categoryFilter: string;
  setCategoryFilter: (cat: string) => void;
  sizeFilter: string;
  setSizeFilter: (size: string) => void;
  colorFilter: string;
  setColorFilter: (color: string) => void;
  maxPrice: number;
  setMaxPrice: (price: number) => void;
  saleOnly: boolean;
  setSaleOnly: (sale: boolean) => void;
  sortBy: SortOption;
  setSortBy: (sort: SortOption) => void;
  filtersOpenMobile: boolean;
  setFiltersOpenMobile: (fn: (prev: boolean) => boolean) => void;
  resetAllFilters: () => void;
  scrollToCatalog: () => void;
  onSelectProduct: (product: Product) => void;
  onBuyNow: (product: Product, size: string, color: string) => void;
}

export function CatalogSection({
  deptFilter,
  setDeptFilter,
  categoryFilter,
  setCategoryFilter,
  sizeFilter,
  setSizeFilter,
  colorFilter,
  setColorFilter,
  maxPrice,
  setMaxPrice,
  saleOnly,
  setSaleOnly,
  sortBy,
  setSortBy,
  filtersOpenMobile,
  setFiltersOpenMobile,
  resetAllFilters,
  scrollToCatalog,
  onSelectProduct,
  onBuyNow,
}: CatalogSectionProps) {
  const {
    config,
    activeProducts,
    reviews,
    activeView,
    searchQuery,
    setSearchQuery,
    subscribeNewsletter,
    showToast,
  } = useStore();

  const [visibleLimit, setVisibleLimit] = useState<number>(activeView === 'home' ? 9 : 12);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterSubmitted, setNewsletterSubmitted] = useState(false);

  useEffect(() => {
    setVisibleLimit(activeView === 'home' ? 9 : 12);
  }, [
    activeView,
    deptFilter,
    categoryFilter,
    sizeFilter,
    colorFilter,
    maxPrice,
    saleOnly,
    searchQuery,
    sortBy,
  ]);

  const availableCategories = useMemo(() => {
    if (deptFilter !== 'All') {
      return ['All', ...DEPARTMENT_CATEGORIES[deptFilter]];
    }
    const set = new Set<string>();
    for (const p of activeProducts) set.add(p.category);
    return ['All', ...Array.from(set)];
  }, [deptFilter, activeProducts]);

  const availableColors = useMemo(() => {
    const set = new Set<string>();
    for (const p of activeProducts) {
      for (const c of p.colors) set.add(c);
    }
    return ['All', ...Array.from(set)];
  }, [activeProducts]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = activeProducts.filter((p) => {
      if (deptFilter !== 'All' && p.department !== deptFilter) return false;
      if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;
      if (sizeFilter !== 'All' && !p.sizes.includes(sizeFilter)) return false;
      if (colorFilter !== 'All' && !p.colors.includes(colorFilter)) return false;
      const effectivePrice = getEffectivePrice(p, config.globalDiscountPercent);
      if (effectivePrice > maxPrice) return false;
      if (saleOnly && getEffectiveDiscountPercent(p, config.globalDiscountPercent) <= 0) {
        return false;
      }
      if (q) {
        const hay = `${p.name} ${p.department} ${formatDepartmentLabel(p.department)} ${p.category} ${p.description} ${p.sku} ${p.colors.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === 'price-asc') {
      sorted.sort(
        (a, b) =>
          getEffectivePrice(a, config.globalDiscountPercent) -
          getEffectivePrice(b, config.globalDiscountPercent)
      );
    } else if (sortBy === 'price-desc') {
      sorted.sort(
        (a, b) =>
          getEffectivePrice(b, config.globalDiscountPercent) -
          getEffectivePrice(a, config.globalDiscountPercent)
      );
    } else if (sortBy === 'discount') {
      sorted.sort(
        (a, b) =>
          getEffectiveDiscountPercent(b, config.globalDiscountPercent) -
          getEffectiveDiscountPercent(a, config.globalDiscountPercent)
      );
    } else {
      sorted.sort((a, b) => {
        const scoreA = (a.isBestSeller ? 2 : 0) + (a.isTrending ? 1 : 0);
        const scoreB = (b.isBestSeller ? 2 : 0) + (b.isTrending ? 1 : 0);
        return scoreB - scoreA;
      });
    }
    const seenImages = new Set<string>();
    const uniqueProducts = sorted.filter((p) => {
      if (categoryFilter !== 'All' || searchQuery.trim()) return true;
      const key = p.imageUrl || p.id;
      if (seenImages.has(key)) return false;
      seenImages.add(key);
      return true;
    });
    if (activeView === 'men' || deptFilter === 'Men' || activeView === 'women' || deptFilter === 'Women') {
      return uniqueProducts.slice(0, 12);
    }
    if (activeView === 'kids' || deptFilter === 'Kids') {
      return uniqueProducts.slice(0, 9);
    }
    return uniqueProducts;
  }, [
    activeProducts,
    deptFilter,
    categoryFilter,
    sizeFilter,
    colorFilter,
    maxPrice,
    saleOnly,
    searchQuery,
    sortBy,
    config.globalDiscountPercent,
    activeView,
  ]);

  const highlightProducts = useMemo(() => {
    const preferredOrder = [
      'men-black-formal-shirt',
      'men-wool-overcoat',
      'men-suede-jacket-set',
    ];
    const preferred = preferredOrder
      .map((id) => activeProducts.find((p) => p.id === id))
      .filter((p): p is Product => Boolean(p));
    if (preferred.length === 3) return preferred;
    const seen = new Set(preferred.map((p) => p.id));
    const rest = activeProducts.filter((p) => !seen.has(p.id) && (p.isTrending || p.isBestSeller));
    return [...preferred, ...rest].slice(0, 3);
  }, [activeProducts]);

  const ratingByProduct = useMemo(() => {
    const totals = new Map<string, { sum: number; count: number }>();
    for (const r of reviews) {
      const curr = totals.get(r.productId);
      if (curr) {
        curr.sum += r.rating;
        curr.count += 1;
      } else {
        totals.set(r.productId, { sum: r.rating, count: 1 });
      }
    }
    const result = new Map<string, number>();
    for (const [id, stat] of totals.entries()) {
      result.set(id, stat.sum / stat.count);
    }
    return result;
  }, [reviews]);

  const displayedProducts = useMemo(
    () => filteredProducts.slice(0, visibleLimit),
    [filteredProducts, visibleLimit]
  );

  const catalogHeading =
    activeView === 'beauty' || deptFilter === 'Beauty'
      ? 'Beauty & Makeup Collection'
      : 'Complete Atelier Catalog';

  const handleNewsletterSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    try {
      await subscribeNewsletter(newsletterEmail);
      setNewsletterSubmitted(true);
      setNewsletterEmail('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to subscribe.');
    }
  };

  return (
    <>
      {/* Trending Highlights Strip (Home Only) */}
      {activeView === 'home' && highlightProducts.length > 0 && (
        <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pb-12 sm:pb-16">
          <div className="flex items-end justify-between gap-4 mb-6">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#63625E]">
                Curated Highlights
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#141413] mt-1">
                Trending Highlights
              </h2>
            </div>
            <button
              type="button"
              onClick={scrollToCatalog}
              className="text-xs font-semibold text-[#1B4332] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Browse Full Catalog</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {highlightProducts.map((product) => (
              <ProductCard
                key={`hl-${product.id}`}
                product={product}
                avgRating={ratingByProduct.get(product.id) ?? null}
                onInspect={onSelectProduct}
                onBuyNow={onBuyNow}
              />
            ))}
          </div>
        </section>
      )}

      {/* Interactive Seamless Lookbook Deck (Home Only) */}
      {activeView === 'home' && activeProducts.length > 0 && (
        <div className="mb-12">
          <DeferredSection minHeight="480px" rootMargin="450px">
            <Suspense fallback={<div className="h-[480px] w-full bg-[#111111]" />}>
              <SeamlessGallery products={activeProducts} onSelectProduct={onSelectProduct} />
            </Suspense>
          </DeferredSection>
        </div>
      )}

      {/* Seasonal Promotional Banner */}
      <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pb-12">
        <div className="bg-[#141413] text-[#FAFAFA] rounded-md px-5 py-6 sm:px-10 sm:py-8 flex flex-col md:flex-row md:items-center md:justify-between gap-5 sm:gap-6">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#D8F3DC]">
              <Tag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Seasonal Offer</span>
            </div>
            <h2 className="font-display text-xl sm:text-3xl font-semibold break-words">
              Enjoy {config.promoCodePercent}% off checkout with code{' '}
              <span className="font-mono break-all">{config.promoCode || 'KOVA15'}</span>
            </h2>
            <p className="text-sm text-[#C9C7C0]">
              Plus complimentary express delivery on orders above{' '}
              <span className="tabular-nums font-semibold text-white">
                {formatPkr(config.freeShippingThreshold)}
              </span>
              .
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={scrollToCatalog}
              className="h-11 px-5 rounded-md bg-white text-[#141413] hover:bg-[#F3F2EF] text-sm font-semibold cursor-pointer"
            >
              Shop Collection
            </button>
          </div>
        </div>
      </section>

      {/* Full Interactive Catalog with Multi-Filter Rail */}
      <section id="catalog-section" className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <div className="flex flex-wrap items-end justify-between gap-3 sm:gap-4 mb-6 pb-4 border-b border-[#E5E4E0]">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#63625E]">
              Atelier Storefront
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#141413] mt-1">
              {catalogHeading}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 max-w-full">
            <button
              type="button"
              onClick={() => setFiltersOpenMobile((prev) => !prev)}
              className="lg:hidden h-10 px-3.5 rounded-md border border-[#E5E4E0] bg-white text-xs font-semibold text-[#141413] inline-flex items-center gap-2 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{filtersOpenMobile ? 'Hide Filters' : 'Filters'}</span>
            </button>

            <label className="flex items-center gap-2 text-xs text-[#63625E] min-w-0 max-w-full">
              <span className="hidden sm:inline shrink-0">Sort:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Sort products"
                className="h-10 px-2.5 sm:px-3 rounded-md border border-[#E5E4E0] bg-white text-xs font-medium text-[#141413] max-w-full min-w-0 focus:outline-none focus:border-[#1B4332]"
              >
                <option value="featured">Featured &amp; Best Sellers</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="discount">Biggest Savings</option>
              </select>
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          <aside
            className={`lg:col-span-3 min-w-0 bg-white border border-[#E5E4E0] rounded-md p-4 sm:p-5 space-y-6 ${
              filtersOpenMobile ? 'block' : 'hidden lg:block'
            }`}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#141413]">
                Filter Catalog
              </h3>
              <button
                type="button"
                onClick={resetAllFilters}
                className="text-xs font-medium text-[#1B4332] hover:underline cursor-pointer"
              >
                Reset
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#63625E] mb-1.5">
                Keyword Search
              </label>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Coat, dress, hoodie, SKU..."
                className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-sm text-[#141413] focus:outline-none focus:border-[#1B4332]"
              />
            </div>

            <div>
              <p className="text-xs font-medium text-[#63625E] mb-2">Department</p>
              <div className="grid grid-cols-2 gap-1.5">
                {(['All', 'Men', 'Women', 'Kids', 'Beauty'] as const).map((dept) => {
                  const active = deptFilter === dept;
                  return (
                    <button
                      key={dept}
                      type="button"
                      onClick={() => {
                        setDeptFilter(dept);
                        setCategoryFilter('All');
                      }}
                      className={`h-9 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        dept === 'All' ? 'col-span-2' : ''
                      } ${
                        active
                          ? 'bg-[#141413] text-white'
                          : 'bg-[#F3F2EF] text-[#141413] hover:bg-[#E5E4E0]'
                      }`}
                    >
                      {dept === 'All' ? 'All Departments' : formatDepartmentLabel(dept)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#63625E] mb-1.5">Category</label>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filter by category"
                className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] bg-white text-sm text-[#141413] focus:outline-none focus:border-[#1B4332]"
              >
                {availableCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat === 'All' ? 'All Categories' : cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <p className="text-xs font-medium text-[#63625E] mb-2">Size</p>
              <div className="flex flex-wrap gap-1.5">
                {SIZE_FILTER_OPTIONS.map((sz) => {
                  const active = sizeFilter === sz;
                  return (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setSizeFilter(sz)}
                      className={`min-w-[40px] h-9 px-2.5 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                        active
                          ? 'border-[#141413] bg-[#141413] text-white'
                          : 'border-[#E5E4E0] bg-white text-[#141413] hover:border-[#141413]'
                      }`}
                    >
                      {sz}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-[#63625E] mb-2">Color</p>
              <div className="flex flex-wrap gap-2">
                {availableColors.map((color) => {
                  const active = colorFilter === color;
                  if (color === 'All') {
                    return (
                      <button
                        key="All"
                        type="button"
                        onClick={() => setColorFilter('All')}
                        className={`h-8 px-2.5 rounded-md text-xs font-medium border cursor-pointer ${
                          active
                            ? 'border-[#141413] bg-[#141413] text-white'
                            : 'border-[#E5E4E0] bg-white text-[#141413]'
                        }`}
                      >
                        All
                      </button>
                    );
                  }
                  return (
                    <button
                      key={color}
                      type="button"
                      title={color}
                      aria-label={`Filter color ${color}`}
                      onClick={() => setColorFilter(active ? 'All' : color)}
                      className={`h-8 px-2 rounded-md border text-xs inline-flex items-center gap-1.5 cursor-pointer ${
                        active
                          ? 'border-[#141413] bg-[#F3F2EF] font-semibold text-[#141413]'
                          : 'border-[#E5E4E0] bg-white text-[#63625E]'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-black/15 shrink-0"
                        style={{ backgroundColor: COLOR_HEX_MAP[color] || '#9E9C95' }}
                      />
                      <span>{color}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-medium text-[#63625E]">Max Price</span>
                <span className="font-semibold text-[#141413] tabular-nums">
                  Up to {formatPkr(maxPrice)}
                </span>
              </div>
              <input
                type="range"
                min={2000}
                max={30000}
                step={500}
                value={maxPrice}
                onChange={(e) => setMaxPrice(Number(e.target.value))}
                aria-label="Maximum price filter"
                className="w-full accent-[#1B4332] cursor-pointer"
              />
            </div>

            <div className="space-y-2 pt-2 border-t border-[#E5E4E0]">
              <label className="flex items-center gap-2 text-xs font-medium text-[#141413] cursor-pointer">
                <input
                  type="checkbox"
                  checked={saleOnly}
                  onChange={(e) => setSaleOnly(e.target.checked)}
                  className="accent-[#1B4332]"
                />
                <span>On Sale / Discounted Only</span>
              </label>
            </div>
          </aside>

          <div className="lg:col-span-9 min-w-0">
            <div className="flex items-center justify-between text-xs text-[#63625E] mb-4">
              <span className="tabular-nums">
                Showing {displayedProducts.length} of {filteredProducts.length}{' '}
                {filteredProducts.length === 1 ? 'piece' : 'pieces'}
              </span>
              {(deptFilter !== 'All' ||
                categoryFilter !== 'All' ||
                sizeFilter !== 'All' ||
                colorFilter !== 'All' ||
                saleOnly ||
                searchQuery) && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="text-[#1B4332] font-semibold hover:underline cursor-pointer"
                >
                  Clear active filters
                </button>
              )}
            </div>

            {filteredProducts.length === 0 ? (
              <div className="bg-white border border-[#E5E4E0] rounded-md p-10 text-center space-y-3">
                <p className="font-display text-xl font-semibold text-[#141413]">
                  No garments match your current filters
                </p>
                <p className="text-sm text-[#63625E]">
                  Try expanding your price ceiling or clearing size and color selections.
                </p>
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="h-10 px-5 rounded-md bg-[#141413] text-white text-xs font-semibold cursor-pointer"
                >
                  Reset All Filters
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {displayedProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      avgRating={ratingByProduct.get(product.id) ?? null}
                      onInspect={onSelectProduct}
                      onBuyNow={onBuyNow}
                    />
                  ))}
                </div>
                {displayedProducts.length < filteredProducts.length && (
                  <div className="mt-8 flex justify-center">
                    <button
                      type="button"
                      onClick={() => setVisibleLimit((prev) => prev + 12)}
                      className="h-11 px-6 rounded-md border border-[#141413] bg-white hover:bg-[#141413] hover:text-white text-[#141413] text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Load More Pieces ({filteredProducts.length - displayedProducts.length}{' '}
                      remaining)
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </section>

      {/* Testimonials & Newsletter (Home Only) */}
      {activeView === 'home' && (
        <>
          <section className="bg-white border-y border-[#E5E4E0] py-14">
            <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
              <div className="mb-8">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#63625E]">
                  Verified Wardrobe Notes
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#141413] mt-1">
                  Client Reviews
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {TESTIMONIALS.map((item) => (
                  <blockquote
                    key={item.id}
                    className="bg-[#FAFAFA] border border-[#E5E4E0] rounded-md p-6 flex flex-col justify-between gap-5"
                  >
                    <p className="text-sm text-[#141413] leading-relaxed">
                      &ldquo;{item.quote}&rdquo;
                    </p>
                    <footer className="border-t border-[#E5E4E0] pt-3">
                      <p className="text-sm font-semibold text-[#141413]">{item.name}</p>
                      <p className="text-xs text-[#63625E]">{item.role}</p>
                    </footer>
                  </blockquote>
                ))}
              </div>
            </div>
          </section>

          <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-14">
            <div className="bg-white border border-[#E5E4E0] rounded-md p-6 sm:p-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
              <div className="max-w-lg space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1B4332]">
                  Seasonal Drops &amp; Private Sale Access
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#141413]">
                  Join the KOVA Atelier Dispatch
                </h2>
                <p className="text-sm text-[#63625E]">
                  Receive early lookbook previews for Men, Women, and Teens collections plus
                  seasonal archive codes.
                </p>
              </div>

              {newsletterSubmitted ? (
                <div className="flex items-center gap-2 text-sm font-medium text-[#1B4332] bg-[#D8F3DC]/40 border border-[#1B4332]/20 px-4 py-3 rounded-md">
                  <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>You are subscribed to seasonal Atelier releases.</span>
                </div>
              ) : (
                <form
                  onSubmit={handleNewsletterSubmit}
                  className="flex flex-col sm:flex-row gap-2.5 w-full lg:w-auto min-w-0"
                >
                  <input
                    type="email"
                    required
                    value={newsletterEmail}
                    onChange={(e) => setNewsletterEmail(e.target.value)}
                    placeholder="Enter your email address"
                    aria-label="Newsletter email address"
                    className="h-11 w-full sm:w-72 min-w-0 px-3.5 rounded-md border border-[#E5E4E0] text-sm text-[#141413] focus:outline-none focus:border-[#1B4332]"
                  />
                  <button
                    type="submit"
                    className="h-11 px-6 rounded-md bg-[#141413] hover:bg-[#1B4332] text-white text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer shrink-0"
                  >
                    Subscribe
                  </button>
                </form>
              )}
            </div>
          </section>
        </>
      )}
    </>
  );
}
