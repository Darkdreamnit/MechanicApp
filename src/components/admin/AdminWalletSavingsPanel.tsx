import React, { useMemo, useState } from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';
import {
  adminBulkDeleteWalletSavings,
  adminDeleteWalletSaving,
} from '../../services/staffFirestoreService';
import type { UserPublicProfile, WalletSaving } from '../../types/repair';

interface AdminWalletSavingsPanelProps {
  savings: WalletSaving[];
  users: UserPublicProfile[];
  onRefresh: () => Promise<void>;
  onStatus: (msg: string) => void;
  onError: (msg: string) => void;
}

const OUTLIER_THRESHOLD = 1500;

export function AdminWalletSavingsPanel({
  savings,
  users,
  onRefresh,
  onStatus,
  onError,
}: AdminWalletSavingsPanelProps) {
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'highest' | 'newest' | 'lowest'>('highest');
  const [outliersOnly, setOutliersOnly] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const userNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const u of users) {
      map.set(u.uid, u.username);
    }
    return map;
  }, [users]);

  const stats = useMemo(() => {
    const total = savings.reduce((sum, s) => sum + s.amountSaved, 0);
    const outlierCount = savings.filter((s) => s.amountSaved >= OUTLIER_THRESHOLD).length;
    const avg = savings.length > 0 ? Math.round(total / savings.length) : 0;
    return { total, outlierCount, avg };
  }, [savings]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = savings.filter((s) => {
      if (outliersOnly && s.amountSaved < OUTLIER_THRESHOLD) return false;
      if (!q) return true;
      const username = (userNameById.get(s.userId) || '').toLowerCase();
      return (
        s.guideTitle.toLowerCase().includes(q) ||
        s.vehicleLabel.toLowerCase().includes(q) ||
        username.includes(q) ||
        s.userId.toLowerCase().includes(q)
      );
    });

    if (sortBy === 'highest') return [...list].sort((a, b) => b.amountSaved - a.amountSaved);
    if (sortBy === 'lowest') return [...list].sort((a, b) => a.amountSaved - b.amountSaved);
    return [...list].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }, [savings, search, outliersOnly, sortBy, userNameById]);

  const allVisibleSelected =
    filtered.length > 0 && filtered.every((s) => selectedIds.includes(s.id));

  function toggleOne(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function toggleAllVisible() {
    if (allVisibleSelected) {
      const vis = new Set(filtered.map((s) => s.id));
      setSelectedIds((prev) => prev.filter((id) => !vis.has(id)));
    } else {
      const merged = new Set([...selectedIds, ...filtered.map((s) => s.id)]);
      setSelectedIds(Array.from(merged));
    }
  }

  async function handleDeleteOne(item: WalletSaving) {
    setBusy(true);
    try {
      await adminDeleteWalletSaving(item.id);
      setSelectedIds((prev) => prev.filter((id) => id !== item.id));
      await onRefresh();
      onStatus(`Removed $${item.amountSaved.toLocaleString()} claim from "${item.guideTitle}".`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to remove savings claim.');
    } finally {
      setBusy(false);
    }
  }

  async function handleBulkDelete() {
    if (selectedIds.length === 0) return;
    setBusy(true);
    try {
      const count = await adminBulkDeleteWalletSavings(selectedIds);
      setSelectedIds([]);
      await onRefresh();
      onStatus(`Removed ${count} savings claim${count === 1 ? '' : 's'}.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to delete selected claims.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[#131720] border border-white/10 rounded-2xl p-4">
          <div className="text-xs text-slate-400">Total Claimed DIY Savings</div>
          <div className="text-2xl font-bold text-[#F97316] tabular-nums mt-1">
            ${stats.total.toLocaleString()}
          </div>
        </div>
        <div className="bg-[#131720] border border-white/10 rounded-2xl p-4">
          <div className="text-xs text-slate-400">Average Claim</div>
          <div className="text-2xl font-bold text-white tabular-nums mt-1">
            ${stats.avg.toLocaleString()}
          </div>
        </div>
        <div className="bg-[#131720] border border-white/10 rounded-2xl p-4">
          <div className="text-xs text-slate-400">High-Value Claims (≥ $1,500)</div>
          <div
            className={`text-2xl font-bold tabular-nums mt-1 ${
              stats.outlierCount > 0 ? 'text-amber-300' : 'text-emerald-400'
            }`}
          >
            {stats.outlierCount}
          </div>
        </div>
      </div>

      <div className="bg-[#131720] border border-white/10 rounded-2xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-white/10 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white">
                Wallet Savings Claims ({filtered.length})
              </h2>
              <p className="text-xs text-slate-400">
                Inspect and remove suspicious or inflated savings claims skewing the site counter.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'highest' | 'newest' | 'lowest')}
                className="min-h-[38px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
              >
                <option value="highest">Highest Amount</option>
                <option value="newest">Newest First</option>
                <option value="lowest">Lowest Amount</option>
              </select>
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search guide, car, or user..."
                className="min-h-[38px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white sm:w-52"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allVisibleSelected}
                  onChange={toggleAllVisible}
                  className="w-4 h-4 accent-[#F97316]"
                />
                Select all visible
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={outliersOnly}
                  onChange={(e) => setOutliersOnly(e.target.checked)}
                  className="w-4 h-4 accent-amber-500"
                />
                High-value outliers only (≥ $1,500)
              </label>
            </div>

            {selectedIds.length > 0 && (
              <button
                type="button"
                disabled={busy}
                onClick={handleBulkDelete}
                className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-xs font-semibold text-white cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Selected ({selectedIds.length})
              </button>
            )}
          </div>
        </div>

        <div className="divide-y divide-white/10">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              No wallet savings claims match your filters.
            </div>
          ) : (
            filtered.map((s) => {
              const isOutlier = s.amountSaved >= OUTLIER_THRESHOLD;
              const username = userNameById.get(s.userId) || `${s.userId.slice(0, 8)}…`;
              return (
                <div
                  key={s.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(s.id)}
                      onChange={() => toggleOne(s.id)}
                      aria-label={`Select savings claim ${s.guideTitle}`}
                      className="w-4 h-4 mt-1 accent-[#F97316] shrink-0"
                    />
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span
                          className={`font-bold tabular-nums ${
                            isOutlier ? 'text-amber-300' : 'text-[#F97316]'
                          }`}
                        >
                          ${s.amountSaved.toLocaleString()}
                        </span>
                        {isOutlier && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-300">
                            <AlertTriangle className="w-3 h-3" />
                            High claim
                          </span>
                        )}
                        <span className="text-slate-400">· {s.vehicleLabel}</span>
                      </div>
                      <div className="text-sm font-medium text-white truncate">{s.guideTitle}</div>
                      <div className="text-[11px] text-slate-400">
                        Claimed by <span className="text-slate-200">{username}</span> ·{' '}
                        {new Date(s.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDeleteOne(s)}
                    className="shrink-0 inline-flex items-center gap-1 min-h-[34px] px-3 rounded-lg bg-red-500/10 hover:bg-red-500/20 disabled:opacity-50 text-xs text-red-300 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove Claim
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
