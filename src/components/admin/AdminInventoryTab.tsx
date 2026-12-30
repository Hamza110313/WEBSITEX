import { useMemo, useState } from 'react';
import { AlertTriangle, Check, Search } from 'lucide-react';
import { formatDepartmentLabel, formatPkr } from '../../data/catalogConfig';
import type { Product } from '../../types/store';
import { ResilientImage } from '../ResilientImage';
import { StatusBadge } from './AdminUiPrimitives';

interface AdminInventoryTabProps {
  products: Product[];
  onBulkUpdate: (updates: { id: string; stock: number; snapshot: Product }[]) => Promise<void>;
}

export function AdminInventoryTab({ products, onBulkUpdate }: AdminInventoryTabProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'low' | 'out'>('all');
  const [edits, setEdits] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products
      .filter((p) => {
        if (filter === 'low' && p.stock > 15) return false;
        if (filter === 'out' && p.stock > 0) return false;
        if (q && !`${p.name} ${p.sku} ${p.category}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => a.stock - b.stock);
  }, [products, search, filter]);

  const pendingCount = Object.keys(edits).length;
  const lowCount = products.filter((p) => p.stock > 0 && p.stock <= 15).length;
  const outCount = products.filter((p) => p.stock === 0).length;
  const totalUnits = products.reduce((s, p) => s + p.stock, 0);

  const handleSaveAll = async () => {
    const updates = Object.entries(edits)
      .map(([id, stock]) => {
        const snapshot = products.find((p) => p.id === id);
        return snapshot ? { id, stock: Math.max(0, Math.round(stock)), snapshot } : null;
      })
      .filter((u): u is { id: string; stock: number; snapshot: Product } => Boolean(u));
    if (updates.length === 0) return;
    setSaving(true);
    try {
      await onBulkUpdate(updates);
      setEdits({});
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E5E4E0] rounded-lg p-4">
          <p className="text-xs text-[#63625E]">Total Units in Stock</p>
          <p className="font-display text-2xl font-semibold text-[#141413] tabular-nums">
            {totalUnits}
          </p>
        </div>
        <div className="bg-white border border-[#E5E4E0] rounded-lg p-4">
          <p className="text-xs text-[#63625E]">Low Stock (1–15 units)</p>
          <p className="font-display text-2xl font-semibold text-amber-700 tabular-nums">
            {lowCount}
          </p>
        </div>
        <div className="bg-white border border-[#E5E4E0] rounded-lg p-4">
          <p className="text-xs text-[#63625E]">Out of Stock (0 units)</p>
          <p className="font-display text-2xl font-semibold text-red-700 tabular-nums">
            {outCount}
          </p>
        </div>
      </div>

      <div className="bg-white border border-[#E5E4E0] rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search
              className="w-3.5 h-3.5 text-[#63625E] absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search SKU or product..."
              className="h-9 pl-8 pr-3 rounded-md border border-[#E5E4E0] text-xs w-56"
            />
          </div>
          {(['all', 'low', 'out'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`h-9 px-3 rounded text-xs font-medium cursor-pointer ${
                filter === f ? 'bg-[#141413] text-white' : 'bg-[#F3F2EF] text-[#63625E]'
              }`}
            >
              {f === 'all' ? 'All Items' : f === 'low' ? 'Low Stock' : 'Out of Stock'}
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={pendingCount === 0 || saving}
          onClick={() => void handleSaveAll()}
          className="h-9 px-4 rounded-md bg-[#1B4332] hover:bg-[#143326] disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Check className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{saving ? 'Saving...' : `Save Stock Changes (${pendingCount})`}</span>
        </button>
      </div>

      <div className="bg-white border border-[#E5E4E0] rounded-lg overflow-hidden">
        <div className="divide-y divide-[#E5E4E0] max-h-[640px] overflow-y-auto">
          {filtered.map((p) => {
            const val = edits[p.id] ?? p.stock;
            const changed = edits[p.id] !== undefined && edits[p.id] !== p.stock;
            return (
              <div key={p.id} className="p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-10 rounded bg-[#F3F2EF] overflow-hidden shrink-0">
                    <ResilientImage
                      src={p.imageUrl}
                      alt={p.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-[#141413] truncate">{p.name}</p>
                    <p className="text-[11px] text-[#63625E] font-mono">
                      {p.sku} · {formatDepartmentLabel(p.department)} · {formatPkr(p.price)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  {val === 0 ? (
                    <StatusBadge tone="red">Out</StatusBadge>
                  ) : val <= 15 ? (
                    <StatusBadge tone="amber">
                      <AlertTriangle className="w-3 h-3 mr-1" aria-hidden="true" />
                      Low
                    </StatusBadge>
                  ) : (
                    <StatusBadge tone="green">Healthy</StatusBadge>
                  )}
                  <input
                    type="number"
                    min={0}
                    max={10000}
                    value={val}
                    aria-label={`Stock quantity for ${p.name}`}
                    onChange={(e) =>
                      setEdits((prev) => ({
                        ...prev,
                        [p.id]: Math.max(0, Math.round(Number(e.target.value || 0))),
                      }))
                    }
                    className={`w-20 h-9 px-2.5 rounded border text-xs tabular-nums ${
                      changed ? 'border-[#1B4332] bg-[#D8F3DC]/20' : 'border-[#E5E4E0]'
                    }`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
