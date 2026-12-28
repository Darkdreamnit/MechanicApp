import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  BarChart3,
  BookOpen,
  Camera,
  Download,
  Filter,
  Printer,
  RefreshCw,
  Search,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  adminFetchAllGuideFeedback,
  aggregateGuideFeedbackStats,
} from '../../services/guideFeedbackService';
import { adminFetchPhotoAnalysisCounts } from '../../services/photoAssistantService';
import { adminFetchAnalyticsEvents } from '../../services/platformService';
import type {
  AnalyticsEventMeta,
  GuideFeedbackStats,
  GuideFeedbackVote,
} from '../../types/expansion';
import type {
  AnalyticsEvent,
  ContentReport,
  HelpAnswer,
  HelpQuestion,
  RepairGuide,
  UserPublicProfile,
} from '../../types/repair';

type DatePreset = 'today' | '7d' | '30d' | '90d' | '12m' | 'custom';
type GuideSortKey = 'views' | 'helpfulPct' | 'negativeVotes' | 'feedbackVolume';

export interface AdminAnalyticsDashboardUpgradeProps {
  guides?: RepairGuide[];
  users?: UserPublicProfile[];
  helpQuestions?: HelpQuestion[];
  helpAnswers?: HelpAnswer[];
  reports?: ContentReport[];
  onOpenGuideForEdit?: (guide: RepairGuide) => void;
  onCreateGuideFromSearch?: (searchTerm: string) => void;
}

function parseMeta(ev: AnalyticsEvent): AnalyticsEventMeta {
  if (!ev.metaJson) return {};
  try {
    const parsed = JSON.parse(ev.metaJson);
    return parsed && typeof parsed === 'object' ? (parsed as AnalyticsEventMeta) : {};
  } catch {
    return {};
  }
}

function csvEscape(value: string | number | boolean | null | undefined): string {
  const s = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const content = [headers.map(csvEscape).join(','), ...rows.map((r) => r.map(csvEscape).join(','))].join('\n');
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function formatComparison(current: number, previous: number): { label: string; tone: string } {
  if (previous <= 0) {
    return { label: 'No prior baseline', tone: 'text-slate-400' };
  }
  const pct = Math.round(((current - previous) / previous) * 100);
  if (pct === 0) return { label: '0% vs prior', tone: 'text-slate-400' };
  return {
    label: `${pct > 0 ? '+' : ''}${pct}% vs prior`,
    tone: pct > 0 ? 'text-emerald-400' : 'text-rose-400',
  };
}

function getDateWindow(
  preset: DatePreset,
  customStart: string,
  customEnd: string,
): { startMs: number; endMs: number; prevStartMs: number; prevEndMs: number; label: string } {
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  let endMs = now;
  let startMs = now - 30 * dayMs;
  let label = 'Last 30 days';

  if (preset === 'today') {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    startMs = startOfDay.getTime();
    label = 'Today';
  } else if (preset === '7d') {
    startMs = now - 7 * dayMs;
    label = 'Last 7 days';
  } else if (preset === '30d') {
    startMs = now - 30 * dayMs;
    label = 'Last 30 days';
  } else if (preset === '90d') {
    startMs = now - 90 * dayMs;
    label = 'Last 90 days';
  } else if (preset === '12m') {
    startMs = now - 365 * dayMs;
    label = 'Last 12 months';
  } else if (preset === 'custom' && customStart && customEnd) {
    const s = new Date(`${customStart}T00:00:00`).getTime();
    const e = new Date(`${customEnd}T23:59:59`).getTime();
    if (!Number.isNaN(s) && !Number.isNaN(e) && e >= s) {
      startMs = s;
      endMs = e;
      label = `${customStart} to ${customEnd}`;
    }
  }

  const span = Math.max(dayMs, endMs - startMs);
  return {
    startMs,
    endMs,
    prevStartMs: startMs - span,
    prevEndMs: startMs - 1,
    label,
  };
}

export function AdminAnalyticsDashboardUpgrade({
  guides = [],
  users = [],
  helpQuestions = [],
  helpAnswers = [],
  reports = [],
  onOpenGuideForEdit,
  onCreateGuideFromSearch,
}: AdminAnalyticsDashboardUpgradeProps) {
  const [events, setEvents] = useState<AnalyticsEvent[]>([]);
  const [feedbackVotes, setFeedbackVotes] = useState<GuideFeedbackVote[]>([]);
  const [photoCounts, setPhotoCounts] = useState({ total: 0 });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Global Filters
  const [preset, setPreset] = useState<DatePreset>('30d');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [makeFilter, setMakeFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [contentTypeFilter, setContentTypeFilter] = useState('');
  const [userTypeFilter, setUserTypeFilter] = useState<'all' | 'registered' | 'guest'>('all');
  const [guideSort, setGuideSort] = useState<GuideSortKey>('views');
  const [guideSortAsc, setGuideSortAsc] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [evRows, voteRows, photoStats] = await Promise.all([
        adminFetchAnalyticsEvents(1000),
        adminFetchAllGuideFeedback().catch(() => [] as GuideFeedbackVote[]),
        adminFetchPhotoAnalysisCounts().catch(() => ({ total: 0 })),
      ]);
      setEvents(evRows);
      setFeedbackVotes(voteRows);
      setPhotoCounts(photoStats);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load analytics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const windowRange = useMemo(
    () => getDateWindow(preset, customStart, customEnd),
    [preset, customStart, customEnd],
  );

  const makeOptions = useMemo(() => {
    const makes = new Set<string>();
    for (const g of guides) {
      const parts = g.vehicleLabel.split(' ').filter(Boolean);
      const maybeMake = /^\d{4}$/.test(parts[0] || '') ? parts[1] : parts[0];
      if (maybeMake && maybeMake.length > 1) makes.add(maybeMake);
    }
    return Array.from(makes).sort();
  }, [guides]);

  const categoryOptions = useMemo(
    () => Array.from(new Set(guides.map((g) => g.category).filter(Boolean))).sort(),
    [guides],
  );

  const guideById = useMemo(() => new Map(guides.map((g) => [g.id, g])), [guides]);

  const matchesGlobalFilters = (ev: AnalyticsEvent): boolean => {
    const meta = parseMeta(ev);
    if (userTypeFilter === 'registered' && !meta.isSignedIn && meta.userType !== 'registered') return false;
    if (userTypeFilter === 'guest' && (meta.isSignedIn || meta.userType === 'registered')) return false;
    if (makeFilter) {
      const guideMake =
        ev.eventType === 'guide_view'
          ? guideById.get(ev.targetId)?.vehicleLabel.toLowerCase() || ''
          : '';
      const targetMatch = (meta.vehicleMake || '').toLowerCase() === makeFilter.toLowerCase();
      if (!targetMatch && !guideMake.includes(makeFilter.toLowerCase())) return false;
    }
    if (categoryFilter) {
      const guideCat =
        ev.eventType === 'guide_view' ? guideById.get(ev.targetId)?.category || '' : '';
      const matchMeta = (meta.searchCategory || '').toLowerCase() === categoryFilter.toLowerCase();
      if (!matchMeta && guideCat.toLowerCase() !== categoryFilter.toLowerCase()) return false;
    }
    if (contentTypeFilter) {
      if (contentTypeFilter === 'guides' && !ev.eventType.includes('guide')) return false;
      if (contentTypeFilter === 'diagnostics' && !ev.eventType.includes('diagnostic')) return false;
      if (contentTypeFilter === 'obd' && !ev.eventType.includes('obd')) return false;
      if (contentTypeFilter === 'search' && !ev.eventType.startsWith('search')) return false;
      if (contentTypeFilter === 'photo' && !ev.eventType.startsWith('photo_analysis')) return false;
    }
    return true;
  };

  const { currentEvents, priorEvents } = useMemo(() => {
    const curr: AnalyticsEvent[] = [];
    const prev: AnalyticsEvent[] = [];
    for (const ev of events) {
      if (!matchesGlobalFilters(ev)) continue;
      const ms = new Date(ev.createdAt).getTime();
      if (Number.isNaN(ms)) continue;
      if (ms >= windowRange.startMs && ms <= windowRange.endMs) {
        curr.push(ev);
      } else if (ms >= windowRange.prevStartMs && ms <= windowRange.prevEndMs) {
        prev.push(ev);
      }
    }
    return { currentEvents: curr, priorEvents: prev };
  }, [events, windowRange, makeFilter, categoryFilter, contentTypeFilter, userTypeFilter]);

  const feedbackStatsByGuide = useMemo(
    () => aggregateGuideFeedbackStats(feedbackVotes),
    [feedbackVotes],
  );

  const metrics = useMemo(() => {
    const countType = (list: AnalyticsEvent[], type: AnalyticsEvent['eventType']) =>
      list.filter((e) => e.eventType === type).length;

    const uniqueSessions = (list: AnalyticsEvent[]) => {
      const set = new Set<string>();
      for (const e of list) {
        const meta = parseMeta(e);
        if (meta.sessionId) set.add(meta.sessionId);
      }
      return set.size;
    };

    const currVotes = feedbackVotes.filter((v) => {
      const ms = new Date(v.updatedAt).getTime();
      return ms >= windowRange.startMs && ms <= windowRange.endMs;
    });
    const prevVotes = feedbackVotes.filter((v) => {
      const ms = new Date(v.updatedAt).getTime();
      return ms >= windowRange.prevStartMs && ms <= windowRange.prevEndMs;
    });

    const newSignupsCurr = users.filter((u) => {
      const ms = new Date(u.joinedAt || '').getTime();
      return !Number.isNaN(ms) && ms >= windowRange.startMs && ms <= windowRange.endMs;
    }).length;
    const newSignupsPrev = users.filter((u) => {
      const ms = new Date(u.joinedAt || '').getTime();
      return !Number.isNaN(ms) && ms >= windowRange.prevStartMs && ms <= windowRange.prevEndMs;
    }).length;

    return {
      pageViews: countType(currentEvents, 'page_view'),
      pageViewsPrev: countType(priorEvents, 'page_view'),
      uniqueVisitors: uniqueSessions(currentEvents),
      uniqueVisitorsPrev: uniqueSessions(priorEvents),
      guideViews: countType(currentEvents, 'guide_view'),
      guideViewsPrev: countType(priorEvents, 'guide_view'),
      guideCompletions: countType(currentEvents, 'guide_complete'),
      guideCompletionsPrev: countType(priorEvents, 'guide_complete'),
      searches: countType(currentEvents, 'search'),
      searchesPrev: countType(priorEvents, 'search'),
      searchZeros: countType(currentEvents, 'search_zero'),
      searchClicks: countType(currentEvents, 'search_click'),
      searchClicksPrev: countType(priorEvents, 'search_click'),
      photoSubmits: countType(currentEvents, 'photo_analysis_start'),
      photoSubmitsPrev: countType(priorEvents, 'photo_analysis_start'),
      photoSuccess: countType(currentEvents, 'photo_analysis_ok'),
      photoFail: countType(currentEvents, 'photo_analysis_fail'),
      recImpressions: countType(currentEvents, 'recommendation_impression'),
      recClicks: countType(currentEvents, 'recommendation_click'),
      bookmarks: countType(currentEvents, 'bookmark'),
      affiliateClicks: countType(currentEvents, 'affiliate_click'),
      aiGuideGen: countType(currentEvents, 'ai_guide_gen'),
      aiGuideEdit: countType(currentEvents, 'ai_guide_edit'),
      helpfulVotes: currVotes.filter((v) => v.helpful).length,
      negativeVotes: currVotes.filter((v) => !v.helpful).length,
      totalVotesCurr: currVotes.length,
      totalVotesPrev: prevVotes.length,
      newSignupsCurr,
      newSignupsPrev,
      returningEvents: currentEvents.filter((e) => parseMeta(e).isNewVisitor === false).length,
    };
  }, [currentEvents, priorEvents, feedbackVotes, users, windowRange]);

  // Daily traffic buckets for interactive CSS bar chart
  const trafficBuckets = useMemo(() => {
    const dayMs = 24 * 60 * 60 * 1000;
    const spanDays = Math.max(1, Math.min(30, Math.round((windowRange.endMs - windowRange.startMs) / dayMs)));
    const bucketMs = (windowRange.endMs - windowRange.startMs) / spanDays;
    const buckets = Array.from({ length: spanDays }, (_, i) => {
      const start = windowRange.startMs + i * bucketMs;
      const d = new Date(start);
      return {
        label: `${d.getMonth() + 1}/${d.getDate()}`,
        count: 0,
      };
    });
    for (const ev of currentEvents) {
      const ms = new Date(ev.createdAt).getTime();
      if (Number.isNaN(ms)) continue;
      const idx = Math.min(
        spanDays - 1,
        Math.max(0, Math.floor((ms - windowRange.startMs) / Math.max(1, bucketMs))),
      );
      buckets[idx].count += 1;
    }
    const max = Math.max(1, ...buckets.map((b) => b.count));
    return { buckets, max };
  }, [currentEvents, windowRange]);

  // Content Performance table rows
  const guidePerformanceRows = useMemo(() => {
    const viewCounts = new Map<string, number>();
    for (const ev of currentEvents) {
      if (ev.eventType !== 'guide_view') continue;
      viewCounts.set(ev.targetId, (viewCounts.get(ev.targetId) || 0) + 1);
    }
    const rows = guides.map((g) => {
      const stats = feedbackStatsByGuide.get(g.id);
      const views = viewCounts.get(g.id) || 0;
      const totalFeedback = stats?.totalVotes || 0;
      const helpfulPct = stats?.helpfulPct ?? null;
      const negativeVotes = stats?.notHelpfulVotes || 0;
      const needsAttention = views >= 3 && helpfulPct !== null && helpfulPct < 60;
      return {
        guide: g,
        views,
        totalFeedback,
        helpfulPct,
        negativeVotes,
        needsAttention,
      };
    });
    rows.sort((a, b) => {
      const dir = guideSortAsc ? 1 : -1;
      if (guideSort === 'views') return (a.views - b.views) * dir;
      if (guideSort === 'helpfulPct') {
        const av = a.helpfulPct ?? -1;
        const bv = b.helpfulPct ?? -1;
        return (av - bv) * dir;
      }
      if (guideSort === 'negativeVotes') return (a.negativeVotes - b.negativeVotes) * dir;
      return (a.totalFeedback - b.totalFeedback) * dir;
    });
    return rows.slice(0, 25);
  }, [guides, currentEvents, feedbackStatsByGuide, guideSort, guideSortAsc]);

  // Top searches & Searches That Need New Content (zero-result queries)
  const searchInsights = useMemo(() => {
    const queryCounts = new Map<string, number>();
    const zeroCounts = new Map<string, { term: string; count: number; lastSeen: string }>();
    const byCategory = new Map<string, number>();

    for (const ev of currentEvents) {
      const meta = parseMeta(ev);
      if (ev.eventType === 'search') {
        const key = (ev.label || ev.targetId).trim();
        if (key) queryCounts.set(key, (queryCounts.get(key) || 0) + 1);
        const cat = meta.searchCategory || 'all';
        byCategory.set(cat, (byCategory.get(cat) || 0) + 1);
      } else if (ev.eventType === 'search_zero') {
        const term = (ev.label || ev.targetId).trim();
        if (!term) continue;
        const k = term.toLowerCase();
        const existing = zeroCounts.get(k);
        if (!existing) {
          zeroCounts.set(k, { term, count: 1, lastSeen: ev.createdAt });
        } else {
          existing.count += 1;
          if (ev.createdAt > existing.lastSeen) existing.lastSeen = ev.createdAt;
        }
      }
    }

    const topQueries = Array.from(queryCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10);
    const contentGaps = Array.from(zeroCounts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 15);
    const categories = Array.from(byCategory.entries()).sort((a, b) => b[1] - a[1]);
    const ctr =
      metrics.searches > 0 ? Math.round((metrics.searchClicks / metrics.searches) * 100) : null;

    return { topQueries, contentGaps, categories, ctr };
  }, [currentEvents, metrics.searches, metrics.searchClicks]);

  const topTopics = useMemo(() => {
    const map = new Map<string, number>();
    for (const ev of currentEvents) {
      if (ev.eventType !== 'diagnostic_view') continue;
      const k = ev.label || ev.targetId;
      map.set(k, (map.get(k) || 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8);
  }, [currentEvents]);

  const topObdCodes = useMemo(() => {
    const map = new Map<string, number>();
    for (const ev of currentEvents) {
      if (ev.eventType !== 'obd_view') continue;
      const k = (ev.label || ev.targetId).toUpperCase();
      map.set(k, (map.get(k) || 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8);
  }, [currentEvents]);

  const toggleSort = (key: GuideSortKey) => {
    if (guideSort === key) setGuideSortAsc((v) => !v);
    else {
      setGuideSort(key);
      setGuideSortAsc(false);
    }
  };

  const handleExportCsv = () => {
    const headers = ['Section', 'Metric / Item', 'Count / Value', 'Date Range'];
    const rows: Array<Array<string | number>> = [
      ['Overview', 'Page Views', metrics.pageViews, windowRange.label],
      ['Overview', 'Unique Sessions', metrics.uniqueVisitors, windowRange.label],
      ['Overview', 'Guide Views', metrics.guideViews, windowRange.label],
      ['Overview', 'Guide Completions', metrics.guideCompletions, windowRange.label],
      ['Overview', 'New Signups', metrics.newSignupsCurr, windowRange.label],
      ['Overview', 'Total Searches', metrics.searches, windowRange.label],
      ['Overview', 'Zero-Result Searches', metrics.searchZeros, windowRange.label],
      ['Overview', 'Search Clicks', metrics.searchClicks, windowRange.label],
      ['Overview', 'AI Photo Submissions', metrics.photoSubmits, windowRange.label],
      ['Overview', 'Helpful Votes', metrics.helpfulVotes, windowRange.label],
      ['Overview', 'Negative Votes', metrics.negativeVotes, windowRange.label],
      ['Overview', 'Recommendation Clicks', metrics.recClicks, windowRange.label],
      ...guidePerformanceRows.map((r) => [
        'Guide Performance',
        r.guide.title,
        `views=${r.views}; votes=${r.totalFeedback}; helpful=${r.helpfulPct ?? 'N/A'}%`,
        windowRange.label,
      ]),
      ...searchInsights.contentGaps.map((g) => ['Search Content Gap', g.term, g.count, windowRange.label]),
    ];
    downloadCsv(`wrenchitguide-analytics-${preset}.csv`, headers, rows);
  };

  const recCtr =
    metrics.recImpressions > 0
      ? `${Math.round((metrics.recClicks / metrics.recImpressions) * 100)}%`
      : '—';

  const summaryCards = [
    { label: 'Page Views', value: metrics.pageViews, cmp: formatComparison(metrics.pageViews, metrics.pageViewsPrev) },
    { label: 'Unique Sessions', value: metrics.uniqueVisitors, cmp: formatComparison(metrics.uniqueVisitors, metrics.uniqueVisitorsPrev) },
    { label: 'Guide Views', value: metrics.guideViews, cmp: formatComparison(metrics.guideViews, metrics.guideViewsPrev) },
    { label: 'Guide Completions', value: metrics.guideCompletions, cmp: formatComparison(metrics.guideCompletions, metrics.guideCompletionsPrev) },
    { label: 'Registered Users', value: users.length, cmp: { label: `${metrics.newSignupsCurr} new in range`, tone: 'text-slate-400' } },
    { label: 'Total Searches', value: metrics.searches, cmp: formatComparison(metrics.searches, metrics.searchesPrev) },
    { label: 'Search Clicks', value: metrics.searchClicks, cmp: formatComparison(metrics.searchClicks, metrics.searchClicksPrev) },
    { label: 'AI Photo Analyses', value: metrics.photoSubmits, cmp: formatComparison(metrics.photoSubmits, metrics.photoSubmitsPrev) },
    { label: 'Helpful Votes', value: metrics.totalVotesCurr, cmp: formatComparison(metrics.totalVotesCurr, metrics.totalVotesPrev) },
  ];

  return (
    <div className="space-y-6 print:space-y-4">
      {/* Header + Export / Print */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-white inline-flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-orange-400" />
            Engagement &amp; Platform Analytics
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Real recorded activity for <span className="text-slate-200 font-medium">{windowRange.label}</span> (latest 1,000 events, {feedbackVotes.length} helpfulness votes). Zero fabricated baselines.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={() => void loadAll()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl bg-[#131720] hover:bg-[#1D2432] border border-white/10 text-xs font-medium text-slate-200 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl bg-[#131720] hover:bg-[#1D2432] border border-white/10 text-xs font-medium text-slate-200 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl bg-[#131720] hover:bg-[#1D2432] border border-white/10 text-xs font-medium text-slate-200 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-sky-400" />
            Print Report
          </button>
        </div>
      </div>

      {/* Global Filters */}
      <section className="rounded-2xl border border-white/10 bg-[#131720] p-4 space-y-3 print:hidden">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
          <Filter className="w-3.5 h-3.5 text-[#F97316]" />
          Global Filters
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {([
            ['today', 'Today'],
            ['7d', '7 Days'],
            ['30d', '30 Days'],
            ['90d', '90 Days'],
            ['12m', '12 Months'],
            ['custom', 'Custom'],
          ] as Array<[DatePreset, string]>).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setPreset(id)}
              className={`min-h-[32px] px-3 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                preset === id
                  ? 'bg-[#F97316] text-slate-950 font-semibold'
                  : 'bg-[#0B0D10] text-slate-300 hover:bg-white/10 border border-white/10'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {preset === 'custom' && (
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="min-h-[36px] px-2.5 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-white"
            />
            <span className="text-xs text-slate-400">to</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="min-h-[36px] px-2.5 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-white"
            />
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <select
            value={makeFilter}
            onChange={(e) => setMakeFilter(e.target.value)}
            aria-label="Filter by vehicle make"
            className="min-h-[36px] px-2.5 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-slate-200"
          >
            <option value="">All Vehicle Makes</option>
            {makeOptions.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="min-h-[36px] px-2.5 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-slate-200"
          >
            <option value="">All Categories</option>
            {categoryOptions.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            value={contentTypeFilter}
            onChange={(e) => setContentTypeFilter(e.target.value)}
            aria-label="Filter by content type"
            className="min-h-[36px] px-2.5 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-slate-200"
          >
            <option value="">All Content Types</option>
            <option value="guides">Repair Guides</option>
            <option value="diagnostics">Diagnostics</option>
            <option value="obd">OBD-II Codes</option>
            <option value="search">Search Events</option>
            <option value="photo">AI Photo Assistant</option>
          </select>
          <select
            value={userTypeFilter}
            onChange={(e) => setUserTypeFilter(e.target.value as 'all' | 'registered' | 'guest')}
            aria-label="Filter by user type"
            className="min-h-[36px] px-2.5 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-slate-200"
          >
            <option value="all">All Visitors</option>
            <option value="registered">Registered Users</option>
            <option value="guest">Guests</option>
          </select>
        </div>
      </section>

      {loadError && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
          {loadError}
        </div>
      )}

      {loading ? (
        <div className="p-8 rounded-2xl border border-white/10 bg-[#131720] text-sm text-slate-400">
          Loading analytics dashboard...
        </div>
      ) : (
        <>
          {/* Overview Comparison Cards */}
          <section className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3">
            {summaryCards.map((card) => (
              <div
                key={card.label}
                className="rounded-2xl border border-white/10 bg-[#131720] p-4 space-y-1"
              >
                <div className="text-[11px] font-medium text-slate-400">{card.label}</div>
                <div className="text-2xl font-bold text-white tabular-nums">
                  {card.value.toLocaleString()}
                </div>
                <div className={`text-[11px] font-medium ${card.cmp.tone}`}>{card.cmp.label}</div>
              </div>
            ))}
          </section>

          {/* Traffic Analytics Chart */}
          <section className="rounded-2xl border border-white/10 bg-[#131720] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white inline-flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#F97316]" />
                Traffic &amp; Event Activity ({windowRange.label})
              </h3>
              <span className="text-xs text-slate-400 tabular-nums">
                {currentEvents.length.toLocaleString()} recorded events
              </span>
            </div>
            <div className="h-36 flex items-end gap-1 pt-2 overflow-x-auto">
              {trafficBuckets.buckets.map((b, i) => {
                const heightPct = b.count > 0 ? Math.max(8, Math.round((b.count / trafficBuckets.max) * 100)) : 2;
                return (
                  <div
                    key={`${b.label}-${i}`}
                    className="flex-1 min-w-[14px] h-full flex flex-col justify-end items-center gap-1 group"
                    title={`${b.label}: ${b.count} events`}
                  >
                    <div
                      style={{ height: `${heightPct}%` }}
                      className={`w-full rounded-t transition-colors ${
                        b.count > 0 ? 'bg-[#F97316] group-hover:bg-orange-400' : 'bg-white/5'
                      }`}
                    />
                    {(i === 0 || i === trafficBuckets.buckets.length - 1 || i % Math.max(1, Math.floor(trafficBuckets.buckets.length / 6)) === 0) && (
                      <span className="text-[10px] text-slate-500 whitespace-nowrap">{b.label}</span>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Content Performance Table */}
          <section className="rounded-2xl border border-white/10 bg-[#131720] overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white inline-flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-emerald-400" />
                Content Performance (Repair Guides)
              </h3>
              <div className="flex flex-wrap items-center gap-1.5 print:hidden">
                {([
                  ['views', 'Views'],
                  ['helpfulPct', 'Helpful %'],
                  ['negativeVotes', 'Negative'],
                  ['feedbackVolume', 'Votes'],
                ] as Array<[GuideSortKey, string]>).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => toggleSort(key)}
                    className={`inline-flex items-center gap-1 min-h-[30px] px-2.5 rounded-lg text-[11px] font-medium cursor-pointer ${
                      guideSort === key
                        ? 'bg-[#F97316]/20 text-orange-300 border border-[#F97316]/40'
                        : 'bg-[#0B0D10] text-slate-300 border border-white/10'
                    }`}
                  >
                    {label}
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                ))}
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#0B0D10] text-slate-400 border-b border-white/10">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Guide</th>
                    <th className="px-3 py-2.5 font-medium text-right">Views</th>
                    <th className="px-3 py-2.5 font-medium text-right">Votes</th>
                    <th className="px-3 py-2.5 font-medium text-right">Helpful %</th>
                    <th className="px-3 py-2.5 font-medium text-right">Negative</th>
                    <th className="px-4 py-2.5 font-medium text-right print:hidden">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {guidePerformanceRows.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                        No repair guides loaded.
                      </td>
                    </tr>
                  ) : (
                    guidePerformanceRows.map((row) => (
                      <tr key={row.guide.id} className="hover:bg-white/[0.03]">
                        <td className="px-4 py-2.5">
                          <div className="font-medium text-white truncate max-w-[320px]">
                            {row.guide.title}
                          </div>
                          <div className="text-[11px] text-slate-400 flex items-center gap-2">
                            <span>{row.guide.vehicleLabel}</span>
                            {row.needsAttention && (
                              <span className="inline-flex items-center gap-1 text-amber-300 font-medium">
                                <AlertTriangle className="w-3 h-3" />
                                High views / low helpful %
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-slate-200">{row.views}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-slate-300">{row.totalFeedback}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">
                          {row.helpfulPct === null ? (
                            <span className="text-slate-500">—</span>
                          ) : (
                            <span className={row.helpfulPct >= 70 ? 'text-emerald-400 font-semibold' : row.helpfulPct >= 50 ? 'text-amber-300' : 'text-rose-400 font-semibold'}>
                              {row.helpfulPct}%
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-rose-300">{row.negativeVotes}</td>
                        <td className="px-4 py-2.5 text-right print:hidden">
                          {onOpenGuideForEdit && (
                            <button
                              type="button"
                              onClick={() => onOpenGuideForEdit(row.guide)}
                              className="px-2.5 py-1 rounded-lg bg-[#F97316]/15 hover:bg-[#F97316]/25 text-orange-300 text-[11px] font-semibold cursor-pointer"
                            >
                              AI Edit
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Search Analytics + Searches That Need New Content */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-2xl border border-white/10 bg-[#131720] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-white inline-flex items-center gap-2">
                  <Search className="w-4 h-4 text-sky-400" />
                  Search Analytics
                </h3>
                <span className="text-xs text-slate-400 tabular-nums">
                  CTR: <strong className="text-white">{searchInsights.ctr !== null ? `${searchInsights.ctr}%` : '—'}</strong> · Zero-results: <strong className="text-amber-300">{metrics.searchZeros}</strong>
                </span>
              </div>
              {searchInsights.topQueries.length === 0 ? (
                <p className="text-xs text-slate-500">No search queries recorded in this range.</p>
              ) : (
                <div className="space-y-2">
                  {searchInsights.topQueries.map(([term, count]) => (
                    <div key={term} className="flex items-center justify-between gap-3 text-xs">
                      <span className="text-slate-200 truncate">{term}</span>
                      <span className="font-mono text-orange-300 tabular-nums">{count}</span>
                    </div>
                  ))}
                </div>
              )}
              {searchInsights.categories.length > 0 && (
                <div className="pt-3 border-t border-white/10 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-400">
                  {searchInsights.categories.map(([cat, count]) => (
                    <span key={cat}>
                      {cat}: <strong className="text-slate-200 tabular-nums">{count}</strong>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-amber-500/30 bg-[#131720] p-5 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-white inline-flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-400" />
                  Searches That Need New Content
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Zero-result searches users looked for. Launch the existing AI Repair Guide Writer prefilled with any term.
                </p>
              </div>
              {searchInsights.contentGaps.length === 0 ? (
                <p className="text-xs text-slate-500">No zero-result searches recorded in this range.</p>
              ) : (
                <div className="divide-y divide-white/5">
                  {searchInsights.contentGaps.map((gap) => (
                    <div key={gap.term} className="py-2 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-white truncate">{gap.term}</div>
                        <div className="text-[11px] text-slate-400">
                          {gap.count} {gap.count === 1 ? 'search' : 'searches'}
                        </div>
                      </div>
                      {onCreateGuideFromSearch && (
                        <button
                          type="button"
                          onClick={() => onCreateGuideFromSearch(gap.term)}
                          className="inline-flex items-center gap-1 min-h-[30px] px-2.5 rounded-lg bg-[#F97316] hover:bg-[#EA580C] text-slate-950 text-[11px] font-semibold shrink-0 cursor-pointer print:hidden"
                        >
                          <Sparkles className="w-3 h-3" />
                          Create Guide With AI
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Engagement, Conversions & AI Feature Analytics */}
          <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="rounded-2xl border border-white/10 bg-[#131720] p-5 space-y-3">
              <h3 className="text-sm font-semibold text-white inline-flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-400" />
                Engagement &amp; Conversions
              </h3>
              <dl className="space-y-2 text-xs">
                <div className="flex justify-between"><dt className="text-slate-400">New Signups</dt><dd className="text-white tabular-nums font-medium">{metrics.newSignupsCurr}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-400">Returning Activity Events</dt><dd className="text-white tabular-nums font-medium">{metrics.returningEvents}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-400">Bookmarks</dt><dd className="text-white tabular-nums font-medium">{metrics.bookmarks}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-400">Recommendation Impressions</dt><dd className="text-white tabular-nums font-medium">{metrics.recImpressions}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-400">Recommendation Clicks (CTR)</dt><dd className="text-white tabular-nums font-medium">{metrics.recClicks} ({recCtr})</dd></div>
                <div className="flex justify-between"><dt className="text-slate-400">Affiliate Clicks</dt><dd className="text-white tabular-nums font-medium">{metrics.affiliateClicks}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-400">Open Q&amp;A / Reports</dt><dd className="text-white tabular-nums font-medium">{helpQuestions.filter((q) => q.status === 'open').length} / {reports.filter((r) => r.status === 'open').length}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-400">Total Q&amp;A Answers</dt><dd className="text-white tabular-nums font-medium">{helpAnswers.length}</dd></div>
              </dl>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#131720] p-5 space-y-3">
              <h3 className="text-sm font-semibold text-white inline-flex items-center gap-2">
                <Camera className="w-4 h-4 text-[#F97316]" />
                AI Feature Analytics
              </h3>
              <dl className="space-y-2 text-xs">
                <div className="flex justify-between"><dt className="text-slate-400">Photo Assistant Submissions</dt><dd className="text-white tabular-nums font-medium">{metrics.photoSubmits}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-400">Photo Assistant Success</dt><dd className="text-emerald-400 tabular-nums font-medium">{metrics.photoSuccess}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-400">Photo Assistant Failures</dt><dd className="text-rose-400 tabular-nums font-medium">{metrics.photoFail}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-400">Saved Photo Analyses (All Time)</dt><dd className="text-white tabular-nums font-medium">{photoCounts.total}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-400">AI Guide Generations</dt><dd className="text-white tabular-nums font-medium">{metrics.aiGuideGen}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-400">AI Guide Edits</dt><dd className="text-white tabular-nums font-medium">{metrics.aiGuideEdit}</dd></div>
              </dl>
              <p className="text-[11px] text-slate-500 pt-1">
                Usage counts only — API billing and key management stay outside the app.
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#131720] p-5 space-y-3">
              <h3 className="text-sm font-semibold text-white inline-flex items-center gap-2">
                <ThumbsUp className="w-4 h-4 text-emerald-400" />
                Helpful Guide Feedback
              </h3>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl bg-[#0B0D10] border border-white/10 p-3">
                  <div className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                    <ThumbsUp className="w-3 h-3 text-emerald-400" />
                    Helpful
                  </div>
                  <div className="text-xl font-bold text-emerald-400 tabular-nums mt-0.5">
                    {metrics.helpfulVotes}
                  </div>
                </div>
                <div className="rounded-xl bg-[#0B0D10] border border-white/10 p-3">
                  <div className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                    <ThumbsDown className="w-3 h-3 text-rose-400" />
                    Needs Help
                  </div>
                  <div className="text-xl font-bold text-rose-400 tabular-nums mt-0.5">
                    {metrics.negativeVotes}
                  </div>
                </div>
              </div>
              <div className="pt-2 space-y-1.5 text-xs">
                <div className="text-[11px] font-semibold text-slate-400">Top Diagnostic Topics</div>
                {topTopics.length === 0 ? (
                  <p className="text-[11px] text-slate-500">No topic views yet.</p>
                ) : (
                  topTopics.slice(0, 4).map(([label, cnt]) => (
                    <div key={label} className="flex justify-between gap-2">
                      <span className="text-slate-300 truncate">{label}</span>
                      <span className="text-orange-300 tabular-nums">{cnt}</span>
                    </div>
                  ))
                )}
              </div>
              {topObdCodes.length > 0 && (
                <div className="pt-2 space-y-1 text-xs border-t border-white/10">
                  <div className="text-[11px] font-semibold text-slate-400">Top OBD-II Codes</div>
                  <div className="flex flex-wrap gap-2">
                    {topObdCodes.slice(0, 6).map(([code, cnt]) => (
                      <span key={code} className="font-mono text-[11px] text-sky-300">
                        {code} ({cnt})
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
