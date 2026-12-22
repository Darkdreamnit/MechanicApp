import React, { useMemo, useState } from 'react';
import { CalendarDays, Download, FileBarChart2, Printer } from 'lucide-react';
import type {
  ContentReport,
  HelpQuestion,
  MemberAppeal,
  Problem,
  RepairGuide,
  SignupEvent,
  UserPublicProfile,
} from '../../types/repair';
import { downloadCsvFile } from '../../utils/siteThemeUtils';

interface AdminWeeklyDigestPanelProps {
  users: UserPublicProfile[];
  guides: RepairGuide[];
  problems: Problem[];
  reports: ContentReport[];
  helpQuestions: HelpQuestion[];
  appeals: MemberAppeal[];
  signupEvents: SignupEvent[];
}

export function AdminWeeklyDigestPanel({
  users,
  guides,
  problems,
  reports,
  helpQuestions,
  appeals,
  signupEvents,
}: AdminWeeklyDigestPanelProps) {
  const [days, setDays] = useState<7 | 30>(7);

  const summary = useMemo(() => {
    const cutoff = Date.now() - days * 86_400_000;
    const inWindow = (iso: string) => {
      const ts = Date.parse(iso);
      return Number.isFinite(ts) && ts >= cutoff;
    };

    const newUsers = users.filter((u) => inWindow(u.joinedAt)).length;
    const newGuides = guides.filter((g) => inWindow(g.createdAt)).length;
    const newQuestions = helpQuestions.filter((q) => inWindow(q.createdAt)).length;
    const solvedQuestions = helpQuestions.filter((q) => q.status === 'solved' && inWindow(q.updatedAt)).length;
    const resolvedReports = reports.filter((r) => r.status !== 'open' && inWindow(r.updatedAt));
    const openReports = reports.filter((r) => r.status === 'open');
    const resolvedAppeals = appeals.filter((a) => a.status !== 'open' && inWindow(a.updatedAt)).length;
    const completedSignups = signupEvents.filter((e) => e.status === 'completed' && inWindow(e.createdAt)).length;
    const abandonedSignups = signupEvents.filter((e) => e.status === 'abandoned' && inWindow(e.createdAt));

    const stopReasonCounts = new Map<string, number>();
    for (const ev of abandonedSignups) {
      const key = ev.stopReason || 'Closed before finishing';
      stopReasonCounts.set(key, (stopReasonCounts.get(key) || 0) + 1);
    }
    const topStopReason = Array.from(stopReasonCounts.entries()).sort((a, b) => b[1] - a[1])[0];

    const avgOpenAgeHrs =
      openReports.length > 0
        ? Math.round(
            openReports.reduce(
              (acc, r) => acc + Math.max(0, Date.now() - Date.parse(r.createdAt)) / 3_600_000,
              0,
            ) / openReports.length,
          )
        : 0;

    const topContributorsMap = new Map<string, { name: string; count: number }>();
    for (const g of guides.filter((item) => inWindow(item.createdAt))) {
      const cur = topContributorsMap.get(g.authorId) || { name: g.authorName, count: 0 };
      cur.count += 1;
      topContributorsMap.set(g.authorId, cur);
    }
    const topContributors = Array.from(topContributorsMap.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    const topCategoriesMap = new Map<string, number>();
    for (const p of problems) {
      topCategoriesMap.set(p.category, (topCategoriesMap.get(p.category) || 0) + 1);
    }
    const topCategories = Array.from(topCategoriesMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    return {
      newUsers,
      newGuides,
      newQuestions,
      solvedQuestions,
      resolvedReportsCount: resolvedReports.length,
      openReportsCount: openReports.length,
      avgOpenAgeHrs,
      resolvedAppeals,
      completedSignups,
      abandonedSignupsCount: abandonedSignups.length,
      topStopReason,
      topContributors,
      topCategories,
    };
  }, [days, users, guides, problems, reports, helpQuestions, appeals, signupEvents]);

  function exportDigestCsv() {
    downloadCsvFile(
      `wrenchitguide-health-digest-${days}d.csv`,
      ['Metric', 'Value'],
      [
        ['Period', `Last ${days} days`],
        ['New Users', summary.newUsers],
        ['Completed Signups (Events)', summary.completedSignups],
        ['Abandoned Signups', summary.abandonedSignupsCount],
        ['Top Drop-off Reason', summary.topStopReason ? `${summary.topStopReason[0]} (${summary.topStopReason[1]})` : 'None'],
        ['Guides Published', summary.newGuides],
        ['Questions Opened', summary.newQuestions],
        ['Questions Solved', summary.solvedQuestions],
        ['Reports Resolved', summary.resolvedReportsCount],
        ['Reports Currently Open', summary.openReportsCount],
        ['Avg Open Report Age (hrs)', summary.avgOpenAgeHrs],
        ['Appeals Resolved', summary.resolvedAppeals],
      ],
    );
  }

  return (
    <div className="print-sheet space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
            <FileBarChart2 className="w-5 h-5 text-orange-400" />
            Site Health Digest
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            One printable executive snapshot of signups, guides, Q&amp;A, reports, and drop-offs.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <div className="inline-flex rounded-xl bg-[#0B0D10] border border-white/10 p-1 gap-1">
            {([7, 30] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  days === d ? 'bg-[#F97316] text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                {d} Days
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={exportDigestCsv}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-[#1D2432] hover:bg-[#273145] text-xs font-semibold text-white cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-xs font-bold text-slate-950 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Digest
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'New Members', value: summary.newUsers, tone: 'text-emerald-400' },
          { label: 'Stopped Signups', value: summary.abandonedSignupsCount, tone: 'text-amber-400' },
          { label: 'Guides Posted', value: summary.newGuides, tone: 'text-orange-400' },
          { label: 'Q&A Solved', value: `${summary.solvedQuestions} / ${summary.newQuestions}`, tone: 'text-blue-400' },
          { label: 'Reports Resolved', value: summary.resolvedReportsCount, tone: 'text-emerald-400' },
          { label: 'Open Reports', value: summary.openReportsCount, tone: summary.openReportsCount > 0 ? 'text-red-400' : 'text-slate-300' },
          { label: 'Avg Open Age', value: `${summary.avgOpenAgeHrs}h`, tone: 'text-slate-200' },
          { label: 'Appeals Resolved', value: summary.resolvedAppeals, tone: 'text-blue-300' },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-2xl bg-[#131720] border border-white/10 p-4 space-y-1"
          >
            <div className="text-[11px] font-medium text-slate-400">{kpi.label}</div>
            <div className={`text-2xl font-extrabold tabular-nums ${kpi.tone}`}>{kpi.value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-[#131720] border border-white/10 p-4 space-y-2">
          <div className="text-xs font-bold text-white flex items-center gap-1.5">
            <CalendarDays className="w-4 h-4 text-amber-400" />
            Top Signup Drop-Off Reason
          </div>
          <p className="text-sm font-semibold text-amber-200">
            {summary.topStopReason
              ? `${summary.topStopReason[0]} (${summary.topStopReason[1]}x)`
              : 'No stopped signups recorded in this window.'}
          </p>
          <p className="text-[11px] text-slate-400">
            Completed signup events: {summary.completedSignups}
          </p>
        </div>

        <div className="rounded-2xl bg-[#131720] border border-white/10 p-4 space-y-2">
          <div className="text-xs font-bold text-white">Top Contributors ({days}d)</div>
          {summary.topContributors.length === 0 ? (
            <p className="text-xs text-slate-500">No guides posted in this window.</p>
          ) : (
            <ul className="space-y-1.5 text-xs">
              {summary.topContributors.map((c) => (
                <li key={c.name} className="flex items-center justify-between gap-2">
                  <span className="text-slate-200 truncate">{c.name}</span>
                  <span className="font-bold text-orange-300 tabular-nums">{c.count} guides</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl bg-[#131720] border border-white/10 p-4 space-y-2">
          <div className="text-xs font-bold text-white">Catalog Distribution</div>
          <ul className="space-y-1.5 text-xs">
            {summary.topCategories.map(([cat, count]) => (
              <li key={cat} className="flex items-center justify-between gap-2">
                <span className="text-slate-200 truncate">{cat}</span>
                <span className="font-bold text-blue-300 tabular-nums">{count} problems</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
