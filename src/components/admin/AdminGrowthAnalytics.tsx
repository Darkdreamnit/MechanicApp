import React, { useMemo, useState } from 'react';
import {
  Activity,
  Award,
  BookOpen,
  CheckCircle2,
  HelpCircle,
  MessageSquareWarning,
  Users,
} from 'lucide-react';
import type {
  ContentReport,
  HelpAnswer,
  HelpQuestion,
  RepairGuide,
  UserPublicProfile,
} from '../../types/repair';

interface AdminGrowthAnalyticsProps {
  users: UserPublicProfile[];
  guides: RepairGuide[];
  helpQuestions: HelpQuestion[];
  helpAnswers: HelpAnswer[];
  reports: ContentReport[];
  onOpenUser: (user: UserPublicProfile) => void;
  onOpenHelpTab: () => void;
}

type RangeDays = 7 | 30 | 90;

interface TimeSeriesPoint {
  key: string;
  label: string;
  count: number;
}

function buildDailyBuckets(
  isoDates: string[],
  rangeDays: RangeDays,
): { points: TimeSeriesPoint[]; total: number; maxCount: number } {
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const bucketCount = rangeDays === 90 ? 15 : rangeDays;
  const daysPerBucket = rangeDays === 90 ? 6 : 1;
  const msPerDay = 86_400_000;
  const startMs = todayUtc - (rangeDays - 1) * msPerDay;

  const counts = new Array<number>(bucketCount).fill(0);
  let total = 0;

  for (const iso of isoDates) {
    const ts = Date.parse(iso);
    if (!Number.isFinite(ts)) continue;
    const dayStart = Math.floor(ts / msPerDay) * msPerDay;
    if (dayStart < startMs || dayStart > todayUtc + msPerDay) continue;
    const offsetDays = Math.floor((dayStart - startMs) / msPerDay);
    if (offsetDays < 0 || offsetDays >= rangeDays) continue;
    const idx = Math.min(bucketCount - 1, Math.floor(offsetDays / daysPerBucket));
    counts[idx] += 1;
    total += 1;
  }

  const points: TimeSeriesPoint[] = counts.map((count, idx) => {
    const d = new Date(startMs + idx * daysPerBucket * msPerDay);
    const label = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
    return { key: `${idx}-${label}`, label, count };
  });

  const maxCount = Math.max(1, ...counts);
  return { points, total, maxCount };
}

function MiniBarChart({
  title,
  icon,
  total,
  rangeDays,
  points,
  maxCount,
  barColor,
}: {
  title: string;
  icon: React.ReactNode;
  total: number;
  rangeDays: RangeDays;
  points: TimeSeriesPoint[];
  maxCount: number;
  barColor: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const hovered = hoveredIdx !== null ? points[hoveredIdx] : null;

  return (
    <div className="rounded-xl bg-[#131720] border border-white/10 p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-200">
          {icon}
          <span>{title}</span>
        </div>
        <div className="text-right">
          <span className="text-lg font-extrabold text-white tabular-nums">{total}</span>
          <span className="text-[10px] text-slate-500 ml-1">/{rangeDays}d</span>
        </div>
      </div>

      <div className="h-24 flex items-end gap-[3px] pt-2">
        {points.map((pt, idx) => {
          const heightPct = pt.count > 0 ? Math.max(12, Math.round((pt.count / maxCount) * 100)) : 4;
          const isHovered = hoveredIdx === idx;
          return (
            <button
              key={pt.key}
              type="button"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              onFocus={() => setHoveredIdx(idx)}
              onBlur={() => setHoveredIdx(null)}
              aria-label={`${pt.label}: ${pt.count}`}
              className="flex-1 h-full flex items-end cursor-default group"
            >
              <span
                className={`w-full rounded-t-sm transition-all ${
                  pt.count === 0
                    ? 'bg-white/5'
                    : isHovered
                      ? 'bg-white'
                      : barColor
                }`}
                style={{ height: `${heightPct}%` }}
              />
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between text-[10px] text-slate-500 border-t border-white/5 pt-2">
        <span>{points[0]?.label}</span>
        <span className="text-slate-300 font-medium">
          {hovered ? `${hovered.label}: ${hovered.count}` : 'Hover bars for daily count'}
        </span>
        <span>{points[points.length - 1]?.label}</span>
      </div>
    </div>
  );
}

export function AdminGrowthAnalytics({
  users,
  guides,
  helpQuestions,
  helpAnswers,
  reports,
  onOpenUser,
  onOpenHelpTab,
}: AdminGrowthAnalyticsProps) {
  const [rangeDays, setRangeDays] = useState<RangeDays>(30);

  const userSeries = useMemo(
    () => buildDailyBuckets(users.map((u) => u.joinedAt), rangeDays),
    [users, rangeDays],
  );
  const guideSeries = useMemo(
    () => buildDailyBuckets(guides.map((g) => g.createdAt), rangeDays),
    [guides, rangeDays],
  );
  const questionSeries = useMemo(
    () => buildDailyBuckets(helpQuestions.map((q) => q.createdAt), rangeDays),
    [helpQuestions, rangeDays],
  );
  const resolvedReportSeries = useMemo(
    () =>
      buildDailyBuckets(
        reports
          .filter((r) => r.status !== 'open')
          .map((r) => r.updatedAt || r.createdAt),
        rangeDays,
      ),
    [reports, rangeDays],
  );

  const topContributors = useMemo(() => {
    const answerCounts = new Map<string, number>();
    for (const a of helpAnswers) {
      answerCounts.set(a.authorId, (answerCounts.get(a.authorId) || 0) + 1);
    }
    return [...users]
      .map((u) => ({
        user: u,
        answers: answerCounts.get(u.uid) || 0,
        score: u.guidesCount * 15 + (answerCounts.get(u.uid) || 0) * 5 + u.reputationScore,
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
  }, [users, helpAnswers]);

  const unansweredThreads = useMemo(() => {
    return helpQuestions
      .filter((q) => q.status === 'open' && q.answerCount === 0)
      .sort((a, b) => Date.parse(a.createdAt || '') - Date.parse(b.createdAt || ''))
      .slice(0, 5);
  }, [helpQuestions]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-orange-400" />
          <h2 className="text-base font-bold text-white">Growth &amp; Activity Trends</h2>
        </div>
        <div className="inline-flex rounded-lg bg-[#0B0D10] border border-white/10 p-0.5 self-start">
          {([7, 30, 90] as RangeDays[]).map((days) => (
            <button
              key={days}
              type="button"
              onClick={() => setRangeDays(days)}
              className={`px-3 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                rangeDays === days
                  ? 'bg-orange-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {days}d
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <MiniBarChart
          title="New Member Signups"
          icon={<Users className="w-4 h-4 text-sky-400" />}
          total={userSeries.total}
          rangeDays={rangeDays}
          points={userSeries.points}
          maxCount={userSeries.maxCount}
          barColor="bg-sky-500/80"
        />
        <MiniBarChart
          title="Repair Guides Posted"
          icon={<BookOpen className="w-4 h-4 text-orange-400" />}
          total={guideSeries.total}
          rangeDays={rangeDays}
          points={guideSeries.points}
          maxCount={guideSeries.maxCount}
          barColor="bg-orange-500/85"
        />
        <MiniBarChart
          title="Needs Help Questions"
          icon={<HelpCircle className="w-4 h-4 text-purple-400" />}
          total={questionSeries.total}
          rangeDays={rangeDays}
          points={questionSeries.points}
          maxCount={questionSeries.maxCount}
          barColor="bg-purple-500/80"
        />
        <MiniBarChart
          title="Reports Resolved"
          icon={<CheckCircle2 className="w-4 h-4 text-emerald-400" />}
          total={resolvedReportSeries.total}
          rangeDays={rangeDays}
          points={resolvedReportSeries.points}
          maxCount={resolvedReportSeries.maxCount}
          barColor="bg-emerald-500/80"
        />
      </div>

      {/* Leaderboard & Oldest Unanswered */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl bg-[#131720] border border-white/10 p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-white uppercase tracking-wider">
            <Award className="w-4 h-4 text-orange-400" />
            Most-Active Contributors
          </div>
          {topContributors.length === 0 ? (
            <div className="text-xs text-slate-400 py-4 text-center">No members yet.</div>
          ) : (
            <div className="divide-y divide-white/5">
              {topContributors.map(({ user, answers }, idx) => (
                <button
                  key={user.uid}
                  type="button"
                  onClick={() => onOpenUser(user)}
                  className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.02] px-2 -mx-2 rounded-lg transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-5 text-xs font-extrabold text-slate-500 tabular-nums">
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">
                        {user.username}
                        {user.isVerifiedMechanic && (
                          <span className="ml-1.5 text-[10px] text-sky-400 font-semibold">
                            Verified
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {user.guidesCount} guides · {answers} answers
                      </div>
                    </div>
                  </div>
                  <div className="text-xs font-bold text-orange-400 tabular-nums shrink-0">
                    {user.reputationScore} rep
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl bg-[#131720] border border-white/10 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-white uppercase tracking-wider">
              <MessageSquareWarning className="w-4 h-4 text-amber-400" />
              Oldest Unanswered Threads
            </div>
            <button
              type="button"
              onClick={onOpenHelpTab}
              className="text-[11px] font-semibold text-orange-400 hover:underline cursor-pointer"
            >
              Open Q&amp;A →
            </button>
          </div>
          {unansweredThreads.length === 0 ? (
            <div className="text-xs text-emerald-300 py-4 text-center flex items-center justify-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              Every open Needs Help thread has at least one answer!
            </div>
          ) : (
            <div className="divide-y divide-white/5">
              {unansweredThreads.map((q) => {
                const ageDays = Math.max(
                  0,
                  Math.floor((Date.now() - Date.parse(q.createdAt || '')) / 86_400_000),
                );
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={onOpenHelpTab}
                    className="w-full py-2.5 flex items-start justify-between gap-3 text-left hover:bg-white/[0.02] px-2 -mx-2 rounded-lg transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">{q.title}</div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {q.vehicleLabel} · by {q.authorName}
                      </div>
                    </div>
                    <span className="text-[11px] font-bold text-amber-300 tabular-nums shrink-0">
                      {ageDays === 0 ? 'Today' : `${ageDays}d old`}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
