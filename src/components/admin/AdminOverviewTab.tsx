import { useMemo } from 'react';
import {
  AlertTriangle,
  Boxes,
  CheckCircle2,
  Clock,
  DollarSign,
  Package,
  TrendingUp,
  Users,
} from 'lucide-react';
import { formatDepartmentLabel, formatPkr } from '../../data/catalogConfig';
import type { AuditLogRecord, Department, Order, Product, UserAccount } from '../../types/store';
import { ResilientImage } from '../ResilientImage';
import { StatusBadge } from './AdminUiPrimitives';

interface AdminOverviewTabProps {
  products: Product[];
  orders: Order[];
  customers: UserAccount[];
  auditLogs: AuditLogRecord[];
  onNavigate: (tab: string) => void;
}

export function AdminOverviewTab({
  products,
  orders,
  customers,
  auditLogs,
  onNavigate,
}: AdminOverviewTabProps) {
  const stats = useMemo(() => {
    const activeOrders = orders.filter((o) => o.status !== 'cancelled');
    const totalRevenue = activeOrders.reduce((s, o) => s + o.total, 0);
    const pendingOrders = orders.filter(
      (o) => o.status === 'confirmed' || o.status === 'packing'
    ).length;
    const completedOrders = orders.filter((o) => o.status === 'delivered').length;
    const lowStockProducts = products.filter((p) => p.stock <= 15).sort((a, b) => a.stock - b.stock);

    const byDept: Record<Department, number> = { Men: 0, Women: 0, Kids: 0, Beauty: 0 };
    const productSales = new Map<string, { name: string; qty: number; revenue: number; imageUrl: string }>();

    for (const o of activeOrders) {
      for (const item of o.items) {
        byDept[item.department] = (byDept[item.department] || 0) + item.unitPrice * item.quantity;
        const prev = productSales.get(item.productId) || {
          name: item.name,
          qty: 0,
          revenue: 0,
          imageUrl: item.imageUrl,
        };
        prev.qty += item.quantity;
        prev.revenue += item.unitPrice * item.quantity;
        productSales.set(item.productId, prev);
      }
    }

    const bestSellers = Array.from(productSales.entries())
      .map(([id, data]) => ({ id, ...data }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    // Real 7-day sales & orders timeline from stored orders
    const days: { label: string; key: string; revenue: number; count: number }[] = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      days.push({
        label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        key,
        revenue: 0,
        count: 0,
      });
    }
    const dayMap = new Map(days.map((d) => [d.key, d]));
    for (const o of activeOrders) {
      const key = new Date(o.createdAtMs).toISOString().slice(0, 10);
      const bucket = dayMap.get(key);
      if (bucket) {
        bucket.revenue += o.total;
        bucket.count += 1;
      }
    }

    const uniqueCustomerEmails = new Set<string>();
    for (const c of customers) {
      if (c.email) uniqueCustomerEmails.add(c.email.toLowerCase());
    }
    for (const o of orders) {
      if (o.customerEmail) uniqueCustomerEmails.add(o.customerEmail.toLowerCase());
    }

    const statusCounts: Record<Order['status'], number> = {
      confirmed: 0,
      packing: 0,
      shipped: 0,
      delivered: 0,
      cancelled: 0,
    };
    for (const o of orders) {
      statusCounts[o.status] = (statusCounts[o.status] || 0) + 1;
    }

    return {
      totalRevenue,
      totalProducts: products.length,
      totalCustomers: Math.max(customers.length, uniqueCustomerEmails.size),
      totalOrders: orders.length,
      pendingOrders,
      completedOrders,
      lowStockProducts,
      byDept,
      bestSellers,
      days,
      statusCounts,
      recentOrders: [...orders].sort((a, b) => b.createdAtMs - a.createdAtMs).slice(0, 6),
    };
  }, [products, orders, customers]);

  const maxDayRevenue = Math.max(1000, ...stats.days.map((d) => d.revenue));
  const maxDeptRev = Math.max(
    1000,
    stats.byDept.Men,
    stats.byDept.Women,
    stats.byDept.Kids,
    stats.byDept.Beauty
  );

  const kpiCards = [
    {
      label: 'Total Revenue',
      value: formatPkr(stats.totalRevenue),
      icon: DollarSign,
      sub: 'Non-cancelled orders',
      tab: 'orders',
    },
    {
      label: 'Total Orders',
      value: String(stats.totalOrders),
      icon: Package,
      sub: `${stats.pendingOrders} pending · ${stats.completedOrders} completed`,
      tab: 'orders',
    },
    {
      label: 'Total Products',
      value: String(stats.totalProducts),
      icon: Boxes,
      sub: `${stats.lowStockProducts.length} low stock alerts`,
      tab: 'products',
    },
    {
      label: 'Customers',
      value: String(stats.totalCustomers),
      icon: Users,
      sub: 'Registered & ordering buyers',
      tab: 'customers',
    },
  ];

  const orderTone = (status: Order['status']) => {
    if (status === 'delivered') return 'green';
    if (status === 'shipped') return 'blue';
    if (status === 'cancelled') return 'red';
    return 'amber';
  };

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 min-[480px]:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => onNavigate(card.tab)}
              className="text-left bg-white border border-[#E5E4E0] hover:border-[#1B4332] rounded-lg p-5 transition-colors cursor-pointer space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-[#63625E]">{card.label}</p>
                <div className="w-8 h-8 rounded-md bg-[#F3F2EF] text-[#1B4332] flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </div>
              </div>
              <p className="font-display text-2xl font-semibold text-[#141413] tabular-nums break-words">
                {card.value}
              </p>
              <p className="text-[11px] text-[#63625E]">{card.sub}</p>
            </button>
          );
        })}
      </div>

      {/* Mini Status Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E5E4E0] rounded-lg p-4 flex items-center gap-3">
          <Clock className="w-5 h-5 text-amber-700 shrink-0" aria-hidden="true" />
          <div>
            <p className="text-xs text-[#63625E]">Pending / Packing</p>
            <p className="text-lg font-semibold text-[#141413] tabular-nums">{stats.pendingOrders}</p>
          </div>
        </div>
        <div className="bg-white border border-[#E5E4E0] rounded-lg p-4 flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 text-[#1B4332] shrink-0" aria-hidden="true" />
          <div>
            <p className="text-xs text-[#63625E]">Completed / Delivered</p>
            <p className="text-lg font-semibold text-[#141413] tabular-nums">
              {stats.completedOrders}
            </p>
          </div>
        </div>
        <div className="bg-white border border-[#E5E4E0] rounded-lg p-4 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-red-700 shrink-0" aria-hidden="true" />
          <div>
            <p className="text-xs text-[#63625E]">Low Stock Products (&le;15)</p>
            <p className="text-lg font-semibold text-[#141413] tabular-nums">
              {stats.lowStockProducts.length}
            </p>
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* 7-Day Revenue & Orders SVG Bar Chart */}
        <div className="lg:col-span-7 bg-white border border-[#E5E4E0] rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#141413]">
                7-Day Revenue &amp; Orders
              </h2>
              <p className="text-xs text-[#63625E]">
                Computed live from recorded store orders
              </p>
            </div>
            <TrendingUp className="w-4 h-4 text-[#1B4332] shrink-0" aria-hidden="true" />
          </div>

          <div className="h-52 w-full">
            <svg viewBox="0 0 560 190" className="w-full h-full" role="img" aria-label="7-day revenue bar chart">
              {[0, 0.5, 1].map((pct) => {
                const y = 150 - pct * 120;
                return (
                  <g key={pct}>
                    <line x1="40" y1={y} x2="548" y2={y} stroke="#E5E4E0" strokeDasharray="3 3" />
                    <text x="34" y={y + 3} textAnchor="end" fontSize="9" fill="#63625E">
                      {pct === 0 ? '0' : `${Math.round((maxDayRevenue * pct) / 1000)}k`}
                    </text>
                  </g>
                );
              })}
              {stats.days.map((d, idx) => {
                const slotW = 508 / 7;
                const x = 44 + idx * slotW + slotW * 0.2;
                const barW = slotW * 0.6;
                const h = stats.totalOrders === 0 ? 4 : Math.max(4, (d.revenue / maxDayRevenue) * 120);
                const y = 150 - h;
                return (
                  <g key={d.key}>
                    <title>
                      {d.label}: {formatPkr(d.revenue)} ({d.count} order{d.count === 1 ? '' : 's'})
                    </title>
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={h}
                      rx="4"
                      fill={d.revenue > 0 ? '#1B4332' : '#E5E4E0'}
                    />
                    {d.count > 0 && (
                      <text
                        x={x + barW / 2}
                        y={y - 5}
                        textAnchor="middle"
                        fontSize="9"
                        fontWeight="600"
                        fill="#141413"
                      >
                        {d.count}
                      </text>
                    )}
                    <text x={x + barW / 2} y="170" textAnchor="middle" fontSize="9" fill="#63625E">
                      {d.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
          {stats.totalOrders === 0 && (
            <p className="text-[11px] text-[#63625E]">
              No customer orders have been placed yet—revenue bars will populate automatically as orders come in.
            </p>
          )}
        </div>

        {/* Revenue by Department */}
        <div className="lg:col-span-5 bg-white border border-[#E5E4E0] rounded-lg p-5 space-y-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#141413]">
              Revenue by Department
            </h2>
            <p className="text-xs text-[#63625E]">Sales distribution across collections</p>
          </div>
          <div className="space-y-4 pt-1">
            {(['Women', 'Men', 'Kids', 'Beauty'] as Department[]).map((dept) => {
              const val = stats.byDept[dept] || 0;
              const pct = val > 0 ? Math.max(4, Math.round((val / maxDeptRev) * 100)) : 0;
              return (
                <div key={dept} className="space-y-1.5">
                  <div className="flex justify-between text-xs font-medium tabular-nums">
                    <span>{formatDepartmentLabel(dept)}</span>
                    <span>{formatPkr(val)}</span>
                  </div>
                  <div className="h-2.5 bg-[#F3F2EF] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#1B4332] rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="pt-3 border-t border-[#E5E4E0] grid grid-cols-2 gap-2 text-[11px]">
            {(['confirmed', 'packing', 'shipped', 'delivered', 'cancelled'] as Order['status'][]).map(
              (s) => (
                <div key={s} className="flex items-center justify-between gap-2 text-[#63625E]">
                  <span className="capitalize">{s}</span>
                  <span className="font-semibold text-[#141413] tabular-nums">
                    {stats.statusCounts[s]}
                  </span>
                </div>
              )
            )}
          </div>
        </div>
      </div>

      {/* Bottom Row: Recent Orders, Best Sellers, Low Stock */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Recent Orders */}
        <div className="xl:col-span-6 bg-white border border-[#E5E4E0] rounded-lg overflow-hidden">
          <div className="p-4 border-b border-[#E5E4E0] flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-[#141413]">Recent Orders</h2>
            <button
              type="button"
              onClick={() => onNavigate('orders')}
              className="text-xs font-semibold text-[#1B4332] hover:underline cursor-pointer"
            >
              View All
            </button>
          </div>
          {stats.recentOrders.length === 0 ? (
            <p className="p-5 text-xs text-[#63625E]">No orders recorded yet.</p>
          ) : (
            <div className="divide-y divide-[#E5E4E0]">
              {stats.recentOrders.map((o) => (
                <div key={o.id} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#141413] truncate">
                      <span className="font-mono">{o.orderNumber}</span> · {o.customerName}
                    </p>
                    <p className="text-[11px] text-[#63625E] tabular-nums">
                      {new Date(o.createdAtMs).toLocaleDateString()} · {o.items.length} item(s)
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="font-semibold tabular-nums">{formatPkr(o.total)}</span>
                    <StatusBadge tone={orderTone(o.status)}>{o.status}</StatusBadge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Best-Selling Products & Low Stock */}
        <div className="xl:col-span-6 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-1 gap-6">
          <div className="bg-white border border-[#E5E4E0] rounded-lg overflow-hidden">
            <div className="p-4 border-b border-[#E5E4E0]">
              <h2 className="font-display text-base font-semibold text-[#141413]">
                Best-Selling Products
              </h2>
            </div>
            {stats.bestSellers.length === 0 ? (
              <p className="p-4 text-xs text-[#63625E]">
                Best sellers will appear once orders are fulfilled.
              </p>
            ) : (
              <div className="divide-y divide-[#E5E4E0]">
                {stats.bestSellers.map((p) => (
                  <div key={p.id} className="p-3 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded bg-[#F3F2EF] overflow-hidden shrink-0">
                        <ResilientImage
                          src={p.imageUrl}
                          alt={p.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-[#141413] truncate">{p.name}</p>
                        <p className="text-[11px] text-[#63625E] tabular-nums">
                          {p.qty} unit{p.qty === 1 ? '' : 's'} sold
                        </p>
                      </div>
                    </div>
                    <span className="font-semibold tabular-nums shrink-0">
                      {formatPkr(p.revenue)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-[#E5E4E0] rounded-lg overflow-hidden">
            <div className="p-4 border-b border-[#E5E4E0] flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-[#141413]">
                Low-Stock Alerts ({stats.lowStockProducts.length})
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('inventory')}
                className="text-xs font-semibold text-[#1B4332] hover:underline cursor-pointer"
              >
                Manage Inventory
              </button>
            </div>
            {stats.lowStockProducts.length === 0 ? (
              <p className="p-4 text-xs text-[#63625E]">All products are comfortably stocked.</p>
            ) : (
              <div className="divide-y divide-[#E5E4E0] max-h-56 overflow-y-auto">
                {stats.lowStockProducts.slice(0, 6).map((p) => (
                  <div key={p.id} className="p-3 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold text-[#141413] truncate">{p.name}</p>
                      <p className="text-[11px] text-[#63625E]">
                        {formatDepartmentLabel(p.department)} · {p.sku}
                      </p>
                    </div>
                    <StatusBadge tone={p.stock <= 5 ? 'red' : 'amber'}>
                      {p.stock} left
                    </StatusBadge>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recent Admin Audit Activity */}
      <div className="bg-white border border-[#E5E4E0] rounded-lg overflow-hidden">
        <div className="p-4 border-b border-[#E5E4E0] flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-semibold text-[#141413]">
            Recent Admin Activity
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('users')}
            className="text-xs font-semibold text-[#1B4332] hover:underline cursor-pointer"
          >
            View Audit Logs
          </button>
        </div>
        {auditLogs.length === 0 ? (
          <p className="p-4 text-xs text-[#63625E]">No recent audit events recorded.</p>
        ) : (
          <div className="divide-y divide-[#E5E4E0]">
            {auditLogs.slice(0, 5).map((log) => (
              <div key={log.id} className="p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <span className="font-mono text-[10px] font-semibold text-[#1B4332] mr-2">
                    {log.action}
                  </span>
                  <span className="text-[#141413]">{log.summary}</span>
                </div>
                <span className="text-[11px] text-[#63625E] tabular-nums">
                  {new Date(log.createdAtMs).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
