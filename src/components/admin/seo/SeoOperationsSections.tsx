import React, { useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  FileBarChart2,
  Loader2,
  Play,
  Plus,
  Save,
  Settings,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  deleteSeoActionTask,
  deleteSeoReport,
  saveSeoAutomationConfig,
  saveSeoReport,
  testSeoIntegration,
  upsertSeoActionTask,
} from '../../../services/seoCommandService';
import type {
  SeoActionTask,
  SeoAuditFinding,
  SeoAutomationConfig,
  SeoIntegrationsStatusResponse,
  SeoReportRecord,
  SeoSubSectionId,
} from '../../../types/seoSuite';
import {
  downloadCsvFile,
  exportSeoReportPdf,
  SEO_BTN_GHOST,
  SEO_BTN_PRIMARY,
  SEO_BTN_SECONDARY,
  SEO_CARD,
  SEO_INPUT,
} from './SeoCharts';

export function SeoActionCenterSection({
  tasks,
  liveFindings,
  adminUid,
  onReloadTasks,
  onOpenSection,
  onOptimizeTask,
}: {
  tasks: SeoActionTask[];
  liveFindings: SeoAuditFinding[];
  adminUid: string;
  onReloadTasks: () => Promise<void>;
  onOpenSection: (sec: SeoSubSectionId) => void;
  onOptimizeTask: (task: SeoActionTask) => void;
}) {
  const [statusFilter, setStatusFilter] = useState<'pending' | 'completed' | 'dismissed' | 'all'>('pending');
  const [sevFilter, setSevFilter] = useState<'all' | 'critical' | 'high' | 'medium' | 'low'>('all');
  const [effortFilter, setEffortFilter] = useState<'all' | 'quick' | 'medium' | 'deep'>('all');
  const [importing, setImporting] = useState(false);

  const visibleTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (sevFilter !== 'all' && t.severity !== sevFilter) return false;
      if (effortFilter !== 'all' && t.effort !== effortFilter) return false;
      return true;
    });
  }, [effortFilter, sevFilter, statusFilter, tasks]);

  const handleImportLiveFindings = async () => {
    setImporting(true);
    try {
      const existingKeys = new Set(tasks.map((t) => `${t.title}:${t.targetUrl}`));
      const candidates = liveFindings.filter((f) => f.severity !== 'passed').slice(0, 25);
      for (const f of candidates) {
        const key = `${f.title}:${f.affectedUrl}`;
        if (existingKeys.has(key)) continue;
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
            effort: f.severity === 'critical' || f.checkKey === 'missing_img_alt' ? 'quick' : 'medium',
          },
          adminUid,
        );
      }
      await onReloadTasks();
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className={`${SEO_CARD} space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
              <ClipboardCheck className="w-5 h-5 text-[#F97316]" />
              SEO Action Center
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Prioritized repair queue aggregating Critical, High, Medium, and Low tasks from site audits, internal linking, image SEO, and schema checks.
            </p>
          </div>
          <button type="button" onClick={handleImportLiveFindings} disabled={importing} className={SEO_BTN_PRIMARY}>
            {importing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            Sync Top Audit Findings
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['pending', 'completed', 'dismissed', 'all'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize cursor-pointer ${
                statusFilter === st ? 'bg-[#F97316] text-slate-950' : 'bg-[#0B0D10] text-slate-300 border border-white/10'
              }`}
            >
              {st}
            </button>
          ))}
          <select value={sevFilter} onChange={(e) => setSevFilter(e.target.value as typeof sevFilter)} className={`${SEO_INPUT} w-auto`}>
            <option value="all">All Severities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          <select value={effortFilter} onChange={(e) => setEffortFilter(e.target.value as typeof effortFilter)} className={`${SEO_INPUT} w-auto`}>
            <option value="all">All Effort Levels</option>
            <option value="quick">Quick Win</option>
            <option value="medium">Medium Effort</option>
            <option value="deep">Deep Fix</option>
          </select>
        </div>
      </div>

      <div className="space-y-2.5">
        {visibleTasks.length === 0 ? (
          <div className={`${SEO_CARD} text-center py-8 text-xs text-slate-400`}>
            <CheckCircle2 className="w-6 h-6 text-emerald-400 mx-auto mb-1.5" />
            No tasks match this filter. Click &quot;Sync Top Audit Findings&quot; above to import open site issues.
          </div>
        ) : (
          visibleTasks.map((t) => (
            <div key={t.id} className={`${SEO_CARD} flex flex-col lg:flex-row lg:items-center justify-between gap-3`}>
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span
                    className={`px-2 py-0.5 rounded uppercase text-[10px] font-bold ${
                      t.severity === 'critical'
                        ? 'bg-red-500/20 text-red-300'
                        : t.severity === 'high'
                          ? 'bg-orange-500/20 text-orange-300'
                          : 'bg-amber-500/20 text-amber-200'
                    }`}
                  >
                    {t.severity}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-white/5 text-[10px] uppercase text-slate-300">
                    {t.effort}
                  </span>
                  <span className="font-bold text-white">{t.title}</span>
                </div>
                <div className="font-mono text-[11px] text-orange-300 truncate">{t.targetUrl}</div>
                <p className="text-xs text-slate-300">{t.description}</p>
                {t.recommendedFix && <p className="text-[11px] text-emerald-300/90">Fix: {t.recommendedFix}</p>}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {t.entityId && (t.entityType === 'article' || t.entityType === 'guide') && (
                  <button type="button" onClick={() => onOptimizeTask(t)} className={SEO_BTN_SECONDARY}>
                    <Sparkles className="w-3.5 h-3.5" />
                    AI Optimize
                  </button>
                )}
                {t.source === 'image_seo' && (
                  <button type="button" onClick={() => onOpenSection('image-seo')} className={SEO_BTN_GHOST}>
                    Image SEO
                  </button>
                )}
                {t.status !== 'completed' && (
                  <button
                    type="button"
                    onClick={async () => {
                      await upsertSeoActionTask({ ...t, status: 'completed' }, adminUid);
                      await onReloadTasks();
                    }}
                    className={SEO_BTN_GHOST}
                  >
                    Mark Done
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    await deleteSeoActionTask(t.id);
                    await onReloadTasks();
                  }}
                  className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-300 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function SeoReportsSection({
  reports,
  dateRangeLabel,
  score,
  metrics,
  findings,
  adminUid,
  adminName,
  onReloadReports,
}: {
  reports: SeoReportRecord[];
  dateRangeLabel: string;
  score: number;
  metrics: Record<string, number>;
  findings: SeoAuditFinding[];
  adminUid: string;
  adminName: string;
  onReloadReports: () => Promise<void>;
}) {
  const [cadence, setCadence] = useState<'weekly' | 'monthly' | 'custom'>('weekly');
  const [title, setTitle] = useState('WrenchItGuide Executive SEO Report');
  const [saving, setSaving] = useState(false);

  const summaryRows = useMemo(
    () => [
      { label: 'SEO Health Score', value: `${score}/100` },
      { label: 'Total Indexed Pages', value: String(metrics.totalIndexedPages ?? 0) },
      { label: 'Published Articles', value: String(metrics.totalPublishedArticles ?? 0) },
      { label: 'Pages With Issues', value: String(metrics.pagesWithIssues ?? 0) },
      { label: 'Missing Meta Descriptions', value: String(metrics.missingMetaDescriptions ?? 0) },
      { label: 'Missing SEO Titles', value: String(metrics.missingTitles ?? 0) },
      { label: 'Thin Content Pages', value: String(metrics.thinContentPages ?? 0) },
      { label: 'Images Missing Alt Text', value: String(metrics.imagesMissingAlt ?? 0) },
    ],
    [metrics, score],
  );

  const handleSaveSnapshot = async () => {
    setSaving(true);
    try {
      await saveSeoReport(
        {
          cadence,
          title: title.trim() || 'WrenchItGuide SEO Report',
          dateRangeLabel,
          payload: { score, metrics, topFindings: findings.slice(0, 20) },
        },
        adminUid,
      );
      await onReloadReports();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className={`${SEO_CARD} space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
              <FileBarChart2 className="w-5 h-5 text-blue-400" />
              SEO Reports &amp; Exports (PDF / CSV)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Save real telemetry report snapshots and export clean PDF or CSV briefs built strictly from live WrenchItGuide audit and connected analytics data.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                downloadCsvFile(
                  `wrenchitguide-seo-summary-${new Date().toISOString().slice(0, 10)}.csv`,
                  ['Metric', 'Value'],
                  summaryRows.map((r) => [r.label, r.value]),
                )
              }
              className={SEO_BTN_SECONDARY}
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() =>
                exportSeoReportPdf({
                  title,
                  dateRangeLabel,
                  generatedBy: adminName,
                  summaryRows,
                  highlights: [
                    `Live SEO Health Score is ${score}/100 across ${metrics.totalIndexedPages ?? 0} indexed pages.`,
                    `Open findings highlight ${metrics.missingMetaDescriptions ?? 0} missing meta descriptions and ${metrics.imagesMissingAlt ?? 0} images missing alt text.`,
                  ],
                  actionItems: findings
                    .filter((f) => f.severity !== 'passed')
                    .slice(0, 30)
                    .map((f) => ({
                      severity: f.severity,
                      title: f.title,
                      targetUrl: f.affectedUrl,
                      fix: f.recommendedFix,
                    })),
                })
              }
              className={SEO_BTN_PRIMARY}
            >
              <Download className="w-3.5 h-3.5" />
              Download PDF Report
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 bg-[#0B0D10] p-4 rounded-xl border border-white/10">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={`${SEO_INPUT} md:col-span-6`}
          />
          <select value={cadence} onChange={(e) => setCadence(e.target.value as typeof cadence)} className={`${SEO_INPUT} md:col-span-3`}>
            <option value="weekly">Weekly Report</option>
            <option value="monthly">Monthly Report</option>
            <option value="custom">Custom Snapshot</option>
          </select>
          <button type="button" disabled={saving} onClick={handleSaveSnapshot} className={`${SEO_BTN_SECONDARY} md:col-span-3`}>
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            Save Snapshot
          </button>
        </div>
      </div>

      <div className={`${SEO_CARD} space-y-3`}>
        <h3 className="text-sm font-bold text-white">Saved Report History ({reports.length})</h3>
        {reports.length === 0 ? (
          <p className="text-xs text-slate-400">No saved reports yet.</p>
        ) : (
          <div className="space-y-2">
            {reports.map((r) => (
              <div key={r.id} className="rounded-xl bg-[#0B0D10] border border-white/10 p-3 flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-bold text-white">{r.title}</div>
                  <div className="text-[11px] text-slate-400">
                    {r.cadence.toUpperCase()} · {r.dateRangeLabel} · {new Date(r.createdAt).toLocaleString()}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await deleteSeoReport(r.id);
                    await onReloadReports();
                  }}
                  className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-300 cursor-pointer"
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

export function SeoIntegrationsSettingsSection({
  integrationsStatus,
  automationConfig,
  googleOAuthToken,
  adminUid,
  onConnectGoogle,
  onSaveAutomationConfig,
  onRunScheduledCheckNow,
}: {
  integrationsStatus: SeoIntegrationsStatusResponse | null;
  automationConfig: SeoAutomationConfig;
  googleOAuthToken?: string;
  adminUid: string;
  onConnectGoogle: () => Promise<void>;
  onSaveAutomationConfig: (next: SeoAutomationConfig) => Promise<void>;
  onRunScheduledCheckNow: () => Promise<void>;
}) {
  const [draft, setDraft] = useState<SeoAutomationConfig>(automationConfig);
  const [saving, setSaving] = useState(false);
  const [testingKey, setTestingKey] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [runningNow, setRunningNow] = useState(false);

  const handleTest = async (provider: string) => {
    setTestingKey(provider);
    setTestResult(null);
    try {
      const res = await testSeoIntegration(provider, googleOAuthToken);
      setTestResult(`${provider}: ${res.message} (${res.latencyMs}ms)`);
    } catch (err) {
      setTestResult(`${provider}: ${err instanceof Error ? err.message : 'Test failed'}`);
    } finally {
      setTestingKey(null);
    }
  };

  const integrationList = useMemo(() => {
    if (!integrationsStatus) return [];
    const i = integrationsStatus.integrations;
    return [
      { key: 'gemini', title: i.gemini.label, ok: i.gemini.configured, detail: `Server env: ${i.gemini.envVar}` },
      { key: 'gsc', title: i.googleOAuth.label, ok: Boolean(googleOAuthToken), detail: `OAuth Client ID configured (${i.googleOAuth.scopes.join(', ')})` },
    ];
  }, [googleOAuthToken, integrationsStatus]);

  return (
    <div className="space-y-5">
      {/* Integrations Status (No secret inputs in browser!) */}
      <div className={`${SEO_CARD} space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
              <Settings className="w-5 h-5 text-blue-400" />
              SEO Integrations, Telemetry &amp; Scheduled Automation
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Private API keys remain strictly server-side in environment variables. Manage Google OAuth, property IDs, rate-limit usage, and audit automation schedules here.
            </p>
          </div>
          <button type="button" onClick={() => void onConnectGoogle()} className={SEO_BTN_PRIMARY}>
            {googleOAuthToken ? 'Refresh Google OAuth' : 'Connect Google OAuth'}
          </button>
        </div>

        {testResult && (
          <div className="rounded-xl bg-blue-500/10 border border-blue-500/30 p-3 text-xs text-blue-200">
            {testResult}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {integrationList.map((item) => (
            <div key={item.key} className="rounded-xl bg-[#0B0D10] border border-white/10 p-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs font-bold text-white">
                  <span className={`w-2 h-2 rounded-full ${item.ok ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                  {item.title}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">{item.detail}</div>
              </div>
              <button
                type="button"
                disabled={testingKey === item.key}
                onClick={() => handleTest(item.key)}
                className={SEO_BTN_GHOST}
              >
                {testingKey === item.key ? 'Testing...' : 'Test'}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* API Usage & Cache Telemetry */}
      {integrationsStatus && (
        <div className={`${SEO_CARD} space-y-3`}>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-400" />
            Server API Usage, Cache &amp; Rate-Limit Counters
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5 text-xs">
            {[
              { label: 'AI Calls', val: integrationsStatus.usage.aiCalls },
              { label: 'Crawl Requests', val: integrationsStatus.usage.crawlRequests },
              { label: 'GSC Queries', val: integrationsStatus.usage.gscCalls },
              { label: 'GA4 Queries', val: integrationsStatus.usage.ga4Calls },
              { label: 'Cache Hits', val: integrationsStatus.usage.cacheHits },
              { label: 'Rate Limited', val: integrationsStatus.usage.rateLimitedCount },
            ].map((u) => (
              <div key={u.label} className="rounded-xl bg-[#0B0D10] border border-white/10 p-3">
                <div className="text-[10px] uppercase text-slate-400">{u.label}</div>
                <div className="text-lg font-extrabold text-white tabular-nums mt-1">{u.val}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Automation Settings */}
      <div className={`${SEO_CARD} space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Clock className="w-4 h-4 text-orange-400" />
            Automated Check Schedule &amp; Alert Preferences
          </h3>
          <button
            type="button"
            disabled={runningNow}
            onClick={async () => {
              setRunningNow(true);
              try {
                await onRunScheduledCheckNow();
              } finally {
                setRunningNow(false);
              }
            }}
            className={SEO_BTN_SECONDARY}
          >
            {runningNow ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
            Run Scheduled Check Now
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <label className="rounded-xl bg-[#0B0D10] border border-white/10 p-3 flex items-center justify-between cursor-pointer">
            <span className="text-slate-200 font-medium">Weekly Site Crawl &amp; Snapshot</span>
            <input
              type="checkbox"
              checked={draft.weeklyAuditEnabled}
              onChange={(e) => setDraft({ ...draft, weeklyAuditEnabled: e.target.checked })}
            />
          </label>
          <label className="rounded-xl bg-[#0B0D10] border border-white/10 p-3 flex items-center justify-between cursor-pointer">
            <span className="text-slate-200 font-medium">Weekly / Monthly Report Auto-Snapshot</span>
            <input
              type="checkbox"
              checked={draft.weeklyReportEnabled}
              onChange={(e) => setDraft({ ...draft, weeklyReportEnabled: e.target.checked, monthlyReportEnabled: e.target.checked })}
            />
          </label>
          <div>
            <label className="block text-[10px] uppercase text-slate-400 mb-1">Rank Drop Alert Threshold (positions)</label>
            <input
              type="number"
              min={1}
              max={50}
              value={draft.rankAlertDropThreshold}
              onChange={(e) => setDraft({ ...draft, rankAlertDropThreshold: Number(e.target.value) || 5 })}
              className={SEO_INPUT}
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            disabled={saving}
            onClick={async () => {
              setSaving(true);
              try {
                const updated = await saveSeoAutomationConfig(draft, adminUid);
                await onSaveAutomationConfig(updated);
                setTestResult('Saved SEO automation preferences.');
              } finally {
                setSaving(false);
              }
            }}
            className={SEO_BTN_PRIMARY}
          >
            <Save className="w-3.5 h-3.5" />
            Save Automation Settings
          </button>
        </div>

        {automationConfig.logs.length > 0 && (
          <div className="pt-3 border-t border-white/10 space-y-1.5">
            <div className="text-xs font-bold text-slate-300">Recent Automation Execution Log</div>
            {automationConfig.logs.slice(0, 8).map((l) => (
              <div key={l.id} className="text-[11px] text-slate-400 flex items-center justify-between gap-2">
                <span>
                  <strong className={l.status === 'ok' ? 'text-emerald-400' : 'text-amber-300'}>[{l.status.toUpperCase()}]</strong>{' '}
                  {l.task}: {l.message}
                </span>
                <span className="shrink-0">{new Date(l.ranAt).toLocaleString()}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
