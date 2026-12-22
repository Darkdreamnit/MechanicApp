import React, { useMemo, useState } from 'react';
import {
  Clock,
  Loader2,
  RotateCcw,
  Search,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import type { AdminTrashItem, TrashItemType } from '../../types/repair';

interface AdminTrashBinPanelProps {
  items: AdminTrashItem[];
  busyId: string | null;
  onRestore: (item: AdminTrashItem) => Promise<void>;
  onPurge: (item: AdminTrashItem) => Promise<void>;
  onPurgeExpired: () => Promise<void>;
}

const TYPE_LABELS: Record<TrashItemType, string> = {
  guide: 'Guide',
  comment: 'Comment',
  help_question: 'Help Thread',
  help_answer: 'Help Answer',
};

const TYPE_BADGES: Record<TrashItemType, string> = {
  guide: 'bg-sky-500/15 border-sky-500/30 text-sky-300',
  comment: 'bg-slate-500/15 border-slate-500/30 text-slate-300',
  help_question: 'bg-orange-500/15 border-orange-500/30 text-orange-300',
  help_answer: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300',
};

function daysRemaining(expiresAt: string): number {
  const ms = Date.parse(expiresAt) - Date.now();
  if (!Number.isFinite(ms)) return 0;
  return Math.ceil(ms / (24 * 60 * 60 * 1000));
}

export function AdminTrashBinPanel({
  items,
  busyId,
  onRestore,
  onPurge,
  onPurgeExpired,
}: AdminTrashBinPanelProps) {
  const [typeFilter, setTypeFilter] = useState<'all' | TrashItemType>('all');
  const [search, setSearch] = useState('');
  const [confirmPurgeId, setConfirmPurgeId] = useState<string | null>(null);

  const expiredCount = useMemo(
    () => items.filter((item) => Date.parse(item.expiresAt) <= Date.now()).length,
    [items],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (typeFilter !== 'all' && item.itemType !== typeFilter) return false;
      if (!q) return true;
      return `${item.itemTitle} ${item.deletedByName} ${item.reason} ${item.itemType}`
        .toLowerCase()
        .includes(q);
    });
  }, [items, typeFilter, search]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
            <Trash2 className="w-5 h-5 text-orange-400" />
            30-Day Trash Bin &amp; Undo Delete
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Deleted guides, comments, and Q&amp;A items are held here for 30 days before permanent purge ({items.length} recoverable).
          </p>
        </div>

        {expiredCount > 0 && (
          <button
            type="button"
            disabled={busyId === 'trash-purge-expired'}
            onClick={onPurgeExpired}
            className="px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            {busyId === 'trash-purge-expired' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Trash2 className="w-3.5 h-3.5" />
            )}
            Purge {expiredCount} Expired
          </button>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title, staff member, or reason..."
            className="w-full h-10 pl-9 pr-3 rounded-lg bg-[#0B0D10] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500/50"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1 bg-[#0B0D10] border border-white/10 rounded-lg p-1 shrink-0">
          {([
            ['all', 'All'],
            ['guide', 'Guides'],
            ['comment', 'Comments'],
            ['help_question', 'Threads'],
            ['help_answer', 'Answers'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTypeFilter(key)}
              className={`px-2.5 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                typeFilter === key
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
          <Trash2 className="w-8 h-8 text-slate-600 mx-auto mb-2" />
          <p className="text-sm font-bold text-slate-300">Trash bin is empty.</p>
          <p className="text-xs text-slate-500 mt-1">
            Whenever staff delete a guide, comment, or Q&amp;A item from the Admin Console, a recoverable snapshot is saved here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((item) => {
            const left = daysRemaining(item.expiresAt);
            const expired = left <= 0;
            const isBusy = busyId === item.id;
            return (
              <div
                key={item.id}
                className="rounded-xl bg-[#131720] border border-white/10 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${TYPE_BADGES[item.itemType]}`}
                    >
                      {TYPE_LABELS[item.itemType]}
                    </span>
                    <span className="text-sm font-bold text-white truncate">
                      {item.itemTitle}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
                    <span>
                      Deleted by <strong className="text-slate-200">{item.deletedByName}</strong>
                    </span>
                    <span>·</span>
                    <span>{new Date(item.createdAt).toLocaleString()}</span>
                    <span>·</span>
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        expired ? 'text-red-300' : left <= 5 ? 'text-amber-300' : 'text-emerald-300'
                      }`}
                    >
                      {expired ? (
                        <AlertTriangle className="w-3.5 h-3.5" />
                      ) : (
                        <Clock className="w-3.5 h-3.5" />
                      )}
                      {expired ? 'Expired — ready to purge' : `${left} day${left === 1 ? '' : 's'} left`}
                    </span>
                  </div>
                  {item.reason && (
                    <p className="text-[11px] text-slate-500">Reason: {item.reason}</p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onRestore(item)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    {isBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RotateCcw className="w-3.5 h-3.5" />
                    )}
                    Restore
                  </button>

                  {confirmPurgeId === item.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={async () => {
                          await onPurge(item);
                          setConfirmPurgeId(null);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold cursor-pointer"
                      >
                        Confirm Purge
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmPurgeId(null)}
                        className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-bold cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setConfirmPurgeId(item.id)}
                      className="px-3 py-1.5 rounded-lg bg-red-500/10 border border-red-500/30 hover:bg-red-500/20 text-red-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Purge
                    </button>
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
