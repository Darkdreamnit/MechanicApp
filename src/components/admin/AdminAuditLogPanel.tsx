import React, { useMemo, useState } from 'react';
import {
  Clock,
  History,
  Loader2,
  Search,
  Shield,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { AuditLogEntry } from '../../types/repair';

interface AdminAuditLogPanelProps {
  logs: AuditLogEntry[];
  busyId: string | null;
  onDeleteLog: (logId: string) => Promise<void>;
  onClearLogs: (logIds: string[]) => Promise<void>;
}

const ACTION_LABELS: Record<string, string> = {
  guide_delete: 'Deleted guide',
  guide_bulk_delete: 'Bulk deleted guides',
  guide_verify: 'Updated guide verification',
  guide_edit: 'Edited guide',
  comment_delete: 'Deleted comment',
  comment_bulk_delete: 'Bulk deleted comments',
  report_resolve: 'Resolved report',
  report_dismiss: 'Dismissed report',
  user_update: 'Updated member account',
  user_suspend: 'Suspended member',
  user_restore: 'Restored member',
  user_mute: 'Updated shadow-mute',
  user_verify: 'Updated verified badge',
  user_delete: 'Deleted member records',
  role_admin_change: 'Changed admin role',
  role_moderator_change: 'Changed moderator role',
  moderator_permissions: 'Updated moderator permissions',
  vehicle_edit: 'Edited vehicle',
  vehicle_delete: 'Deleted vehicle',
  vehicle_merge: 'Merged duplicate vehicles',
  problem_edit: 'Edited problem',
  problem_delete: 'Deleted problem',
  problem_merge: 'Merged duplicate problems',
  help_question_edit: 'Edited help thread',
  help_question_delete: 'Deleted help thread',
  help_answer_delete: 'Deleted help answer',
  savings_delete: 'Removed wallet saving',
  savings_bulk_delete: 'Bulk removed wallet savings',
  settings_save: 'Updated site controls',
  notice_sent: 'Sent notice / broadcast',
  cleanup_delete: 'Cleared media cleanup item',
  counter_sync: 'Synced catalog counters',
  orphan_delete: 'Deleted orphaned file',
  orphan_bulk_delete: 'Bulk deleted orphaned files',
  data_export: 'Exported backup / CSV',
  bulk_import_vehicles: 'Bulk imported vehicles CSV',
  bulk_import_problems: 'Bulk imported problems CSV',
  trash_restore: 'Restored item from Trash Bin',
  trash_purge: 'Permanently purged trash item',
  approval_approve: 'Approved & published queued post',
  approval_reject: 'Rejected queued post',
  template_save: 'Saved moderation template',
  template_delete: 'Deleted moderation template',
  appeal_approve: 'Approved member appeal',
  appeal_dismiss: 'Dismissed member appeal',
  escalation_save: 'Saved escalation rule',
  escalation_delete: 'Deleted escalation rule',
  escalation_run: 'Executed escalation rule action',
  badge_award: 'Awarded special badge',
  badge_revoke: 'Revoked special badge',
  leaderboard_archive: 'Archived monthly leaderboard winners',
  staff_note_add: 'Added private staff note',
  staff_note_delete: 'Deleted private staff note',
  quality_tags_update: 'Updated content quality tags',
};

function formatTimestamp(iso: string): string {
  const ts = new Date(iso);
  if (Number.isNaN(ts.getTime())) return '—';
  return ts.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function AdminAuditLogPanel({
  logs,
  busyId,
  onDeleteLog,
  onClearLogs,
}: AdminAuditLogPanelProps) {
  const [roleFilter, setRoleFilter] = useState<'all' | 'admin' | 'moderator'>('all');
  const [search, setSearch] = useState('');
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((entry) => {
      if (roleFilter !== 'all' && entry.actorRole !== roleFilter) return false;
      if (!q) return true;
      const label = ACTION_LABELS[entry.action] || entry.action;
      return `${entry.actorName} ${entry.action} ${label} ${entry.targetType} ${entry.targetLabel} ${entry.details}`
        .toLowerCase()
        .includes(q);
    });
  }, [logs, roleFilter, search]);

  const adminCount = useMemo(
    () => logs.filter((l) => l.actorRole === 'admin').length,
    [logs],
  );
  const modCount = useMemo(
    () => logs.filter((l) => l.actorRole === 'moderator').length,
    [logs],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
            <History className="w-5 h-5 text-orange-400" />
            Admin & Moderator Audit Log
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Immutable chronological record of staff actions across WrenchItGuide ({logs.length} total).
          </p>
        </div>

        {filtered.length > 0 && (
          <div className="flex items-center gap-2">
            {confirmClearAll ? (
              <>
                <button
                  type="button"
                  disabled={busyId === 'audit-clear'}
                  onClick={async () => {
                    await onClearLogs(filtered.map((l) => l.id));
                    setConfirmClearAll(false);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  {busyId === 'audit-clear' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Confirm clear {filtered.length}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(false)}
                  className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClearAll(true)}
                className="px-3 py-1.5 rounded-lg border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-red-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear shown ({filtered.length})
              </button>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search actor, action, target, or note..."
            className="w-full h-10 pl-9 pr-3 rounded-lg bg-[#0B0D10] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500/50"
          />
        </div>
        <div className="flex items-center gap-1.5 bg-[#0B0D10] border border-white/10 rounded-lg p-1 shrink-0">
          {([
            ['all', `All (${logs.length})`],
            ['admin', `Admin (${adminCount})`],
            ['moderator', `Mods (${modCount})`],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setRoleFilter(key)}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                roleFilter === key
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
          <History className="w-8 h-8 text-slate-600 mx-auto mb-2" />
          <p className="text-sm font-bold text-slate-300">No audit entries match your filter.</p>
          <p className="text-xs text-slate-500 mt-1">
            Staff edits, deletions, suspensions, permission changes, and site control saves appear here automatically.
          </p>
        </div>
      ) : (
        <div className="rounded-xl bg-[#131720] border border-white/10 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-black/30 text-slate-400 uppercase tracking-wider text-[11px] border-b border-white/10">
                <tr>
                  <th className="py-3 px-4 font-bold">When</th>
                  <th className="py-3 px-4 font-bold">Staff Member</th>
                  <th className="py-3 px-4 font-bold">Action</th>
                  <th className="py-3 px-4 font-bold">Target</th>
                  <th className="py-3 px-4 font-bold">Details</th>
                  <th className="py-3 px-4 font-bold text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filtered.map((entry) => {
                  const isMod = entry.actorRole === 'moderator';
                  const actionTitle = ACTION_LABELS[entry.action] || entry.action.replace(/_/g, ' ');
                  return (
                    <tr key={entry.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3 px-4 text-slate-400 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          {formatTimestamp(entry.createdAt)}
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-white">{entry.actorName || 'Staff'}</span>
                          <span
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${
                              isMod
                                ? 'bg-blue-500/15 border-blue-500/30 text-blue-300'
                                : 'bg-orange-500/15 border-orange-500/30 text-orange-300'
                            }`}
                          >
                            {isMod ? (
                              <ShieldCheck className="w-3 h-3" />
                            ) : (
                              <Shield className="w-3 h-3" />
                            )}
                            {entry.actorRole}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-200 whitespace-nowrap">
                        {actionTitle}
                      </td>
                      <td className="py-3 px-4 text-slate-300 max-w-[220px]">
                        <div className="truncate font-medium">
                          {entry.targetLabel || entry.targetId}
                        </div>
                        <div className="text-[10px] uppercase tracking-wider text-slate-500">
                          {entry.targetType}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-400 max-w-[280px] break-words">
                        {entry.details || '—'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          disabled={busyId === entry.id}
                          onClick={() => onDeleteLog(entry.id)}
                          aria-label="Delete log entry"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-red-300 hover:bg-red-500/10 disabled:opacity-40 cursor-pointer"
                        >
                          {busyId === entry.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5" />
                          )}
                        </button>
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
