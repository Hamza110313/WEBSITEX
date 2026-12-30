import { FormEvent, useState } from 'react';
import { Edit3, Eye, EyeOff, Plus, Trash2, X } from 'lucide-react';
import { formatDepartmentLabel, formatPkr } from '../../data/catalogConfig';
import type { Department, Product, ShopTheLookOutfit } from '../../types/store';
import { ResilientImage } from '../ResilientImage';
import { ConfirmDialog, ImageUploadField, StatusBadge } from './AdminUiPrimitives';

interface AdminShopTheLookTabProps {
  outfits: ShopTheLookOutfit[];
  products: Product[];
  onSave: (outfit: Partial<ShopTheLookOutfit>, isNew: boolean) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onNotify: (msg: string) => void;
}

const EMPTY_OUTFIT: Partial<ShopTheLookOutfit> = {
  title: '',
  subtitle: '',
  description: '',
  department: 'Women',
  imageUrl: '',
  productIds: [],
  active: true,
  sortOrder: 1,
};

export function AdminShopTheLookTab({
  outfits,
  products,
  onSave,
  onDelete,
  onNotify,
}: AdminShopTheLookTabProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Partial<ShopTheLookOutfit>>(EMPTY_OUTFIT);
  const [productSearch, setProductSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<ShopTheLookOutfit | null>(null);
  const [deleting, setDeleting] = useState(false);

  const selectedIds = draft.productIds || [];
  const selectableProducts = products.filter((p) => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return true;
    return `${p.name} ${p.sku} ${p.category} ${p.department}`.toLowerCase().includes(q);
  });

  const toggleProduct = (id: string) => {
    setDraft((prev) => {
      const list = prev.productIds || [];
      const exists = list.includes(id);
      return {
        ...prev,
        productIds: exists ? list.filter((x) => x !== id) : [...list, id].slice(0, 12),
      };
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({ ...draft, id: editingId || undefined }, !editingId);
      setEditingId(null);
      setDraft({ ...EMPTY_OUTFIT, sortOrder: outfits.length + 1 });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="xl:col-span-5 bg-white border border-[#E5E4E0] rounded-lg p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg font-semibold text-[#141413] flex items-center gap-2">
            <Plus className="w-4 h-4 text-[#1B4332]" aria-hidden="true" />
            <span>{editingId ? 'Edit Outfit Look' : 'Create Shop the Look Outfit'}</span>
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setDraft(EMPTY_OUTFIT);
              }}
              className="text-xs text-[#63625E] underline cursor-pointer"
            >
              Cancel
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-medium">Outfit Title</label>
            <input
              type="text"
              required
              value={draft.title || ''}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              placeholder="e.g. Alpine Commuter Look"
              className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Department</label>
            <select
              value={draft.department || 'Women'}
              onChange={(e) =>
                setDraft({ ...draft, department: e.target.value as Department })
              }
              className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs bg-white"
            >
              <option value="Men">Men</option>
              <option value="Women">Women</option>
              <option value="Kids">Teens</option>
              <option value="Beauty">Beauty &amp; Makeup</option>
            </select>
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium">Subtitle / Occasion</label>
          <input
            type="text"
            value={draft.subtitle || ''}
            onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })}
            placeholder="e.g. Tailored wool & cashmere layering"
            className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs"
          />
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium">Styling Description</label>
          <textarea
            rows={2}
            value={draft.description || ''}
            onChange={(e) => setDraft({ ...draft, description: e.target.value })}
            placeholder="Explain how these pieces work together..."
            className="w-full p-3 rounded-md border border-[#E5E4E0] text-xs resize-none"
          />
        </div>

        <ImageUploadField
          label="Outfit Editorial Image"
          value={draft.imageUrl || ''}
          onChange={(url) => setDraft({ ...draft, imageUrl: url })}
          onNotify={onNotify}
        />

        {/* Selected Products Pills */}
        <div className="space-y-2">
          <label className="text-xs font-semibold text-[#141413]">
            Linked Products ({selectedIds.length}/12)
          </label>
          {selectedIds.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {selectedIds.map((pid) => {
                const prod = products.find((p) => p.id === pid);
                return (
                  <span
                    key={pid}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#F3F2EF] border border-[#E5E4E0] text-[11px]"
                  >
                    <span className="truncate max-w-[140px]">{prod?.name || pid}</span>
                    <button
                      type="button"
                      onClick={() => toggleProduct(pid)}
                      aria-label={`Remove ${prod?.name || pid}`}
                      className="text-[#63625E] hover:text-red-700 cursor-pointer"
                    >
                      <X className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </span>
                );
              })}
            </div>
          )}

          <input
            type="search"
            value={productSearch}
            onChange={(e) => setProductSearch(e.target.value)}
            placeholder="Search products to attach..."
            className="w-full h-9 px-3 rounded-md border border-[#E5E4E0] text-xs"
          />
          <div className="max-h-44 overflow-y-auto divide-y divide-[#E5E4E0] border border-[#E5E4E0] rounded-md">
            {selectableProducts.slice(0, 40).map((p) => {
              const checked = selectedIds.includes(p.id);
              return (
                <label
                  key={p.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 text-xs hover:bg-[#FAFAFA] cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleProduct(p.id)}
                    />
                    <span className="truncate">{p.name}</span>
                  </div>
                  <span className="text-[11px] text-[#63625E] tabular-nums shrink-0">
                    {formatPkr(p.price)}
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={draft.active !== false}
            onChange={(e) => setDraft({ ...draft, active: e.target.checked })}
          />
          <span>Published on storefront</span>
        </label>

        <button
          type="submit"
          disabled={saving}
          className="w-full min-h-[42px] rounded-md bg-[#1B4332] hover:bg-[#143326] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
        >
          {saving ? 'Saving Outfit...' : editingId ? 'Update Outfit' : 'Publish Outfit'}
        </button>
      </form>

      <div className="xl:col-span-7 bg-white border border-[#E5E4E0] rounded-lg overflow-hidden">
        <div className="p-4 border-b border-[#E5E4E0]">
          <h2 className="font-display text-base font-semibold text-[#141413]">
            Shop the Look Outfits ({outfits.length})
          </h2>
        </div>
        {outfits.length === 0 ? (
          <p className="p-6 text-xs text-[#63625E]">
            No outfits created yet. Bundle products together so customers can inspect and buy individual pieces straight from a look.
          </p>
        ) : (
          <div className="divide-y divide-[#E5E4E0]">
            {outfits.map((outfit) => {
              const attached = outfit.productIds
                .map((pid) => products.find((p) => p.id === pid))
                .filter((p): p is Product => Boolean(p));
              return (
                <div key={outfit.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-16 h-16 rounded bg-[#F3F2EF] overflow-hidden shrink-0">
                        {outfit.imageUrl ? (
                          <ResilientImage
                            src={outfit.imageUrl}
                            alt={outfit.title}
                            className="w-full h-full object-cover"
                          />
                        ) : null}
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-semibold text-[#141413] truncate">
                            {outfit.title}
                          </h3>
                          <StatusBadge tone={outfit.active ? 'green' : 'neutral'}>
                            {outfit.active ? 'Active' : 'Hidden'}
                          </StatusBadge>
                        </div>
                        <p className="text-[11px] text-[#63625E]">
                          {formatDepartmentLabel(outfit.department)} · {outfit.productIds.length} linked item(s)
                        </p>
                        {outfit.subtitle && (
                          <p className="text-xs text-[#63625E] truncate">{outfit.subtitle}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void onSave({ ...outfit, active: !outfit.active }, false)}
                        aria-label={outfit.active ? `Hide ${outfit.title}` : `Show ${outfit.title}`}
                        className="w-8 h-8 rounded border border-[#E5E4E0] hover:border-[#141413] flex items-center justify-center cursor-pointer"
                      >
                        {outfit.active ? (
                          <Eye className="w-3.5 h-3.5 text-[#1B4332]" aria-hidden="true" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5 text-[#63625E]" aria-hidden="true" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(outfit.id);
                          setDraft(outfit);
                        }}
                        aria-label={`Edit ${outfit.title}`}
                        className="w-8 h-8 rounded border border-[#E5E4E0] hover:border-[#141413] flex items-center justify-center cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(outfit)}
                        aria-label={`Delete ${outfit.title}`}
                        className="w-8 h-8 rounded border border-[#E5E4E0] hover:border-red-600 text-red-700 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  {attached.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pl-0 sm:pl-[76px]">
                      {attached.map((p) => (
                        <span
                          key={p.id}
                          className="text-[11px] px-2 py-0.5 rounded bg-[#FAFAFA] border border-[#E5E4E0] text-[#63625E]"
                        >
                          {p.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete Outfit"
        description={`Delete Shop the Look outfit "${confirmDelete?.title}"? Individual products remain intact.`}
        confirmLabel="Delete"
        destructive
        busy={deleting}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={async () => {
          if (!confirmDelete) return;
          setDeleting(true);
          try {
            await onDelete(confirmDelete.id);
            setConfirmDelete(null);
          } finally {
            setDeleting(false);
          }
        }}
      />
    </div>
  );
}
