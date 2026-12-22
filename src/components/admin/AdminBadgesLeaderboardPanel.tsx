import React, { useMemo, useState } from 'react';
import {
  Archive,
  Award,
  Ban,
  CheckCircle2,
  Loader2,
  Trash2,
  Trophy,
  UserCheck,
} from 'lucide-react';
import { buildLeaderboard } from '../../services/achievementsService';
import {
  type BadgeAccent,
  type CustomBadgeAward,
  type HelpAnswer,
  type HelpQuestion,
  type LeaderboardSnapshot,
  PRESET_SPECIAL_BADGES,
  type Problem,
  type RepairGuide,
  type UserPublicProfile,
  type WalletSaving,
} from '../../types/repair';

interface AdminBadgesLeaderboardPanelProps {
  users: UserPublicProfile[];
  customBadges: CustomBadgeAward[];
  snapshots: LeaderboardSnapshot[];
  excludedUids: string[];
  guides: RepairGuide[];
  problems: Problem[];
  helpQuestions: HelpQuestion[];
  helpAnswers: HelpAnswer[];
  walletSavings: WalletSaving[];
  busyId: string | null;
  onAwardBadge: (input: {
    userId: string;
    label: string;
    accent: BadgeAccent;
    description: string;
  }) => Promise<void>;
  onRevokeBadge: (badge: CustomBadgeAward) => Promise<void>;
  onToggleExcludeUid: (uid: string) => Promise<void>;
  onArchiveWinners: (input: {
    periodKey: string;
    periodLabel: string;
    category: 'overall' | 'authors' | 'helpers';
    winners: Array<{ uid: string; username: string; score: number; rank: number }>;
  }) => Promise<void>;
  onDeleteSnapshot: (snapshot: LeaderboardSnapshot) => Promise<void>;
}

const ACCENT_STYLES: Record<BadgeAccent, string> = {
  orange: 'bg-orange-500/15 border-orange-500/35 text-orange-300',
  sky: 'bg-sky-500/15 border-sky-500/35 text-sky-300',
  emerald: 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300',
  purple: 'bg-purple-500/15 border-purple-500/35 text-purple-300',
  amber: 'bg-amber-500/15 border-amber-500/35 text-amber-300',
  rose: 'bg-rose-500/15 border-rose-500/35 text-rose-300',
};

export function AdminBadgesLeaderboardPanel({
  users,
  customBadges,
  snapshots,
  excludedUids,
  guides,
  problems,
  helpQuestions,
  helpAnswers,
  walletSavings,
  busyId,
  onAwardBadge,
  onRevokeBadge,
  onToggleExcludeUid,
  onArchiveWinners,
  onDeleteSnapshot,
}: AdminBadgesLeaderboardPanelProps) {
  const [selectedUserId, setSelectedUserId] = useState(users[0]?.uid || '');
  const [label, setLabel] = useState(PRESET_SPECIAL_BADGES[0].label);
  const [accent, setAccent] = useState<BadgeAccent>(PRESET_SPECIAL_BADGES[0].accent);
  const [description, setDescription] = useState(PRESET_SPECIAL_BADGES[0].description);
  const [formError, setFormError] = useState<string | null>(null);

  const [archivePeriod, setArchivePeriod] = useState<'this_month' | 'last_month'>('last_month');
  const [archiveCategory, setArchiveCategory] = useState<'overall' | 'authors' | 'helpers'>('overall');

  const userMap = useMemo(() => new Map(users.map((u) => [u.uid, u])), [users]);
  const excludedSet = useMemo(() => new Set(excludedUids), [excludedUids]);

  const previewLeaderboard = useMemo(
    () =>
      buildLeaderboard({
        guides,
        problems,
        helpQuestions,
        helpAnswers,
        walletSavings,
        period: archivePeriod,
        category: archiveCategory,
        excludedUids,
      }),
    [guides, problems, helpQuestions, helpAnswers, walletSavings, archivePeriod, archiveCategory, excludedUids],
  );

  async function handleAward(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const uid = selectedUserId || users[0]?.uid || '';
    if (!uid) {
      setFormError('Select a member first.');
      return;
    }
    if (label.trim().length < 2) {
      setFormError('Badge label must be at least 2 characters.');
      return;
    }
    try {
      await onAwardBadge({
        userId: uid,
        label: label.trim(),
        accent,
        description: description.trim(),
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to award badge.');
    }
  }

  async function handleArchive() {
    const now = new Date();
    const offset = archivePeriod === 'last_month' ? -1 : 0;
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, 1));
    const periodKey = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    const winners = previewLeaderboard.entries.slice(0, 3).map((e, i) => ({
      uid: e.uid,
      username: e.username,
      score:
        archiveCategory === 'authors'
          ? e.authorScore
          : archiveCategory === 'helpers'
            ? e.helperScore
            : e.overallScore,
      rank: i + 1,
    }));
    if (winners.length === 0) return;
    await onArchiveWinners({
      periodKey,
      periodLabel: previewLeaderboard.label,
      category: archiveCategory,
      winners,
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
          <Trophy className="w-5 h-5 text-orange-400" />
          Badge &amp; Leaderboard Controls
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Manually grant special recognition badges, exclude staff or suspicious accounts from the Top Wrench podium, and archive monthly winners.
        </p>
      </div>

      {/* 1. Award Custom Special Badge */}
      <form
        onSubmit={handleAward}
        className="rounded-2xl bg-[#131720] border border-white/10 p-5 space-y-4"
      >
        <div className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
          <Award className="w-4 h-4 text-orange-400" />
          Award Special Badge
        </div>
        {formError && (
          <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-200">
            {formError}
          </div>
        )}

        <div className="flex flex-wrap gap-1.5">
          {PRESET_SPECIAL_BADGES.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setLabel(preset.label);
                setAccent(preset.accent);
                setDescription(preset.description);
              }}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${ACCENT_STYLES[preset.accent]}`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-slate-400">Member</span>
            <select
              value={selectedUserId || users[0]?.uid || ''}
              onChange={(e) => setSelectedUserId(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
            >
              {users.map((u) => (
                <option key={u.uid} value={u.uid}>
                  {u.username}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-slate-400">Badge Label</span>
            <input
              type="text"
              required
              maxLength={40}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-slate-400">Color Theme</span>
            <select
              value={accent}
              onChange={(e) => setAccent(e.target.value as BadgeAccent)}
              className="w-full h-10 px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
            >
              {(['orange', 'sky', 'emerald', 'purple', 'amber', 'rose'] as BadgeAccent[]).map((a) => (
                <option key={a} value={a}>
                  {a.charAt(0).toUpperCase() + a.slice(1)}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-slate-400">Description</span>
            <input
              type="text"
              maxLength={160}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
            />
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={busyId === 'badge-award'}
            className="min-h-[38px] px-4 rounded-xl bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-50 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {busyId === 'badge-award' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Award className="w-3.5 h-3.5" />
            )}
            Grant Badge
          </button>
        </div>

        {customBadges.length > 0 && (
          <div className="pt-3 border-t border-white/10 space-y-2">
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Awarded Custom Badges ({customBadges.length})
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1">
              {customBadges.map((b) => (
                <div
                  key={b.id}
                  className="rounded-xl bg-[#0B0D10] border border-white/10 p-3 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-bold ${ACCENT_STYLES[b.accent]}`}
                      >
                        {b.label}
                      </span>
                      <span className="text-xs font-bold text-white truncate">
                        {userMap.get(b.userId)?.username || b.userId}
                      </span>
                    </div>
                    {b.description && (
                      <div className="text-[11px] text-slate-400 truncate mt-0.5">
                        {b.description}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={busyId === b.id}
                    onClick={() => onRevokeBadge(b)}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-red-300 hover:bg-red-500/10 shrink-0 cursor-pointer"
                    aria-label={`Revoke ${b.label}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </form>

      {/* 2. Leaderboard Exclusions */}
      <div className="rounded-2xl bg-[#131720] border border-white/10 p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
            <Ban className="w-4 h-4 text-red-400" />
            Exclude Accounts from Top Wrench Leaderboard ({excludedUids.length})
          </div>
        </div>
        <p className="text-xs text-slate-400">
          Excluded members (such as staff accounts or accounts under review) stay hidden from the public podium and monthly archives.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-56 overflow-y-auto pr-1">
          {users.map((u) => {
            const isExcluded = excludedSet.has(u.uid);
            return (
              <button
                key={u.uid}
                type="button"
                disabled={busyId === `excl_${u.uid}`}
                onClick={() => onToggleExcludeUid(u.uid)}
                className={`p-2.5 rounded-xl border text-left text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                  isExcluded
                    ? 'bg-red-500/10 border-red-500/35 text-red-200'
                    : 'bg-[#0B0D10] border-white/10 text-slate-200 hover:border-white/25'
                }`}
              >
                <span className="font-semibold truncate">{u.username}</span>
                {isExcluded ? (
                  <span className="text-[10px] font-bold uppercase inline-flex items-center gap-1 shrink-0">
                    <Ban className="w-3 h-3" /> Excluded
                  </span>
                ) : (
                  <span className="text-[10px] font-bold uppercase text-emerald-300 inline-flex items-center gap-1 shrink-0">
                    <UserCheck className="w-3 h-3" /> Ranked
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Archive Monthly Top 3 Winners */}
      <div className="rounded-2xl bg-[#131720] border border-white/10 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <Archive className="w-4 h-4 text-amber-400" />
              Archive Monthly Winners
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Snapshot the Top 3 podium publicly onto the Leaderboard &ldquo;Past Champions&rdquo; strip.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={archivePeriod}
              onChange={(e) => setArchivePeriod(e.target.value as 'this_month' | 'last_month')}
              className="h-9 px-3 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-white"
            >
              <option value="last_month">Last Month</option>
              <option value="this_month">This Month</option>
            </select>
            <select
              value={archiveCategory}
              onChange={(e) =>
                setArchiveCategory(e.target.value as 'overall' | 'authors' | 'helpers')
              }
              className="h-9 px-3 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-white"
            >
              <option value="overall">Overall</option>
              <option value="authors">Guide Authors</option>
              <option value="helpers">Needs Help</option>
            </select>
            <button
              type="button"
              disabled={busyId === 'lb-archive' || previewLeaderboard.entries.length === 0}
              onClick={handleArchive}
              className="h-9 px-3.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {busyId === 'lb-archive' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" />
              )}
              Archive {previewLeaderboard.label}
            </button>
          </div>
        </div>

        <div className="rounded-xl bg-[#0B0D10] border border-white/10 p-3 text-xs">
          <div className="text-[11px] font-bold text-slate-400 mb-2">
            Top 3 Preview ({previewLeaderboard.label} · {archiveCategory})
          </div>
          {previewLeaderboard.entries.length === 0 ? (
            <p className="text-slate-500">No eligible activity recorded for this period.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {previewLeaderboard.entries.slice(0, 3).map((e, i) => (
                <div
                  key={e.uid}
                  className="rounded-lg bg-[#131720] border border-white/10 p-2.5 flex items-center justify-between"
                >
                  <span className="font-bold text-white truncate">
                    #{i + 1} {e.username}
                  </span>
                  <span className="font-extrabold text-orange-400 tabular-nums">
                    {archiveCategory === 'authors'
                      ? e.authorScore
                      : archiveCategory === 'helpers'
                        ? e.helperScore
                        : e.overallScore}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {snapshots.length > 0 && (
          <div className="space-y-2">
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Archived Snapshots ({snapshots.length})
            </div>
            {snapshots.map((snap) => (
              <div
                key={snap.id}
                className="rounded-xl bg-[#0B0D10] border border-white/10 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="font-bold text-white">
                    {snap.periodLabel}{' '}
                    <span className="text-orange-400 uppercase text-[10px]">
                      ({snap.category})
                    </span>
                  </div>
                  <div className="text-slate-400">
                    {snap.winners
                      .map((w) => `#${w.rank} ${w.username} (${w.score})`)
                      .join(' · ')}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busyId === snap.id}
                  onClick={() => onDeleteSnapshot(snap)}
                  aria-label="Delete snapshot"
                  className="p-1.5 rounded-lg text-slate-500 hover:text-red-300 hover:bg-red-500/10 cursor-pointer self-end sm:self-center"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
