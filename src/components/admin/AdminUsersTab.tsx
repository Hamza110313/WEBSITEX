import { useState } from 'react';
import { Shield, History } from 'lucide-react';
import type { AuditLogRecord, UserAccount } from '../../types/store';
import { StatusBadge } from './AdminUiPrimitives';

interface AdminUsersTabProps {
  users: (UserAccount & { accountStatus?: 'active' | 'suspended' })[];
  auditLogs: AuditLogRecord[];
  onChangeRole: (
    user: UserAccount & { accountStatus?: 'active' | 'suspended' },
    role: 'admin' | 'customer'
  ) => Promise<void>;
}

export function AdminUsersTab({ users, auditLogs, onChangeRole }: AdminUsersTabProps) {
  const [logSearch, setLogSearch] = useState('');

  const filteredLogs = auditLogs.filter((l) => {
    const q = logSearch.trim().toLowerCase();
    if (!q) return true;
    return `${l.action} ${l.entityType} ${l.summary} ${l.adminEmail}`.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E5E4E0] rounded-lg overflow-hidden">
        <div className="p-4 border-b border-[#E5E4E0] flex items-center gap-2">
          <Shield className="w-4 h-4 text-[#1B4332]" aria-hidden="true" />
          <h2 className="font-display text-base font-semibold text-[#141413]">
            User Roles &amp; Access Control ({users.length})
          </h2>
        </div>
        {users.length === 0 ? (
          <p className="p-6 text-xs text-[#63625E]">
            No registered user accounts loaded yet. Signed-in storefront accounts will appear here.
          </p>
        ) : (
          <div className="divide-y divide-[#E5E4E0]">
            {users.map((u) => (
              <div
                key={u.uid}
                className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#141413]">{u.displayName}</span>
                    <StatusBadge tone={u.role === 'admin' ? 'dark' : 'neutral'}>
                      {u.role}
                    </StatusBadge>
                  </div>
                  <p className="text-[11px] text-[#63625E] truncate">{u.email}</p>
                </div>
                <select
                  value={u.role}
                  aria-label={`Role for ${u.displayName}`}
                  onChange={(e) =>
                    void onChangeRole(
                      u,
                      e.target.value === 'admin' ? 'admin' : 'customer'
                    )
                  }
                  className="h-9 px-3 rounded border border-[#E5E4E0] bg-white text-xs"
                >
                  <option value="customer">Customer</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-white border border-[#E5E4E0] rounded-lg overflow-hidden">
        <div className="p-4 border-b border-[#E5E4E0] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-[#1B4332]" aria-hidden="true" />
            <h2 className="font-display text-base font-semibold text-[#141413]">
              Admin Audit Logs ({filteredLogs.length})
            </h2>
          </div>
          <input
            type="search"
            value={logSearch}
            onChange={(e) => setLogSearch(e.target.value)}
            placeholder="Filter logs..."
            className="h-9 px-3 rounded-md border border-[#E5E4E0] text-xs w-52"
          />
        </div>
        {filteredLogs.length === 0 ? (
          <p className="p-6 text-xs text-[#63625E]">No audit log entries recorded yet.</p>
        ) : (
          <div className="divide-y divide-[#E5E4E0] max-h-[520px] overflow-y-auto">
            {filteredLogs.map((log) => (
              <div
                key={log.id}
                className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#F3F2EF] text-[#1B4332]">
                      {log.action}
                    </span>
                    <span className="text-[11px] text-[#63625E]">{log.entityType}</span>
                    <span className="text-[#141413]">{log.summary}</span>
                  </div>
                  <p className="text-[11px] text-[#9E9C95]">By {log.adminEmail}</p>
                </div>
                <span className="text-[11px] text-[#63625E] tabular-nums shrink-0">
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
