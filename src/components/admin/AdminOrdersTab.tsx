import { useMemo, useState } from 'react';
import { Check, Eye, Search, X } from 'lucide-react';
import { formatPkr } from '../../data/catalogConfig';
import type { Order, OrderPaymentStatus, OrderStatus } from '../../types/store';
import { ResilientImage } from '../ResilientImage';
import { StatusBadge } from './AdminUiPrimitives';

interface AdminOrdersTabProps {
  orders: Order[];
  onUpdateOrder: (
    orderId: string,
    payload: {
      status: OrderStatus;
      paymentStatus: OrderPaymentStatus;
      trackingCode: string;
      shippingNotes?: string;
    },
    snapshot: Order
  ) => Promise<void>;
}

export function AdminOrdersTab({ orders, onUpdateOrder }: AdminOrdersTabProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | OrderStatus>('All');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [drafts, setDrafts] = useState<
    Record<
      string,
      {
        status: OrderStatus;
        paymentStatus: OrderPaymentStatus;
        trackingCode: string;
        shippingNotes: string;
      }
    >
  >({});
  const [savingId, setSavingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'All' && o.status !== statusFilter) return false;
      if (
        q &&
        !`${o.orderNumber} ${o.customerName} ${o.customerEmail} ${o.city} ${o.trackingCode}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [orders, search, statusFilter]);

  const getDraft = (ord: Order) =>
    drafts[ord.id] || {
      status: ord.status,
      paymentStatus: ord.paymentStatus || (ord.paymentMethod === 'Cash on Delivery' ? 'pending' : 'paid'),
      trackingCode: ord.trackingCode,
      shippingNotes: ord.shippingNotes || '',
    };

  const setDraft = (
    ord: Order,
    patch: Partial<{
      status: OrderStatus;
      paymentStatus: OrderPaymentStatus;
      trackingCode: string;
      shippingNotes: string;
    }>
  ) => {
    const current = getDraft(ord);
    setDrafts((prev) => ({ ...prev, [ord.id]: { ...current, ...patch } }));
  };

  const handleSave = async (ord: Order) => {
    setSavingId(ord.id);
    try {
      await onUpdateOrder(ord.id, getDraft(ord), ord);
    } finally {
      setSavingId(null);
    }
  };

  const statusTone = (status: OrderStatus) => {
    if (status === 'delivered') return 'green';
    if (status === 'shipped') return 'blue';
    if (status === 'cancelled') return 'red';
    return 'amber';
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-[#E5E4E0] rounded-lg p-4 flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#141413]">
            Orders Management ({filtered.length})
          </h2>
          <p className="text-xs text-[#63625E]">
            Review order details, update fulfillment and payment statuses, and manage tracking codes.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="relative">
            <Search
              className="w-3.5 h-3.5 text-[#63625E] absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search order #, name, city..."
              className="h-9 pl-8 pr-3 rounded-md border border-[#E5E4E0] text-xs w-56"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'All' | OrderStatus)}
            aria-label="Filter orders by status"
            className="h-9 px-2.5 rounded-md border border-[#E5E4E0] bg-white text-xs"
          >
            <option value="All">All Statuses</option>
            <option value="confirmed">Confirmed</option>
            <option value="packing">Packing</option>
            <option value="shipped">Shipped</option>
            <option value="delivered">Delivered</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      <div className="bg-white border border-[#E5E4E0] rounded-lg overflow-hidden">
        {filtered.length === 0 ? (
          <p className="p-8 text-center text-xs text-[#63625E]">
            No orders found matching your filter.
          </p>
        ) : (
          <div className="divide-y divide-[#E5E4E0]">
            {filtered.map((ord) => {
              const d = getDraft(ord);
              return (
                <div
                  key={ord.id}
                  className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-semibold text-[#141413]">
                        {ord.orderNumber}
                      </span>
                      <StatusBadge tone={statusTone(ord.status)}>{ord.status}</StatusBadge>
                      <StatusBadge
                        tone={
                          d.paymentStatus === 'paid'
                            ? 'green'
                            : d.paymentStatus === 'failed' || d.paymentStatus === 'refunded'
                              ? 'red'
                              : 'amber'
                        }
                      >
                        {d.paymentStatus}
                      </StatusBadge>
                    </div>
                    <p className="text-[#141413] font-medium">
                      {ord.customerName} · {ord.city}
                    </p>
                    <p className="text-[#63625E] tabular-nums">
                      {ord.items.length} item{ord.items.length === 1 ? '' : 's'} ·{' '}
                      {formatPkr(ord.total)} · {ord.paymentMethod} ·{' '}
                      {new Date(ord.createdAtMs).toLocaleDateString()}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={d.trackingCode}
                      onChange={(e) => setDraft(ord, { trackingCode: e.target.value })}
                      aria-label={`Tracking code for ${ord.orderNumber}`}
                      placeholder="Tracking code"
                      className="h-9 px-2.5 rounded border border-[#E5E4E0] font-mono text-xs w-36"
                    />
                    <select
                      value={d.paymentStatus}
                      onChange={(e) =>
                        setDraft(ord, { paymentStatus: e.target.value as OrderPaymentStatus })
                      }
                      aria-label={`Payment status for ${ord.orderNumber}`}
                      className="h-9 px-2.5 rounded border border-[#E5E4E0] bg-white text-xs"
                    >
                      <option value="pending">Pay: Pending</option>
                      <option value="paid">Pay: Paid</option>
                      <option value="refunded">Pay: Refunded</option>
                      <option value="failed">Pay: Failed</option>
                    </select>
                    <select
                      value={d.status}
                      onChange={(e) => setDraft(ord, { status: e.target.value as OrderStatus })}
                      aria-label={`Order status for ${ord.orderNumber}`}
                      className="h-9 px-2.5 rounded border border-[#E5E4E0] bg-white text-xs"
                    >
                      <option value="confirmed">Confirmed</option>
                      <option value="packing">Packing</option>
                      <option value="shipped">Shipped</option>
                      <option value="delivered">Delivered</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setSelectedOrder(ord)}
                      className="h-9 px-2.5 rounded border border-[#E5E4E0] hover:border-[#141413] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Details</span>
                    </button>
                    <button
                      type="button"
                      disabled={savingId === ord.id}
                      onClick={() => void handleSave(ord)}
                      className="h-9 px-3 rounded bg-[#141413] hover:bg-[#1B4332] disabled:opacity-50 text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{savingId === ord.id ? 'Saving...' : 'Save'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#E5E4E0] rounded-lg max-w-2xl w-full max-h-[85vh] overflow-y-auto p-5 sm:p-6 space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-[#E5E4E0] pb-3">
              <div>
                <p className="text-[11px] font-mono text-[#1B4332] font-semibold">
                  {selectedOrder.orderNumber}
                </p>
                <h3 className="font-display text-xl font-semibold text-[#141413]">
                  Order Details
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                aria-label="Close order details"
                className="w-8 h-8 rounded hover:bg-[#F3F2EF] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1">
                <p className="font-semibold text-[#141413]">Customer &amp; Shipping</p>
                <p>{selectedOrder.customerName}</p>
                <p className="text-[#63625E]">{selectedOrder.customerEmail}</p>
                <p className="text-[#63625E]">{selectedOrder.customerPhone}</p>
                <p className="text-[#63625E]">
                  {selectedOrder.address}, {selectedOrder.city} {selectedOrder.postalCode}
                </p>
              </div>
              <div className="space-y-1">
                <p className="font-semibold text-[#141413]">Payment &amp; Tracking</p>
                <p>Method: {selectedOrder.paymentMethod}</p>
                <p>Tracking: <span className="font-mono">{getDraft(selectedOrder).trackingCode}</span></p>
                <p>Subtotal: {formatPkr(selectedOrder.subtotal)}</p>
                <p>Discount: -{formatPkr(selectedOrder.discountTotal)}</p>
                <p>Shipping: {formatPkr(selectedOrder.shippingFee)}</p>
                <p className="font-semibold text-[#141413]">Total: {formatPkr(selectedOrder.total)}</p>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#141413]">Ordered Items</p>
              <div className="divide-y divide-[#E5E4E0] border border-[#E5E4E0] rounded-md">
                {selectedOrder.items.map((item, i) => (
                  <div key={`${item.productId}-${i}`} className="p-3 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded bg-[#F3F2EF] overflow-hidden shrink-0">
                        <ResilientImage src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold truncate">{item.name}</p>
                        <p className="text-[11px] text-[#63625E]">
                          {item.color} · {item.size} · Qty {item.quantity}
                        </p>
                      </div>
                    </div>
                    <span className="font-semibold tabular-nums shrink-0">
                      {formatPkr(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#141413]">Shipping Notes</label>
              <textarea
                rows={2}
                value={getDraft(selectedOrder).shippingNotes}
                onChange={(e) => setDraft(selectedOrder, { shippingNotes: e.target.value })}
                placeholder="Internal courier note or delivery instruction..."
                className="w-full p-2.5 rounded-md border border-[#E5E4E0] text-xs resize-none"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="h-9 px-4 rounded-md border border-[#E5E4E0] text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={async () => {
                  await handleSave(selectedOrder);
                  setSelectedOrder(null);
                }}
                className="h-9 px-4 rounded-md bg-[#1B4332] text-white text-xs font-semibold cursor-pointer"
              >
                Save Updates
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
