import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  ExternalLink,
  FileCode,
  History,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  deleteUrlRedirect,
  savePlatformConfig,
  saveUrlRedirect,
} from '../../../services/adminSuiteService';
import {
  deleteSeoSchemaConfig,
  saveActiveRobotsTxt,
  saveSeoSchemaConfig,
  testRedirectSafety,
} from '../../../services/seoCommandService';
import type { PlatformConfig, UrlRedirect } from '../../../types/adminControls';
import type {
  SeoInventoryItem,
  SeoRobotsVersion,
  SeoSchemaConfig,
  SeoSchemaType,
} from '../../../types/seoSuite';
import { SITE_ORIGIN } from '../../../utils/seoRouting';
import {
  downloadCsvFile,
  SEO_BTN_GHOST,
  SEO_BTN_PRIMARY,
  SEO_BTN_SECONDARY,
  SEO_CARD,
  SEO_INPUT,
} from './SeoCharts';

const SCHEMA_TEMPLATES: Record<SeoSchemaType, Record<string, unknown>> = {
  Article: {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: 'Automotive Maintenance Article Title',
    author: { '@type': 'Organization', name: 'WrenchItGuide' },
    publisher: { '@type': 'Organization', name: 'WrenchItGuide', url: SITE_ORIGIN },
  },
  BlogPosting: {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: 'Automotive Blog Post Headline',
    author: { '@type': 'Organization', name: 'WrenchItGuide' },
  },
  HowTo: {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name: 'Step-by-Step Repair Guide Title',
    description: 'Clear step-by-step repair procedure.',
    step: [
      { '@type': 'HowToStep', name: 'Inspect component', text: 'Verify condition safely before disassembly.' },
    ],
  },
  BreadcrumbList: {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_ORIGIN },
    ],
  },
  Organization: {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'WrenchItGuide',
    url: SITE_ORIGIN,
  },
  WebSite: {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'WrenchItGuide',
    url: SITE_ORIGIN,
  },
  WebPage: {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: 'Page Title',
    url: SITE_ORIGIN,
  },
  Person: {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: 'Author Name',
  },
  VideoObject: {
    '@context': 'https://schema.org',
    '@type': 'VideoObject',
    name: 'Repair Walkthrough Video',
    description: 'Step-by-step repair demonstration.',
    thumbnailUrl: `${SITE_ORIGIN}/og-cover.png`,
    uploadDate: new Date().toISOString().slice(0, 10),
  },
  FAQPage: {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: [
      {
        '@type': 'Question',
        name: 'Sample question?',
        acceptedAnswer: { '@type': 'Answer', text: 'Sample clear automotive answer.' },
      },
    ],
  },
};

export function SeoSchemaManagerSection({
  inventory,
  schemaConfigs,
  adminUid,
  onReloadSchemas,
}: {
  inventory: SeoInventoryItem[];
  schemaConfigs: SeoSchemaConfig[];
  adminUid: string;
  onReloadSchemas: () => Promise<void>;
}) {
  const [pathKey, setPathKey] = useState('/tips');
  const [schemaType, setSchemaType] = useState<SeoSchemaType>('Article');
  const [jsonText, setJsonText] = useState(() => JSON.stringify(SCHEMA_TEMPLATES.Article, null, 2));
  const [notes, setNotes] = useState('');
  const [enabled, setEnabled] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const jsonValidation = useMemo(() => {
    try {
      const parsed = JSON.parse(jsonText) as Record<string, unknown>;
      const issues: string[] = [];
      if (!parsed['@context']) issues.push('Missing @context (typically "https://schema.org")');
      if (!parsed['@type']) issues.push('Missing @type');
      return { valid: issues.length === 0, issues };
    } catch (e) {
      return { valid: false, issues: [e instanceof Error ? e.message : 'Invalid JSON syntax'] };
    }
  }, [jsonText]);

  const missingSchemaPages = useMemo(
    () => inventory.filter((i) => i.isPublished && !i.hasSchema),
    [inventory],
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!jsonValidation.valid) {
      setError('Fix JSON-LD validation issues before saving.');
      return;
    }
    setSaving(true);
    setError(null);
    setMsg(null);
    try {
      await saveSeoSchemaConfig(
        { pathKey: pathKey.trim() || '*', schemaType, enabled, jsonLdString: jsonText, notes },
        adminUid,
      );
      await onReloadSchemas();
      setMsg(`Saved custom ${schemaType} JSON-LD config for "${pathKey}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save schema config.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className={`${SEO_CARD} space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
              <Code2 className="w-5 h-5 text-emerald-400" />
              Structured Data &amp; Schema.org Manager
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Inspect route JSON-LD coverage (HowTo strictly on step-by-step repair guides), validate syntax, and deploy custom server-rendered JSON-LD blocks safely.
            </p>
          </div>
          <a
            href={`https://search.google.com/test/rich-results?url=${encodeURIComponent(`${SITE_ORIGIN}${pathKey.startsWith('/') ? pathKey : '/'}`)}`}
            target="_blank"
            rel="noopener noreferrer"
            className={SEO_BTN_SECONDARY}
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Google Rich Results Test
          </a>
        </div>

        <form onSubmit={handleSave} className="space-y-3 bg-[#0B0D10] p-4 rounded-xl border border-white/10">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
            <input
              type="text"
              required
              value={pathKey}
              onChange={(e) => setPathKey(e.target.value)}
              placeholder="/tips/my-article or * for site-wide"
              className={`${SEO_INPUT} md:col-span-5`}
            />
            <select
              value={schemaType}
              onChange={(e) => {
                const next = e.target.value as SeoSchemaType;
                setSchemaType(next);
                setJsonText(JSON.stringify(SCHEMA_TEMPLATES[next], null, 2));
              }}
              className={`${SEO_INPUT} md:col-span-3`}
            >
              {Object.keys(SCHEMA_TEMPLATES).map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Admin notes (optional)"
              className={`${SEO_INPUT} md:col-span-4`}
            />
          </div>

          <textarea
            rows={8}
            value={jsonText}
            onChange={(e) => setJsonText(e.target.value)}
            className={`${SEO_INPUT} py-2.5 font-mono text-[11px]`}
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3 text-xs">
              <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
                <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
                Enabled in SSR HTML output
              </label>
              {jsonValidation.valid ? (
                <span className="inline-flex items-center gap-1 text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Valid JSON-LD
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-red-400">
                  <AlertTriangle className="w-3.5 h-3.5" /> {jsonValidation.issues[0]}
                </span>
              )}
            </div>
            <button type="submit" disabled={saving || !jsonValidation.valid} className={SEO_BTN_PRIMARY}>
              <Save className="w-3.5 h-3.5" />
              Save Schema Override
            </button>
          </div>
        </form>

        {error && <div className="rounded-xl bg-red-500/15 border border-red-500/30 p-3 text-xs text-red-200">{error}</div>}
        {msg && <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/30 p-3 text-xs text-emerald-200">{msg}</div>}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className={`${SEO_CARD} space-y-3`}>
          <h3 className="text-sm font-bold text-white">Active Custom Schema Blocks ({schemaConfigs.length})</h3>
          {schemaConfigs.length === 0 ? (
            <p className="text-xs text-slate-400">
              No custom overrides yet. Built-in route JSON-LD already covers Articles, HowTo Guides, Diagnostic TechArticles, BreadcrumbLists, and FAQPages.
            </p>
          ) : (
            <div className="space-y-2">
              {schemaConfigs.map((sc) => (
                <div key={sc.id} className="rounded-xl bg-[#0B0D10] border border-white/10 p-3 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-bold text-white">
                      {sc.schemaType} · <span className="font-mono text-orange-300">{sc.pathKey}</span>
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {sc.enabled ? 'Enabled' : 'Disabled'} {sc.notes ? `· ${sc.notes}` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteSeoSchemaConfig(sc.id);
                      await onReloadSchemas();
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

        <div className={`${SEO_CARD} space-y-3`}>
          <h3 className="text-sm font-bold text-white">Routes Missing Route-Specific Schema ({missingSchemaPages.length})</h3>
          {missingSchemaPages.length === 0 ? (
            <p className="text-xs text-emerald-300 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" /> Every published inventory page has structured data assigned!
            </p>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {missingSchemaPages.map((p) => (
                <div key={p.path} className="rounded-xl bg-[#0B0D10] border border-white/10 p-2.5 flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono text-orange-300 truncate">{p.path}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setPathKey(p.path);
                      setSchemaType('WebPage');
                      setJsonText(JSON.stringify({ ...SCHEMA_TEMPLATES.WebPage, name: p.title, url: p.fullUrl }, null, 2));
                    }}
                    className={SEO_BTN_GHOST}
                  >
                    Configure
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function SeoSitemapRobotsSection({
  platformConfig,
  robotsActive,
  robotsVersions,
  adminUid,
  onConfigSaved,
  onReloadRobots,
}: {
  platformConfig: PlatformConfig;
  robotsActive: SeoRobotsVersion | null;
  robotsVersions: SeoRobotsVersion[];
  adminUid: string;
  onConfigSaved: (next: PlatformConfig) => void;
  onReloadRobots: () => Promise<void>;
}) {
  const defaultRobots = `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /moderator\nDisallow: /account\nDisallow: /api/\n\nSitemap: ${SITE_ORIGIN}/sitemap.xml`;
  const [robotsText, setRobotsText] = useState(robotsActive?.content || defaultRobots);
  const [versionLabel, setVersionLabel] = useState('');
  const [excludedPaths, setExcludedPaths] = useState(platformConfig.sitemapConfig.excludedPaths.join(', '));
  const [liveSitemapXml, setLiveSitemapXml] = useState<string>('');
  const [loadingSitemap, setLoadingSitemap] = useState(false);
  const [sitemapStats, setSitemapStats] = useState<{ status: number; urlCount: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (robotsActive?.content) setRobotsText(robotsActive.content);
  }, [robotsActive?.content]);

  const robotsWarnings = useMemo(() => {
    const warns: string[] = [];
    if (/^\s*Disallow:\s*\/\s*$/im.test(robotsText)) {
      warns.push('CRITICAL: "Disallow: /" blocks search engines from crawling the entire website!');
    }
    if (!/Sitemap:/i.test(robotsText)) {
      warns.push('Consider including a Sitemap: directive pointing to /sitemap.xml.');
    }
    return warns;
  }, [robotsText]);

  const inspectLiveSitemap = async () => {
    setLoadingSitemap(true);
    try {
      const resp = await fetch('/sitemap.xml');
      const xml = await resp.text();
      setLiveSitemapXml(xml.slice(0, 12000));
      const count = (xml.match(/<loc>/g) || []).length;
      setSitemapStats({ status: resp.status, urlCount: count });
    } catch {
      setSitemapStats({ status: 0, urlCount: 0 });
    } finally {
      setLoadingSitemap(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Sitemap Inspector */}
      <div className={`${SEO_CARD} space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
              <FileCode className="w-5 h-5 text-blue-400" />
              XML Sitemap &amp; Robots.txt Manager
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Live server `/sitemap.xml` &amp; `/sitemap-index.xml` automatically exclude `noindex` overrides, redirected paths, and custom exclusions below.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigator.clipboard?.writeText(`${SITE_ORIGIN}/sitemap.xml`)}
              className={SEO_BTN_GHOST}
            >
              <Copy className="w-3.5 h-3.5" />
              Copy Sitemap URL
            </button>
            <button type="button" onClick={inspectLiveSitemap} disabled={loadingSitemap} className={SEO_BTN_SECONDARY}>
              <RefreshCw className={`w-3.5 h-3.5 ${loadingSitemap ? 'animate-spin' : ''}`} />
              Inspect Live Sitemap
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 bg-[#0B0D10] p-4 rounded-xl border border-white/10">
          <div className="md:col-span-9">
            <label className="block text-[10px] uppercase text-slate-400 mb-1">Excluded Sitemap Paths (comma-separated)</label>
            <input
              type="text"
              value={excludedPaths}
              onChange={(e) => setExcludedPaths(e.target.value)}
              placeholder="/admin, /moderator, /account"
              className={SEO_INPUT}
            />
          </div>
          <div className="md:col-span-3 flex items-end">
            <button
              type="button"
              onClick={async () => {
                const next = await savePlatformConfig(
                  {
                    ...platformConfig,
                    sitemapConfig: {
                      ...platformConfig.sitemapConfig,
                      excludedPaths: excludedPaths.split(',').map((s) => s.trim()).filter(Boolean),
                    },
                  },
                  adminUid,
                );
                onConfigSaved(next);
                setMsg('Updated sitemap exclusion paths.');
              }}
              className={`${SEO_BTN_SECONDARY} w-full`}
            >
              Save Exclusions
            </button>
          </div>
        </div>

        {sitemapStats && (
          <div className="text-xs text-slate-300">
            Live `/sitemap.xml`: HTTP <strong className="text-emerald-400">{sitemapStats.status}</strong> ·{' '}
            <strong className="text-white">{sitemapStats.urlCount}</strong> URLs indexed
          </div>
        )}
        {liveSitemapXml && (
          <pre className="rounded-xl bg-[#0B0D10] border border-white/10 p-3 text-[11px] font-mono text-slate-300 max-h-48 overflow-auto">
            {liveSitemapXml}
          </pre>
        )}
      </div>

      {/* Robots.txt Editor + Version History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className={`${SEO_CARD} lg:col-span-8 space-y-3`}>
          <h3 className="text-sm font-bold text-white">Live `/robots.txt` Editor</h3>
          {robotsWarnings.map((w, i) => (
            <div key={i} className="rounded-xl bg-red-500/15 border border-red-500/35 p-3 text-xs text-red-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
              {w}
            </div>
          ))}
          <textarea
            rows={10}
            value={robotsText}
            onChange={(e) => setRobotsText(e.target.value)}
            className={`${SEO_INPUT} py-2.5 font-mono text-xs`}
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              type="text"
              value={versionLabel}
              onChange={(e) => setVersionLabel(e.target.value)}
              placeholder="Version note (e.g., Allow search crawl, block /account)"
              className={`${SEO_INPUT} sm:w-80`}
            />
            <button
              type="button"
              disabled={saving}
              onClick={async () => {
                setSaving(true);
                try {
                  await saveActiveRobotsTxt(robotsText, versionLabel || 'Robots.txt update', adminUid);
                  setVersionLabel('');
                  await onReloadRobots();
                  setMsg('Published updated /robots.txt and recorded version snapshot.');
                } finally {
                  setSaving(false);
                }
              }}
              className={SEO_BTN_PRIMARY}
            >
              <Save className="w-3.5 h-3.5" />
              Publish Robots.txt
            </button>
          </div>
          {msg && <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/30 p-3 text-xs text-emerald-200">{msg}</div>}
        </div>

        <div className={`${SEO_CARD} lg:col-span-4 space-y-3`}>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <History className="w-4 h-4 text-slate-400" />
            Robots.txt Version History
          </h3>
          {robotsVersions.length === 0 ? (
            <p className="text-xs text-slate-400">No historical snapshots yet.</p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {robotsVersions.map((v) => (
                <div key={v.id} className="rounded-xl bg-[#0B0D10] border border-white/10 p-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold text-white truncate">{v.label}</div>
                    <div className="text-[10px] text-slate-400">{new Date(v.createdAt).toLocaleString()}</div>
                  </div>
                  <button type="button" onClick={() => setRobotsText(v.content)} className={SEO_BTN_GHOST}>
                    Load
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function SeoRedirectManagerSection({
  redirects,
  adminUid,
  onReloadRedirects,
}: {
  redirects: UrlRedirect[];
  adminUid: string;
  onReloadRedirects: () => Promise<void>;
}) {
  const [fromPath, setFromPath] = useState('');
  const [toPath, setToPath] = useState('');
  const [statusCode, setStatusCode] = useState<301 | 302>(301);
  const [note, setNote] = useState('');
  const [search, setSearch] = useState('');
  const [safetyResult, setSafetyResult] = useState<{ ok: boolean; chain: string[]; targetStatus: number; issues: string[] } | null>(null);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const csvRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return redirects.filter((r) => !q || `${r.fromPath} ${r.toPath} ${r.note || ''}`.toLowerCase().includes(q));
  }, [redirects, search]);

  const handleTest = async () => {
    if (!fromPath.trim() || !toPath.trim()) return;
    setTesting(true);
    setError(null);
    try {
      const res = await testRedirectSafety({ fromPath: fromPath.trim(), toPath: toPath.trim(), existingRules: redirects });
      setSafetyResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Redirect safety test failed.');
    } finally {
      setTesting(false);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await saveUrlRedirect({ fromPath: fromPath.trim(), toPath: toPath.trim(), statusCode, enabled: true, note }, adminUid);
      setFromPath('');
      setToPath('');
      setNote('');
      setSafetyResult(null);
      await onReloadRedirects();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save redirect.');
    }
  };

  const handleCsvImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length < 2) throw new Error('CSV needs header and data rows.');
      const headers = lines[0].split(',').map((h) => h.trim().toLowerCase().replace(/["']/g, ''));
      const fromIdx = headers.findIndex((h) => h.includes('from') || h.includes('source'));
      const toIdx = headers.findIndex((h) => h.includes('to') || h.includes('target') || h.includes('dest'));
      const codeIdx = headers.findIndex((h) => h.includes('status') || h.includes('code'));
      if (fromIdx === -1 || toIdx === -1) throw new Error('CSV must include "fromPath" and "toPath" columns.');

      for (const line of lines.slice(1, 101)) {
        const cols = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
        if (!cols[fromIdx] || !cols[toIdx]) continue;
        const code = codeIdx >= 0 && Number(cols[codeIdx]) === 302 ? 302 : 301;
        await saveUrlRedirect({ fromPath: cols[fromIdx], toPath: cols[toIdx], statusCode: code, enabled: true, note: 'CSV import' }, adminUid);
      }
      await onReloadRedirects();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Redirect CSV import failed.');
    } finally {
      if (csvRef.current) csvRef.current.value = '';
    }
  };

  return (
    <div className="space-y-5">
      <div className={`${SEO_CARD} space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
              <ArrowRightLeft className="w-5 h-5 text-blue-400" />
              Redirect Manager (301 / 302 &amp; Loop Safety)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Enforce active server-side HTTP 301/302 redirects, test for redirect chains or 404 targets, and bulk import/export CSV rules.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input ref={csvRef} type="file" accept=".csv,text/csv" className="hidden" onChange={handleCsvImport} />
            <button type="button" onClick={() => csvRef.current?.click()} className={SEO_BTN_SECONDARY}>
              <Upload className="w-3.5 h-3.5" />
              Import CSV
            </button>
            <button
              type="button"
              onClick={() =>
                downloadCsvFile(
                  `wrenchitguide-redirects-${new Date().toISOString().slice(0, 10)}.csv`,
                  ['fromPath', 'toPath', 'statusCode', 'enabled', 'note'],
                  redirects.map((r) => [r.fromPath, r.toPath, r.statusCode, r.enabled ? 'true' : 'false', r.note || '']),
                )
              }
              className={SEO_BTN_GHOST}
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        <form onSubmit={handleAdd} className="grid grid-cols-1 md:grid-cols-12 gap-2.5 bg-[#0B0D10] p-4 rounded-xl border border-white/10">
          <input
            className={`${SEO_INPUT} md:col-span-3`}
            required
            placeholder="/old-path"
            value={fromPath}
            onChange={(e) => setFromPath(e.target.value)}
          />
          <input
            className={`${SEO_INPUT} md:col-span-4`}
            required
            placeholder="/new-destination"
            value={toPath}
            onChange={(e) => setToPath(e.target.value)}
          />
          <select
            className={`${SEO_INPUT} md:col-span-2`}
            value={statusCode}
            onChange={(e) => setStatusCode(Number(e.target.value) === 302 ? 302 : 301)}
          >
            <option value={301}>301 Permanent</option>
            <option value={302}>302 Temporary</option>
          </select>
          <input
            className={`${SEO_INPUT} md:col-span-3`}
            placeholder="Note (optional)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <div className="md:col-span-12 flex flex-wrap justify-end gap-2">
            <button type="button" disabled={testing || !fromPath || !toPath} onClick={handleTest} className={SEO_BTN_SECONDARY}>
              {testing ? 'Testing...' : 'Test Chain & Target'}
            </button>
            <button type="submit" className={SEO_BTN_PRIMARY}>
              <Plus className="w-3.5 h-3.5" />
              Save Redirect
            </button>
          </div>
        </form>

        {safetyResult && (
          <div
            className={`rounded-xl border p-3 text-xs space-y-1 ${
              safetyResult.ok
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                : 'bg-red-500/15 border-red-500/30 text-red-200'
            }`}
          >
            <div className="font-bold">
              {safetyResult.ok ? 'Redirect Safe' : 'Redirect Warning'} · Target HTTP {safetyResult.targetStatus} · Chain: {safetyResult.chain.join(' → ')}
            </div>
            {safetyResult.issues.map((iss, idx) => <div key={idx}>• {iss}</div>)}
          </div>
        )}

        {error && <div className="rounded-xl bg-red-500/15 border border-red-500/30 p-3 text-xs text-red-200">{error}</div>}
      </div>

      <div className={`${SEO_CARD} space-y-3`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-white">Active Redirect Rules ({redirects.length})</h3>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter redirects..."
            className={`${SEO_INPUT} w-60`}
          />
        </div>
        <div className="space-y-2">
          {filtered.map((r) => (
            <div key={r.id} className="flex items-center justify-between gap-3 bg-[#0B0D10] border border-white/10 rounded-xl p-3">
              <div className="min-w-0">
                <div className="text-xs font-mono text-white truncate">
                  <span className="text-amber-300 font-bold">{r.statusCode}</span> {r.fromPath}{' '}
                  <span className="text-slate-500">→</span> {r.toPath}
                </div>
                {r.note && <div className="text-[11px] text-slate-400">{r.note}</div>}
              </div>
              <button
                type="button"
                onClick={async () => {
                  await deleteUrlRedirect(r.id);
                  await onReloadRedirects();
                }}
                className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-300 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
