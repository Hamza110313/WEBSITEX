import { useMemo, useState } from 'react';
import { MessageSquare, Star, Trash2 } from 'lucide-react';
import type { ContactMessageRecord, Product, ProductReview } from '../../types/store';
import { ConfirmDialog } from './AdminUiPrimitives';

interface AdminReviewsTabProps {
  reviews: ProductReview[];
  messages: ContactMessageRecord[];
  products: Product[];
  onDeleteReview: (productId: string, reviewId: string) => Promise<void>;
  onDeleteMessage: (id: string) => Promise<void>;
}

export function AdminReviewsTab({
  reviews,
  messages,
  products,
  onDeleteReview,
  onDeleteMessage,
}: AdminReviewsTabProps) {
  const [ratingFilter, setRatingFilter] = useState<'all' | number>('all');
  const [confirmReview, setConfirmReview] = useState<ProductReview | null>(null);
  const [confirmMsg, setConfirmMsg] = useState<ContactMessageRecord | null>(null);
  const [busy, setBusy] = useState(false);

  const productNameById = useMemo(
    () => new Map(products.map((p) => [p.id, p.name])),
    [products]
  );

  const filteredReviews = useMemo(
    () =>
      reviews.filter((r) => (ratingFilter === 'all' ? true : r.rating === ratingFilter)),
    [reviews, ratingFilter]
  );

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <div className="xl:col-span-7 bg-white border border-[#E5E4E0] rounded-lg overflow-hidden">
        <div className="p-4 border-b border-[#E5E4E0] flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-base font-semibold text-[#141413]">
            Customer Reviews ({filteredReviews.length})
          </h2>
          <div className="flex flex-wrap gap-1">
            {(['all', 5, 4, 3, 2, 1] as const).map((r) => (
              <button
                key={String(r)}
                type="button"
                onClick={() => setRatingFilter(r)}
                className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer ${
                  ratingFilter === r
                    ? 'bg-[#141413] text-white'
                    : 'bg-[#F3F2EF] text-[#63625E]'
                }`}
              >
                {r === 'all' ? 'All' : `${r}★`}
              </button>
            ))}
          </div>
        </div>
        {filteredReviews.length === 0 ? (
          <p className="p-6 text-xs text-[#63625E]">No reviews to moderate right now.</p>
        ) : (
          <div className="divide-y divide-[#E5E4E0]">
            {filteredReviews.map((rev) => (
              <div key={rev.id} className="p-4 flex items-start justify-between gap-3 text-xs">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[#141413]">{rev.authorName}</span>
                    <span className="inline-flex items-center gap-0.5 text-amber-600 font-semibold">
                      <Star className="w-3 h-3 fill-amber-500" aria-hidden="true" />
                      {rev.rating}.0
                    </span>
                    <span className="text-[11px] text-[#63625E]">
                      on {productNameById.get(rev.productId) || rev.productId}
                    </span>
                  </div>
                  <p className="text-[#141413] leading-relaxed">{rev.comment}</p>
                  <p className="text-[11px] text-[#9E9C95]">
                    {new Date(rev.createdAtMs).toLocaleString()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmReview(rev)}
                  aria-label="Remove review"
                  className="w-8 h-8 rounded border border-[#E5E4E0] hover:border-red-600 text-red-700 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="xl:col-span-5 bg-white border border-[#E5E4E0] rounded-lg overflow-hidden">
        <div className="p-4 border-b border-[#E5E4E0] flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-[#1B4332]" aria-hidden="true" />
          <h2 className="font-display text-base font-semibold text-[#141413]">
            Contact Inquiries ({messages.length})
          </h2>
        </div>
        {messages.length === 0 ? (
          <p className="p-6 text-xs text-[#63625E]">No contact messages received yet.</p>
        ) : (
          <div className="divide-y divide-[#E5E4E0] max-h-[600px] overflow-y-auto">
            {messages.map((m) => (
              <div key={m.id} className="p-4 flex items-start justify-between gap-3 text-xs">
                <div className="space-y-1 min-w-0">
                  <p className="font-semibold text-[#141413]">{m.subject}</p>
                  <p className="text-[11px] text-[#1B4332]">
                    {m.name} · {m.email}
                  </p>
                  <p className="text-[#63625E] leading-relaxed">{m.message}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmMsg(m)}
                  aria-label="Delete inquiry"
                  className="w-8 h-8 rounded border border-[#E5E4E0] hover:border-red-600 text-red-700 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(confirmReview)}
        title="Remove Customer Review"
        description={`Permanently delete this review by "${confirmReview?.authorName}"?`}
        confirmLabel="Remove Review"
        destructive
        busy={busy}
        onCancel={() => setConfirmReview(null)}
        onConfirm={async () => {
          if (!confirmReview) return;
          setBusy(true);
          try {
            await onDeleteReview(confirmReview.productId, confirmReview.id);
            setConfirmReview(null);
          } finally {
            setBusy(false);
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmMsg)}
        title="Delete Inquiry"
        description={`Delete inquiry "${confirmMsg?.subject}" from ${confirmMsg?.name}?`}
        confirmLabel="Delete"
        destructive
        busy={busy}
        onCancel={() => setConfirmMsg(null)}
        onConfirm={async () => {
          if (!confirmMsg) return;
          setBusy(true);
          try {
            await onDeleteMessage(confirmMsg.id);
            setConfirmMsg(null);
          } finally {
            setBusy(false);
          }
        }}
      />
    </div>
  );
}
