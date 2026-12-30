import { FormEvent, useEffect, useState } from 'react';
import { CheckCircle2, MessageCircle, PackageCheck, Truck, X } from 'lucide-react';
import { useStore } from '../contexts/StoreContext';
import { formatPkr } from '../data/catalog';
import { OrderStatus } from '../types/store';
import { buildOrderWhatsappMessage, buildWhatsappUrl } from '../utils/whatsapp';

interface OrderTrackingModalProps {
  isOpen: boolean;
  initialOrderNumber: string;
  onClose: () => void;
}

const STAGES: { id: OrderStatus; label: string }[] = [
  { id: 'confirmed', label: 'Confirmed' },
  { id: 'packing', label: 'Quality Check & Packing' },
  { id: 'shipped', label: 'In Transit' },
  { id: 'delivered', label: 'Delivered' },
];

export function OrderTrackingModal({
  isOpen,
  initialOrderNumber,
  onClose,
}: OrderTrackingModalProps) {
  const { config, orders } = useStore();
  const [lookup, setLookup] = useState(initialOrderNumber || 'KV-2041');
  const [activeOrderNum, setActiveOrderNum] = useState(initialOrderNumber || 'KV-2041');

  useEffect(() => {
    if (initialOrderNumber) {
      setLookup(initialOrderNumber);
      setActiveOrderNum(initialOrderNumber);
    }
  }, [initialOrderNumber]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const matchedOrder = orders.find(
    (o) =>
      o.orderNumber.toLowerCase() === activeOrderNum.trim().toLowerCase() ||
      o.trackingCode.toLowerCase() === activeOrderNum.trim().toLowerCase()
  );

  const stageIdx = matchedOrder
    ? STAGES.findIndex((s) => s.id === matchedOrder.status)
    : -1;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setActiveOrderNum(lookup.trim());
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Order tracking"
    >
      <div className="bg-white border border-[#E5E4E0] rounded-lg max-w-xl w-full max-h-[92dvh] overflow-y-auto p-4 sm:p-6 space-y-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-[#E5E4E0] pb-4">
          <div className="min-w-0">
            <h2 className="font-display text-xl font-semibold text-[#141413]">
              Track Your Order
            </h2>
            <p className="text-xs text-[#63625E]">
              Enter your KOVA order number (try KV-2041 or KV-2038) or carrier code
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close order tracking"
            className="w-9 h-9 rounded-md border border-[#E5E4E0] flex items-center justify-center text-[#141413] shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex gap-2 min-w-0">
          <input
            type="text"
            value={lookup}
            onChange={(e) => setLookup(e.target.value)}
            placeholder="e.g. KV-2041"
            aria-label="Order number or tracking code"
            className="flex-1 min-w-0 h-10 px-3 rounded-md border border-[#E5E4E0] text-xs font-mono uppercase focus:outline-none focus:border-[#1B4332]"
          />
          <button
            type="submit"
            className="h-10 px-4 rounded-md bg-[#141413] hover:bg-[#1B4332] text-white text-xs font-semibold shrink-0 cursor-pointer"
          >
            Track
          </button>
        </form>

        {!matchedOrder ? (
          <div className="p-4 rounded-md bg-[#FAFAFA] border border-[#E5E4E0] text-xs text-[#63625E] break-words">
            No order found matching &ldquo;{activeOrderNum}&rdquo;. Try one of our recent orders:{' '}
            {orders.slice(0, 3).map((o, idx) => (
              <button
                key={o.id}
                type="button"
                onClick={() => {
                  setLookup(o.orderNumber);
                  setActiveOrderNum(o.orderNumber);
                }}
                className="font-mono font-semibold text-[#1B4332] underline mr-2 cursor-pointer"
              >
                {o.orderNumber}
                {idx < Math.min(2, orders.length - 1) ? ',' : ''}
              </button>
            ))}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="p-4 rounded-md bg-[#F3F2EF] border border-[#E5E4E0] flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <p className="font-semibold text-[#141413]">
                  Order {matchedOrder.orderNumber} ·{' '}
                  <span className="capitalize text-[#1B4332]">{matchedOrder.status}</span>
                </p>
                <p className="text-[#63625E] break-words">
                  Destination: {matchedOrder.city}, {matchedOrder.postalCode} ·{' '}
                  {matchedOrder.paymentMethod}
                </p>
              </div>
              <span className="font-mono text-[#141413] break-all">{matchedOrder.trackingCode}</span>
            </div>

            {matchedOrder.status === 'cancelled' ? (
              <p className="text-xs text-red-700 font-medium">
                This order was cancelled. Contact support for refund or replacement details.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5">
                {STAGES.map((st, idx) => {
                  const done = stageIdx >= idx;
                  const Icon =
                    idx === 2 ? Truck : idx === 1 ? PackageCheck : CheckCircle2;
                  return (
                    <div
                      key={st.id}
                      className={`p-3 rounded-md border text-xs space-y-1 ${
                        done
                          ? 'bg-white border-[#1B4332] text-[#141413]'
                          : 'bg-[#FAFAFA] border-[#E5E4E0] text-[#63625E]'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 ${done ? 'text-[#1B4332]' : 'text-[#C9C7C0]'}`}
                        aria-hidden="true"
                      />
                      <p className="font-semibold">{st.label}</p>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="border border-[#E5E4E0] rounded-md divide-y divide-[#E5E4E0]">
              {matchedOrder.items.map((item, idx) => (
                <div key={idx} className="p-3 flex items-center justify-between gap-3 text-xs">
                  <span className="min-w-0 break-words">
                    {item.name} ({item.size}, {item.color}) × {item.quantity}
                  </span>
                  <span className="font-semibold tabular-nums shrink-0">
                    {formatPkr(item.unitPrice * item.quantity)}
                  </span>
                </div>
              ))}
              <div className="p-3 flex items-center justify-between text-xs font-semibold tabular-nums bg-[#FAFAFA]">
                <span>Order Total</span>
                <span>{formatPkr(matchedOrder.total)}</span>
              </div>
            </div>

            <a
              href={buildWhatsappUrl(
                config.whatsappNumber,
                buildOrderWhatsappMessage(matchedOrder)
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[42px] px-4 py-2 rounded-md border border-[#E5E4E0] hover:border-[#141413] bg-white text-xs font-semibold text-[#141413] inline-flex items-center justify-center gap-2 text-center transition-colors"
            >
              <MessageCircle className="w-4 h-4 text-[#1B4332] shrink-0" aria-hidden="true" />
              <span>Ask About Order {matchedOrder.orderNumber} on WhatsApp</span>
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
