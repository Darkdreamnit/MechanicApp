import React, { useMemo, useState } from 'react';
import {
  CheckSquare,
  Download,
  Loader2,
  ShieldCheck,
  Tag,
  Trash2,
} from 'lucide-react';
import {
  CONTENT_QUALITY_TAG_OPTIONS,
  type Problem,
  type RepairGuide,
  type UserPublicProfile,
} from '../../types/repair';
import { downloadCsvFile } from '../../utils/siteThemeUtils';

type BulkMode = 'guides' | 'problems' | 'users';

interface AdminBulkActionsPanelProps {
  guides: RepairGuide[];
  problems: Problem[];
  users: UserPublicProfile[];
  onBulkVerifyGuides: (guideIds: string[], verified: boolean) => Promise<void>;
  onBulkDeleteGuides: (selectedGuides: RepairGuide[]) => Promise<void>;
  onBulkApplyQualityTag: (
    targetType: 'guide' | 'problem',
    items: Array<{ id: string; label: string }>,
    tagId: string,
  ) => Promise<void>;
}

export function AdminBulkActionsPanel({
  guides,
  problems,
  users,
  onBulkVerifyGuides,
  onBulkDeleteGuides,
  onBulkApplyQualityTag,
}: AdminBulkActionsPanelProps) {
  const [mode, setMode] = useState<BulkMode>('guides');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [tagToApply, setTagToApply] = useState<string>(CONTENT_QUALITY_TAG_OPTIONS[0].id);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const filteredGuides = useMemo(() => {
    const q = search.trim().toLowerCase();
    return guides.filter((g) =>
      !q ? true : `${g.title} ${g.vehicleLabel} ${g.authorName} ${g.category}`.toLowerCase().includes(q),
    );
  }, [guides, search]);

  const filteredProblems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return problems.filter((p) =>
      !q ? true : `${p.title} ${p.category} ${p.dtcCodes.join(' ')}`.toLowerCase().includes(q),
    );
  }, [problems, search]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) =>
      !q ? true : `${u.username} ${u.accountType} ${u.certification}`.toLowerCase().includes(q),
    );
  }, [users, search]);

  const visibleIds = useMemo(() => {
    if (mode === 'guides') return filteredGuides.map((g) => g.id);
    if (mode === 'problems') return filteredProblems.map((p) => p.id);
    return filteredUsers.map((u) => u.uid);
  }, [mode, filteredGuides, filteredProblems, filteredUsers]);

  const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.has(id));

  function switchMode(next: BulkMode) {
    setMode(next);
    setSelectedIds(new Set());
    setSearch('');
    setFeedback(null);
  }

  function toggleOne(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(visibleIds));
    }
  }

  function showNotice(msg: string) {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(null), 4000);
  }

  async function handleVerify(verified: boolean) {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    setBusy(true);
    try {
      await onBulkVerifyGuides(ids, verified);
      setSelectedIds(new Set());
      showNotice(`${verified ? 'Verified' : 'Unverified'} ${ids.length} guide(s).`);
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteGuides() {
    const targets = guides.filter((g) => selectedIds.has(g.id));
    if (targets.length === 0) return;
    setBusy(true);
    try {
      await onBulkDeleteGuides(targets);
      setSelectedIds(new Set());
      showNotice(`Moved ${targets.length} guide(s) to 30-day Trash.`);
    } finally {
      setBusy(false);
    }
  }

  async function handleTag() {
    if (selectedIds.size === 0) return;
    setBusy(true);
    try {
      if (mode === 'guides') {
        const items = guides
          .filter((g) => selectedIds.has(g.id))
          .map((g) => ({ id: g.id, label: g.title }));
        await onBulkApplyQualityTag('guide', items, tagToApply);
        showNotice(`Tagged ${items.length} guide(s).`);
      } else if (mode === 'problems') {
        const items = problems
          .filter((p) => selectedIds.has(p.id))
          .map((p) => ({ id: p.id, label: p.title }));
        await onBulkApplyQualityTag('problem', items, tagToApply);
        showNotice(`Tagged ${items.length} problem(s).`);
      }
      setSelectedIds(new Set());
    } finally {
      setBusy(false);
    }
  }

  function handleExportCsv() {
    if (mode === 'guides') {
      const rows = guides
        .filter((g) => selectedIds.has(g.id))
        .map((g) => [g.id, g.title, g.vehicleLabel, g.category, g.authorName, g.isVerifiedGuide, g.helpfulCount, g.createdAt]);
      downloadCsvFile('wrenchitguide-selected-guides.csv', ['ID', 'Title', 'Vehicle', 'Category', 'Author', 'Verified', 'Helpful', 'CreatedAt'], rows);
      showNotice(`Exported ${rows.length} guide(s) to CSV.`);
    } else if (mode === 'problems') {
      const rows = problems
        .filter((p) => selectedIds.has(p.id))
        .map((p) => [p.id, p.title, p.category, p.severity, p.dtcCodes.join(' '), p.fixCount, p.createdAt]);
      downloadCsvFile('wrenchitguide-selected-problems.csv', ['ID', 'Title', 'Category', 'Severity', 'DTC Codes', 'FixCount', 'CreatedAt'], rows);
      showNotice(`Exported ${rows.length} problem(s) to CSV.`);
    } else {
      const rows = users
        .filter((u) => selectedIds.has(u.uid))
        .map((u) => [u.uid, u.username, u.accountType, u.certification, u.reputationScore, u.guidesCount, u.isVerifiedMechanic, u.isSuspended, u.joinedAt]);
      downloadCsvFile('wrenchitguide-selected-members.csv', ['UID', 'Username', 'Role', 'Certification', 'Reputation', 'Guides', 'Verified', 'Suspended', 'JoinedAt'], rows);
      showNotice(`Exported ${rows.length} member(s) to CSV.`);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
            <CheckSquare className="w-5 h-5 text-orange-400" />
            Bulk Actions &amp; Mass Manager
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Select multiple guides, problems, or members at once to verify, tag, move to Trash, or export CSV.
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-[#0B0D10] border border-white/10 p-1 gap-1 self-start">
          {(['guides', 'problems', 'users'] as BulkMode[]).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => switchMode(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                mode === tab ? 'bg-[#F97316] text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200">
          {feedback}
        </div>
      )}

      {/* Search & Bulk Action Toolbar */}
      <div className="rounded-2xl bg-[#131720] border border-white/10 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={`Filter ${mode}...`}
          className="h-10 px-3.5 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white lg:w-72"
        />

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-300 tabular-nums mr-1">
            {selectedIds.size} selected
          </span>

          {mode === 'guides' && (
            <>
              <button
                type="button"
                disabled={busy || selectedIds.size === 0}
                onClick={() => handleVerify(true)}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/35 text-xs font-semibold text-emerald-200 disabled:opacity-40 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Verify
              </button>
              <button
                type="button"
                disabled={busy || selectedIds.size === 0}
                onClick={() => handleVerify(false)}
                className="h-9 px-3 rounded-lg bg-[#1D2432] hover:bg-[#273145] text-xs font-medium text-slate-200 disabled:opacity-40 cursor-pointer"
              >
                Unverify
              </button>
              <button
                type="button"
                disabled={busy || selectedIds.size === 0}
                onClick={handleDeleteGuides}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-red-500/15 hover:bg-red-500/25 border border-red-500/35 text-xs font-semibold text-red-200 disabled:opacity-40 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Trash
              </button>
            </>
          )}

          {(mode === 'guides' || mode === 'problems') && (
            <div className="inline-flex items-center gap-1.5">
              <select
                value={tagToApply}
                onChange={(e) => setTagToApply(e.target.value)}
                className="h-9 px-2.5 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-white"
              >
                {CONTENT_QUALITY_TAG_OPTIONS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={busy || selectedIds.size === 0}
                onClick={handleTag}
                className="inline-flex items-center gap-1 h-9 px-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
              >
                <Tag className="w-3.5 h-3.5" />
                Tag
              </button>
            </div>
          )}

          <button
            type="button"
            disabled={selectedIds.size === 0}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#1D2432] hover:bg-[#273145] text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>

          {busy && <Loader2 className="w-4 h-4 text-orange-400 animate-spin" />}
        </div>
      </div>

      {/* Checkbox Table */}
      <div className="rounded-2xl bg-[#131720] border border-white/10 overflow-hidden">
        <div className="overflow-x-auto max-h-[480px] overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-[#0B0D10] border-b border-white/10 text-slate-400 z-10">
              <tr>
                <th className="py-3 px-4 w-10">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleAll}
                    aria-label="Select all visible"
                    className="rounded border-white/20"
                  />
                </th>
                <th className="py-3 px-3 font-semibold">
                  {mode === 'guides' ? 'Guide Title' : mode === 'problems' ? 'Problem' : 'Member'}
                </th>
                <th className="py-3 px-3 font-semibold">
                  {mode === 'guides' ? 'Vehicle' : mode === 'problems' ? 'Category' : 'Role'}
                </th>
                <th className="py-3 px-3 font-semibold">
                  {mode === 'guides' ? 'Status' : mode === 'problems' ? 'Severity' : 'Reputation'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {mode === 'guides' &&
                filteredGuides.slice(0, 150).map((g) => (
                  <tr key={g.id} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 px-4">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(g.id)}
                        onChange={() => toggleOne(g.id)}
                      />
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-white">{g.title}</td>
                    <td className="py-2.5 px-3 text-slate-400">{g.vehicleLabel}</td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`text-[11px] font-semibold ${
                          g.isVerifiedGuide ? 'text-emerald-300' : 'text-slate-500'
                        }`}
                      >
                        {g.isVerifiedGuide ? 'Verified' : 'Standard'}
                      </span>
                    </td>
                  </tr>
                ))}

              {mode === 'problems' &&
                filteredProblems.slice(0, 150).map((p) => (
                  <tr key={p.id} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 px-4">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(p.id)}
                        onChange={() => toggleOne(p.id)}
                      />
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-white">{p.title}</td>
                    <td className="py-2.5 px-3 text-slate-400">{p.category}</td>
                    <td className="py-2.5 px-3 text-slate-300">{p.severity}</td>
                  </tr>
                ))}

              {mode === 'users' &&
                filteredUsers.slice(0, 150).map((u) => (
                  <tr key={u.uid} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 px-4">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(u.uid)}
                        onChange={() => toggleOne(u.uid)}
                      />
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-white">{u.username}</td>
                    <td className="py-2.5 px-3 text-slate-400">{u.accountType}</td>
                    <td className="py-2.5 px-3 text-orange-300 tabular-nums">{u.reputationScore}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
