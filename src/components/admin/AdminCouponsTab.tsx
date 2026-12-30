import { FormEvent, useEffect, useState } from 'react';
import { Edit3, Plus, Trash2 } from 'lucide-react';
import { formatPkr } from '../../data/catalogConfig';
import type { CouponDiscountType, CouponRecord, StoreConfig } from '../../types/store';
import { ConfirmDialog, StatusBadge } from './AdminUiPrimitives';

interface AdminCouponsTabProps {
  coupons: CouponRecord[];
  config: StoreConfig;
  onSaveCoupon: (coupon: Partial<CouponRecord>, isNew: boolean) => Promise<void>;
  onDeleteCoupon: (id: string) => Promise<void>;
  onSaveGlobalDiscount: (patch: Partial<StoreConfig>) => Promise<void>;
}

const EMPTY_COUPON: Partial<CouponRecord> = {
  code: '',
  description: '',
  discountType: 'percent',
  discountValue: 15,
  minOrderAmount: 0,
  usageLimit: 0,
  expiresAt: '',
  active: true,
};

export function AdminCouponsTab({
  coupons,
  config,
  onSaveCoupon,
  onDeleteCoupon,
  onSaveGlobalDiscount,
}: AdminCouponsTabProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Partial<CouponRecord>>(EMPTY_COUPON);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<CouponRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [globalForm, setGlobalForm] = useState({
    globalDiscountPercent: config.globalDiscountPercent,
    promoCode: config.promoCode,
    promoCodePercent: config.promoCodePercent,
  });

  useEffect(() => {
    setGlobalForm({
      globalDiscountPercent: config.globalDiscountPercent,
      promoCode: config.promoCode,
      promoCodePercent: config.promoCodePercent,
    });
  }, [config.globalDiscountPercent, config.promoCode, config.promoCodePercent]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveCoupon({ ...draft, id: editingId || undefined }, !editingId);
      setEditingId(null);
      setDraft(EMPTY_COUPON);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void onSaveGlobalDiscount(globalForm);
        }}
        className="bg-white border border-[#E5E4E0] rounded-lg p-5 space-y-4"
      >
        <div>
          <h2 className="font-display text-lg font-semibold text-[#141413]">
            Global Storewide Discount &amp; Featured Promo
          </h2>
          <p className="text-xs text-[#63625E]">
            Apply a flat storewide sale percentage and highlight a default promo code in checkout.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div className="space-y-1">
            <label className="text-xs font-medium">Global Sale (%)</label>
            <input
              type="number"
              min={0}
              max={80}
              value={globalForm.globalDiscountPercent}
              onChange={(e) =>
                setGlobalForm({ ...globalForm, globalDiscountPercent: Number(e.target.value) })
              }
              className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs tabular-nums"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Default Promo Code</label>
            <input
              type="text"
              value={globalForm.promoCode}
              onChange={(e) =>
                setGlobalForm({ ...globalForm, promoCode: e.target.value.toUpperCase() })
              }
              className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs font-mono"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Default Promo (%)</label>
            <input
              type="number"
              min={0}
              max={80}
              value={globalForm.promoCodePercent}
              onChange={(e) =>
                setGlobalForm({ ...globalForm, promoCodePercent: Number(e.target.value) })
              }
              className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs tabular-nums"
            />
          </div>
          <button
            type="submit"
            className="h-10 px-4 rounded-md bg-[#1B4332] hover:bg-[#143326] text-white text-xs font-semibold cursor-pointer"
          >
            Save Storewide Rules
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="lg:col-span-5 bg-white border border-[#E5E4E0] rounded-lg p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-semibold text-[#141413] flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#1B4332]" aria-hidden="true" />
              <span>{editingId ? 'Edit Coupon Code' : 'Create Coupon Code'}</span>
            </h3>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setDraft(EMPTY_COUPON);
                }}
                className="text-xs text-[#63625E] underline cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium">Coupon Code</label>
            <input
              type="text"
              required
              value={draft.code || ''}
              onChange={(e) => setDraft({ ...draft, code: e.target.value.toUpperCase() })}
              placeholder="e.g. WINTER20"
              className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs font-mono"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium">Description</label>
            <input
              type="text"
              value={draft.description || ''}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              placeholder="20% off orders over PKR 15,000"
              className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium">Type</label>
              <select
                value={draft.discountType || 'percent'}
                onChange={(e) =>
                  setDraft({ ...draft, discountType: e.target.value as CouponDiscountType })
                }
                className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs bg-white"
              >
                <option value="percent">Percentage (%)</option>
                <option value="fixed">Fixed Amount (PKR)</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Value</label>
              <input
                type="number"
                min={1}
                required
                value={draft.discountValue ?? 10}
                onChange={(e) => setDraft({ ...draft, discountValue: Number(e.target.value) })}
                className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium">Min Order (PKR)</label>
              <input
                type="number"
                min={0}
                value={draft.minOrderAmount ?? 0}
                onChange={(e) => setDraft({ ...draft, minOrderAmount: Number(e.target.value) })}
                className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Expiry Date</label>
              <input
                type="date"
                value={draft.expiresAt || ''}
                onChange={(e) => setDraft({ ...draft, expiresAt: e.target.value })}
                className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={draft.active !== false}
              onChange={(e) => setDraft({ ...draft, active: e.target.checked })}
            />
            <span>Active at checkout</span>
          </label>

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[42px] rounded-md bg-[#1B4332] hover:bg-[#143326] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
          >
            {saving ? 'Saving...' : editingId ? 'Update Coupon' : 'Create Coupon'}
          </button>
        </form>

        <div className="lg:col-span-7 bg-white border border-[#E5E4E0] rounded-lg overflow-hidden">
          <div className="p-4 border-b border-[#E5E4E0]">
            <h3 className="font-display text-base font-semibold text-[#141413]">
              Active &amp; Saved Coupons ({coupons.length})
            </h3>
          </div>
          {coupons.length === 0 ? (
            <p className="p-6 text-xs text-[#63625E]">No custom coupon codes created yet.</p>
          ) : (
            <div className="divide-y divide-[#E5E4E0]">
              {coupons.map((c) => (
                <div key={c.id} className="p-4 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-[#141413]">{c.code}</span>
                      <StatusBadge tone={c.active ? 'green' : 'neutral'}>
                        {c.active ? 'Active' : 'Disabled'}
                      </StatusBadge>
                      <span className="font-semibold text-[#1B4332] tabular-nums">
                        {c.discountType === 'percent'
                          ? `${c.discountValue}% off`
                          : `${formatPkr(c.discountValue)} off`}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#63625E] truncate">
                      {c.description || 'Store coupon'}
                      {c.minOrderAmount > 0 ? ` · Min ${formatPkr(c.minOrderAmount)}` : ''}
                      {c.expiresAt ? ` · Exp ${c.expiresAt}` : ''}
                      {c.usageCount > 0 ? ` · Used ${c.usageCount}x` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(c.id);
                        setDraft(c);
                      }}
                      aria-label={`Edit ${c.code}`}
                      className="w-8 h-8 rounded border border-[#E5E4E0] hover:border-[#141413] flex items-center justify-center cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(c)}
                      aria-label={`Delete ${c.code}`}
                      className="w-8 h-8 rounded border border-[#E5E4E0] hover:border-red-600 text-red-700 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete Coupon"
        description={`Delete coupon code "${confirmDelete?.code}"?`}
        confirmLabel="Delete"
        destructive
        busy={deleting}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={async () => {
          if (!confirmDelete) return;
          setDeleting(true);
          try {
            await onDeleteCoupon(confirmDelete.id);
            setConfirmDelete(null);
          } finally {
            setDeleting(false);
          }
        }}
      />
    </div>
  );
}
