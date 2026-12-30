import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import Flip from 'gsap/Flip';
import { Maximize2, ShoppingBag, X } from 'lucide-react';
import { formatDepartmentLabel, formatPkr, getEffectivePrice } from '../data/catalog';
import { useStore } from '../contexts/StoreContext';
import { Product } from '../types/store';
import { ResilientImage } from './ResilientImage';

interface FlipLookbookGalleryProps {
  products: Product[];
  onSelectProduct: (product: Product) => void;
}

export function FlipLookbookGallery({
  products,
  onSelectProduct,
}: FlipLookbookGalleryProps) {
  const { config } = useStore();
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const modalRef = useRef<HTMLDivElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const modalContentRef = useRef<HTMLDivElement | null>(null);
  const boxRefs = useRef<(HTMLDivElement | null)[]>([]);
  const contentRefs = useRef<(HTMLDivElement | null)[]>([]);
  const activeIndexRef = useRef<number | null>(null);
  const isAnimatingRef = useRef(false);

  const featuredSix = useMemo(() => {
    const women = products.filter((p) => p.department === 'Women');
    const men = products.filter((p) => p.department === 'Men');
    const teens = products.filter((p) => p.department === 'Kids');

    const picked: Product[] = [];
    const seenIds = new Set<string>();
    const addUnique = (p?: Product) => {
      if (p && !seenIds.has(p.id)) {
        seenIds.add(p.id);
        picked.push(p);
      }
    };

    addUnique(women[0]);
    addUnique(men[0]);
    addUnique(teens[0]);
    addUnique(women[1]);
    addUnique(men[1]);
    addUnique(teens[1]);

    for (const p of products) {
      if (picked.length >= 6) break;
      addUnique(p);
    }

    return picked.slice(0, 6);
  }, [products]);

  useEffect(() => {
    gsap.registerPlugin(Flip);
    if (modalRef.current) {
      gsap.set(modalRef.current, { autoAlpha: 0 });
    }
    if (overlayRef.current) {
      gsap.set(overlayRef.current, { opacity: 0 });
    }

    return () => {
      const idx = activeIndexRef.current;
      if (idx !== null) {
        const contentEl = contentRefs.current[idx];
        const homeBox = boxRefs.current[idx];
        if (contentEl && homeBox && contentEl.parentElement !== homeBox) {
          homeBox.appendChild(contentEl);
        }
      }
      gsap.killTweensOf([modalRef.current, overlayRef.current]);
    };
  }, []);

  const closeModal = useCallback(
    (onDone?: () => void) => {
      const idx = activeIndexRef.current;
      const modalEl = modalRef.current;
      const overlayEl = overlayRef.current;
      if (idx === null || !modalEl || !overlayEl || isAnimatingRef.current) {
        onDone?.();
        return;
      }

      const contentEl = contentRefs.current[idx];
      const homeBox = boxRefs.current[idx];
      if (!contentEl || !homeBox) {
        activeIndexRef.current = null;
        setActiveIndex(null);
        gsap.set(modalEl, { autoAlpha: 0 });
        onDone?.();
        return;
      }

      isAnimatingRef.current = true;
      const state = Flip.getState(contentEl);

      homeBox.appendChild(contentEl);
      activeIndexRef.current = null;
      setActiveIndex(null);

      gsap.to(overlayEl, {
        opacity: 0,
        duration: 0.35,
        ease: 'power2.out',
      });

      Flip.from(state, {
        duration: 0.55,
        ease: 'power3.inOut',
        absolute: true,
        onComplete: () => {
          gsap.set(modalEl, { autoAlpha: 0 });
          isAnimatingRef.current = false;
          onDone?.();
        },
      });
    },
    []
  );

  const openBox = useCallback(
    (idx: number) => {
      if (isAnimatingRef.current) return;
      if (activeIndexRef.current === idx) {
        closeModal();
        return;
      }
      if (activeIndexRef.current !== null) {
        closeModal(() => openBox(idx));
        return;
      }

      const contentEl = contentRefs.current[idx];
      const modalContentEl = modalContentRef.current;
      const modalEl = modalRef.current;
      const overlayEl = overlayRef.current;
      if (!contentEl || !modalContentEl || !modalEl || !overlayEl) return;

      isAnimatingRef.current = true;
      const state = Flip.getState(contentEl);

      gsap.set(modalEl, { autoAlpha: 1 });
      modalContentEl.appendChild(contentEl);
      activeIndexRef.current = idx;
      setActiveIndex(idx);

      gsap.to(overlayEl, {
        opacity: 0.78,
        duration: 0.35,
        ease: 'power2.out',
      });

      Flip.from(state, {
        duration: 0.6,
        ease: 'power3.inOut',
        absolute: true,
        onComplete: () => {
          isAnimatingRef.current = false;
        },
      });
    },
    [closeModal]
  );

  useEffect(() => {
    if (activeIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, closeModal]);

  if (featuredSix.length === 0) return null;

  const activeProduct = activeIndex !== null ? featuredSix[activeIndex] : null;

  return (
    <section
      aria-label="Interactive Lookbook Frame Grid"
      className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pb-12 sm:pb-16"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1B4332]">
            Tap Any Frame to Expand
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#141413] mt-1">
            Studio Capsule Lookbook Grid
          </h2>
        </div>
        <p className="text-xs text-[#63625E]">
          Click any portrait tile to zoom into full studio detail.
        </p>
      </div>

      {/* 6-Tile Dashed Flip Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-5 max-w-[1080px] mx-auto">
        {featuredSix.map((product, idx) => {
          const effectivePrice = getEffectivePrice(product, config.globalDiscountPercent);
          const isExpanded = activeIndex === idx;
          return (
            <div
              key={product.id}
              ref={(el) => {
                boxRefs.current[idx] = el;
              }}
              className="aspect-[4/5] p-2 sm:p-2.5 border-2 border-dashed border-[#C9C7C0] hover:border-[#141413] rounded-[10px] bg-white/70 flex items-center justify-center relative transition-colors"
            >
              <div
                ref={(el) => {
                  contentRefs.current[idx] = el;
                }}
                role="button"
                tabIndex={0}
                onClick={() => openBox(idx)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openBox(idx);
                  }
                }}
                aria-label={`Expand ${product.name}`}
                className="w-full h-full rounded-[10px] overflow-hidden cursor-pointer relative group bg-[#F3F2EF] shadow-sm select-none"
              >
                <ResilientImage
                  src={product.hoverImageUrl || product.imageUrl}
                  alt={product.name}
                  loading="lazy"
                  sizes="(max-width: 640px) 46vw, 340px"
                  className="w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-500 pointer-events-none"
                />

                <div className="absolute top-2.5 right-2.5 w-8 h-8 rounded-md bg-white/90 text-[#141413] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-sm pointer-events-none">
                  <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                </div>

                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#141413]/90 via-[#141413]/45 to-transparent p-3 sm:p-4 text-left pointer-events-none">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#D8F3DC] truncate">
                    {formatDepartmentLabel(product.department)} · {product.category}
                  </p>
                  <p className="text-xs sm:text-sm font-semibold text-white line-clamp-1 mt-0.5">
                    {product.name}
                  </p>
                  <p className="text-[11px] sm:text-xs font-medium text-[#E5E4E0] tabular-nums mt-0.5">
                    {formatPkr(effectivePrice)}
                  </p>
                </div>

                {isExpanded && (
                  <span className="sr-only">Currently expanded in lightbox modal</span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* GSAP Flip Lightbox Modal */}
      <div
        ref={modalRef}
        aria-hidden={activeIndex === null}
        className="fixed inset-0 z-[1000] flex items-center justify-center p-4"
        style={{ visibility: 'hidden', opacity: 0 }}
      >
        <div
          ref={overlayRef}
          onClick={() => closeModal()}
          className="absolute inset-0 bg-black cursor-pointer"
        />

        <div className="relative z-10 flex flex-col items-center gap-3 max-w-full">
          <div
            ref={modalContentRef}
            className="w-[min(86vw,calc(78dvh*0.8))] aspect-[4/5] relative"
          />

          {activeProduct && (
            <div className="flex flex-wrap items-center justify-center gap-2.5 bg-white/95 backdrop-blur-sm border border-[#E5E4E0] rounded-md px-3.5 py-2 shadow-xl max-w-[90vw]">
              <button
                type="button"
                onClick={() => {
                  const target = activeProduct;
                  closeModal(() => onSelectProduct(target));
                }}
                className="h-9 px-3.5 rounded-md bg-[#1B4332] hover:bg-[#143326] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <ShoppingBag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Inspect &amp; Shop Piece</span>
              </button>
              <button
                type="button"
                onClick={() => closeModal()}
                aria-label="Close expanded lookbook tile"
                className="h-9 px-3 rounded-md border border-[#E5E4E0] bg-white hover:bg-[#F3F2EF] text-[#141413] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Close</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
