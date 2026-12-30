import { useEffect, useMemo, useRef } from 'react';
import gsap from 'gsap';
import { Draggable } from 'gsap/Draggable';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { formatDepartmentLabel, formatPkr, getEffectivePrice } from '../data/catalog';
import { useStore } from '../contexts/StoreContext';
import { Product } from '../types/store';
import { ResilientImage } from './ResilientImage';

interface SeamlessGalleryProps {
  products: Product[];
  onSelectProduct: (product: Product) => void;
}

function buildSeamlessLoop(
  items: HTMLElement[],
  spacing: number,
  animateFunc: (el: HTMLElement) => gsap.core.Timeline
) {
  const overlap = Math.ceil(1 / spacing);
  const startTime = items.length * spacing + 0.5;
  const loopTime = (items.length + overlap) * spacing + 1;
  const rawSequence = gsap.timeline({ paused: true });
  const seamlessLoop = gsap.timeline({
    paused: true,
    repeat: -1,
    onRepeat() {
      if (this._time === this._dur) {
        this._tTime += this._dur - 0.01;
      }
    },
  });

  const total = items.length + overlap * 2;
  for (let i = 0; i < total; i++) {
    const index = i % items.length;
    const time = i * spacing;
    rawSequence.add(animateFunc(items[index]), time);
    if (i <= items.length) {
      seamlessLoop.add('label' + i, time);
    }
  }

  rawSequence.time(startTime);
  seamlessLoop
    .to(rawSequence, {
      time: loopTime,
      duration: loopTime - startTime,
      ease: 'none',
    })
    .fromTo(
      rawSequence,
      { time: overlap * spacing + 1 },
      {
        time: startTime,
        duration: startTime - (overlap * spacing + 1),
        immediateRender: false,
        ease: 'none',
      }
    );

  return seamlessLoop;
}

export function SeamlessGallery({ products, onSelectProduct }: SeamlessGalleryProps) {
  const { config } = useStore();
  const rootRef = useRef<HTMLDivElement>(null);
  const cardsListRef = useRef<HTMLUListElement>(null);
  const dragProxyRef = useRef<HTMLDivElement>(null);
  const stepFnRef = useRef<((delta: number) => void) | null>(null);
  const wasDraggedRef = useRef(false);

  const deckProducts = useMemo(() => {
    const seen = new Set<string>();
    const unique: Product[] = [];
    for (const p of products) {
      if (!p.imageUrl || seen.has(p.imageUrl)) continue;
      seen.add(p.imageUrl);
      unique.push(p);
      if (unique.length >= 14) break;
    }
    if (unique.length === 0) return [];
    const filled: Product[] = [...unique];
    let idx = 0;
    while (filled.length < 14) {
      filled.push(unique[idx % unique.length]);
      idx++;
    }
    return filled;
  }, [products]);

  useEffect(() => {
    const rootEl = rootRef.current;
    const cardsEl = cardsListRef.current;
    const proxyEl = dragProxyRef.current;
    if (!rootEl || !cardsEl || !proxyEl || deckProducts.length === 0) return;

    gsap.registerPlugin(ScrollTrigger, Draggable);

    const spacing = 0.1;
    const snapTime = gsap.utils.snap(spacing);

    const ctx = gsap.context(() => {
      const cardEls = Array.from(cardsEl.querySelectorAll('li')) as HTMLElement[];
      if (cardEls.length === 0) return;

      gsap.set(cardEls, { xPercent: 400, opacity: 0, scale: 0 });

      const animateFunc = (element: HTMLElement) => {
        const tl = gsap.timeline();
        tl.fromTo(
          element,
          { scale: 0, opacity: 0 },
          {
            scale: 1,
            opacity: 1,
            zIndex: 100,
            duration: 0.5,
            yoyo: true,
            repeat: 1,
            ease: 'power1.in',
            immediateRender: false,
          }
        ).fromTo(
          element,
          { xPercent: 400 },
          { xPercent: -400, duration: 1, ease: 'none', immediateRender: false },
          0
        );
        return tl;
      };

      const seamlessLoop = buildSeamlessLoop(cardEls, spacing, animateFunc);
      const wrapTime = gsap.utils.wrap(0, seamlessLoop.duration());
      const playhead = { offset: 0 };

      seamlessLoop.time(0);

      const scrub = gsap.to(playhead, {
        offset: 0,
        onUpdate() {
          seamlessLoop.time(wrapTime(playhead.offset));
        },
        duration: 0.5,
        ease: 'power3',
        paused: true,
      });

      const scrubToOffset = (target: number, snap = true) => {
        scrub.vars.offset = snap ? snapTime(target) : target;
        scrub.invalidate().restart();
      };

      stepFnRef.current = (delta: number) => {
        const current = typeof scrub.vars.offset === 'number' ? scrub.vars.offset : playhead.offset;
        scrubToOffset(current + delta, true);
      };

      let lastProgress = 0;
      ScrollTrigger.create({
        trigger: rootEl,
        start: 'top bottom',
        end: 'bottom top',
        onUpdate(self) {
          const delta = self.progress - lastProgress;
          lastProgress = self.progress;
          if (Math.abs(delta) > 0.0001) {
            const current =
              typeof scrub.vars.offset === 'number' ? scrub.vars.offset : playhead.offset;
            scrub.vars.offset = current + delta * seamlessLoop.duration() * 0.45;
            scrub.invalidate().restart();
          }
        },
      });

      Draggable.create(proxyEl, {
        type: 'x',
        trigger: cardsEl,
        minimumMovement: 4,
        onPress() {
          wasDraggedRef.current = false;
          (this as unknown as { startOffset: number }).startOffset =
            typeof scrub.vars.offset === 'number' ? scrub.vars.offset : playhead.offset;
        },
        onDrag() {
          if (Math.abs(this.x - this.startX) > 6) {
            wasDraggedRef.current = true;
          }
          const startOffset = (this as unknown as { startOffset: number }).startOffset;
          scrub.vars.offset = startOffset + (this.startX - this.x) * 0.0014;
          scrub.invalidate().restart();
        },
        onDragEnd() {
          const current =
            typeof scrub.vars.offset === 'number' ? scrub.vars.offset : playhead.offset;
          scrubToOffset(current, true);
          window.setTimeout(() => {
            wasDraggedRef.current = false;
          }, 80);
        },
      });
    }, rootRef);

    return () => {
      stepFnRef.current = null;
      ctx.revert();
    };
  }, [deckProducts]);

  if (deckProducts.length === 0) return null;

  return (
    <section
      ref={rootRef}
      aria-label="Seasonal Lookbook Deck"
      className="relative w-full bg-[#111111] text-[#FAFAFA] border-y border-[#27272A] overflow-hidden py-12 sm:py-16 select-none"
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 mb-6 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D8F3DC]">
            Interactive Editorial Deck
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white mt-1">
            Lookbook Portrait Showcase
          </h2>
        </div>
        <p className="text-xs text-[#A1A1AA]">
          Drag cards horizontally, scroll, or use controls to cycle looks
        </p>
      </div>

      <div className="relative w-full h-[360px] sm:h-[430px] md:h-[460px] overflow-hidden">
        <ul
          ref={cardsListRef}
          className="absolute w-40 sm:w-52 md:w-56 h-72 sm:h-80 top-[42%] left-1/2 -translate-x-1/2 -translate-y-1/2 m-0 p-0 cursor-grab active:cursor-grabbing"
        >
          {deckProducts.map((product, index) => {
            const effectivePrice = getEffectivePrice(product, config.globalDiscountPercent);
            return (
              <li
                key={`${product.id}-${index}`}
                onClick={() => {
                  if (!wasDraggedRef.current) {
                    onSelectProduct(product);
                  }
                }}
                className="list-none p-0 m-0 w-40 sm:w-52 md:w-56 aspect-[9/16] absolute top-0 left-0 rounded-xl overflow-hidden bg-[#1D1D1B] border border-white/15 shadow-2xl cursor-pointer group"
              >
                <ResilientImage
                  src={product.hoverImageUrl || product.imageUrl}
                  alt={product.name}
                  loading="lazy"
                  sizes="224px"
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500 pointer-events-none"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent p-3.5 text-left pointer-events-none">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#D8F3DC]">
                    {formatDepartmentLabel(product.department)} · {product.category}
                  </p>
                  <p className="text-xs sm:text-sm font-semibold text-white line-clamp-1 mt-0.5">
                    {product.name}
                  </p>
                  <p className="text-xs font-medium text-[#E5E4E0] tabular-nums mt-0.5">
                    {formatPkr(effectivePrice)}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>

        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center justify-center gap-3 z-[120]">
          <button
            type="button"
            onClick={() => stepFnRef.current?.(-0.1)}
            aria-label="Previous look"
            className="h-10 px-4 rounded-md bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 backdrop-blur-sm transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            <span>Prev</span>
          </button>
          <button
            type="button"
            onClick={() => stepFnRef.current?.(0.1)}
            aria-label="Next look"
            className="h-10 px-4 rounded-md bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 backdrop-blur-sm transition-colors cursor-pointer"
          >
            <span>Next</span>
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div ref={dragProxyRef} className="invisible absolute pointer-events-none" />
    </section>
  );
}
