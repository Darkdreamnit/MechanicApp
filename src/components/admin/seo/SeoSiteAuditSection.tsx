import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Globe,
  History,
  ListPlus,
  Play,
  Search,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';
import {
  downloadCsvFile,
  SEO_BTN_GHOST,
  SEO_BTN_PRIMARY,
  SEO_BTN_SECONDARY,
  SEO_CARD,
  SEO_INPUT,
} from './SeoCharts';
import type {
  SeoAuditFinding,
  SeoAuditSnapshot,
  SeoCrawledPageResult,
  SeoSeverity,
  SeoSubSectionId,
} from '../../../types/seoSuite';

const SEVERITY_BADGE: Record<SeoSeverity | 'passed', string> = {
  critical: 'bg-red-500/20 text-red-300 border-red-500/35',
  high: 'bg-orange-500/20 text-orange-300 border-orange-500/35',
  medium: 'bg-amber-500/20 text-amber-200 border-amber-500/35',
  low: 'bg-blue-500/20 text-blue-200 border-blue-500/35',
  passed: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/35',
};

export function SeoSiteAuditSection({
  findings,
  score,
  counts,
  crawledPages,
  audits,
  crawlingBusy,
  savingBusy,
  onRunCrawl,
  onSaveSnapshot,
  onPushTasksToActionCenter,
  onOptimizeFinding,
  onApplyNoindexOverride,
  onOpenSection,
}: {
  findings: SeoAuditFinding[];
  score: number;
  counts: { critical: number; high: number; medium: number; low: number; passed: number };
  crawledPages: SeoCrawledPageResult[];
  audits: SeoAuditSnapshot[];
  crawlingBusy: boolean;
  savingBusy: boolean;
  onRunCrawl: (mode: 'quick' | 'full' | 'single', singleUrl?: string) => void;
  onSaveSnapshot: () => void;
  onPushTasksToActionCenter: (selectedFindings: SeoAuditFinding[]) => void;
  onOptimizeFinding: (finding: SeoAuditFinding) => void;
  onApplyNoindexOverride: (finding: SeoAuditFinding) => Promise<void>;
  onOpenSection: (sec: SeoSubSectionId) => void;
}) {
  const [viewMode, setViewMode] = useState<'findings' | 'crawled' | 'history'>('findings');
  const [severityFilter, setSeverityFilter] = useState<'all' | SeoSeverity>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | SeoAuditFinding['category']>('all');
  const [search, setSearch] = useState('');
  const [singleUrlInput, setSingleUrlInput] = useState('');
  const [compareAuditId, setCompareAuditId] = useState<string>(audits[0]?.id || '');
  const [fixingId, setFixingId] = useState<string | null>(null);

  const filteredFindings = useMemo(() => {
    const q = search.trim().toLowerCase();
    return findings.filter((f) => {
      if (severityFilter !== 'all' && f.severity !== severityFilter) return false;
      if (categoryFilter !== 'all' && f.category !== categoryFilter) return false;
      if (!q) return true;
      return `${f.title} ${f.affectedUrl} ${f.description} ${f.recommendedFix}`.toLowerCase().includes(q);
    });
  }, [categoryFilter, findings, search, severityFilter]);

  const compareAudit = useMemo(
    () => audits.find((a) => a.id === compareAuditId) || audits[0] || null,
    [audits, compareAuditId],
  );

  return (
    <div className="space-y-5">
      {/* Audit Controls */}
      <div className={`${SEO_CARD} space-y-4`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
              Full Website SEO Audit &amp; Live HTTP Crawler
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Combines database inventory rules, automotive repair completeness checks, and live Express HTTP crawl verification.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onRunCrawl('quick')}
              disabled={crawlingBusy}
              className={SEO_BTN_SECONDARY}
            >
              <Play className="w-3.5 h-3.5" />
              {crawlingBusy ? 'Running...' : 'Quick Audit'}
            </button>
            <button
              type="button"
              onClick={() => onRunCrawl('full')}
              disabled={crawlingBusy}
              className={SEO_BTN_PRIMARY}
            >
              <Globe className="w-3.5 h-3.5" />
              Full Site Crawl
            </button>
            <button
              type="button"
              onClick={onSaveSnapshot}
              disabled={savingBusy}
              className={SEO_BTN_GHOST}
            >
              Save Snapshot
            </button>
            <button
              type="button"
              onClick={() => onPushTasksToActionCenter(filteredFindings.filter((f) => f.severity === 'critical' || f.severity === 'high').slice(0, 25))}
              className={SEO_BTN_GHOST}
            >
              <ListPlus className="w-3.5 h-3.5" />
              Send Critical/High to Action Center
            </button>
            <button
              type="button"
              onClick={() =>
                downloadCsvFile(
                  `wrenchitguide-seo-audit-${new Date().toISOString().slice(0, 10)}.csv`,
                  ['Severity', 'Category', 'Issue', 'Affected URL', 'Description', 'Recommended Fix'],
                  filteredFindings.map((f) => [
                    f.severity,
                    f.category,
                    f.title,
                    f.affectedUrl,
                    f.description,
                    f.recommendedFix,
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

        {/* Single URL Inspector */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!singleUrlInput.trim()) return;
            onRunCrawl('single', singleUrlInput.trim());
          }}
          className="flex flex-col sm:flex-row gap-2 pt-3 border-t border-white/10"
        >
          <input
            type="text"
            value={singleUrlInput}
            onChange={(e) => setSingleUrlInput(e.target.value)}
            placeholder="Single URL Audit: /tips/how-to-check-car-battery or https://wrenchitguide.com/guides/..."
            className={`${SEO_INPUT} flex-1`}
          />
          <button type="submit" disabled={crawlingBusy || !singleUrlInput.trim()} className={SEO_BTN_SECONDARY}>
            Inspect Single URL
          </button>
        </form>
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-xl bg-[#131720] border border-white/10 p-1">
          {[
            ['findings', `Audit Findings (${findings.length})`],
            ['crawled', `Crawled HTTP Pages (${crawledPages.length})`],
            ['history', `Audit History & Diff (${audits.length})`],
          ].map(([id, lbl]) => (
            <button
              key={id}
              type="button"
              onClick={() => setViewMode(id as typeof viewMode)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                viewMode === id ? 'bg-[#F97316] text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        <div className="text-xs text-slate-300">
          Current Score:{' '}
          <strong className={score >= 80 ? 'text-emerald-400' : score >= 55 ? 'text-amber-300' : 'text-red-400'}>
            {score}/100
          </strong>{' '}
          ({counts.critical} critical · {counts.high} high · {counts.medium} medium · {counts.low} low)
        </div>
      </div>

      {viewMode === 'findings' && (
        <>
          <div className="flex flex-col xl:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search findings by URL, issue title, or recommendation..."
                className={`${SEO_INPUT} pl-9`}
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['all', 'critical', 'high', 'medium', 'low'] as const).map((sev) => (
                <button
                  key={sev}
                  type="button"
                  onClick={() => setSeverityFilter(sev)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold capitalize cursor-pointer border ${
                    severityFilter === sev
                      ? 'bg-[#F97316] text-slate-950 border-orange-400'
                      : 'bg-[#131720] text-slate-300 border-white/10 hover:border-white/25'
                  }`}
                >
                  {sev}
                </button>
              ))}
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as typeof categoryFilter)}
              className={`${SEO_INPUT} w-auto`}
            >
              <option value="all">All Categories</option>
              <option value="on_page">On-Page SEO</option>
              <option value="technical">Technical Crawl</option>
              <option value="automotive">Automotive Quality</option>
              <option value="links">Internal Links</option>
              <option value="images">Images &amp; Alt Text</option>
              <option value="schema">Structured Data</option>
            </select>
          </div>

          <div className="rounded-2xl bg-[#131720] border border-white/10 divide-y divide-white/10 overflow-hidden">
            {filteredFindings.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                <CheckCircle2 className="w-7 h-7 text-emerald-400 mx-auto mb-2" />
                No audit findings match this filter.
              </div>
            ) : (
              filteredFindings.slice(0, 120).map((f) => (
                <div key={f.id} className="p-4 flex flex-col lg:flex-row lg:items-start justify-between gap-4 hover:bg-white/[0.02]">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase ${SEVERITY_BADGE[f.severity]}`}>
                        {f.severity}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-white/5 text-[10px] font-semibold uppercase text-slate-300">
                        {f.category.replace('_', ' ')}
                      </span>
                      <span className="text-xs font-bold text-white">{f.title}</span>
                    </div>
                    <div className="text-[11px] font-mono text-orange-300 truncate">{f.affectedUrl}</div>
                    <p className="text-xs text-slate-300">{f.description}</p>
                    <div className="text-[11px] text-slate-400">
                      <strong className="text-slate-300">Why it matters:</strong> {f.whyItMatters}
                    </div>
                    <div className="text-[11px] text-emerald-300/90">
                      <strong>Fix:</strong> {f.recommendedFix}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {f.entityId && (f.entityType === 'article' || f.entityType === 'guide' || f.entityType === 'diagnostic') && (
                      <button type="button" onClick={() => onOptimizeFinding(f)} className={SEO_BTN_SECONDARY}>
                        <Sparkles className="w-3.5 h-3.5" />
                        Optimize in AI Assistant
                      </button>
                    )}
                    {f.checkKey === 'thin_content' && (
                      <button
                        type="button"
                        disabled={fixingId === f.id}
                        onClick={async () => {
                          setFixingId(f.id);
                          try {
                            await onApplyNoindexOverride(f);
                          } finally {
                            setFixingId(null);
                          }
                        }}
                        className={SEO_BTN_GHOST}
                      >
                        <Wrench className="w-3.5 h-3.5" />
                        {fixingId === f.id ? 'Applying...' : 'Apply Safe Noindex Override'}
                      </button>
                    )}
                    {f.checkKey === 'redirect_observed' && (
                      <button type="button" onClick={() => onOpenSection('redirects')} className={SEO_BTN_GHOST}>
                        Open Redirects
                      </button>
                    )}
                    {f.category === 'images' && (
                      <button type="button" onClick={() => onOpenSection('image-seo')} className={SEO_BTN_GHOST}>
                        Image SEO
                      </button>
                    )}
                    {f.category === 'schema' && (
                      <button type="button" onClick={() => onOpenSection('schema-manager')} className={SEO_BTN_GHOST}>
                        Schema Manager
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      )}

      {viewMode === 'crawled' && (
        <div className={`${SEO_CARD} overflow-x-auto`}>
          {crawledPages.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              Click <strong>Quick Audit</strong> or <strong>Full Site Crawl</strong> above to crawl live Express routes and parse HTML tags, status codes, headers, canonicals, H1–H3, and JSON-LD blocks.
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-[10px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Path / URL</th>
                  <th className="py-2 pr-3">Title (Chars)</th>
                  <th className="py-2 pr-3">H1 Count</th>
                  <th className="py-2 pr-3">Words</th>
                  <th className="py-2 pr-3">JSON-LD</th>
                  <th className="py-2">Latency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {crawledPages.map((p, idx) => (
                  <tr key={`${p.url}_${idx}`} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 pr-3 font-mono font-bold">
                      <span
                        className={
                          p.statusCode >= 200 && p.statusCode < 300
                            ? 'text-emerald-400'
                            : p.statusCode >= 300 && p.statusCode < 400
                              ? 'text-amber-300'
                              : 'text-red-400'
                        }
                      >
                        {p.statusCode}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-orange-300 max-w-xs truncate">{p.path || p.url}</td>
                    <td className="py-2.5 pr-3 text-slate-200 max-w-sm truncate">
                      {p.title || <span className="text-red-400">(Missing)</span>}{' '}
                      <span className="text-slate-500">({p.title.length})</span>
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums">
                      <span className={p.h1s.length === 1 ? 'text-emerald-300' : 'text-amber-300'}>
                        {p.h1s.length}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums text-slate-300">{p.wordCount}</td>
                    <td className="py-2.5 pr-3 text-slate-300">{p.jsonLdTypes.join(', ') || 'None'}</td>
                    <td className="py-2.5 tabular-nums text-slate-400">{p.latencyMs}ms</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {viewMode === 'history' && (
        <div className={`${SEO_CARD} space-y-4`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <History className="w-4 h-4 text-blue-400" />
              Saved Audit Snapshot Comparison
            </h3>
            {audits.length > 0 && (
              <select
                value={compareAuditId}
                onChange={(e) => setCompareAuditId(e.target.value)}
                className={`${SEO_INPUT} w-auto`}
              >
                {audits.map((a) => (
                  <option key={a.id} value={a.id}>
                    {new Date(a.createdAt).toLocaleString()} ({a.mode} · {a.score}/100)
                  </option>
                ))}
              </select>
            )}
          </div>

          {compareAudit ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'Score Delta', val: score - compareAudit.score, goodPositive: true },
                { label: 'Critical Delta', val: counts.critical - compareAudit.criticalCount, goodPositive: false },
                { label: 'High Delta', val: counts.high - compareAudit.highCount, goodPositive: false },
                { label: 'Medium Delta', val: counts.medium - compareAudit.mediumCount, goodPositive: false },
              ].map((d) => {
                const isBetter = d.goodPositive ? d.val > 0 : d.val < 0;
                const isWorse = d.goodPositive ? d.val < 0 : d.val > 0;
                return (
                  <div key={d.label} className="rounded-xl bg-[#0B0D10] border border-white/10 p-3">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400">{d.label}</div>
                    <div className={`text-xl font-extrabold tabular-nums mt-1 ${isBetter ? 'text-emerald-400' : isWorse ? 'text-red-400' : 'text-slate-300'}`}>
                      {d.val > 0 ? `+${d.val}` : d.val}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-6 text-center text-xs text-slate-400">
              <AlertTriangle className="w-5 h-5 text-amber-400 mx-auto mb-1.5" />
              No saved audit snapshots yet. Click <strong>Save Snapshot</strong> above after running an audit to track score &amp; issue diffs over time.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
