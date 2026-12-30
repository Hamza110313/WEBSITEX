import { FormEvent, useState } from 'react';
import { Edit3, Eye, EyeOff, Plus, Trash2 } from 'lucide-react';
import type { BannerPlacement, BannerRecord } from '../../types/store';
import { ResilientImage } from '../ResilientImage';
import { ConfirmDialog, ImageUploadField, StatusBadge } from './AdminUiPrimitives';

interface AdminBannersTabProps {
  banners: BannerRecord[];
  onSave: (banner: Partial<BannerRecord>, isNew: boolean) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onNotify: (msg: string) => void;
}

const EMPTY_BANNER: Partial<BannerRecord> = {
  title: '',
  subtitle: '',
  ctaLabel: 'Explore Now',
  ctaLink: '/#catalog-anchor',
  imageUrl: '',
  placement: 'home_mid',
  active: true,
  sortOrder: 1,
};

export function AdminBannersTab({ banners, onSave, onDelete, onNotify }: AdminBannersTabProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Partial<BannerRecord>>(EMPTY_BANNER);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<BannerRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({ ...draft, id: editingId || undefined }, !editingId);
      setEditingId(null);
      setDraft({ ...EMPTY_BANNER, sortOrder: banners.length + 1 });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="lg:col-span-5 bg-white border border-[#E5E4E0] rounded-lg p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg font-semibold text-[#141413] flex items-center gap-2">
            <Plus className="w-4 h-4 text-[#1B4332]" aria-hidden="true" />
            <span>{editingId ? 'Edit Banner' : 'Add Promotional Banner'}</span>
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setDraft(EMPTY_BANNER);
              }}
              className="text-xs text-[#63625E] underline cursor-pointer"
            >
              Cancel
            </button>
          )}
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium">Banner Title</label>
          <input
            type="text"
            required
            value={draft.title || ''}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            placeholder="e.g. Winter Capsule Edit"
            className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs"
          />
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium">Subtitle</label>
          <textarea
            rows={2}
            value={draft.subtitle || ''}
            onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })}
            placeholder="Short promotional copy..."
            className="w-full p-3 rounded-md border border-[#E5E4E0] text-xs resize-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-medium">Button Label</label>
            <input
              type="text"
              value={draft.ctaLabel || ''}
              onChange={(e) => setDraft({ ...draft, ctaLabel: e.target.value })}
              className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Button Link</label>
            <input
              type="text"
              value={draft.ctaLink || ''}
              onChange={(e) => setDraft({ ...draft, ctaLink: e.target.value })}
              placeholder="/#catalog-anchor"
              className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-medium">Placement</label>
            <select
              value={draft.placement || 'home_mid'}
              onChange={(e) =>
                setDraft({ ...draft, placement: e.target.value as BannerPlacement })
              }
              className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs bg-white"
            >
              <option value="home_top">Homepage Top</option>
              <option value="home_mid">Homepage Mid Section</option>
              <option value="department_promo">Department Promo</option>
              <option value="announcement">Announcement Strip</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Order</label>
            <input
              type="number"
              min={0}
              max={999}
              value={draft.sortOrder ?? 1}
              onChange={(e) => setDraft({ ...draft, sortOrder: Number(e.target.value) })}
              className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs tabular-nums"
            />
          </div>
        </div>

        <ImageUploadField
          label="Banner Image"
          value={draft.imageUrl || ''}
          onChange={(url) => setDraft({ ...draft, imageUrl: url })}
          onNotify={onNotify}
        />

        <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={draft.active !== false}
            onChange={(e) => setDraft({ ...draft, active: e.target.checked })}
          />
          <span>Active (visible on storefront)</span>
        </label>

        <button
          type="submit"
          disabled={saving}
          className="w-full min-h-[42px] rounded-md bg-[#1B4332] hover:bg-[#143326] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
        >
          {saving ? 'Saving...' : editingId ? 'Update Banner' : 'Create Banner'}
        </button>
      </form>

      <div className="lg:col-span-7 bg-white border border-[#E5E4E0] rounded-lg overflow-hidden">
        <div className="p-4 border-b border-[#E5E4E0]">
          <h2 className="font-display text-base font-semibold text-[#141413]">
            Promotional Banners ({banners.length})
          </h2>
        </div>
        {banners.length === 0 ? (
          <p className="p-6 text-xs text-[#63625E]">
            No custom promotional banners added yet. Create one to showcase seasonal campaigns on the storefront.
          </p>
        ) : (
          <div className="divide-y divide-[#E5E4E0]">
            {banners.map((b) => (
              <div key={b.id} className="p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-16 h-11 rounded bg-[#F3F2EF] overflow-hidden shrink-0">
                    {b.imageUrl ? (
                      <ResilientImage
                        src={b.imageUrl}
                        alt={b.title}
                        className="w-full h-full object-cover"
                      />
                    ) : null}
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-xs font-semibold text-[#141413] truncate">{b.title}</p>
                      <StatusBadge tone={b.active ? 'green' : 'neutral'}>
                        {b.active ? 'Active' : 'Paused'}
                      </StatusBadge>
                    </div>
                    <p className="text-[11px] text-[#63625E] truncate">
                      {b.placement.replace('_', ' ')} · {b.ctaLabel} → {b.ctaLink}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void onSave({ ...b, active: !b.active }, false)}
                    aria-label={b.active ? `Pause ${b.title}` : `Activate ${b.title}`}
                    className="w-8 h-8 rounded border border-[#E5E4E0] hover:border-[#141413] flex items-center justify-center cursor-pointer"
                  >
                    {b.active ? (
                      <Eye className="w-3.5 h-3.5 text-[#1B4332]" aria-hidden="true" />
                    ) : (
                      <EyeOff className="w-3.5 h-3.5 text-[#63625E]" aria-hidden="true" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(b.id);
                      setDraft(b);
                    }}
                    aria-label={`Edit ${b.title}`}
                    className="w-8 h-8 rounded border border-[#E5E4E0] hover:border-[#141413] flex items-center justify-center cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(b)}
                    aria-label={`Delete ${b.title}`}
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

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete Banner"
        description={`Delete promotional banner "${confirmDelete?.title}"?`}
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
