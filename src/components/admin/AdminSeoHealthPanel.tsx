import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowRightLeft,
  ClipboardCheck,
  Code2,
  FileBarChart2,
  FileCode,
  Globe,
  Image as ImageIcon,
  Layers,
  Lightbulb,
  Link2,
  Loader2,
  RefreshCw,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { collection, getDocs, limit, query } from 'firebase/firestore';
import { useAuth } from '../../context/AuthContext';
import { db } from '../../lib/firebase';
import {
  fetchPlatformConfig,
  fetchSeoOverrides,
  fetchUrlRedirects,
  getCachedPlatformConfig,
  saveSeoOverride,
} from '../../services/adminSuiteService';
import { mapGuide } from '../../services/firestoreService';
import {
  adminFetchAllArticles,
  adminFetchAnalyticsEvents,
} from '../../services/platformService';
import {
  buildWebsiteSeoInventory,
  clearSavedGoogleSeoOAuthToken,
  connectGoogleSeoOAuth,
  DEFAULT_SEO_AUTOMATION_CONFIG,
  evaluateInventorySeoFindings,
  fetchRobotsVersions,
  fetchSeoActionTasks,
  fetchSeoAudits,
  fetchSeoAutomationConfig,
  fetchSeoIntegrationsStatus,
  fetchSeoKeywords,
  fetchSeoRankTargets,
  fetchSeoReports,
  fetchSeoSchemaConfigs,
  loadSavedGoogleSeoOAuthToken,
  queryGa4Performance,
  queryGscPerformance,
  runServerSiteCrawl,
  saveSeoAuditSnapshot,
  saveSeoAutomationConfig,
  saveSeoReport,
  upsertSeoActionTask,
} from '../../services/seoCommandService';
import {
  DEFAULT_PLATFORM_CONFIG,
  type PlatformConfig,
  type SeoOverride,
  type UrlRedirect,
} from '../../types/adminControls';
import type {
  AnalyticsEvent,
  Article,
  Problem,
  RepairGuide,
  Vehicle,
} from '../../types/repair';
import type {
  Ga4QueryResponse,
  GapCreateArticlePrefill,
  GscQueryResponse,
  SeoActionTask,
  SeoAuditFinding,
  SeoAuditSnapshot,
  SeoAutomationConfig,
  SeoCrawledPageResult,
  SeoDateRange,
  SeoIntegrationsStatusResponse,
  SeoKeywordRecord,
  SeoRankTarget,
  SeoReportRecord,
  SeoRobotsVersion,
  SeoSchemaConfig,
  SeoSubSectionId,
} from '../../types/seoSuite';
import { SeoOverviewSection } from './seo/SeoOverviewSection';
import { SeoSiteAuditSection } from './seo/SeoSiteAuditSection';
import { SeoContentOptimizationSection } from './seo/SeoContentOptimizationSection';
import {
  SeoKeywordClusteringSection,
  SeoKeywordResearchSection,
} from './seo/SeoKeywordClusterSections';
import {
  SeoRankTrackingSection,
  SeoSearchPerformanceSection,
} from './seo/SeoRankSearchAnalyticsSections';
import {
  SeoContentGapSection,
  SeoInternalLinkManagerSection,
} from './seo/SeoGapLinksSection';
import {
  SeoRedirectManagerSection,
  SeoSchemaManagerSection,
  SeoSitemapRobotsSection,
} from './seo/SeoTechnicalInfraSections';
import {
  SeoBacklinkMonitorSection,
  SeoCompetitorAnalysisSection,
  SeoImageManagerSection,
} from './seo/SeoExternalGrowthSections';
import {
  SeoActionCenterSection,
  SeoIntegrationsSettingsSection,
  SeoReportsSection,
} from './seo/SeoOperationsSections';

interface AdminSeoHealthPanelProps {
  guides: RepairGuide[];
  problems: Problem[];
  vehicles?: Vehicle[];
  adminUid?: string;
  adminName?: string;
  platformConfig?: PlatformConfig;
  onPlatformConfigSaved?: (next: PlatformConfig) => void;
  onOpenGuide: (guide: RepairGuide) => void;
  onEditGuide: (guide: RepairGuide) => void;
  onEditArticle?: (article: Article) => void;
  onCreateGapArticle?: (prefill: GapCreateArticlePrefill) => void;
  onNavigatePath?: (path: string) => void;
  onRefreshCatalog?: () => Promise<void>;
}

const SEO_NAV_GROUPS: Array<{
  group: string;
  items: Array<{ id: SeoSubSectionId; label: string; icon: React.ComponentType<{ className?: string }> }>;
}> = [
  {
    group: 'Command Center',
    items: [
      { id: 'overview', label: 'Overview', icon: Globe },
      { id: 'action-center', label: 'Action Center', icon: ClipboardCheck },
    ],
  },
  {
    group: 'Audits & Content',
    items: [
      { id: 'site-audit', label: 'Site SEO Audit', icon: ShieldCheck },
      { id: 'content-optimizer', label: 'AI Optimizer', icon: Sparkles },
      { id: 'content-gap', label: 'Content Gaps', icon: Lightbulb },
      { id: 'internal-links', label: 'Internal Links', icon: Link2 },
    ],
  },
  {
    group: 'Keywords & Search',
    items: [
      { id: 'keyword-research', label: 'Keyword Research', icon: Search },
      { id: 'keyword-clustering', label: 'Keyword Clusters', icon: Layers },
      { id: 'rank-tracking', label: 'Rank Tracking', icon: TrendingUp },
      { id: 'search-performance', label: 'Search Console & GA4', icon: Activity },
    ],
  },
  {
    group: 'Technical & Growth',
    items: [
      { id: 'schema-manager', label: 'Schema Manager', icon: Code2 },
      { id: 'sitemap-robots', label: 'Sitemap & Robots', icon: FileCode },
      { id: 'redirects', label: 'Redirects', icon: ArrowRightLeft },
      { id: 'backlinks', label: 'Backlink Monitor', icon: Shield },
      { id: 'competitor-analysis', label: 'Competitor Spy', icon: Globe },
      { id: 'image-seo', label: 'Image SEO', icon: ImageIcon },
    ],
  },
  {
    group: 'Operations',
    items: [
      { id: 'reports', label: 'Reports (PDF/CSV)', icon: FileBarChart2 },
      { id: 'integrations-settings', label: 'Integrations & Settings', icon: Settings },
    ],
  },
];

function computeDateWindow(range: SeoDateRange, customStart: string, customEnd: string): { startDate: string; endDate: string; label: string } {
  const end = new Date();
  const fmt = (d: Date) => d.toISOString().slice(0, 10);
  if (range === 'custom' && customStart && customEnd) {
    return { startDate: customStart, endDate: customEnd, label: `${customStart} to ${customEnd}` };
  }
  const days = range === '7d' ? 7 : range === '28d' ? 28 : range === '3m' ? 90 : range === '6m' ? 180 : 365;
  const start = new Date(end.getTime() - days * 86400000);
  return { startDate: fmt(start), endDate: fmt(end), label: `Last ${range}` };
}

export function AdminSeoHealthPanel({
  guides,
  problems,
  vehicles = [],
  adminUid: adminUidProp,
  adminName: adminNameProp,
  platformConfig: platformConfigProp,
  onPlatformConfigSaved,
  onOpenGuide,
  onEditGuide,
  onEditArticle,
  onCreateGapArticle,
  onNavigatePath,
  onRefreshCatalog,
}: AdminSeoHealthPanelProps) {
  const { firebaseUser, profile } = useAuth();
  const adminUid = adminUidProp || firebaseUser?.uid || '';
  const adminName = adminNameProp || profile?.username || 'Admin';

  const [subSection, setSubSection] = useState<SeoSubSectionId>('overview');
  const [optimizerSelectedKey, setOptimizerSelectedKey] = useState<string | null>(null);
  const [dateRange, setDateRange] = useState<SeoDateRange>('28d');
  const [customStart, setCustomStart] = useState(() => new Date(Date.now() - 28 * 86400000).toISOString().slice(0, 10));
  const [customEnd, setCustomEnd] = useState(() => new Date().toISOString().slice(0, 10));

  // Hydrate full guide docs when summary-only guides are passed
  const [fullGuidesMap, setFullGuidesMap] = useState<Map<string, RepairGuide>>(() => new Map());
  const hasSummaryOnly = useMemo(() => guides.some((g) => g.isSummaryOnly), [guides]);

  useEffect(() => {
    if (!hasSummaryOnly) return;
    let cancelled = false;
    getDocs(query(collection(db, 'guides'), limit(250)))
      .then((snap) => {
        if (cancelled) return;
        const map = new Map<string, RepairGuide>();
        for (const d of snap.docs) {
          map.set(d.id, mapGuide(d.id, d.data() as Record<string, unknown>));
        }
        setFullGuidesMap(map);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [hasSummaryOnly]);

  const effectiveGuides = useMemo(
    () => guides.map((g) => (g.isSummaryOnly ? fullGuidesMap.get(g.id) || g : g)),
    [fullGuidesMap, guides],
  );

  // Suite persistent states
  const [loadingSuite, setLoadingSuite] = useState(true);
  const [articles, setArticles] = useState<Article[]>([]);
  const [seoOverrides, setSeoOverrides] = useState<SeoOverride[]>([]);
  const [redirects, setRedirects] = useState<UrlRedirect[]>([]);
  const [analyticsEvents, setAnalyticsEvents] = useState<AnalyticsEvent[]>([]);
  const [platformConfig, setPlatformConfig] = useState<PlatformConfig>(
    () => platformConfigProp || getCachedPlatformConfig() || DEFAULT_PLATFORM_CONFIG,
  );
  const [audits, setAudits] = useState<SeoAuditSnapshot[]>([]);
  const [crawledPages, setCrawledPages] = useState<SeoCrawledPageResult[]>([]);
  const [actionTasks, setActionTasks] = useState<SeoActionTask[]>([]);
  const [keywords, setKeywords] = useState<SeoKeywordRecord[]>([]);
  const [rankTargets, setRankTargets] = useState<SeoRankTarget[]>([]);
  const [schemaConfigs, setSchemaConfigs] = useState<SeoSchemaConfig[]>([]);
  const [robotsState, setRobotsState] = useState<{ active: SeoRobotsVersion | null; versions: SeoRobotsVersion[] }>({
    active: null,
    versions: [],
  });
  const [reports, setReports] = useState<SeoReportRecord[]>([]);
  const [automationConfig, setAutomationConfig] = useState<SeoAutomationConfig>(() =>
    DEFAULT_SEO_AUTOMATION_CONFIG(adminUid),
  );
  const [integrationsStatus, setIntegrationsStatus] = useState<SeoIntegrationsStatusResponse | null>(null);

  // Google OAuth + Live API telemetry
  const [googleToken, setGoogleToken] = useState<string | undefined>(() => loadSavedGoogleSeoOAuthToken()?.token);
  const [gscData, setGscData] = useState<GscQueryResponse | null>(null);
  const [ga4Data, setGa4Data] = useState<Ga4QueryResponse | null>(null);
  const [loadingGoogle, setLoadingGoogle] = useState(false);

  // Operation banners
  const [crawlingBusy, setCrawlingBusy] = useState(false);
  const [savingSnapshotBusy, setSavingSnapshotBusy] = useState(false);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [bannerErr, setBannerErr] = useState<string | null>(null);

  const loadAllSuiteData = useCallback(async () => {
    setLoadingSuite(true);
    const results = await Promise.allSettled([
      adminFetchAllArticles(),
      fetchSeoOverrides(),
      fetchUrlRedirects(),
      adminFetchAnalyticsEvents(600),
      fetchSeoAudits(15),
      fetchSeoActionTasks(200),
      fetchSeoKeywords(250),
      fetchSeoRankTargets(200),
      fetchSeoSchemaConfigs(),
      fetchRobotsVersions(),
      fetchSeoReports(25),
      fetchSeoAutomationConfig(),
      fetchSeoIntegrationsStatus(),
      platformConfigProp ? Promise.resolve(platformConfigProp) : fetchPlatformConfig(false),
    ]);

    if (results[0].status === 'fulfilled') setArticles(results[0].value);
    if (results[1].status === 'fulfilled') setSeoOverrides(results[1].value);
    if (results[2].status === 'fulfilled') setRedirects(results[2].value);
    if (results[3].status === 'fulfilled') setAnalyticsEvents(results[3].value);
    if (results[4].status === 'fulfilled') {
      setAudits(results[4].value);
      if (results[4].value[0]?.crawledPages?.length) {
        setCrawledPages(results[4].value[0].crawledPages);
      }
    }
    if (results[5].status === 'fulfilled') setActionTasks(results[5].value);
    if (results[6].status === 'fulfilled') setKeywords(results[6].value);
    if (results[7].status === 'fulfilled') setRankTargets(results[7].value);
    if (results[8].status === 'fulfilled') setSchemaConfigs(results[8].value);
    if (results[9].status === 'fulfilled') setRobotsState(results[9].value);
    if (results[10].status === 'fulfilled') setReports(results[10].value);
    if (results[11].status === 'fulfilled') setAutomationConfig(results[11].value);
    if (results[12].status === 'fulfilled') setIntegrationsStatus(results[12].value);
    if (results[13].status === 'fulfilled') setPlatformConfig(results[13].value);
    setLoadingSuite(false);
  }, [platformConfigProp]);

  useEffect(() => {
    void loadAllSuiteData();
  }, [loadAllSuiteData]);

  const inventory = useMemo(
    () =>
      buildWebsiteSeoInventory({
        articles,
        guides: effectiveGuides,
        problems,
        vehicles,
        seoOverrides,
      }),
    [articles, effectiveGuides, problems, seoOverrides, vehicles],
  );

  const evaluation = useMemo(
    () => evaluateInventorySeoFindings(inventory, crawledPages),
    [crawledPages, inventory],
  );

  const dateWindow = useMemo(
    () => computeDateWindow(dateRange, customStart, customEnd),
    [customEnd, customStart, dateRange],
  );

  const syncGoogleSearchAndAnalytics = useCallback(
    async (tokenOverride?: string, cfgOverride?: SeoAutomationConfig) => {
      const tok = tokenOverride || googleToken;
      const cfg = cfgOverride || automationConfig;
      if (!tok) return;
      setLoadingGoogle(true);
      try {
        const [gscRes, ga4Res] = await Promise.all([
          queryGscPerformance(
            {
              siteUrl: cfg.gscSiteUrl || 'https://wrenchitguide.com',
              startDate: dateWindow.startDate,
              endDate: dateWindow.endDate,
            },
            tok,
          ).catch((err) => ({
            connected: false,
            error: err instanceof Error ? err.message : 'GSC sync failed',
          })),
          cfg.ga4PropertyId
            ? queryGa4Performance(
                {
                  propertyId: cfg.ga4PropertyId,
                  startDate: dateWindow.startDate,
                  endDate: dateWindow.endDate,
                },
                tok,
              ).catch((err) => ({
                connected: false,
                error: err instanceof Error ? err.message : 'GA4 sync failed',
              }))
            : Promise.resolve({
                connected: false,
                message: 'Enter your GA4 Numeric Property ID to load Analytics sessions and engagement.',
              }),
        ]);
        setGscData(gscRes);
        setGa4Data(ga4Res);
        if (String(gscRes.error || '').includes('401')) {
          clearSavedGoogleSeoOAuthToken();
          setGoogleToken(undefined);
        }
      } finally {
        setLoadingGoogle(false);
      }
    },
    [automationConfig, dateWindow.endDate, dateWindow.startDate, googleToken],
  );

  const handleConnectGoogleOAuth = async () => {
    setBannerErr(null);
    try {
      const tok = await connectGoogleSeoOAuth();
      setGoogleToken(tok);
      setBannerMsg('Google Search Console & Analytics OAuth connected.');
      await syncGoogleSearchAndAnalytics(tok);
    } catch (err) {
      setBannerErr(err instanceof Error ? err.message : 'Google OAuth authorization failed.');
    }
  };

  const handleRunCrawl = async (mode: 'quick' | 'full' | 'single', singleUrl?: string) => {
    setCrawlingBusy(true);
    setBannerErr(null);
    setBannerMsg(null);
    try {
      const paths = inventory
        .filter((i) => i.isPublished)
        .slice(0, mode === 'quick' ? 15 : 40)
        .map((i) => i.path);
      const res = await runServerSiteCrawl({ mode, targetUrl: singleUrl, paths });
      setCrawledPages(res.pages || []);
      setBannerMsg(`Live ${mode} crawl finished across ${res.pagesCount} URL(s).`);
    } catch (err) {
      setBannerErr(err instanceof Error ? err.message : 'Live site crawl failed.');
    } finally {
      setCrawlingBusy(false);
    }
  };

  const handleSaveSnapshot = async () => {
    if (!adminUid) return;
    setSavingSnapshotBusy(true);
    setBannerErr(null);
    try {
      await saveSeoAuditSnapshot(
        {
          mode: crawledPages.length > 15 ? 'full' : 'quick',
          pagesCrawled: crawledPages.length || inventory.filter((i) => i.isPublished).length,
          score: evaluation.score,
          criticalCount: evaluation.counts.critical,
          highCount: evaluation.counts.high,
          mediumCount: evaluation.counts.medium,
          lowCount: evaluation.counts.low,
          passedCount: evaluation.counts.passed,
          findings: evaluation.findings,
          crawledPages,
        },
        adminUid,
      );
      setAudits(await fetchSeoAudits(15));
      setBannerMsg(`Saved SEO Audit snapshot (Score ${evaluation.score}/100).`);
    } catch (err) {
      setBannerErr(err instanceof Error ? err.message : 'Unable to save audit snapshot.');
    } finally {
      setSavingSnapshotBusy(false);
    }
  };

  const handleOpenOptimizer = (entityType: string, entityId: string) => {
    setOptimizerSelectedKey(`${entityType}:${entityId}`);
    setSubSection('content-optimizer');
  };

  const handleOpenOptimizerForPath = (path: string) => {
    const clean = path.toLowerCase();
    const matched = inventory.find((i) => i.path.toLowerCase() === clean);
    if (matched) {
      setOptimizerSelectedKey(`${matched.entityType}:${matched.id}`);
    }
    setSubSection('content-optimizer');
  };

  const handleOpenUrl = (path: string) => {
    if (path.startsWith('/guides/')) {
      const gid = decodeURIComponent(path.replace(/^\/guides\//, ''));
      const g = effectiveGuides.find((x) => x.id === gid);
      if (g) {
        onOpenGuide(g);
        return;
      }
    }
    onNavigatePath?.(path);
  };

  const handleCreateGapArticleFallback = (prefill: GapCreateArticlePrefill) => {
    if (onCreateGapArticle) {
      onCreateGapArticle(prefill);
      return;
    }
    setBannerMsg(
      `Ready to draft article "${prefill.topic}" (${prefill.category}) — open Learning Center Articles to generate.`,
    );
  };

  const handleRunScheduledCheckNow = async () => {
    if (!adminUid) return;
    setBannerErr(null);
    try {
      const paths = inventory.filter((i) => i.isPublished).slice(0, 20).map((i) => i.path);
      const crawlRes = await runServerSiteCrawl({ mode: 'quick', paths });
      setCrawledPages(crawlRes.pages || []);
      const freshEval = evaluateInventorySeoFindings(inventory, crawlRes.pages || []);
      await saveSeoAuditSnapshot(
        {
          mode: 'scheduled',
          pagesCrawled: crawlRes.pagesCount,
          score: freshEval.score,
          criticalCount: freshEval.counts.critical,
          highCount: freshEval.counts.high,
          mediumCount: freshEval.counts.medium,
          lowCount: freshEval.counts.low,
          passedCount: freshEval.counts.passed,
          findings: freshEval.findings,
          crawledPages: crawlRes.pages,
        },
        adminUid,
      );
      await saveSeoReport(
        {
          cadence: 'weekly',
          title: `Automated SEO Snapshot (${new Date().toISOString().slice(0, 10)})`,
          dateRangeLabel: dateWindow.label,
          payload: { score: freshEval.score, metrics: freshEval.metrics },
        },
        adminUid,
      );
      const nextLogs = [
        {
          id: `log_${Date.now()}`,
          task: 'On-demand Scheduled Audit & Report',
          status: 'ok' as const,
          message: `Crawled ${crawlRes.pagesCount} URLs · Score ${freshEval.score}/100 · Report snapshot saved.`,
          ranAt: new Date().toISOString(),
        },
        ...(automationConfig.logs || []),
      ].slice(0, 35);
      const updatedCfg = await saveSeoAutomationConfig(
        {
          ...automationConfig,
          lastAuditRunAt: new Date().toISOString(),
          logs: nextLogs,
        },
        adminUid,
      );
      setAutomationConfig(updatedCfg);
      setAudits(await fetchSeoAudits(15));
      setReports(await fetchSeoReports(25));
      setBannerMsg(`Completed scheduled audit & report snapshot (Score ${freshEval.score}/100).`);
    } catch (err) {
      setBannerErr(err instanceof Error ? err.message : 'Scheduled check failed.');
    }
  };

  return (
    <div className="space-y-4">
      {/* Global Command Header */}
      <div className="rounded-2xl bg-[#131720] border border-white/10 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-extrabold text-white flex items-center gap-2">
            <Globe className="w-5 h-5 text-[#F97316]" />
            WrenchItGuide SEO Command Center
          </h1>
          <p className="text-xs text-slate-400">
            Full-stack SEO auditing, keyword &amp; gap discovery, AI content optimization, schema, sitemaps, redirects, and live GSC/GA4 telemetry.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {loadingSuite && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-500/15 border border-blue-500/30 text-[11px] text-blue-200">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Syncing SEO database...
            </span>
          )}
          <button
            type="button"
            onClick={() => void loadAllSuiteData()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0B0D10] hover:bg-white/5 border border-white/10 text-xs font-semibold text-slate-200 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh Data
          </button>
        </div>
      </div>

      {bannerErr && (
        <div className="rounded-xl bg-red-500/15 border border-red-500/35 px-4 py-3 text-xs text-red-200">
          {bannerErr}
        </div>
      )}
      {bannerMsg && (
        <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/35 px-4 py-3 text-xs text-emerald-200">
          {bannerMsg}
        </div>
      )}

      {/* Suite Sub-Navigation + Active Tool Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <aside className="xl:col-span-3 rounded-2xl bg-[#131720] border border-white/10 p-3 space-y-4">
          {SEO_NAV_GROUPS.map((grp) => (
            <div key={grp.group} className="space-y-1">
              <div className="px-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                {grp.group}
              </div>
              <div className="flex xl:flex-col gap-1 overflow-x-auto pb-1 xl:pb-0">
                {grp.items.map((item) => {
                  const Icon = item.icon;
                  const active = subSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSubSection(item.id)}
                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#F97316] text-slate-950 font-bold'
                          : 'text-slate-300 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2">
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        {item.label}
                      </span>
                      {item.id === 'action-center' && actionTasks.filter((t) => t.status === 'pending').length > 0 && (
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${active ? 'bg-slate-950/20 text-slate-950' : 'bg-orange-500/20 text-orange-300'}`}>
                          {actionTasks.filter((t) => t.status === 'pending').length}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </aside>

        <main className="xl:col-span-9 min-w-0">
          {subSection === 'overview' && (
            <SeoOverviewSection
              inventory={inventory}
              evaluation={evaluation}
              audits={audits}
              rankTargets={rankTargets}
              gscData={gscData}
              ga4Data={ga4Data}
              analyticsEvents={analyticsEvents}
              crawlingBusy={crawlingBusy}
              dateRange={dateRange}
              customStart={customStart}
              customEnd={customEnd}
              onChangeDateRange={setDateRange}
              onChangeCustomDates={(s, e) => {
                setCustomStart(s);
                setCustomEnd(e);
              }}
              onRunQuickAudit={() => void handleRunCrawl('quick')}
              onRunFullAudit={() => void handleRunCrawl('full')}
              onConnectGoogle={() => void handleConnectGoogleOAuth()}
              onOpenSection={setSubSection}
              onOptimizeItem={handleOpenOptimizer}
              onOpenUrl={handleOpenUrl}
            />
          )}

          {subSection === 'site-audit' && (
            <SeoSiteAuditSection
              findings={evaluation.findings}
              score={evaluation.score}
              counts={evaluation.counts}
              crawledPages={crawledPages}
              audits={audits}
              crawlingBusy={crawlingBusy}
              savingBusy={savingSnapshotBusy}
              onRunCrawl={(mode, url) => void handleRunCrawl(mode, url)}
              onSaveSnapshot={() => void handleSaveSnapshot()}
              onPushTasksToActionCenter={async (selected) => {
                if (!adminUid) return;
                for (const f of selected) {
                  await upsertSeoActionTask(
                    {
                      source: f.category === 'images' ? 'image_seo' : f.category === 'links' ? 'internal_links' : f.category === 'schema' ? 'schema' : 'site_audit',
                      severity: f.severity === 'passed' ? 'low' : f.severity,
                      title: f.title,
                      description: f.description,
                      targetUrl: f.affectedUrl,
                      entityType: f.entityType,
                      entityId: f.entityId,
                      recommendedFix: f.recommendedFix,
                      whyItMatters: f.whyItMatters,
                      status: 'pending',
                      effort: f.severity === 'critical' ? 'quick' : 'medium',
                    },
                    adminUid,
                  );
                }
                setActionTasks(await fetchSeoActionTasks(200));
                setBannerMsg(`Added ${selected.length} audit findings to SEO Action Center.`);
              }}
              onOptimizeFinding={(f) => {
                if (f.entityType && f.entityId) handleOpenOptimizer(f.entityType, f.entityId);
              }}
              onApplyNoindexOverride={async (f) => {
                if (!adminUid) return;
                const pathKey = f.affectedUrl.replace(/^https?:\/\/[^/]+/i, '') || '/';
                await saveSeoOverride(
                  { pathKey, metaTitle: '', metaDescription: '', canonicalUrl: '', ogImageUrl: '', noindex: true },
                  adminUid,
                );
                setSeoOverrides(await fetchSeoOverrides());
                setBannerMsg(`Applied noindex override for ${pathKey}.`);
              }}
              onOpenSection={setSubSection}
            />
          )}

          {subSection === 'content-optimizer' && (
            <SeoContentOptimizationSection
              inventory={inventory}
              articles={articles}
              guides={effectiveGuides}
              adminUid={adminUid}
              adminName={adminName}
              initialSelectedKey={optimizerSelectedKey}
              onEditArticle={onEditArticle}
              onEditGuide={onEditGuide}
              onSavedData={async () => {
                await Promise.all([loadAllSuiteData(), onRefreshCatalog?.()]);
              }}
            />
          )}

          {subSection === 'keyword-research' && (
            <SeoKeywordResearchSection
              savedKeywords={keywords}
              adminUid={adminUid}
              onReloadKeywords={async () => setKeywords(await fetchSeoKeywords(250))}
              onCreateArticleFromKeyword={handleCreateGapArticleFallback}
            />
          )}

          {subSection === 'keyword-clustering' && (
            <SeoKeywordClusteringSection
              savedKeywords={keywords}
              onCreateArticleFromCluster={handleCreateGapArticleFallback}
            />
          )}

          {subSection === 'rank-tracking' && (
            <SeoRankTrackingSection
              targets={rankTargets}
              gscData={gscData}
              dropAlertThreshold={automationConfig.rankAlertDropThreshold}
              adminUid={adminUid}
              onReloadTargets={async () => setRankTargets(await fetchSeoRankTargets(200))}
            />
          )}

          {subSection === 'search-performance' && (
            <SeoSearchPerformanceSection
              gscData={gscData}
              ga4Data={ga4Data}
              automationConfig={automationConfig}
              hasGoogleOAuth={Boolean(googleToken)}
              loadingGoogle={loadingGoogle}
              onConnectGoogle={handleConnectGoogleOAuth}
              onRefreshGoogleData={() => syncGoogleSearchAndAnalytics()}
              onSaveGoogleProperties={async (gscSiteUrl, ga4PropertyId) => {
                const updated = await saveSeoAutomationConfig(
                  { ...automationConfig, gscSiteUrl, ga4PropertyId },
                  adminUid,
                );
                setAutomationConfig(updated);
                setBannerMsg('Saved Google Search Console & GA4 property settings.');
                if (googleToken) await syncGoogleSearchAndAnalytics(googleToken, updated);
              }}
              onOpenAiOptimizerForPath={handleOpenOptimizerForPath}
            />
          )}

          {subSection === 'content-gap' && (
            <SeoContentGapSection onCreateGapArticle={handleCreateGapArticleFallback} />
          )}

          {subSection === 'internal-links' && (
            <SeoInternalLinkManagerSection
              inventory={inventory}
              articles={articles}
              adminUid={adminUid}
              adminName={adminName}
              onSavedData={loadAllSuiteData}
              onOpenUrl={handleOpenUrl}
            />
          )}

          {subSection === 'schema-manager' && (
            <SeoSchemaManagerSection
              inventory={inventory}
              schemaConfigs={schemaConfigs}
              adminUid={adminUid}
              onReloadSchemas={async () => setSchemaConfigs(await fetchSeoSchemaConfigs())}
            />
          )}

          {subSection === 'sitemap-robots' && (
            <SeoSitemapRobotsSection
              platformConfig={platformConfig}
              robotsActive={robotsState.active}
              robotsVersions={robotsState.versions}
              adminUid={adminUid}
              onConfigSaved={(next) => {
                setPlatformConfig(next);
                onPlatformConfigSaved?.(next);
              }}
              onReloadRobots={async () => setRobotsState(await fetchRobotsVersions())}
            />
          )}

          {subSection === 'redirects' && (
            <SeoRedirectManagerSection
              redirects={redirects}
              adminUid={adminUid}
              onReloadRedirects={async () => setRedirects(await fetchUrlRedirects())}
            />
          )}

          {subSection === 'backlinks' && <SeoBacklinkMonitorSection />}

          {subSection === 'competitor-analysis' && (
            <SeoCompetitorAnalysisSection onCreateGapArticle={handleCreateGapArticleFallback} />
          )}

          {subSection === 'image-seo' && (
            <SeoImageManagerSection
              articles={articles}
              guides={effectiveGuides}
              adminUid={adminUid}
              adminName={adminName}
              onSavedData={async () => {
                await Promise.all([loadAllSuiteData(), onRefreshCatalog?.()]);
              }}
            />
          )}

          {subSection === 'action-center' && (
            <SeoActionCenterSection
              tasks={actionTasks}
              liveFindings={evaluation.findings}
              adminUid={adminUid}
              onReloadTasks={async () => setActionTasks(await fetchSeoActionTasks(200))}
              onOpenSection={setSubSection}
              onOptimizeTask={(t) => {
                if (t.entityType && t.entityId) handleOpenOptimizer(t.entityType, t.entityId);
              }}
            />
          )}

          {subSection === 'reports' && (
            <SeoReportsSection
              reports={reports}
              dateRangeLabel={dateWindow.label}
              score={evaluation.score}
              metrics={evaluation.metrics}
              findings={evaluation.findings}
              adminUid={adminUid}
              adminName={adminName}
              onReloadReports={async () => setReports(await fetchSeoReports(25))}
            />
          )}

          {subSection === 'integrations-settings' && (
            <SeoIntegrationsSettingsSection
              integrationsStatus={integrationsStatus}
              automationConfig={automationConfig}
              googleOAuthToken={googleToken}
              adminUid={adminUid}
              onConnectGoogle={handleConnectGoogleOAuth}
              onSaveAutomationConfig={async (next) => setAutomationConfig(next)}
              onRunScheduledCheckNow={handleRunScheduledCheckNow}
            />
          )}
        </main>
      </div>
    </div>
  );
}
