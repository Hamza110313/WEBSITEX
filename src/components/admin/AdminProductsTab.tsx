import { FormEvent, useMemo, useState } from 'react';
import { Edit3, Eye, EyeOff, Plus, Search, Trash2 } from 'lucide-react';
import {
  DEPARTMENT_CATEGORIES,
  formatDepartmentLabel,
  formatPkr,
} from '../../data/catalogConfig';
import type { CategoryRecord, Department, Product } from '../../types/store';
import { ResilientImage } from '../ResilientImage';
import { ConfirmDialog, ImageUploadField, StatusBadge } from './AdminUiPrimitives';

interface AdminProductsTabProps {
  products: Product[];
  categories: CategoryRecord[];
  onSave: (product: Product, isNew: boolean) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onNotify: (msg: string) => void;
}

const EMPTY_DRAFT: Product = {
  id: '',
  sku: '',
  name: '',
  department: 'Women',
  category: 'Dresses',
  price: 8000,
  discountPercent: 25,
  stock: 25,
  sizes: ['XS', 'S', 'M', 'L', 'XL'],
  colors: ['Black', 'Ivory'],
  description: '',
  fabric: '100% Organic Cotton',
  imageUrl: '/src/assets/images/women_midi_dress_1795263008827.jpg',
  hoverImageUrl: '/src/assets/images/model_women_skirt_1794916346916.jpg',
  galleryUrls: [
    '/src/assets/images/women_midi_dress_1795263008827.jpg',
    '/src/assets/images/model_women_skirt_1794916346916.jpg',
    '/src/assets/images/women_skirt_detail_1794915660114.jpg',
  ],
  isNewArrival: true,
  isTrending: false,
  isBestSeller: false,
  status: 'active',
};

export function AdminProductsTab({
  products,
  categories,
  onSave,
  onDelete,
  onNotify,
}: AdminProductsTabProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Product>(EMPTY_DRAFT);
  const [sizesInput, setSizesInput] = useState('XS, S, M, L, XL');
  const [colorsInput, setColorsInput] = useState('Black, Ivory');
  const [saving, setSaving] = useState(false);

  const [deptFilter, setDeptFilter] = useState<'All' | Department>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | 'active' | 'archived'>('All');
  const [search, setSearch] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);

  const categoryOptions = useMemo(() => {
    const base = DEPARTMENT_CATEGORIES[draft.department] || [];
    const custom = categories
      .filter((c) => c.department === draft.department)
      .map((c) => c.name);
    return Array.from(new Set([...base, ...custom]));
  }, [categories, draft.department]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (deptFilter !== 'All' && p.department !== deptFilter) return false;
      if (statusFilter !== 'All' && p.status !== statusFilter) return false;
      if (q && !`${p.name} ${p.sku} ${p.category} ${p.department}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [products, deptFilter, statusFilter, search]);

  const updateGallerySlot = (idx: number, url: string) => {
    setDraft((prev) => {
      const next =
        prev.galleryUrls && prev.galleryUrls.length >= 3
          ? [...prev.galleryUrls]
          : [prev.imageUrl, prev.hoverImageUrl || prev.imageUrl, prev.imageUrl];
      next[idx] = url;
      return {
        ...prev,
        imageUrl: next[0] || prev.imageUrl,
        hoverImageUrl: next[1] || next[0] || prev.hoverImageUrl,
        galleryUrls: next,
      };
    });
  };

  const resetForm = () => {
    setEditingId(null);
    setDraft(EMPTY_DRAFT);
    setSizesInput('XS, S, M, L, XL');
    setColorsInput('Black, Ivory');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const parsedSizes = sizesInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 8);
      const parsedColors = colorsInput
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean)
        .slice(0, 8);
      const payload: Product = {
        ...draft,
        id:
          editingId ||
          draft.name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '') ||
          `prod-${Date.now().toString(36)}`,
        sizes: parsedSizes.length > 0 ? parsedSizes : ['M'],
        colors: parsedColors.length > 0 ? parsedColors : ['Black'],
      };
      await onSave(payload, !editingId);
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (p: Product) => {
    setEditingId(p.id);
    const gallery =
      p.galleryUrls && p.galleryUrls.length >= 3
        ? p.galleryUrls.slice(0, 3)
        : [p.imageUrl, p.hoverImageUrl || p.imageUrl, p.imageUrl];
    setDraft({ ...p, galleryUrls: gallery });
    setSizesInput(p.sizes.join(', '));
    setColorsInput(p.colors.join(', '));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleStatus = async (p: Product) => {
    const nextStatus = p.status === 'active' ? 'archived' : 'active';
    await onSave({ ...p, status: nextStatus }, false);
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await onDelete(confirmDelete.id);
      if (editingId === confirmDelete.id) resetForm();
      setConfirmDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Form */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="xl:col-span-5 bg-white border border-[#E5E4E0] rounded-lg p-5 space-y-4 min-w-0"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg font-semibold text-[#141413] flex items-center gap-2">
            <Plus className="w-4 h-4 text-[#1B4332]" aria-hidden="true" />
            <span>{editingId ? 'Edit Product' : 'Add New Product'}</span>
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs text-[#63625E] underline cursor-pointer"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-medium">Product Name</label>
            <input
              type="text"
              required
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              placeholder="e.g. Merino Polo Shirt"
              className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">SKU</label>
            <input
              type="text"
              required
              value={draft.sku}
              onChange={(e) => setDraft({ ...draft, sku: e.target.value })}
              placeholder="KV-M-201"
              className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-medium">Department</label>
            <select
              value={draft.department}
              onChange={(e) => {
                const nextDept = e.target.value as Department;
                const nextCat = DEPARTMENT_CATEGORIES[nextDept]?.[0] || 'Apparel';
                setDraft({ ...draft, department: nextDept, category: nextCat });
              }}
              className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs bg-white"
            >
              <option value="Men">Men</option>
              <option value="Women">Women</option>
              <option value="Kids">Teens</option>
              <option value="Beauty">Beauty &amp; Makeup</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Category</label>
            <select
              value={draft.category}
              onChange={(e) => setDraft({ ...draft, category: e.target.value })}
              className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs bg-white"
            >
              {categoryOptions.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-medium">Price (PKR)</label>
            <input
              type="number"
              min={1}
              max={100000}
              required
              value={draft.price}
              onChange={(e) => setDraft({ ...draft, price: Number(e.target.value) })}
              className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs tabular-nums"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Discount (%)</label>
            <input
              type="number"
              min={0}
              max={85}
              value={draft.discountPercent}
              onChange={(e) => setDraft({ ...draft, discountPercent: Number(e.target.value) })}
              className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs tabular-nums"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Stock Qty</label>
            <input
              type="number"
              min={0}
              max={10000}
              required
              value={draft.stock}
              onChange={(e) => setDraft({ ...draft, stock: Number(e.target.value) })}
              className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-medium">Sizes (comma-separated)</label>
            <input
              type="text"
              value={sizesInput}
              onChange={(e) => setSizesInput(e.target.value)}
              className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Colors (comma-separated)</label>
            <input
              type="text"
              value={colorsInput}
              onChange={(e) => setColorsInput(e.target.value)}
              className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs"
            />
          </div>
        </div>

        <div className="space-y-2.5">
          <p className="text-xs font-medium text-[#141413]">
            Product Photos (PNG, JPEG, WebP, or AVIF up to 5 MB)
          </p>
          {[
            { idx: 0, label: 'Photo 1 (Primary Studio)' },
            { idx: 1, label: 'Photo 2 (Lookbook / Hover)' },
            { idx: 2, label: 'Photo 3 (Fabric Detail)' },
          ].map((slot) => (
            <ImageUploadField
              key={slot.idx}
              label={slot.label}
              value={draft.galleryUrls?.[slot.idx] || draft.imageUrl}
              onChange={(url) => updateGallerySlot(slot.idx, url)}
              onNotify={onNotify}
            />
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-medium">Fabric Composition</label>
            <input
              type="text"
              value={draft.fabric}
              onChange={(e) => setDraft({ ...draft, fabric: e.target.value })}
              placeholder="100% Virgin Wool"
              className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Visibility</label>
            <select
              value={draft.status}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  status: e.target.value === 'archived' ? 'archived' : 'active',
                })
              }
              className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs bg-white"
            >
              <option value="active">Active (Published)</option>
              <option value="archived">Archived (Hidden)</option>
            </select>
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium">Description</label>
          <textarea
            rows={3}
            required
            value={draft.description}
            onChange={(e) => setDraft({ ...draft, description: e.target.value })}
            placeholder="Describe tailoring, silhouette, and care instructions..."
            className="w-full p-3 rounded-md border border-[#E5E4E0] text-xs resize-none"
          />
        </div>

        <div className="flex flex-wrap gap-4 text-xs">
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.isNewArrival}
              onChange={(e) => setDraft({ ...draft, isNewArrival: e.target.checked })}
            />
            <span>New Arrival</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.isTrending}
              onChange={(e) => setDraft({ ...draft, isTrending: e.target.checked })}
            />
            <span>Trending</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.isBestSeller}
              onChange={(e) => setDraft({ ...draft, isBestSeller: e.target.checked })}
            />
            <span>Best Seller</span>
          </label>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full min-h-[42px] rounded-md bg-[#1B4332] hover:bg-[#143326] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
        >
          {saving ? 'Saving...' : editingId ? 'Save Product Changes' : 'Publish Product'}
        </button>
      </form>

      {/* Catalog List */}
      <div className="xl:col-span-7 bg-white border border-[#E5E4E0] rounded-lg overflow-hidden min-w-0">
        <div className="p-4 border-b border-[#E5E4E0] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-[#141413]">
              Products Catalog ({filtered.length})
            </h2>
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'All' | 'active' | 'archived')
              }
              aria-label="Filter by status"
              className="h-8 px-2.5 rounded border border-[#E5E4E0] bg-white text-xs"
            >
              <option value="All">All Statuses</option>
              <option value="active">Active</option>
              <option value="archived">Archived</option>
            </select>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search
                className="w-3.5 h-3.5 text-[#63625E] absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, SKU, or category..."
                className="w-full h-9 pl-8 pr-3 rounded-md border border-[#E5E4E0] text-xs"
              />
            </div>
            <div className="flex flex-wrap gap-1">
              {(['All', 'Men', 'Women', 'Kids', 'Beauty'] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDeptFilter(d)}
                  className={`px-2.5 h-9 rounded text-xs font-medium cursor-pointer ${
                    deptFilter === d
                      ? 'bg-[#141413] text-white'
                      : 'bg-[#F3F2EF] text-[#63625E]'
                  }`}
                >
                  {d === 'All' ? 'All' : formatDepartmentLabel(d)}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="divide-y divide-[#E5E4E0] max-h-[760px] overflow-y-auto">
          {filtered.length === 0 ? (
            <p className="p-6 text-xs text-[#63625E]">No products match your filters.</p>
          ) : (
            filtered.map((p) => (
              <div key={p.id} className="p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-14 h-12 rounded bg-[#F3F2EF] overflow-hidden shrink-0">
                    <ResilientImage
                      src={p.imageUrl}
                      alt={p.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-xs font-semibold text-[#141413] truncate">{p.name}</p>
                      <StatusBadge tone={p.status === 'active' ? 'green' : 'neutral'}>
                        {p.status}
                      </StatusBadge>
                    </div>
                    <p className="text-[11px] text-[#63625E] tabular-nums">
                      {formatDepartmentLabel(p.department)} · {p.category} · {formatPkr(p.price)}
                      {p.discountPercent > 0 ? ` (-${p.discountPercent}%)` : ''} · Stock{' '}
                      <span className={p.stock <= 15 ? 'font-semibold text-amber-700' : ''}>
                        {p.stock}
                      </span>
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleToggleStatus(p)}
                    aria-label={p.status === 'active' ? `Archive ${p.name}` : `Publish ${p.name}`}
                    title={p.status === 'active' ? 'Archive (hide from store)' : 'Publish to store'}
                    className="w-8 h-8 rounded border border-[#E5E4E0] hover:border-[#141413] flex items-center justify-center cursor-pointer"
                  >
                    {p.status === 'active' ? (
                      <Eye className="w-3.5 h-3.5 text-[#1B4332]" aria-hidden="true" />
                    ) : (
                      <EyeOff className="w-3.5 h-3.5 text-[#63625E]" aria-hidden="true" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleEdit(p)}
                    aria-label={`Edit ${p.name}`}
                    className="w-8 h-8 rounded border border-[#E5E4E0] hover:border-[#141413] flex items-center justify-center cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(p)}
                    aria-label={`Delete ${p.name}`}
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
        title="Delete Product"
        description={`Are you sure you want to permanently remove "${confirmDelete?.name}" from the catalog?`}
        confirmLabel="Delete Product"
        destructive
        busy={deleting}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
