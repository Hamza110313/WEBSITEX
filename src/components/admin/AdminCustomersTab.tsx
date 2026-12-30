import { FormEvent, useMemo, useState } from 'react';
import { Edit3, Search } from 'lucide-react';
import { formatPkr } from '../../data/catalogConfig';
import type { Order, UserAccount } from '../../types/store';
import { StatusBadge } from './AdminUiPrimitives';

interface AdminCustomersTabProps {
  customers: (UserAccount & { accountStatus?: 'active' | 'suspended' })[];
  orders: Order[];
  onSaveCustomer: (
    uid: string,
    patch: {
      displayName: string;
      email?: string;
      phone: string;
      address: string;
      city: string;
      postalCode: string;
      role: 'admin' | 'customer';
      accountStatus?: 'active' | 'suspended';
    }
  ) => Promise<void>;
}

export function AdminCustomersTab({
  customers,
  orders,
  onSaveCustomer,
}: AdminCustomersTabProps) {
  const [search, setSearch] = useState('');
  const [editingUid, setEditingUid] = useState<string | null>(null);
  const [draft, setDraft] = useState<{
    displayName: string;
    email: string;
    phone: string;
    address: string;
    city: string;
    postalCode: string;
    role: 'admin' | 'customer';
    accountStatus: 'active' | 'suspended';
  }>({
    displayName: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    postalCode: '',
    role: 'customer',
    accountStatus: 'active',
  });
  const [saving, setSaving] = useState(false);

  const directory = useMemo(() => {
    const map = new Map<
      string,
      {
        account: UserAccount & { accountStatus?: 'active' | 'suspended' };
        registered: boolean;
        orderHistory: Order[];
        totalSpent: number;
      }
    >();

    for (const c of customers) {
      map.set(c.uid, { account: c, registered: true, orderHistory: [], totalSpent: 0 });
    }

    for (const o of orders) {
      const byUid = o.customerUid ? map.get(o.customerUid) : undefined;
      const byEmail = !byUid
        ? Array.from(map.values()).find(
            (e) =>
              e.account.email &&
              o.customerEmail &&
              e.account.email.toLowerCase() === o.customerEmail.toLowerCase()
          )
        : undefined;
      const target = byUid || byEmail;
      if (target) {
        target.orderHistory.push(o);
        if (o.status !== 'cancelled') target.totalSpent += o.total;
      } else {
        const key = o.customerEmail || o.customerUid || o.id;
        map.set(key, {
          account: {
            uid: key,
            displayName: o.customerName || 'Guest Customer',
            email: o.customerEmail || '',
            phone: o.customerPhone || '',
            address: o.address || '',
            city: o.city || '',
            postalCode: o.postalCode || '',
            role: 'customer',
            wishlistIds: [],
          },
          registered: false,
          orderHistory: [o],
          totalSpent: o.status !== 'cancelled' ? o.total : 0,
        });
      }
    }

    const q = search.trim().toLowerCase();
    return Array.from(map.values())
      .filter((entry) => {
        if (!q) return true;
        return `${entry.account.displayName} ${entry.account.email} ${entry.account.city} ${entry.account.phone}`
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => b.totalSpent - a.totalSpent);
  }, [customers, orders, search]);

  const activeEntry = editingUid ? directory.find((d) => d.account.uid === editingUid) : null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingUid) return;
    setSaving(true);
    try {
      await onSaveCustomer(editingUid, draft);
      setEditingUid(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-[#E5E4E0] rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#141413]">
            Customers Directory ({directory.length})
          </h2>
          <p className="text-xs text-[#63625E]">
            View registered customers and guest buyers, inspect order history, and update account details.
          </p>
        </div>
        <div className="relative">
          <Search
            className="w-3.5 h-3.5 text-[#63625E] absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, city..."
            className="h-9 pl-8 pr-3 rounded-md border border-[#E5E4E0] text-xs w-64"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div
          className={`${
            editingUid ? 'lg:col-span-7' : 'lg:col-span-12'
          } bg-white border border-[#E5E4E0] rounded-lg overflow-hidden`}
        >
          {directory.length === 0 ? (
            <p className="p-8 text-center text-xs text-[#63625E]">No matching customer accounts.</p>
          ) : (
            <div className="divide-y divide-[#E5E4E0]">
              {directory.map(({ account, registered, orderHistory, totalSpent }) => (
                <div
                  key={account.uid}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-[#141413]">{account.displayName}</span>
                      <StatusBadge
                        tone={
                          account.role === 'admin'
                            ? 'dark'
                            : registered
                              ? 'green'
                              : 'neutral'
                        }
                      >
                        {account.role === 'admin'
                          ? 'Admin'
                          : registered
                            ? 'Registered'
                            : 'Order Buyer'}
                      </StatusBadge>
                      {account.accountStatus === 'suspended' && (
                        <StatusBadge tone="red">Suspended</StatusBadge>
                      )}
                    </div>
                    <p className="text-[#63625E] truncate">
                      {account.email || 'No email'} {account.phone ? `· ${account.phone}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-4 shrink-0 tabular-nums">
                    <div className="text-right">
                      <p className="font-semibold text-[#141413]">{formatPkr(totalSpent)}</p>
                      <p className="text-[11px] text-[#63625E]">
                        {orderHistory.length} order{orderHistory.length === 1 ? '' : 's'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingUid(account.uid);
                        setDraft({
                          displayName: account.displayName,
                          email: account.email,
                          phone: account.phone,
                          address: account.address,
                          city: account.city,
                          postalCode: account.postalCode,
                          role: account.role,
                          accountStatus: account.accountStatus || 'active',
                        });
                      }}
                      className="h-8 px-3 rounded border border-[#E5E4E0] hover:border-[#141413] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" aria-hidden="true" />
                      <span>Manage</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {editingUid && (
          <div className="lg:col-span-5 space-y-4">
            <form
              onSubmit={(e) => void handleSubmit(e)}
              className="bg-white border border-[#E5E4E0] rounded-lg p-5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-semibold text-[#141413]">
                  Edit Customer Account
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingUid(null)}
                  className="text-xs text-[#63625E] underline cursor-pointer"
                >
                  Close
                </button>
              </div>
              <input
                type="text"
                required
                value={draft.displayName}
                onChange={(e) => setDraft({ ...draft, displayName: e.target.value })}
                placeholder="Display Name"
                className="w-full h-9 px-3 rounded-md border border-[#E5E4E0] text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={draft.phone}
                  onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                  placeholder="Phone"
                  className="w-full h-9 px-3 rounded-md border border-[#E5E4E0] text-xs"
                />
                <input
                  type="text"
                  value={draft.city}
                  onChange={(e) => setDraft({ ...draft, city: e.target.value })}
                  placeholder="City"
                  className="w-full h-9 px-3 rounded-md border border-[#E5E4E0] text-xs"
                />
              </div>
              <input
                type="text"
                value={draft.address}
                onChange={(e) => setDraft({ ...draft, address: e.target.value })}
                placeholder="Shipping Address"
                className="w-full h-9 px-3 rounded-md border border-[#E5E4E0] text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={draft.role}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      role: e.target.value === 'admin' ? 'admin' : 'customer',
                    })
                  }
                  className="h-9 px-2.5 rounded-md border border-[#E5E4E0] bg-white text-xs"
                >
                  <option value="customer">Role: Customer</option>
                  <option value="admin">Role: Admin</option>
                </select>
                <select
                  value={draft.accountStatus}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      accountStatus:
                        e.target.value === 'suspended' ? 'suspended' : 'active',
                    })
                  }
                  className="h-9 px-2.5 rounded-md border border-[#E5E4E0] bg-white text-xs"
                >
                  <option value="active">Status: Active</option>
                  <option value="suspended">Status: Suspended</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={saving}
                className="w-full h-10 rounded-md bg-[#1B4332] hover:bg-[#143326] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Account'}
              </button>
            </form>

            {activeEntry && activeEntry.orderHistory.length > 0 && (
              <div className="bg-white border border-[#E5E4E0] rounded-lg p-4 space-y-2">
                <h4 className="text-xs font-semibold text-[#141413]">
                  Order History ({activeEntry.orderHistory.length})
                </h4>
                <div className="divide-y divide-[#E5E4E0] text-xs max-h-56 overflow-y-auto">
                  {activeEntry.orderHistory.map((o) => (
                    <div key={o.id} className="py-2 flex items-center justify-between gap-2">
                      <div>
                        <p className="font-mono font-semibold">{o.orderNumber}</p>
                        <p className="text-[11px] text-[#63625E]">
                          {new Date(o.createdAtMs).toLocaleDateString()} · {o.status}
                        </p>
                      </div>
                      <span className="font-semibold tabular-nums">{formatPkr(o.total)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
