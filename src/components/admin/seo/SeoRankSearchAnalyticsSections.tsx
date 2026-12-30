import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Download,
  ExternalLink,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  TrendingUp,
  Upload,
} from 'lucide-react';
import {
  deleteSeoRankTarget,
  saveSeoRankTarget,
} from '../../../services/seoCommandService';
import type {
  Ga4QueryResponse,
  GscQueryResponse,
  KeywordIntent,
  SeoAutomationConfig,
  SeoRankTarget,
} from '../../../types/seoSuite';
import {
  downloadCsvFile,
  SEO_BTN_GHOST,
  SEO_BTN_PRIMARY,
  SEO_BTN_SECONDARY,
  SEO_CARD,
  SEO_INPUT,
  SeoTrendChart,
} from './SeoCharts';

export function SeoRankTrackingSection({
  targets,
  gscData,
  dropAlertThreshold,
  adminUid,
  onReloadTargets,
}: {
  targets: SeoRankTarget[];
  gscData: GscQueryResponse | null;
  dropAlertThreshold: number;
  adminUid: string;
  onReloadTargets: () => Promise<void>;
}) {
  const [keyword, setKeyword] = useState('');
  const [targetUrl, setTargetUrl] = useState('/tips');
  const [intent, setIntent] = useState<KeywordIntent>('informational');
  const [country, setCountry] = useState('US');
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [saving, setSaving] = useState(false);
  const [selectedTrendId, setSelectedTrendId] = useState<string>('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const csvRef = useRef<HTMLInputElement | null>(null);

  // Merge real GSC query averages when available (clearly labeled as GSC Avg Position, distinct from SERP Check)
  const gscQueryMap = useMemo(() => {
    const m = new Map<string, { clicks: number; impressions: number; ctr: number; position: number }>();
    for (const r of gscData?.queries || []) {
      const q = (r.keys?.[0] || '').toLowerCase();
      if (q) m.set(q, { clicks: r.clicks, impressions: r.impressions, ctr: r.ctr, position: r.position });
    }
    return m;
  }, [gscData]);

  const enrichedTargets = useMemo(() => {
    return targets.map((t) => {
      const gsc = gscQueryMap.get(t.keyword.toLowerCase());
      return {
        ...t,
        gscClicks: gsc ? gsc.clicks : t.gscClicks ?? null,
        gscImpressions: gsc ? gsc.impressions : t.gscImpressions ?? null,
        gscCtr: gsc ? Number((gsc.ctr * 100).toFixed(2)) : t.gscCtr ?? null,
        gscAvgPosition: gsc ? Number(gsc.position.toFixed(1)) : t.gscAvgPosition ?? null,
      };
    });
  }, [gscQueryMap, targets]);

  const summary = useMemo(() => {
    const withPos = enrichedTargets.filter((t) => typeof t.currentPosition === 'number' && (t.currentPosition || 0) > 0);
    const top3 = withPos.filter((t) => (t.currentPosition || 999) <= 3).length;
    const top10 = withPos.filter((t) => (t.currentPosition || 999) <= 10).length;
    const gainers = withPos.filter(
      (t) => typeof t.previousPosition === 'number' && (t.previousPosition || 0) > (t.currentPosition || 999),
    ).length;
    const losers = withPos.filter(
      (t) => typeof t.previousPosition === 'number' && (t.currentPosition || 0) > (t.previousPosition || 999),
    ).length;
    const sharpDrops = withPos.filter(
      (t) =>
        typeof t.previousPosition === 'number' &&
        (t.currentPosition || 0) - (t.previousPosition || 0) >= dropAlertThreshold,
    );
    return { top3, top10, gainers, losers, sharpDrops };
  }, [dropAlertThreshold, enrichedTargets]);

  const handleAddTarget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyword.trim()) return;
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      await saveSeoRankTarget(
        {
          keyword: keyword.trim(),
          targetUrl: targetUrl.trim() || '/',
          intent,
          country: country.trim() || 'US',
          device,
          currentPosition: null,
          previousPosition: null,
          history: [],
        },
        adminUid,
      );
      setKeyword('');
      await onReloadTargets();
      setMessage('Tracked keyword target saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save rank target.');
    } finally {
      setSaving(false);
    }
  };

  const handleCsvImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length < 2) throw new Error('CSV must include headers and data rows.');
      const headers = lines[0].split(',').map((h) => h.trim().toLowerCase().replace(/["']/g, ''));
      const kwIdx = headers.findIndex((h) => h.includes('keyword') || h.includes('query'));
      const urlIdx = headers.findIndex((h) => h.includes('url') || h.includes('page'));
      const posIdx = headers.findIndex((h) => h.includes('position') || h.includes('rank'));
      const devIdx = headers.findIndex((h) => h.includes('device'));
      const ctryIdx = headers.findIndex((h) => h.includes('country') || h.includes('loc'));
      if (kwIdx === -1) throw new Error('CSV must include a "keyword" column.');

      let count = 0;
      for (const line of lines.slice(1, 101)) {
        const cols = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
        const kw = cols[kwIdx];
        if (!kw) continue;
        const pos = posIdx >= 0 && cols[posIdx] && !Number.isNaN(Number(cols[posIdx])) ? Number(cols[posIdx]) : null;
        await saveSeoRankTarget(
          {
            keyword: kw,
            targetUrl: (urlIdx >= 0 && cols[urlIdx]) || '/',
            intent: 'informational',
            country: (ctryIdx >= 0 && cols[ctryIdx]) || 'US',
            device: devIdx >= 0 && cols[devIdx]?.toLowerCase() === 'mobile' ? 'mobile' : 'desktop',
            currentPosition: pos,
            previousPosition: null,
            source: 'csv_import',
            lastCheckedAt: new Date().toISOString(),
            history: pos !== null ? [{ date: new Date().toISOString().slice(0, 10), position: pos, source: 'csv_import' }] : [],
          },
          adminUid,
        );
        count += 1;
      }
      await onReloadTargets();
      setMessage(`Imported ${count} keyword rank record(s) from CSV.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse rank CSV.');
    } finally {
      if (csvRef.current) csvRef.current.value = '';
    }
  };

  const trendTarget = useMemo(
    () => enrichedTargets.find((t) => t.id === selectedTrendId) || enrichedTargets.find((t) => t.history.length > 0) || null,
    [enrichedTargets, selectedTrendId],
  );

  return (
    <div className="space-y-5">
      <div className={`${SEO_CARD} space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-emerald-400" />
              Keyword Rank Tracking
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Track target keywords against WrenchItGuide pages using CSV rank imports and Search Console average position overlays.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input ref={csvRef} type="file" accept=".csv,text/csv" className="hidden" onChange={handleCsvImport} />
            <button type="button" onClick={() => csvRef.current?.click()} className={SEO_BTN_SECONDARY}>
              <Upload className="w-3.5 h-3.5" />
              Import Rank CSV
            </button>
            <button
              type="button"
              onClick={() =>
                downloadCsvFile(
                  `wrenchitguide-rankings-${new Date().toISOString().slice(0, 10)}.csv`,
                  ['Keyword', 'Target URL', 'SERP Position', 'Previous Position', 'GSC Avg Position', 'GSC Clicks', 'GSC Impressions', 'Device', 'Country'],
                  enrichedTargets.map((t) => [
                    t.keyword,
                    t.targetUrl,
                    t.currentPosition ?? '',
                    t.previousPosition ?? '',
                    t.gscAvgPosition ?? '',
                    t.gscClicks ?? '',
                    t.gscImpressions ?? '',
                    t.device,
                    t.country,
                  ]),
                )
              }
              className={SEO_BTN_GHOST}
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        <form onSubmit={handleAddTarget} className="grid grid-cols-1 md:grid-cols-12 gap-2.5 bg-[#0B0D10] p-4 rounded-xl border border-white/10">
          <input
            type="text"
            required
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Target keyword (e.g., p0171 audi fix)"
            className={`${SEO_INPUT} md:col-span-4`}
          />
          <input
            type="text"
            value={targetUrl}
            onChange={(e) => setTargetUrl(e.target.value)}
            placeholder="/tips/..."
            className={`${SEO_INPUT} md:col-span-3`}
          />
          <select value={intent} onChange={(e) => setIntent(e.target.value as KeywordIntent)} className={`${SEO_INPUT} md:col-span-2`}>
            <option value="informational">Informational</option>
            <option value="question">Question</option>
            <option value="commercial">Commercial</option>
            <option value="transactional">Transactional</option>
          </select>
          <select value={device} onChange={(e) => setDevice(e.target.value === 'mobile' ? 'mobile' : 'desktop')} className={`${SEO_INPUT} md:col-span-1`}>
            <option value="desktop">Desk</option>
            <option value="mobile">Mob</option>
          </select>
          <button type="submit" disabled={saving} className={`${SEO_BTN_PRIMARY} md:col-span-2`}>
            <Plus className="w-3.5 h-3.5" />
            Add Keyword
          </button>
        </form>

        {error && <div className="rounded-xl bg-red-500/15 border border-red-500/30 p-3 text-xs text-red-200">{error}</div>}
        {message && <div className="rounded-xl bg-blue-500/15 border border-blue-500/30 p-3 text-xs text-blue-200">{message}</div>}
      </div>

      {/* Rank KPI Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: 'Tracked Keywords', val: enrichedTargets.length, tone: 'text-white' },
          { label: 'Top 3 Positions', val: summary.top3, tone: 'text-emerald-400' },
          { label: 'Top 10 Positions', val: summary.top10, tone: 'text-blue-400' },
          { label: 'Gainers', val: summary.gainers, tone: 'text-emerald-300' },
          { label: 'Decliners', val: summary.losers, tone: summary.losers > 0 ? 'text-red-400' : 'text-slate-300' },
        ].map((k) => (
          <div key={k.label} className={SEO_CARD}>
            <div className="text-[10px] uppercase tracking-wider text-slate-400">{k.label}</div>
            <div className={`text-2xl font-extrabold tabular-nums mt-1 ${k.tone}`}>{k.val}</div>
          </div>
        ))}
      </div>

      {summary.sharpDrops.length > 0 && (
        <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-3.5 text-xs text-red-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
          Rank Drop Alert ({summary.sharpDrops.length} keyword dropped ≥{dropAlertThreshold} places):{' '}
          {summary.sharpDrops.map((s) => `${s.keyword} (#${s.previousPosition} → #${s.currentPosition})`).join(', ')}
        </div>
      )}

      {/* Targets Table */}
      <div className={`${SEO_CARD} overflow-x-auto`}>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-white/10 text-[10px] uppercase tracking-wider text-slate-400">
            <tr>
              <th className="py-2 pr-3">Keyword</th>
              <th className="py-2 pr-3">Target Page</th>
              <th className="py-2 pr-3">SERP Rank</th>
              <th className="py-2 pr-3">Change</th>
              <th className="py-2 pr-3">GSC Avg Pos</th>
              <th className="py-2 pr-3">GSC Clicks / Impr</th>
              <th className="py-2 pr-3">Device / Loc</th>
              <th className="py-2 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {enrichedTargets.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-8 text-center text-slate-400">
                  No tracked keywords yet. Add a target above or import a rank CSV.
                </td>
              </tr>
            ) : (
              enrichedTargets.map((t) => {
                const delta =
                  typeof t.currentPosition === 'number' && typeof t.previousPosition === 'number'
                    ? t.previousPosition - t.currentPosition
                    : null;
                return (
                  <tr key={t.id} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 pr-3 font-semibold text-white">
                      <button
                        type="button"
                        onClick={() => setSelectedTrendId(t.id)}
                        className="hover:text-orange-400 cursor-pointer text-left"
                      >
                        {t.keyword}
                      </button>
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-orange-300 max-w-xs truncate">{t.targetUrl}</td>
                    <td className="py-2.5 pr-3 font-bold tabular-nums text-white">
                      {typeof t.currentPosition === 'number' ? `#${t.currentPosition}` : 'Not checked'}
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums">
                      {delta === null ? (
                        <span className="text-slate-500">—</span>
                      ) : delta > 0 ? (
                        <span className="inline-flex items-center text-emerald-400 font-bold">
                          <ArrowUpRight className="w-3.5 h-3.5" /> +{delta}
                        </span>
                      ) : delta < 0 ? (
                        <span className="inline-flex items-center text-red-400 font-bold">
                          <ArrowDownRight className="w-3.5 h-3.5" /> {delta}
                        </span>
                      ) : (
                        <span className="text-slate-400">0</span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums text-blue-300">
                      {t.gscAvgPosition ? `#${t.gscAvgPosition}` : '—'}
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums text-slate-300">
                      {t.gscClicks !== null ? `${t.gscClicks} / ${t.gscImpressions}` : '—'}
                    </td>
                    <td className="py-2.5 pr-3 uppercase text-slate-400">
                      {t.device} · {t.country}
                    </td>
                    <td className="py-2.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteSeoRankTarget(t.id);
                          await onReloadTargets();
                        }}
                        className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {trendTarget && trendTarget.history.length > 0 && (
        <SeoTrendChart
          title={`Position History: ${trendTarget.keyword}`}
          subtitle="Lower position number is higher in search results (#1 is top)."
          series={[
            {
              name: 'Tracked Rank Position',
              color: '#F97316',
              points: trendTarget.history
                .filter((h) => typeof h.position === 'number')
                .map((h) => ({ label: h.date.slice(5), value: h.position as number })),
            },
          ]}
        />
      )}
    </div>
  );
}

export function SeoSearchPerformanceSection({
  gscData,
  ga4Data,
  automationConfig,
  hasGoogleOAuth,
  loadingGoogle,
  onConnectGoogle,
  onRefreshGoogleData,
  onSaveGoogleProperties,
  onOpenAiOptimizerForPath,
}: {
  gscData: GscQueryResponse | null;
  ga4Data: Ga4QueryResponse | null;
  automationConfig: SeoAutomationConfig;
  hasGoogleOAuth: boolean;
  loadingGoogle: boolean;
  onConnectGoogle: () => Promise<void>;
  onRefreshGoogleData: () => Promise<void>;
  onSaveGoogleProperties: (gscSiteUrl: string, ga4PropertyId: string) => Promise<void>;
  onOpenAiOptimizerForPath: (path: string) => void;
}) {
  const [siteUrlInput, setSiteUrlInput] = useState(automationConfig.gscSiteUrl || 'https://wrenchitguide.com');
  const [ga4IdInput, setGa4IdInput] = useState(automationConfig.ga4PropertyId || '');
  const [savingProps, setSavingProps] = useState(false);

  const gscTotals = useMemo(() => {
    const rows = gscData?.dateSeries || [];
    if (rows.length === 0) return null;
    const clicks = rows.reduce((s, r) => s + r.clicks, 0);
    const impressions = rows.reduce((s, r) => s + r.impressions, 0);
    const ctr = impressions > 0 ? (clicks / impressions) * 100 : 0;
    const pos = rows.reduce((s, r) => s + r.position, 0) / rows.length;
    return { clicks, impressions, ctr: ctr.toFixed(2), avgPos: pos.toFixed(1) };
  }, [gscData]);

  const ga4Totals = useMemo(() => {
    const rows = ga4Data?.dateRows || [];
    if (rows.length === 0) return null;
    const sessions = rows.reduce((s, r) => s + Number(r.metricValues?.[0]?.value || 0), 0);
    const users = rows.reduce((s, r) => s + Number(r.metricValues?.[1]?.value || 0), 0);
    const engaged = rows.reduce((s, r) => s + Number(r.metricValues?.[2]?.value || 0), 0);
    const conversions = rows.reduce((s, r) => s + Number(r.metricValues?.[3]?.value || 0), 0);
    const engRate = sessions > 0 ? ((engaged / sessions) * 100).toFixed(1) : '0.0';
    return { sessions, users, engaged, conversions, engRate };
  }, [ga4Data]);

  // Real GSC Opportunity Finders
  const highImpLowCtr = useMemo(
    () => (gscData?.pages || []).filter((p) => p.impressions >= 100 && p.ctr < 0.025).slice(0, 12),
    [gscData],
  );
  const strikingDistance = useMemo(
    () => (gscData?.queries || []).filter((q) => q.position >= 8 && q.position <= 20).slice(0, 15),
    [gscData],
  );

  return (
    <div className="space-y-5">
      <div className={`${SEO_CARD} space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
              <Link2 className="w-5 h-5 text-blue-400" />
              Search Console &amp; Google Analytics 4 Performance
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Connect via Google OAuth (`webmasters.readonly` &amp; `analytics.readonly`) to pull live impressions, clicks, CTR, queries, landing pages, devices, countries, and GA4 engagement.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => void onConnectGoogle()} className={SEO_BTN_PRIMARY}>
              {hasGoogleOAuth ? 'Reconnect Google OAuth' : 'Connect Google Account'}
            </button>
            <button
              type="button"
              disabled={loadingGoogle || !hasGoogleOAuth}
              onClick={() => void onRefreshGoogleData()}
              className={SEO_BTN_SECONDARY}
            >
              {loadingGoogle ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              Sync Now
            </button>
          </div>
        </div>

        {/* Property Selectors (non-secret site URL & property ID) */}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setSavingProps(true);
            try {
              await onSaveGoogleProperties(siteUrlInput.trim(), ga4IdInput.trim());
            } finally {
              setSavingProps(false);
            }
          }}
          className="grid grid-cols-1 md:grid-cols-12 gap-2.5 bg-[#0B0D10] p-4 rounded-xl border border-white/10"
        >
          <div className="md:col-span-5">
            <label className="block text-[10px] uppercase text-slate-400 mb-1">GSC Verified Site URL / sc-domain</label>
            <input
              type="text"
              value={siteUrlInput}
              onChange={(e) => setSiteUrlInput(e.target.value)}
              placeholder="https://wrenchitguide.com or sc-domain:wrenchitguide.com"
              className={SEO_INPUT}
            />
          </div>
          <div className="md:col-span-5">
            <label className="block text-[10px] uppercase text-slate-400 mb-1">GA4 Numeric Property ID</label>
            <input
              type="text"
              value={ga4IdInput}
              onChange={(e) => setGa4IdInput(e.target.value)}
              placeholder="e.g., 123456789"
              className={SEO_INPUT}
            />
          </div>
          <div className="md:col-span-2 flex items-end">
            <button type="submit" disabled={savingProps} className={`${SEO_BTN_SECONDARY} w-full`}>
              {savingProps ? 'Saving...' : 'Save Properties'}
            </button>
          </div>
        </form>

        {(gscData?.message || gscData?.error || ga4Data?.message || ga4Data?.error) && (
          <div className="rounded-xl bg-blue-500/10 border border-blue-500/30 p-3 text-xs text-blue-200 space-y-1">
            {gscData?.error && <div>GSC: {gscData.error}</div>}
            {gscData?.message && !gscData?.error && <div>GSC: {gscData.message}</div>}
            {ga4Data?.error && <div>GA4: {ga4Data.error}</div>}
            {ga4Data?.message && !ga4Data?.error && <div>GA4: {ga4Data.message}</div>}
          </div>
        )}
      </div>

      {/* Live GSC + GA4 Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-3">
        {[
          { label: 'GSC Clicks', val: gscTotals ? gscTotals.clicks.toLocaleString() : '—' },
          { label: 'GSC Impressions', val: gscTotals ? gscTotals.impressions.toLocaleString() : '—' },
          { label: 'GSC Avg CTR', val: gscTotals ? `${gscTotals.ctr}%` : '—' },
          { label: 'GSC Avg Pos', val: gscTotals ? `#${gscTotals.avgPos}` : '—' },
          { label: 'GA4 Sessions', val: ga4Totals ? ga4Totals.sessions.toLocaleString() : '—' },
          { label: 'GA4 Users', val: ga4Totals ? ga4Totals.users.toLocaleString() : '—' },
          { label: 'Engagement Rate', val: ga4Totals ? `${ga4Totals.engRate}%` : '—' },
          { label: 'Conversions', val: ga4Totals ? ga4Totals.conversions.toLocaleString() : '—' },
        ].map((c) => (
          <div key={c.label} className={SEO_CARD}>
            <div className="text-[10px] uppercase tracking-wider text-slate-400">{c.label}</div>
            <div className="text-xl font-extrabold text-white tabular-nums mt-1">{c.val}</div>
          </div>
        ))}
      </div>

      {gscData?.connected && gscData.dateSeries && gscData.dateSeries.length > 0 && (
        <SeoTrendChart
          title="Google Search Console Trend"
          subtitle={`Property: ${gscData.siteUrl}`}
          series={[
            {
              name: 'Clicks',
              color: '#3B82F6',
              points: gscData.dateSeries.map((r) => ({ label: (r.keys?.[0] || '').slice(5), value: r.clicks })),
            },
            {
              name: 'Impressions (÷10)',
              color: '#10B981',
              points: gscData.dateSeries.map((r) => ({ label: (r.keys?.[0] || '').slice(5), value: Math.round(r.impressions / 10) })),
            },
          ]}
        />
      )}

      {/* Opportunity Finders + Top Queries / Pages */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className={`${SEO_CARD} space-y-3`}>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#F97316]" />
            High-Impression / Low-CTR Pages (&lt;2.5% CTR)
          </h3>
          {highImpLowCtr.length === 0 ? (
            <p className="text-xs text-slate-400">
              {gscData?.connected ? 'No pages with ≥100 impressions below 2.5% CTR in this window.' : 'Connect Google Search Console to detect title/meta CTR opportunities.'}
            </p>
          ) : (
            <div className="space-y-2">
              {highImpLowCtr.map((p) => {
                const path = (p.keys?.[0] || '').replace(/^https?:\/\/[^/]+/i, '') || '/';
                return (
                  <div key={p.keys?.[0]} className="rounded-xl bg-[#0B0D10] border border-white/10 p-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-mono text-orange-300 truncate">{path}</div>
                      <div className="text-[11px] text-slate-400">
                        {p.impressions.toLocaleString()} impr · {p.clicks} clicks · {(p.ctr * 100).toFixed(2)}% CTR · Pos #{p.position.toFixed(1)}
                      </div>
                    </div>
                    <button type="button" onClick={() => onOpenAiOptimizerForPath(path)} className={SEO_BTN_SECONDARY}>
                      Rewrite Title/Meta
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className={`${SEO_CARD} space-y-3`}>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <ExternalLink className="w-4 h-4 text-emerald-400" />
            Striking-Distance Queries (Positions #8–#20)
          </h3>
          {strikingDistance.length === 0 ? (
            <p className="text-xs text-slate-400">
              {gscData?.connected ? 'No queries detected between positions #8 and #20 in this range.' : 'Connect Google Search Console to discover page-two quick wins.'}
            </p>
          ) : (
            <div className="space-y-2">
              {strikingDistance.map((q) => (
                <div key={q.keys?.[0]} className="rounded-xl bg-[#0B0D10] border border-white/10 p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">{q.keys?.[0]}</div>
                    <div className="text-[11px] text-slate-400">
                      Pos #{q.position.toFixed(1)} · {q.impressions.toLocaleString()} impr · {q.clicks} clicks
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* GA4 Landing Pages Table when connected */}
      {ga4Data?.connected && ga4Data.landingPages && ga4Data.landingPages.length > 0 && (
        <div className={`${SEO_CARD} overflow-x-auto space-y-3`}>
          <h3 className="text-sm font-bold text-white">Top GA4 Landing Pages</h3>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 text-[10px] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="py-2 pr-3">Landing Page</th>
                <th className="py-2 pr-3">Sessions</th>
                <th className="py-2 pr-3">Engaged</th>
                <th className="py-2 pr-3">Engagement Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {ga4Data.landingPages.map((row, idx) => (
                <tr key={idx}>
                  <td className="py-2 pr-3 font-mono text-orange-300">{row.dimensionValues?.[0]?.value}</td>
                  <td className="py-2 pr-3 tabular-nums text-white">{row.metricValues?.[0]?.value}</td>
                  <td className="py-2 pr-3 tabular-nums text-slate-300">{row.metricValues?.[1]?.value}</td>
                  <td className="py-2 pr-3 tabular-nums text-slate-300">
                    {(Number(row.metricValues?.[2]?.value || 0) * 100).toFixed(1)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
