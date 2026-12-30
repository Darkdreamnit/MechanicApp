import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  ExternalLink,
  FileWarning,
  Globe,
  Link2Off,
  Play,
  Sparkles,
  X,
} from 'lucide-react';
import {
  SEO_BTN_GHOST,
  SEO_BTN_PRIMARY,
  SEO_BTN_SECONDARY,
  SEO_CARD,
  SEO_INPUT,
  SeoScoreGauge,
  SeoTrendChart,
  type TrendSeries,
} from './SeoCharts';
import type {
  Ga4QueryResponse,
  GscQueryResponse,
  SeoAuditFinding,
  SeoAuditSnapshot,
  SeoDateRange,
  SeoInventoryItem,
  SeoRankTarget,
  SeoSubSectionId,
} from '../../../types/seoSuite';
import type { AnalyticsEvent } from '../../../types/repair';

interface DrillDownState {
  title: string;
  subtitle: string;
  items: Array<{
    title: string;
    path: string;
    detail: string;
    entityType?: SeoInventoryItem['entityType'];
    entityId?: string;
  }>;
}

export function SeoOverviewSection({
  inventory,
  evaluation,
  audits,
  rankTargets,
  gscData,
  ga4Data,
  analyticsEvents,
  crawlingBusy,
  dateRange,
  customStart,
  customEnd,
  onChangeDateRange,
  onChangeCustomDates,
  onRunQuickAudit,
  onRunFullAudit,
  onConnectGoogle,
  onOpenSection,
  onOptimizeItem,
  onOpenUrl,
}: {
  inventory: SeoInventoryItem[];
  evaluation: {
    findings: SeoAuditFinding[];
    score: number;
    counts: { critical: number; high: number; medium: number; low: number; passed: number };
    metrics: {
      totalIndexedPages: number;
      totalPublishedArticles: number;
      pagesNotIndexed: number;
      pagesWithIssues: number;
      missingMetaDescriptions: number;
      missingTitles: number;
      duplicateTitles: number;
      duplicateMetaDescriptions: number;
      missingH1: number;
      multipleH1: number;
      orphanPages: number;
      brokenInternalLinks: number;
      redirectsFound: number;
      thinContentPages: number;
      imagesMissingAlt: number;
      missingSchemaPages: number;
    };
  };
  audits: SeoAuditSnapshot[];
  rankTargets: SeoRankTarget[];
  gscData: GscQueryResponse | null;
  ga4Data: Ga4QueryResponse | null;
  analyticsEvents: AnalyticsEvent[];
  crawlingBusy: boolean;
  dateRange: SeoDateRange;
  customStart: string;
  customEnd: string;
  onChangeDateRange: (range: SeoDateRange) => void;
  onChangeCustomDates: (start: string, end: string) => void;
  onRunQuickAudit: () => void;
  onRunFullAudit: () => void;
  onConnectGoogle: () => void;
  onOpenSection: (sec: SeoSubSectionId) => void;
  onOptimizeItem: (entityType: string, entityId: string) => void;
  onOpenUrl: (path: string) => void;
}) {
  const [drillDown, setDrillDown] = useState<DrillDownState | null>(null);

  const published = useMemo(() => inventory.filter((i) => i.isPublished), [inventory]);

  const gscTotals = useMemo(() => {
    if (!gscData?.connected || !gscData.dateSeries?.length) return null;
    const clicks = gscData.dateSeries.reduce((s, r) => s + r.clicks, 0);
    const impressions = gscData.dateSeries.reduce((s, r) => s + r.impressions, 0);
    const avgPos =
      gscData.dateSeries.reduce((s, r) => s + r.position, 0) / Math.max(1, gscData.dateSeries.length);
    return {
      clicks,
      impressions,
      avgPosition: Number(avgPos.toFixed(1)),
    };
  }, [gscData]);

  const ga4Totals = useMemo(() => {
    if (!ga4Data?.connected || !ga4Data.dateRows?.length) return null;
    const sessions = ga4Data.dateRows.reduce((s, r) => s + Number(r.metricValues?.[0]?.value || 0), 0);
    const users = ga4Data.dateRows.reduce((s, r) => s + Number(r.metricValues?.[1]?.value || 0), 0);
    return { sessions, users };
  }, [ga4Data]);

  const avgRankFromTargets = useMemo(() => {
    const ranked = rankTargets.filter((t) => typeof t.currentPosition === 'number' && (t.currentPosition || 0) > 0);
    if (ranked.length === 0) return null;
    const avg = ranked.reduce((s, t) => s + (t.currentPosition || 0), 0) / ranked.length;
    return Number(avg.toFixed(1));
  }, [rankTargets]);

  const subScores = useMemo(() => {
    const m = evaluation.metrics;
    const total = Math.max(1, published.length);
    const onPagePct = Math.max(
      0,
      100 - ((m.missingTitles * 4 + m.missingMetaDescriptions * 3 + m.duplicateTitles * 3 + m.missingH1 * 3) / total) * 45,
    );
    const techPct = Math.max(
      0,
      100 - ((m.brokenInternalLinks * 8 + m.multipleH1 * 3 + m.redirectsFound * 2) / total) * 45,
    );
    const contentPct = Math.max(
      0,
      100 - ((m.thinContentPages * 3 + m.orphanPages * 3) / total) * 45,
    );
    const schemaMediaPct = Math.max(
      0,
      100 - ((m.imagesMissingAlt * 2.5 + m.missingSchemaPages * 1.5) / total) * 45,
    );
    return [
      { label: 'On-Page Tags & Headings', value: onPagePct, weight: '40%' },
      { label: 'Technical Crawlability', value: techPct, weight: '30%' },
      { label: 'Content Depth & Links', value: contentPct, weight: '20%' },
      { label: 'Schema & Image Alt', value: schemaMediaPct, weight: '10%' },
    ];
  }, [evaluation.metrics, published.length]);

  const auditTrendSeries: TrendSeries[] = useMemo(() => {
    const ordered = [...audits].reverse().slice(-12);
    if (ordered.length === 0) {
      return [
        {
          name: 'SEO Health Score',
          color: '#10B981',
          points: [{ label: 'Live', value: evaluation.score }],
        },
        {
          name: 'Critical + High Issues',
          color: '#F97316',
          points: [{ label: 'Live', value: evaluation.counts.critical + evaluation.counts.high }],
        },
      ];
    }
    return [
      {
        name: 'SEO Health Score',
        color: '#10B981',
        points: ordered.map((a) => ({ label: a.createdAt.slice(5, 10), value: a.score })),
      },
      {
        name: 'Critical + High Issues',
        color: '#F97316',
        points: ordered.map((a) => ({ label: a.createdAt.slice(5, 10), value: a.criticalCount + a.highCount })),
      },
    ];
  }, [audits, evaluation.counts.critical, evaluation.counts.high, evaluation.score]);

  const trafficOrTelemetrySeries: TrendSeries[] = useMemo(() => {
    if (gscData?.connected && gscData.dateSeries?.length) {
      return [
        {
          name: 'GSC Organic Clicks',
          color: '#3B82F6',
          points: gscData.dateSeries.slice(-28).map((r) => ({
            label: (r.keys?.[0] || '').slice(5),
            value: r.clicks,
          })),
        },
        {
          name: 'GSC Impressions (÷10)',
          color: '#A855F7',
          points: gscData.dateSeries.slice(-28).map((r) => ({
            label: (r.keys?.[0] || '').slice(5),
            value: Math.round(r.impressions / 10),
          })),
        },
      ];
    }

    // Real internal analytics_events trend (no fabricated organic metrics!)
    const dayBuckets = new Map<string, { views: number; searches: number }>();
    for (const ev of analyticsEvents) {
      const day = ev.createdAt.slice(0, 10);
      const cur = dayBuckets.get(day) || { views: 0, searches: 0 };
      if (ev.eventType === 'search' || ev.eventType === 'search_zero' || ev.eventType === 'search_click') {
        cur.searches += 1;
      } else {
        cur.views += 1;
      }
      dayBuckets.set(day, cur);
    }
    const sortedDays = Array.from(dayBuckets.entries()).sort((a, b) => a[0].localeCompare(b[0])).slice(-14);
    if (sortedDays.length === 0) return [];
    return [
      {
        name: 'On-Site Views & Clicks (Internal Telemetry)',
        color: '#3B82F6',
        points: sortedDays.map(([d, v]) => ({ label: d.slice(5), value: v.views })),
      },
      {
        name: 'On-Site Searches (Internal Telemetry)',
        color: '#F97316',
        points: sortedDays.map(([d, v]) => ({ label: d.slice(5), value: v.searches })),
      },
    ];
  }, [analyticsEvents, gscData]);

  const openFindingsDrillDown = (title: string, subtitle: string, predicate: (i: SeoInventoryItem) => boolean) => {
    const matched = inventory.filter(predicate);
    setDrillDown({
      title,
      subtitle,
      items: matched.map((m) => ({
        title: m.title,
        path: m.path,
        detail: `${m.entityType.toUpperCase()} · ${m.wordCount} words · ${m.seoTitle.length} title chars`,
        entityType: m.entityType,
        entityId: m.id,
      })),
    });
  };

  const m = evaluation.metrics;
  const kpiCards: Array<{
    label: string;
    value: string | number;
    tone: string;
    source: string;
    onClick: () => void;
  }> = [
    {
      label: 'Total Indexed Pages',
      value: m.totalIndexedPages,
      tone: 'text-emerald-400',
      source: 'Live Inventory',
      onClick: () => openFindingsDrillDown('Indexed Pages', 'Published pages without noindex override.', (i) => i.isPublished && !i.noindex),
    },
    {
      label: 'Published Articles',
      value: m.totalPublishedArticles,
      tone: 'text-blue-400',
      source: 'Learning Center',
      onClick: () => openFindingsDrillDown('Published Automotive Articles', 'Articles live under /tips.', (i) => i.isPublished && i.entityType === 'article'),
    },
    {
      label: 'Pages Not Indexed',
      value: m.pagesNotIndexed,
      tone: m.pagesNotIndexed > 0 ? 'text-amber-300' : 'text-slate-300',
      source: 'Draft / Noindex',
      onClick: () => openFindingsDrillDown('Unpublished or Noindex Pages', 'Draft articles or routes marked noindex.', (i) => !i.isPublished || i.noindex),
    },
    {
      label: 'Pages With SEO Issues',
      value: m.pagesWithIssues,
      tone: m.pagesWithIssues > 0 ? 'text-orange-400' : 'text-emerald-400',
      source: 'Live Audit',
      onClick: () =>
        setDrillDown({
          title: 'Pages With Open SEO Issues',
          subtitle: 'Combined findings from live content inventory and HTTP crawl.',
          items: evaluation.findings.slice(0, 60).map((f) => ({
            title: f.title,
            path: f.affectedUrl.replace(/^https?:\/\/[^/]+/i, '') || '/',
            detail: `[${f.severity.toUpperCase()}] ${f.description}`,
            entityType: f.entityType,
            entityId: f.entityId,
          })),
        }),
    },
    {
      label: 'Missing Meta Desc',
      value: m.missingMetaDescriptions,
      tone: m.missingMetaDescriptions > 0 ? 'text-red-400' : 'text-emerald-400',
      source: 'On-Page Check',
      onClick: () => openFindingsDrillDown('Missing Meta Descriptions', 'Pages missing custom or fallback descriptions.', (i) => i.isPublished && !i.metaDescription.trim()),
    },
    {
      label: 'Missing SEO Titles',
      value: m.missingTitles,
      tone: m.missingTitles > 0 ? 'text-red-400' : 'text-emerald-400',
      source: 'On-Page Check',
      onClick: () => openFindingsDrillDown('Missing SEO Titles', 'Pages missing SEO title tags.', (i) => i.isPublished && !i.seoTitle.trim()),
    },
    {
      label: 'Duplicate Titles',
      value: m.duplicateTitles,
      tone: m.duplicateTitles > 0 ? 'text-amber-300' : 'text-emerald-400',
      source: 'On-Page Check',
      onClick: () => onOpenSection('site-audit'),
    },
    {
      label: 'Duplicate Meta Desc',
      value: m.duplicateMetaDescriptions,
      tone: m.duplicateMetaDescriptions > 0 ? 'text-amber-300' : 'text-emerald-400',
      source: 'On-Page Check',
      onClick: () => onOpenSection('site-audit'),
    },
    {
      label: 'Missing / Multiple H1',
      value: `${m.missingH1} / ${m.multipleH1}`,
      tone: m.missingH1 + m.multipleH1 > 0 ? 'text-amber-300' : 'text-emerald-400',
      source: 'Inventory + Crawl',
      onClick: () => onOpenSection('site-audit'),
    },
    {
      label: 'Orphan Pages',
      value: m.orphanPages,
      tone: m.orphanPages > 0 ? 'text-amber-300' : 'text-emerald-400',
      source: 'Link Graph',
      onClick: () => onOpenSection('internal-links'),
    },
    {
      label: 'Broken Links Found',
      value: m.brokenInternalLinks,
      tone: m.brokenInternalLinks > 0 ? 'text-red-400' : 'text-emerald-400',
      source: 'HTTP Crawl',
      onClick: () => onOpenSection('site-audit'),
    },
    {
      label: 'Redirects Observed',
      value: m.redirectsFound,
      tone: 'text-blue-300',
      source: 'HTTP Crawl',
      onClick: () => onOpenSection('redirects'),
    },
    {
      label: 'Thin Content Pages',
      value: m.thinContentPages,
      tone: m.thinContentPages > 0 ? 'text-amber-300' : 'text-emerald-400',
      source: 'Word Count Check',
      onClick: () => openFindingsDrillDown('Thin Content Pages', 'Articles under 250 words or guides under 100 words.', (i) => i.isPublished && ((i.entityType === 'article' && i.wordCount < 250) || (i.entityType === 'guide' && i.wordCount < 100))),
    },
    {
      label: 'Images Missing Alt',
      value: m.imagesMissingAlt,
      tone: m.imagesMissingAlt > 0 ? 'text-amber-300' : 'text-emerald-400',
      source: 'Image Audit',
      onClick: () => onOpenSection('image-seo'),
    },
    {
      label: 'Missing Schema Pages',
      value: m.missingSchemaPages,
      tone: m.missingSchemaPages > 0 ? 'text-amber-300' : 'text-emerald-400',
      source: 'JSON-LD Check',
      onClick: () => onOpenSection('schema-manager'),
    },
    {
      label: 'Avg Organic Position',
      value: gscTotals ? `#${gscTotals.avgPosition}` : avgRankFromTargets ? `#${avgRankFromTargets}` : 'Connect GSC',
      tone: gscTotals || avgRankFromTargets ? 'text-white' : 'text-slate-400',
      source: gscTotals ? 'Google Search Console' : avgRankFromTargets ? 'Rank Targets' : 'API Not Connected',
      onClick: () => (gscTotals ? onOpenSection('search-performance') : onOpenSection('rank-tracking')),
    },
    {
      label: 'Organic Clicks',
      value: gscTotals ? gscTotals.clicks.toLocaleString() : 'Connect GSC',
      tone: gscTotals ? 'text-blue-400' : 'text-slate-400',
      source: gscTotals ? 'Google Search Console' : 'OAuth Required',
      onClick: () => onOpenSection('search-performance'),
    },
    {
      label: 'Search Impressions',
      value: gscTotals ? gscTotals.impressions.toLocaleString() : 'Connect GSC',
      tone: gscTotals ? 'text-purple-400' : 'text-slate-400',
      source: gscTotals ? 'Google Search Console' : 'OAuth Required',
      onClick: () => onOpenSection('search-performance'),
    },
    {
      label: 'Organic Sessions (GA4)',
      value: ga4Totals ? ga4Totals.sessions.toLocaleString() : 'Connect GA4',
      tone: ga4Totals ? 'text-emerald-400' : 'text-slate-400',
      source: ga4Totals ? 'Google Analytics 4' : 'OAuth Required',
      onClick: () => onOpenSection('search-performance'),
    },
    {
      label: 'Tracked Keywords',
      value: rankTargets.length,
      tone: 'text-white',
      source: 'Rank Tracker DB',
      onClick: () => onOpenSection('rank-tracking'),
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header + Date Range + Primary Audit Actions */}
      <div className={`${SEO_CARD} flex flex-col xl:flex-row xl:items-center justify-between gap-4`}>
        <div>
          <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
            <Globe className="w-5 h-5 text-[#F97316]" />
            SEO Command Center Overview
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Unified website inventory ({published.length} live URLs), technical crawler diagnostics, internal link health, and live Search Console / GA4 telemetry.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 rounded-xl bg-[#0B0D10] border border-white/10 p-1">
            {([
              ['7d', '7d'],
              ['28d', '28d'],
              ['3m', '3m'],
              ['6m', '6m'],
              ['12m', '12m'],
              ['custom', 'Custom'],
            ] as const).map(([id, lbl]) => (
              <button
                key={id}
                type="button"
                onClick={() => onChangeDateRange(id)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                  dateRange === id ? 'bg-[#F97316] text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <button type="button" onClick={onRunQuickAudit} disabled={crawlingBusy} className={SEO_BTN_SECONDARY}>
            <Play className="w-3.5 h-3.5" />
            {crawlingBusy ? 'Crawling...' : 'Quick Crawl'}
          </button>
          <button type="button" onClick={onRunFullAudit} disabled={crawlingBusy} className={SEO_BTN_PRIMARY}>
            <Sparkles className="w-3.5 h-3.5" />
            Full Site Audit
          </button>
        </div>
      </div>

      {dateRange === 'custom' && (
        <div className={`${SEO_CARD} flex flex-wrap items-center gap-3`}>
          <Calendar className="w-4 h-4 text-slate-400" />
          <label className="text-xs text-slate-300 flex items-center gap-2">
            From:
            <input
              type="date"
              value={customStart}
              onChange={(e) => onChangeCustomDates(e.target.value, customEnd)}
              className={`${SEO_INPUT} w-auto`}
            />
          </label>
          <label className="text-xs text-slate-300 flex items-center gap-2">
            To:
            <input
              type="date"
              value={customEnd}
              onChange={(e) => onChangeCustomDates(customStart, e.target.value)}
              className={`${SEO_INPUT} w-auto`}
            />
          </label>
        </div>
      )}

      {/* Health Score + Severity Summary */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className={`${SEO_CARD} xl:col-span-7`}>
          <SeoScoreGauge score={evaluation.score} label="Site-Wide SEO Health" subBars={subScores} />
        </div>

        <div className={`${SEO_CARD} xl:col-span-5 flex flex-col justify-between gap-4`}>
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white">Audit Severity Breakdown</h3>
              <span className="text-[11px] text-slate-400">
                {audits[0] ? `Last snapshot: ${new Date(audits[0].createdAt).toLocaleDateString()}` : 'Live inventory check'}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mt-3">
              {[
                { label: 'Critical', count: evaluation.counts.critical, cls: 'bg-red-500/15 border-red-500/30 text-red-300' },
                { label: 'High', count: evaluation.counts.high, cls: 'bg-orange-500/15 border-orange-500/30 text-orange-300' },
                { label: 'Medium', count: evaluation.counts.medium, cls: 'bg-amber-500/15 border-amber-500/30 text-amber-200' },
                { label: 'Low', count: evaluation.counts.low, cls: 'bg-blue-500/15 border-blue-500/30 text-blue-200' },
                { label: 'Passed', count: evaluation.counts.passed, cls: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300' },
              ].map((s) => (
                <div key={s.label} className={`rounded-xl border p-2.5 text-center ${s.cls}`}>
                  <div className="text-lg font-extrabold tabular-nums">{s.count}</div>
                  <div className="text-[10px] uppercase tracking-wider font-semibold">{s.label}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/10">
            <span className="text-[11px] text-slate-400">
              {gscData?.connected
                ? `Connected to GSC (${gscData.siteUrl})`
                : 'External Google metrics await OAuth sign-in.'}
            </span>
            <div className="flex items-center gap-2">
              {!gscData?.connected && (
                <button type="button" onClick={onConnectGoogle} className={SEO_BTN_SECONDARY}>
                  Connect GSC / GA4
                </button>
              )}
              <button type="button" onClick={() => onOpenSection('action-center')} className={SEO_BTN_GHOST}>
                Open Action Center
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 20 Clickable KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-5 gap-3">
        {kpiCards.map((card) => (
          <button
            key={card.label}
            type="button"
            onClick={card.onClick}
            className="text-left rounded-xl bg-[#131720] hover:bg-[#191F2C] border border-white/10 hover:border-orange-500/40 p-3.5 transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                {card.label}
              </span>
              <ArrowUpRight className="w-3 h-3 text-slate-500 group-hover:text-orange-400 shrink-0" />
            </div>
            <div className={`text-xl font-extrabold tabular-nums mt-1.5 ${card.tone}`}>
              {card.value}
            </div>
            <div className="text-[10px] text-slate-500 mt-1 truncate">{card.source}</div>
          </button>
        ))}
      </div>

      {/* Interactive Trend Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SeoTrendChart
          title="SEO Health & Critical Issues Trend"
          subtitle="Tracks saved crawl snapshots over time (real audit scores)"
          series={auditTrendSeries}
        />
        <SeoTrendChart
          title={gscData?.connected ? 'Google Search Console Organic Performance' : 'Internal Site Activity Telemetry'}
          subtitle={
            gscData?.connected
              ? 'Real organic clicks & impressions (impressions scaled ÷10)'
              : 'Real on-site page views and search events (connect GSC for Google Search clicks)'
          }
          series={trafficOrTelemetrySeries}
        />
      </div>

      {/* Drill-Down Drawer / Modal */}
      {drillDown && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-3xl max-h-[82vh] flex flex-col rounded-2xl bg-[#131720] border border-white/15 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white">{drillDown.title}</h3>
                <p className="text-xs text-slate-400">{drillDown.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setDrillDown(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-white/10">
              {drillDown.items.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  <CheckCircle2 className="w-6 h-6 text-emerald-400 mx-auto mb-2" />
                  No pages currently match this condition.
                </div>
              ) : (
                drillDown.items.map((item, idx) => (
                  <div key={`${item.path}_${idx}`} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">{item.title}</div>
                      <div className="text-[11px] font-mono text-orange-300 truncate">{item.path}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{item.detail}</div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {item.entityId && (item.entityType === 'article' || item.entityType === 'guide' || item.entityType === 'diagnostic') && (
                        <button
                          type="button"
                          onClick={() => {
                            setDrillDown(null);
                            onOptimizeItem(item.entityType!, item.entityId!);
                          }}
                          className={SEO_BTN_SECONDARY}
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          Optimize
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenUrl(item.path)}
                        className={SEO_BTN_GHOST}
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Quick Integrity Status Footer */}
      {evaluation.counts.critical > 0 && (
        <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-red-200">
          <span className="inline-flex items-center gap-2 font-semibold">
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
            {evaluation.counts.critical} critical SEO issue(s) detected across live routes or inventory.
          </span>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => onOpenSection('site-audit')} className={SEO_BTN_GHOST}>
              <FileWarning className="w-3.5 h-3.5" />
              Inspect Findings
            </button>
            <button type="button" onClick={() => onOpenSection('internal-links')} className={SEO_BTN_GHOST}>
              <Link2Off className="w-3.5 h-3.5" />
              Inspect Link Graph
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
