import React, { useMemo } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ShieldCheck,
  ArrowRight,
} from 'lucide-react';
import type {
  AdminRole,
  AuditLogEntry,
  ContentReport,
  ModeratorRole,
  UserPublicProfile,
} from '../../types/repair';

interface AdminModeratorSlaPanelProps {
  reports: ContentReport[];
  auditLogs: AuditLogEntry[];
  admins: Record<string, AdminRole>;
  moderators: Record<string, ModeratorRole>;
  users: UserPublicProfile[];
  onOpenReports: () => void;
  onInspectUser: (uid: string) => void;
}

export function AdminModeratorSlaPanel({
  reports,
  auditLogs,
  admins,
  moderators,
  users,
  onOpenReports,
  onInspectUser,
}: AdminModeratorSlaPanelProps) {
  const now = Date.now();
  const HOUR = 60 * 60 * 1000;
  const DAY = 24 * HOUR;

  const slaStats = useMemo(() => {
    const openReports = reports.filter((r) => r.status === 'open');
    let under24 = 0;
    let between24And48 = 0;
    let over48 = 0;
    for (const r of openReports) {
      const age = now - Date.parse(r.createdAt);
      if (age >= 48 * HOUR) over48 += 1;
      else if (age >= 24 * HOUR) between24And48 += 1;
      else under24 += 1;
    }

    const resolvedReports = reports.filter((r) => r.status !== 'open');
    let avgHours = 0;
    if (resolvedReports.length > 0) {
      const totalHrs = resolvedReports.reduce((sum, r) => {
        const created = Date.parse(r.createdAt);
        const updated = Date.parse(r.updatedAt);
        if (!Number.isFinite(created) || !Number.isFinite(updated)) return sum;
        return sum + Math.max(0, (updated - created) / HOUR);
      }, 0);
      avgHours = totalHrs / resolvedReports.length;
    }

    return {
      openCount: openReports.length,
      under24,
      between24And48,
      over48,
      resolvedCount: resolvedReports.length,
      avgHours,
      overdueList: openReports
        .filter((r) => now - Date.parse(r.createdAt) >= 24 * HOUR)
        .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
        .slice(0, 8),
    };
  }, [reports, now]);

  const workload = useMemo(() => {
    const staffMap = new Map<
      string,
      {
        uid: string;
        name: string;
        role: 'admin' | 'moderator';
        resolvedReports: number;
        dismissedReports: number;
        actions7d: number;
        actions30d: number;
        lastActive: string | null;
      }
    >();

    const userById = new Map(users.map((u) => [u.uid, u]));

    for (const [uid, mod] of Object.entries(moderators)) {
      staffMap.set(uid, {
        uid,
        name: mod.username || userById.get(uid)?.username || 'Moderator',
        role: 'moderator',
        resolvedReports: 0,
        dismissedReports: 0,
        actions7d: 0,
        actions30d: 0,
        lastActive: null,
      });
    }
    for (const uid of Object.keys(admins)) {
      const existing = staffMap.get(uid);
      if (existing) {
        existing.role = 'admin';
      } else {
        staffMap.set(uid, {
          uid,
          name: userById.get(uid)?.username || 'Admin',
          role: 'admin',
          resolvedReports: 0,
          dismissedReports: 0,
          actions7d: 0,
          actions30d: 0,
          lastActive: null,
        });
      }
    }

    for (const r of reports) {
      if (r.status === 'open' || !r.reviewedBy) continue;
      let row = staffMap.get(r.reviewedBy);
      if (!row) {
        row = {
          uid: r.reviewedBy,
          name: r.reviewedByName || 'Staff',
          role: 'moderator',
          resolvedReports: 0,
          dismissedReports: 0,
          actions7d: 0,
          actions30d: 0,
          lastActive: null,
        };
        staffMap.set(r.reviewedBy, row);
      }
      if (r.status === 'resolved') row.resolvedReports += 1;
      if (r.status === 'dismissed') row.dismissedReports += 1;
    }

    for (const log of auditLogs) {
      if (!log.actorId) continue;
      let row = staffMap.get(log.actorId);
      if (!row) {
        row = {
          uid: log.actorId,
          name: log.actorName || 'Staff',
          role: log.actorRole,
          resolvedReports: 0,
          dismissedReports: 0,
          actions7d: 0,
          actions30d: 0,
          lastActive: null,
        };
        staffMap.set(log.actorId, row);
      }
      const ts = Date.parse(log.createdAt);
      if (Number.isFinite(ts)) {
        if (now - ts <= 7 * DAY) row.actions7d += 1;
        if (now - ts <= 30 * DAY) row.actions30d += 1;
        if (!row.lastActive || ts > Date.parse(row.lastActive)) {
          row.lastActive = log.createdAt;
        }
      }
    }

    return Array.from(staffMap.values()).sort(
      (a, b) =>
        b.actions30d + b.resolvedReports + b.dismissedReports -
        (a.actions30d + a.resolvedReports + a.dismissedReports),
    );
  }, [admins, moderators, reports, auditLogs, users, now]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
            <Activity className="w-5 h-5 text-orange-400" />
            Moderator SLA &amp; Workload Panel
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Spot overdue reports, track response speed, and balance moderation workload across your staff.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenReports}
          className="px-3.5 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-white flex items-center gap-1.5 shrink-0 cursor-pointer"
        >
          Open Reports Queue
          <ArrowRight className="w-3.5 h-3.5 text-orange-400" />
        </button>
      </div>

      {/* SLA Aging Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl bg-[#131720] border border-emerald-500/20 p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Fresh (&lt;24h)
          </div>
          <div className="text-2xl font-extrabold text-white mt-1 tabular-nums">
            {slaStats.under24}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Open reports within SLA</div>
        </div>
        <div className="rounded-xl bg-[#131720] border border-amber-500/25 p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            Aging (24–48h)
          </div>
          <div className="text-2xl font-extrabold text-white mt-1 tabular-nums">
            {slaStats.between24And48}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Needs attention soon</div>
        </div>
        <div className="rounded-xl bg-[#131720] border border-red-500/30 p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-red-300 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5" />
            Overdue (&gt;48h)
          </div>
          <div className="text-2xl font-extrabold text-white mt-1 tabular-nums">
            {slaStats.over48}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Past target response time</div>
        </div>
        <div className="rounded-xl bg-[#131720] border border-white/10 p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Avg Resolution Time
          </div>
          <div className="text-2xl font-extrabold text-white mt-1 tabular-nums">
            {slaStats.resolvedCount > 0 ? `${slaStats.avgHours.toFixed(1)}h` : '—'}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Across {slaStats.resolvedCount} closed reports
          </div>
        </div>
      </div>

      {/* Overdue Reports */}
      {slaStats.overdueList.length > 0 && (
        <div className="rounded-xl bg-[#131720] border border-amber-500/30 p-4 space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4" />
            Reports Waiting Over 24 Hours
          </h3>
          <div className="divide-y divide-white/5">
            {slaStats.overdueList.map((r) => {
              const hrs = Math.round((now - Date.parse(r.createdAt)) / HOUR);
              return (
                <div key={r.id} className="py-2 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <span className="font-bold text-white truncate block">{r.targetTitle || r.targetId}</span>
                    <span className="text-slate-400">
                      {r.reason} · reported by {r.reporterName}
                    </span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded font-bold shrink-0 ${
                      hrs >= 48
                        ? 'bg-red-500/15 text-red-200 border border-red-500/30'
                        : 'bg-amber-500/15 text-amber-200 border border-amber-500/30'
                    }`}
                  >
                    {hrs}h open
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Staff Workload Table */}
      <div className="rounded-xl bg-[#131720] border border-white/10 overflow-hidden">
        <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-orange-400" />
            Staff Workload Breakdown
          </h3>
          <span className="text-[11px] text-slate-400">{workload.length} staff members</span>
        </div>
        {workload.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No staff activity recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-black/30 text-slate-400 uppercase tracking-wider text-[11px] border-b border-white/10">
                <tr>
                  <th className="py-2.5 px-4 font-bold">Staff Member</th>
                  <th className="py-2.5 px-4 font-bold">Role</th>
                  <th className="py-2.5 px-4 font-bold text-right">Resolved</th>
                  <th className="py-2.5 px-4 font-bold text-right">Dismissed</th>
                  <th className="py-2.5 px-4 font-bold text-right">Actions (7d)</th>
                  <th className="py-2.5 px-4 font-bold text-right">Actions (30d)</th>
                  <th className="py-2.5 px-4 font-bold text-right">Last Active</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {workload.map((row) => (
                  <tr key={row.uid} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 px-4">
                      <button
                        type="button"
                        onClick={() => onInspectUser(row.uid)}
                        className="font-bold text-white hover:text-orange-300 transition-colors cursor-pointer"
                      >
                        {row.name}
                      </button>
                    </td>
                    <td className="py-2.5 px-4">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                          row.role === 'admin'
                            ? 'bg-orange-500/15 border-orange-500/30 text-orange-300'
                            : 'bg-sky-500/15 border-sky-500/30 text-sky-300'
                        }`}
                      >
                        {row.role}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right text-emerald-300 font-bold tabular-nums">
                      {row.resolvedReports}
                    </td>
                    <td className="py-2.5 px-4 text-right text-slate-300 tabular-nums">
                      {row.dismissedReports}
                    </td>
                    <td className="py-2.5 px-4 text-right text-white font-semibold tabular-nums">
                      {row.actions7d}
                    </td>
                    <td className="py-2.5 px-4 text-right text-slate-300 tabular-nums">
                      {row.actions30d}
                    </td>
                    <td className="py-2.5 px-4 text-right text-slate-400 whitespace-nowrap">
                      {row.lastActive ? new Date(row.lastActive).toLocaleDateString() : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
