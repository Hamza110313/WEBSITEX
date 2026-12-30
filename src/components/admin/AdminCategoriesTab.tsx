import { FormEvent, useState } from 'react';
import { Edit3, Eye, EyeOff, Plus, Trash2 } from 'lucide-react';
import { formatDepartmentLabel } from '../../data/catalogConfig';
import type { CategoryRecord, Department } from '../../types/store';
import { ResilientImage } from '../ResilientImage';
import { ConfirmDialog, ImageUploadField, StatusBadge } from './AdminUiPrimitives';

interface AdminCategoriesTabProps {
  categories: CategoryRecord[];
  onSave: (cat: Partial<CategoryRecord>, isNew: boolean) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onNotify: (msg: string) => void;
}

const EMPTY_CATEGORY: Partial<CategoryRecord> = {
  name: '',
  department: 'Women',
  slug: '',
  description: '',
  imageUrl: '',
  visible: true,
  sortOrder: 1,
};

export function AdminCategoriesTab({
  categories,
  onSave,
  onDelete,
  onNotify,
}: AdminCategoriesTabProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Partial<CategoryRecord>>(EMPTY_CATEGORY);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<CategoryRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(
        {
          ...draft,
          id: editingId || undefined,
          slug:
            draft.slug ||
            `${draft.department || 'men'}-${draft.name || ''}`
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '-'),
        },
        !editingId
      );
      setEditingId(null);
      setDraft({ ...EMPTY_CATEGORY, sortOrder: categories.length + 1 });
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
            <span>{editingId ? 'Edit Category' : 'Add Category'}</span>
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setDraft(EMPTY_CATEGORY);
              }}
              className="text-xs text-[#63625E] underline cursor-pointer"
            >
              Cancel
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-medium">Category Name</label>
            <input
              type="text"
              required
              value={draft.name || ''}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              placeholder="e.g. Outerwear"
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-medium">URL Slug</label>
            <input
              type="text"
              value={draft.slug || ''}
              onChange={(e) => setDraft({ ...draft, slug: e.target.value })}
              placeholder="women-outerwear"
              className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs font-mono"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Display Order</label>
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

        <div className="space-y-1">
          <label className="text-xs font-medium">Description</label>
          <textarea
            rows={2}
            value={draft.description || ''}
            onChange={(e) => setDraft({ ...draft, description: e.target.value })}
            placeholder="Brief description shown in category cards..."
            className="w-full p-3 rounded-md border border-[#E5E4E0] text-xs resize-none"
          />
        </div>

        <ImageUploadField
          label="Category Image"
          value={draft.imageUrl || ''}
          onChange={(url) => setDraft({ ...draft, imageUrl: url })}
          onNotify={onNotify}
        />

        <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={draft.visible !== false}
            onChange={(e) => setDraft({ ...draft, visible: e.target.checked })}
          />
          <span>Visible on storefront</span>
        </label>

        <button
          type="submit"
          disabled={saving}
          className="w-full min-h-[42px] rounded-md bg-[#1B4332] hover:bg-[#143326] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
        >
          {saving ? 'Saving...' : editingId ? 'Save Category' : 'Create Category'}
        </button>
      </form>

      <div className="lg:col-span-7 bg-white border border-[#E5E4E0] rounded-lg overflow-hidden">
        <div className="p-4 border-b border-[#E5E4E0]">
          <h2 className="font-display text-base font-semibold text-[#141413]">
            Categories ({categories.length})
          </h2>
        </div>
        <div className="divide-y divide-[#E5E4E0] max-h-[640px] overflow-y-auto">
          {categories.length === 0 ? (
            <p className="p-5 text-xs text-[#63625E]">No categories created yet.</p>
          ) : (
            categories.map((cat) => (
              <div key={cat.id} className="p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-12 h-10 rounded bg-[#F3F2EF] overflow-hidden shrink-0">
                    {cat.imageUrl ? (
                      <ResilientImage
                        src={cat.imageUrl}
                        alt={cat.name}
                        className="w-full h-full object-cover"
                      />
                    ) : null}
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-semibold text-[#141413] truncate">{cat.name}</p>
                      <StatusBadge tone={cat.visible ? 'green' : 'neutral'}>
                        {cat.visible ? 'Visible' : 'Hidden'}
                      </StatusBadge>
                    </div>
                    <p className="text-[11px] text-[#63625E] truncate">
                      {formatDepartmentLabel(cat.department)} · #{cat.sortOrder} · {cat.slug}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void onSave({ ...cat, visible: !cat.visible }, false)}
                    aria-label={cat.visible ? `Hide ${cat.name}` : `Show ${cat.name}`}
                    className="w-8 h-8 rounded border border-[#E5E4E0] hover:border-[#141413] flex items-center justify-center cursor-pointer"
                  >
                    {cat.visible ? (
                      <Eye className="w-3.5 h-3.5 text-[#1B4332]" aria-hidden="true" />
                    ) : (
                      <EyeOff className="w-3.5 h-3.5 text-[#63625E]" aria-hidden="true" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(cat.id);
                      setDraft(cat);
                    }}
                    aria-label={`Edit ${cat.name}`}
                    className="w-8 h-8 rounded border border-[#E5E4E0] hover:border-[#141413] flex items-center justify-center cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(cat)}
                    aria-label={`Delete ${cat.name}`}
                    className="w-8 h-8 rounded border border-[#E5E4E0] hover:border-red-600 text-red-700 flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete Category"
        description={`Remove category "${confirmDelete?.name}"? Existing products will keep their current text label.`}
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
