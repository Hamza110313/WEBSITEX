import { lazy, Suspense, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { useStore } from '../contexts/StoreContext';
import { Product } from '../types/store';

const AiShoppingAssistantPanel = lazy(() =>
  import('./AiShoppingAssistantPanel').then((m) => ({ default: m.AiShoppingAssistantPanel }))
);

interface AiShoppingAssistantProps {
  onInspectProduct: (product: Product) => void;
  onOpenCartAfterAdd?: () => void;
  onBuyNow?: (product: Product, size: string, color: string) => void;
}

export function AiShoppingAssistant({
  onInspectProduct,
  onOpenCartAfterAdd,
  onBuyNow,
}: AiShoppingAssistantProps) {
  const { config } = useStore();
  const [open, setOpen] = useState(false);

  if (!config.aiAssistantEnabled) {
    return null;
  }

  return (
    <div className="fixed bottom-4 right-3 sm:bottom-5 sm:right-5 z-40 flex flex-col items-end gap-3">
      {open && (
        <Suspense
          fallback={
            <div className="fixed bottom-20 left-3 right-3 h-40 sm:static sm:w-[460px] bg-[#FAFAFA] border border-[#E5E4E0] rounded-lg shadow-2xl flex items-center justify-center text-xs text-[#63625E]">
              Loading KOVA AI Stylist...
            </div>
          }
        >
          <AiShoppingAssistantPanel
            onClose={() => setOpen(false)}
            onInspectProduct={onInspectProduct}
            onOpenCartAfterAdd={onOpenCartAfterAdd}
            onBuyNow={onBuyNow}
          />
        </Suspense>
      )}

      {/* Floating AI Shopping Assistant Trigger */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={open ? 'Close AI Shopping Assistant' : 'Open AI Shopping Assistant'}
        className="h-11 sm:h-12 px-3.5 sm:px-4 rounded-full sm:rounded-lg bg-[#141413] hover:bg-[#1B4332] text-white shadow-lg border border-white/15 inline-flex items-center gap-2 text-xs font-semibold transition-transform hover:scale-[1.02] cursor-pointer"
      >
        <Sparkles className="w-4 h-4 text-[#D8F3DC] shrink-0" aria-hidden="true" />
        <span>{open ? 'Hide AI Stylist' : 'AI Stylist'}</span>
      </button>
    </div>
  );
}
