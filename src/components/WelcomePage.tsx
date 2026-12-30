import { PointerEvent, useEffect, useRef, useState } from 'react';

interface WelcomePageProps {
  onEnterStore: () => void;
  onEnterStart?: () => void;
}

export function WelcomePage({ onEnterStore, onEnterStart }: WelcomePageProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const logoOuterRef = useRef<HTMLDivElement>(null);
  const logoRef = useRef<SVGSVGElement>(null);
  const rafRef = useRef<number | null>(null);
  const [isTransitioning, setIsTransitioning] = useState(false);

  const handleEnter = () => {
    if (isTransitioning) return;
    onEnterStart?.();
    setIsTransitioning(true);
    window.setTimeout(() => {
      onEnterStore();
    }, 320);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleEnter();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  });

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (isTransitioning) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const clientX = e.clientX;
    const clientY = e.clientY;
    if (rafRef.current !== null) return;

    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      const outerEl = logoOuterRef.current;
      const logoEl = logoRef.current;
      if (!outerEl || !logoEl) return;

      const width = window.innerWidth || 1;
      const height = window.innerHeight || 1;
      const rx = 15 - (clientY / height) * 30;
      const ry = -15 + (clientX / width) * 30;
      const ix = -30 + (clientX / width) * 60;
      const iy = -30 + (clientY / height) * 60;

      outerEl.style.transform = `perspective(650px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
      logoEl.style.transform = `translate3d(${ix.toFixed(1)}px, ${iy.toFixed(1)}px, 0)`;
    });
  };

  const handlePointerLeave = () => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (logoOuterRef.current) {
      logoOuterRef.current.style.transform = 'perspective(650px) rotateX(0deg) rotateY(0deg)';
    }
    if (logoRef.current) {
      logoRef.current.style.transform = 'translate3d(0px, 0px, 0)';
    }
  };

  return (
    <div
      ref={rootRef}
      role="button"
      tabIndex={0}
      aria-label="Welcome to KOVA Atelier. Click to enter store."
      onClick={handleEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 sm:gap-8 min-h-screen overflow-hidden bg-[#0e100f] text-[#fffce1] px-4 py-8 cursor-pointer select-none transition-opacity duration-300 ${
        isTransitioning ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {isTransitioning && (
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-full pointer-events-none z-20 opacity-90 transition-opacity duration-300 ease-out"
          style={{
            background: `linear-gradient(135deg, rgb(255, 135, 9) 20%, rgb(247, 189, 248) 70%)`,
          }}
        />
      )}

      {/* Interactive 3D Parallax Logo Showcase */}
      <div
        ref={logoOuterRef}
        className={`relative z-10 w-[88%] sm:w-[56%] max-w-[720px] h-[34vh] sm:h-[46vh] min-h-[210px] max-h-[440px] rounded-[2rem] sm:rounded-[3rem] flex items-center justify-center overflow-hidden shadow-2xl bg-[radial-gradient(89.08%_84.62%_at_16.54%_78.46%,#fbfefa_0%,#c9f6b4_39.58%,#abff84_77.6%,#2fee65_100%)] transition-transform duration-200 ease-out ${
          isTransitioning ? '-translate-y-3 opacity-0' : 'translate-y-0 opacity-100'
        }`}
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_24%_22%,rgba(255,255,255,0.34)_0%,transparent_55%)]"
        />

        <svg
          ref={logoRef}
          className="relative z-10 w-[72%] max-h-[66%] pointer-events-none transition-transform duration-200 ease-out"
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 623 231"
          aria-label="KOVA"
        >
          <g fill="#0e100f" fillRule="evenodd" transform="translate(46, 0) skewX(-10) scale(0.92, 1)">
            {/* K */}
            <path d="M 18 24 H 60 V 208 H 18 Z M 58 100 L 106 24 H 152 L 88 122 Z M 72 110 L 104 92 L 154 208 H 106 L 58 124 Z" />
            {/* O */}
            <path d="M 236 22 A 68 94 0 1 0 236 210 A 68 94 0 1 0 236 22 Z M 236 64 A 26 52 0 1 1 236 168 A 26 52 0 1 1 236 64 Z" />
            {/* V */}
            <path d="M 318 24 H 362 L 386 150 L 410 24 H 454 L 408 208 H 364 Z" />
            {/* A */}
            <path d="M 500 24 H 544 L 592 208 H 548 L 539 170 H 505 L 496 208 H 452 Z M 522 72 L 508 136 H 536 Z" />
          </g>
          <g fill="#0e100f" fillRule="evenodd">
            <circle cx="592" cy="195" r="12" fill="none" stroke="#0e100f" strokeWidth="3.2" />
            <path d="M 588 201 V 189 H 593.5 C 596 189 596.5 191 596.5 192.5 C 596.5 194 595.5 195.2 593.8 195.6 L 597 201 H 594.2 L 591.4 196 H 590.4 V 201 Z M 590.4 191.2 V 193.9 H 592.8 C 593.8 193.9 594.2 193.3 594.2 192.5 C 594.2 191.8 593.8 191.2 592.8 191.2 Z" />
          </g>
        </svg>
      </div>

      <div
        className={`relative z-10 max-w-2xl mx-auto px-4 text-center space-y-2 sm:space-y-3 pointer-events-none transition-all duration-300 ${
          isTransitioning ? '-translate-y-3 opacity-0' : 'translate-y-0 opacity-100'
        }`}
      >
        <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.24em] sm:tracking-[0.28em] text-[#fffce1]/70">
          Welcome to KOVA Atelier
        </p>
        <h1 className="font-display text-2xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#fffce1] leading-tight">
          Autumn / Winter Collection
        </h1>
        <p className="text-xs sm:text-base font-mono tracking-wider text-[#fffce1]/90">
          {'{ click anywhere to enter }'}
        </p>
      </div>
    </div>
  );
}
