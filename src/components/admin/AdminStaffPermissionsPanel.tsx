import React, { useEffect, useState } from 'react';
import { Check, Loader2, Shield, ShieldCheck } from 'lucide-react';
import {
  DEFAULT_MODERATOR_PERMISSIONS,
  type ModeratorPermissions,
  type ModeratorRole,
} from '../../types/repair';

const PERM_COLUMNS: Array<{
  key: keyof ModeratorPermissions;
  label: string;
  hint: string;
}> = [
  { key: 'editVerifyGuides', label: 'Verify Guides', hint: 'Edit & mark guides verified' },
  { key: 'deleteGuides', label: 'Delete Guides', hint: 'Remove guides from catalog' },
  { key: 'deleteComments', label: 'Delete Comments', hint: 'Remove guide comments' },
  { key: 'editProblems', label: 'Edit Catalog', hint: 'Update problem listings' },
  { key: 'manageUsers', label: 'Mute / Suspend', hint: 'Moderate user accounts' },
  { key: 'resolveReports', label: 'Resolve Reports', hint: 'Close & dismiss reports' },
];

interface AdminStaffPermissionsPanelProps {
  moderators: ModeratorRole[];
  onSavePermissions: (uid: string, username: string, perms: ModeratorPermissions) => Promise<void>;
  onJumpToUsers: () => void;
}

export function AdminStaffPermissionsPanel({
  moderators,
  onSavePermissions,
  onJumpToUsers,
}: AdminStaffPermissionsPanelProps) {
  const [drafts, setDrafts] = useState<Record<string, ModeratorPermissions>>({});
  const [savingUid, setSavingUid] = useState<string | null>(null);
  const [savedUid, setSavedUid] = useState<string | null>(null);

  useEffect(() => {
    const next: Record<string, ModeratorPermissions> = {};
    for (const m of moderators) {
      next[m.uid] = { ...DEFAULT_MODERATOR_PERMISSIONS, ...(m.permissions || {}) };
    }
    setDrafts(next);
  }, [moderators]);

  function togglePerm(uid: string, key: keyof ModeratorPermissions) {
    setDrafts((prev) => {
      const cur = prev[uid] || { ...DEFAULT_MODERATOR_PERMISSIONS };
      return {
        ...prev,
        [uid]: { ...cur, [key]: !cur[key] },
      };
    });
    setSavedUid((s) => (s === uid ? null : s));
  }

  function applyPreset(uid: string, mode: 'full' | 'review_only') {
    setDrafts((prev) => ({
      ...prev,
      [uid]:
        mode === 'full'
          ? {
              editVerifyGuides: true,
              deleteGuides: true,
              deleteComments: true,
              editProblems: true,
              manageUsers: true,
              resolveReports: true,
            }
          : {
              editVerifyGuides: false,
              deleteGuides: false,
              deleteComments: true,
              editProblems: false,
              manageUsers: false,
              resolveReports: true,
            },
    }));
    setSavedUid((s) => (s === uid ? null : s));
  }

  async function handleSave(mod: ModeratorRole) {
    const perms = drafts[mod.uid] || { ...DEFAULT_MODERATOR_PERMISSIONS };
    setSavingUid(mod.uid);
    try {
      await onSavePermissions(mod.uid, mod.username, perms);
      setSavedUid(mod.uid);
      window.setTimeout(() => {
        setSavedUid((cur) => (cur === mod.uid ? null : cur));
      }, 2500);
    } finally {
      setSavingUid(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-orange-400" />
            Custom Moderator Permissions
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Fine-tune exactly what each moderator can approve, edit, mute, delete, or resolve.
          </p>
        </div>
        <button
          type="button"
          onClick={onJumpToUsers}
          className="min-h-[38px] px-3.5 rounded-xl bg-[#1D2432] hover:bg-[#273145] text-xs font-semibold text-white cursor-pointer self-start sm:self-auto"
        >
          Promote / Demote Staff →
        </button>
      </div>

      {moderators.length === 0 ? (
        <div className="rounded-2xl bg-[#131720] border border-white/10 p-8 text-center space-y-3">
          <Shield className="w-8 h-8 text-slate-500 mx-auto" />
          <div className="text-sm font-semibold text-white">No moderators assigned yet</div>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Promote a trusted member inside Users &amp; Roles first, then configure their exact powers right here.
          </p>
        </div>
      ) : (
        <div className="rounded-2xl bg-[#131720] border border-white/10 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0B0D10] border-b border-white/10 text-slate-400">
                <tr>
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">Moderator</th>
                  {PERM_COLUMNS.map((col) => (
                    <th
                      key={col.key}
                      title={col.hint}
                      className="py-3 px-2.5 text-center font-semibold whitespace-nowrap"
                    >
                      {col.label}
                    </th>
                  ))}
                  <th className="py-3 px-4 text-right font-semibold whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {moderators.map((mod) => {
                  const row = drafts[mod.uid] || DEFAULT_MODERATOR_PERMISSIONS;
                  const enabledCount = PERM_COLUMNS.filter((c) => row[c.key]).length;
                  return (
                    <tr key={mod.uid} className="hover:bg-white/[0.02]">
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-bold text-white">{mod.username}</div>
                        <div className="text-[11px] text-slate-400 tabular-nums">
                          {enabledCount}/{PERM_COLUMNS.length} enabled
                        </div>
                      </td>
                      {PERM_COLUMNS.map((col) => {
                        const checked = Boolean(row[col.key]);
                        return (
                          <td key={col.key} className="py-3 px-2.5 text-center">
                            <button
                              type="button"
                              aria-pressed={checked}
                              aria-label={`${mod.username} — ${col.label}`}
                              onClick={() => togglePerm(mod.uid, col.key)}
                              className={`w-8 h-8 rounded-lg inline-flex items-center justify-center border transition-colors cursor-pointer ${
                                checked
                                  ? 'bg-emerald-500/20 border-emerald-500/45 text-emerald-300'
                                  : 'bg-[#0B0D10] border-white/10 text-slate-600 hover:text-slate-400'
                              }`}
                            >
                              {checked ? <Check className="w-4 h-4" /> : '—'}
                            </button>
                          </td>
                        );
                      })}
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => applyPreset(mod.uid, 'review_only')}
                            className="px-2 py-1.5 rounded-lg bg-[#0B0D10] border border-white/10 text-[11px] text-slate-300 hover:text-white cursor-pointer"
                          >
                            Review Only
                          </button>
                          <button
                            type="button"
                            onClick={() => applyPreset(mod.uid, 'full')}
                            className="px-2 py-1.5 rounded-lg bg-[#0B0D10] border border-white/10 text-[11px] text-slate-300 hover:text-white cursor-pointer"
                          >
                            All
                          </button>
                          <button
                            type="button"
                            disabled={savingUid === mod.uid}
                            onClick={() => handleSave(mod)}
                            className="inline-flex items-center gap-1 min-h-[32px] px-3 rounded-lg bg-[#F97316] hover:bg-[#EA580C] text-slate-950 text-[11px] font-bold disabled:opacity-50 cursor-pointer"
                          >
                            {savingUid === mod.uid ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : savedUid === mod.uid ? (
                              <Check className="w-3 h-3" />
                            ) : null}
                            {savedUid === mod.uid ? 'Saved' : 'Save'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
