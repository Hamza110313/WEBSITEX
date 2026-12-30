import { ReactNode, useEffect, useRef, useState } from 'react';

interface DeferredSectionProps {
  children: ReactNode;
  id?: string;
  minHeight?: string;
  rootMargin?: string;
  forceMount?: boolean;
}

export function DeferredSection({
  children,
  id,
  minHeight = '360px',
  rootMargin = '500px',
  forceMount = false,
}: DeferredSectionProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(forceMount);

  useEffect(() => {
    if (forceMount) {
      setVisible(true);
      return;
    }
    if (visible) return;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [visible, rootMargin, forceMount]);

  if (visible) {
    return id ? <div id={id}>{children}</div> : <>{children}</>;
  }

  return <div id={id} ref={ref} style={{ minHeight }} className="[contain:layout_style]" aria-hidden="true" />;
}
