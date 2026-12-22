import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Loader2,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { ApprovalQueueItem } from '../../types/repair';

interface AdminApprovalQueuePanelProps {
  items: ApprovalQueueItem[];
  isAdmin: boolean;
  busyId: string | null;
  onApprove: (item: ApprovalQueueItem) => Promise<void>;
  onReject: (item: ApprovalQueueItem) => Promise<void>;
  onDelete: (item: ApprovalQueueItem) => Promise<void>;
}

export function AdminApprovalQueuePanel({
  items,
  isAdmin,
  busyId,
  onApprove,
  onReject,
  onDelete,
}: AdminApprovalQueuePanelProps) {
  const [statusFilter, setStatusFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>(
    'pending',
  );

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    for (const item of items) {
      if (item.status === 'pending') pending += 1;
      else if (item.status === 'approved') approved += 1;
      else rejected += 1;
    }
    return { pending, approved, rejected };
  }, [items]);

  const filtered = useMemo(() => {
    if (statusFilter === 'all') return items;
    return items.filter((item) => item.status === statusFilter);
  }, [items, statusFilter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
            <ClipboardCheck className="w-5 h-5 text-orange-400" />
            Pre-Publish Approval Queue
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Posts held from brand-new accounts, external links, or flagged keywords wait here until approved to go live.
          </p>
        </div>

        <div className="flex items-center gap-1 bg-[#0B0D10] border border-white/10 rounded-lg p-1 shrink-0">
          {([
            ['pending', `Pending (${counts.pending})`],
            ['approved', `Approved (${counts.approved})`],
            ['rejected', `Rejected (${counts.rejected})`],
            ['all', `All (${items.length})`],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`px-2.5 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                statusFilter === key
                  ? 'bg-orange-500 text-white'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl bg-[#131720] border border-white/10 p-10 text-center">
          <ClipboardCheck className="w-8 h-8 text-slate-600 mx-auto mb-2" />
          <p className="text-sm font-bold text-slate-300">
            {statusFilter === 'pending'
              ? 'All caught up — no submissions waiting for review.'
              : 'No items match this filter.'}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Configure new-account approval windows, flagged keywords, and link checks in Site Controls.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => {
            const isBusy = busyId === item.id;
            const statusClass =
              item.status === 'pending'
                ? 'bg-amber-500/15 border-amber-500/35 text-amber-200'
                : item.status === 'approved'
                  ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-200'
                  : 'bg-red-500/15 border-red-500/35 text-red-200';
            return (
              <div
                key={item.id}
                className="rounded-xl bg-[#131720] border border-white/10 p-4 space-y-3"
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${statusClass}`}>
                        {item.status}
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-white/5 border border-white/10 text-slate-300">
                        {item.itemType.replace('_', ' ')}
                      </span>
                      <span className="text-sm font-bold text-white">{item.title || 'Untitled submission'}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-400">
                      <span>
                        By <strong className="text-slate-200">{item.authorName}</strong>
                      </span>
                      {item.vehicleLabel && (
                        <>
                          <span>·</span>
                          <span>{item.vehicleLabel}</span>
                        </>
                      )}
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(item.createdAt).toLocaleString()}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {item.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onApprove(item)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          )}
                          Approve &amp; Publish
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onReject(item)}
                          className="px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/35 hover:bg-amber-500/25 text-amber-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Reject
                        </button>
                      </>
                    )}
                    {isAdmin && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onDelete(item)}
                        aria-label="Delete queue item"
                        className="p-1.5 rounded-lg text-slate-500 hover:text-red-300 hover:bg-red-500/10 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {item.summary && (
                  <p className="text-xs text-slate-300 bg-[#0B0D10] border border-white/5 rounded-lg p-3 leading-relaxed">
                    {item.summary}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="text-amber-300/90 font-semibold">
                    Held because: {item.reason}
                  </span>
                  {item.reviewedByName && (
                    <span className="text-slate-400">
                      Reviewed by <strong className="text-slate-200">{item.reviewedByName}</strong>
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
