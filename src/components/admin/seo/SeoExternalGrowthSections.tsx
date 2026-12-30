import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Globe,
  Image as ImageIcon,
  Loader2,
  Plus,
  Save,
  Shield,
  Sparkles,
  Upload,
} from 'lucide-react';
import { adminSaveArticle } from '../../../services/platformService';
import {
  runAiImageAltGenerator,
  runCompetitorAnalysis,
  updateGuidePrimaryPhotoCaption,
} from '../../../services/seoCommandService';
import type { Article, RepairGuide } from '../../../types/repair';
import type {
  BacklinkCsvRow,
  GapCreateArticlePrefill,
} from '../../../types/seoSuite';
import {
  downloadCsvFile,
  SEO_BTN_GHOST,
  SEO_BTN_PRIMARY,
  SEO_BTN_SECONDARY,
  SEO_CARD,
  SEO_INPUT,
} from './SeoCharts';

export function SeoBacklinkMonitorSection() {
  const [rows, setRows] = useState<BacklinkCsvRow[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const csvRef = useRef<HTMLInputElement | null>(null);

  const stats = useMemo(() => {
    const domains = new Set(rows.map((r) => r.sourceDomain.toLowerCase()));
    const follow = rows.filter((r) => r.relType === 'follow').length;
    const nofollow = rows.filter((r) => r.relType === 'nofollow').length;
    const toxicFlagged = rows.filter((r) => /(casino|viagra|loan|betting|porn|crypto-airdrop)/i.test(`${r.sourceDomain} ${r.anchorText}`));
    return { total: rows.length, domains: domains.size, follow, nofollow, toxicFlagged };
  }, [rows]);

  const handleCsvImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length < 2) throw new Error('CSV needs header and data rows.');
      const headers = lines[0].split(',').map((h) => h.trim().toLowerCase().replace(/["']/g, ''));
      const srcIdx = headers.findIndex((h) => h.includes('source') && h.includes('url'));
      const domIdx = headers.findIndex((h) => h.includes('domain'));
      const tgtIdx = headers.findIndex((h) => h.includes('target'));
      const ancIdx = headers.findIndex((h) => h.includes('anchor'));
      const relIdx = headers.findIndex((h) => h.includes('rel') || h.includes('follow'));
      const drIdx = headers.findIndex((h) => h.includes('authority') || h === 'dr' || h === 'da');

      const parsed: BacklinkCsvRow[] = [];
      for (const line of lines.slice(1, 301)) {
        const cols = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
        const sourceUrl = srcIdx >= 0 ? cols[srcIdx] : cols[0] || '';
        const sourceDomain = domIdx >= 0 ? cols[domIdx] : sourceUrl.replace(/^https?:\/\//i, '').split('/')[0] || 'unknown';
        if (!sourceUrl && !sourceDomain) continue;
        const relRaw = (relIdx >= 0 ? cols[relIdx] : 'follow').toLowerCase();
        parsed.push({
          sourceDomain,
          sourceUrl: sourceUrl || `https://${sourceDomain}`,
          targetUrl: tgtIdx >= 0 ? cols[tgtIdx] : '/',
          anchorText: ancIdx >= 0 ? cols[ancIdx] : '(image/empty)',
          relType: relRaw.includes('nofollow') ? 'nofollow' : 'follow',
          authorityScore: drIdx >= 0 && cols[drIdx] && !Number.isNaN(Number(cols[drIdx])) ? Number(cols[drIdx]) : null,
          status: 'active',
        });
      }
      setRows(parsed);
      setMsg(`Loaded ${parsed.length} real backlink rows from CSV.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Backlink CSV parsing failed.');
    } finally {
      if (csvRef.current) csvRef.current.value = '';
    }
  };

  return (
    <div className="space-y-5">
      <div className={`${SEO_CARD} space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
              <Shield className="w-5 h-5 text-blue-400" />
              Backlink Monitor
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Inspect referring domains, anchor text distribution, dofollow/nofollow ratios, and suspicious spam anchors from Google Search Console or Ahrefs/Semrush CSV exports.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input ref={csvRef} type="file" accept=".csv,text/csv" className="hidden" onChange={handleCsvImport} />
            <button type="button" onClick={() => csvRef.current?.click()} className={SEO_BTN_PRIMARY}>
              <Upload className="w-3.5 h-3.5" />
              Import Backlink CSV
            </button>
            {rows.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  downloadCsvFile(
                    `wrenchitguide-backlinks-${new Date().toISOString().slice(0, 10)}.csv`,
                    ['Source Domain', 'Source URL', 'Target URL', 'Anchor Text', 'Rel', 'Authority Score'],
                    rows.map((r) => [r.sourceDomain, r.sourceUrl, r.targetUrl, r.anchorText, r.relType, r.authorityScore ?? '']),
                  )
                }
                className={SEO_BTN_GHOST}
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
            )}
          </div>
        </div>

        {error && <div className="rounded-xl bg-red-500/15 border border-red-500/30 p-3 text-xs text-red-200">{error}</div>}
        {msg && <div className="rounded-xl bg-blue-500/10 border border-blue-500/30 p-3 text-xs text-blue-200">{msg}</div>}
      </div>

      {rows.length > 0 && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              { label: 'Total Backlinks', val: stats.total },
              { label: 'Referring Domains', val: stats.domains },
              { label: 'Follow Links', val: stats.follow },
              { label: 'Nofollow Links', val: stats.nofollow },
              { label: 'Suspicious Flags', val: stats.toxicFlagged.length },
            ].map((s) => (
              <div key={s.label} className={SEO_CARD}>
                <div className="text-[10px] uppercase text-slate-400">{s.label}</div>
                <div className="text-2xl font-extrabold text-white tabular-nums mt-1">{s.val}</div>
              </div>
            ))}
          </div>

          <div className={`${SEO_CARD} overflow-x-auto`}>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-[10px] uppercase text-slate-400">
                <tr>
                  <th className="py-2 pr-3">Source Domain</th>
                  <th className="py-2 pr-3">Target Page</th>
                  <th className="py-2 pr-3">Anchor Text</th>
                  <th className="py-2 pr-3">Rel</th>
                  <th className="py-2">Authority</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {rows.slice(0, 120).map((r, i) => (
                  <tr key={i}>
                    <td className="py-2 pr-3 font-semibold text-white">{r.sourceDomain}</td>
                    <td className="py-2 pr-3 font-mono text-orange-300 max-w-xs truncate">{r.targetUrl}</td>
                    <td className="py-2 pr-3 text-slate-300">{r.anchorText}</td>
                    <td className="py-2 pr-3 uppercase text-slate-400">{r.relType}</td>
                    <td className="py-2 tabular-nums text-slate-300">{r.authorityScore ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

export function SeoCompetitorAnalysisSection({
  onCreateGapArticle,
}: {
  onCreateGapArticle: (prefill: GapCreateArticlePrefill) => void;
}) {
  const [domainUrl, setDomainUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<Awaited<ReturnType<typeof runCompetitorAnalysis>> | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!domainUrl.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await runCompetitorAnalysis(domainUrl.trim());
      setReport(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Competitor inspection failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className={`${SEO_CARD} space-y-4`}>
        <div>
          <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
            <Globe className="w-5 h-5 text-orange-400" />
            Competitor Domain &amp; Topic Gap Analyzer
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Fetches a competitor&apos;s public homepage, `robots.txt`, and `sitemap.xml` sample to compare real heading/title coverage against WrenchItGuide.
          </p>
        </div>

        <form onSubmit={handleAnalyze} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={domainUrl}
            onChange={(e) => setDomainUrl(e.target.value)}
            placeholder="https://competitor-auto-site.com"
            className={`${SEO_INPUT} flex-1`}
          />
          <button type="submit" disabled={loading || !domainUrl.trim()} className={SEO_BTN_PRIMARY}>
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            Inspect Competitor
          </button>
        </form>

        {error && <div className="rounded-xl bg-red-500/15 border border-red-500/30 p-3 text-xs text-red-200">{error}</div>}
      </div>

      {report && (
        <div className="space-y-4">
          <div className={`${SEO_CARD} space-y-2`}>
            <div className="text-xs font-bold text-white">
              {report.competitorOrigin} · HTTP {report.homepageStatus} · {report.sitemapUrlsDetected} Sitemap URLs detected
            </div>
            <div className="text-xs text-slate-300">{report.aiComparison.observedPositioning}</div>
            <div className="text-[11px] text-amber-300/90">{report.disclaimer}</div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className={`${SEO_CARD} space-y-3`}>
              <h3 className="text-sm font-bold text-white">Sampled Competitor Pages ({report.sampledPages.length})</h3>
              {report.sampledPages.map((p, i) => (
                <div key={i} className="rounded-xl bg-[#0B0D10] border border-white/10 p-3 text-xs space-y-1">
                  <div className="font-bold text-white">{p.title || '(No title)'}</div>
                  <div className="font-mono text-[11px] text-blue-300 truncate">{p.url}</div>
                  <div className="text-[11px] text-slate-400">H1: {p.h1 || 'None'} · {p.wordCount} words</div>
                </div>
              ))}
            </div>

            <div className={`${SEO_CARD} space-y-3`}>
              <h3 className="text-sm font-bold text-white">Topic Gaps for WrenchItGuide</h3>
              {report.aiComparison.topicGapsForWrenchItGuide.map((gap, i) => (
                <div key={i} className="rounded-xl bg-[#0B0D10] border border-white/10 p-3 text-xs space-y-2">
                  <div className="font-bold text-white">{gap.suggestedArticleTitle || gap.topic}</div>
                  <div className="text-slate-300">{gap.whyItMatters}</div>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-orange-300">{gap.suggestedCategory}</span>
                    <button
                      type="button"
                      onClick={() =>
                        onCreateGapArticle({
                          topic: gap.suggestedArticleTitle || gap.topic,
                          category: gap.suggestedCategory || 'General Car Tips',
                          primaryKeyword: gap.topic,
                          secondaryKeywords: [],
                          outline: [],
                        })
                      }
                      className={SEO_BTN_SECONDARY}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Create Article
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function SeoImageManagerSection({
  articles,
  guides,
  adminUid,
  adminName,
  onSavedData,
}: {
  articles: Article[];
  guides: RepairGuide[];
  adminUid: string;
  adminName: string;
  onSavedData: () => Promise<void>;
}) {
  const imageItems = useMemo(() => {
    const out: Array<{
      key: string;
      entityType: 'article' | 'guide';
      entityId: string;
      title: string;
      imageUrl: string;
      currentAlt: string;
      isLegacy: boolean;
      article?: Article;
      guide?: RepairGuide;
    }> = [];

    for (const a of articles) {
      if (!a.imageUrl) continue;
      out.push({
        key: `article:${a.id}`,
        entityType: 'article',
        entityId: a.id,
        title: a.title,
        imageUrl: a.imageUrl,
        currentAlt: a.imageAlt || '',
        isLegacy: a.imageUrl.startsWith('/uploads/'),
        article: a,
      });
    }
    for (const g of guides) {
      const p0 = g.photos?.[0];
      if (!p0?.url) continue;
      out.push({
        key: `guide:${g.id}`,
        entityType: 'guide',
        entityId: g.id,
        title: g.title,
        imageUrl: p0.url,
        currentAlt: p0.caption || '',
        isLegacy: p0.url.startsWith('/uploads/'),
        guide: g,
      });
    }
    return out;
  }, [articles, guides]);

  const missingAltItems = useMemo(() => imageItems.filter((i) => !i.currentAlt.trim()), [imageItems]);
  const [filter, setFilter] = useState<'missing' | 'all' | 'legacy'>('missing');
  const [draftAlts, setDraftAlts] = useState<Record<string, string>>({});
  const [generating, setGenerating] = useState(false);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const visibleItems = useMemo(() => {
    if (filter === 'missing') return missingAltItems;
    if (filter === 'legacy') return imageItems.filter((i) => i.isLegacy);
    return imageItems;
  }, [filter, imageItems, missingAltItems]);

  const handleGenerateBatch = async () => {
    const batch = visibleItems.slice(0, 15);
    if (batch.length === 0) return;
    setGenerating(true);
    setError(null);
    try {
      const res = await runAiImageAltGenerator(
        batch.map((b) => ({
          itemId: b.key,
          contextTitle: b.title,
          currentAlt: b.currentAlt,
          filename: b.imageUrl.split('/').pop() || 'photo.jpg',
        })),
      );
      const next: Record<string, string> = { ...draftAlts };
      for (const s of res.suggestions || []) {
        next[s.itemId] = s.recommendedAltText;
      }
      setDraftAlts(next);
      setMsg(`Generated descriptive alt text drafts for ${res.suggestions.length} images. Review and save each item below.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI alt text generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveItem = async (item: (typeof imageItems)[number]) => {
    const altValue = (draftAlts[item.key] ?? item.currentAlt).trim();
    if (!altValue) return;
    setSavingKey(item.key);
    setError(null);
    try {
      if (item.entityType === 'article' && item.article) {
        const a = item.article;
        await adminSaveArticle(
          {
            id: a.id,
            title: a.title,
            slug: a.slug,
            category: a.category,
            summary: a.summary,
            body: a.body,
            imageUrl: a.imageUrl,
            readingMinutes: a.readingMinutes,
            published: a.published,
            featured: a.featured,
            tags: a.tags,
            imageAlt: altValue,
            imageCaption: a.imageCaption,
            seoTitle: a.seoTitle,
            metaDescription: a.metaDescription,
            primaryKeyword: a.primaryKeyword,
            secondaryKeywords: a.secondaryKeywords,
            faqsJson: a.faqsJson,
            publicationStatus: a.publicationStatus,
            scheduledFor: a.scheduledFor,
            publishedAt: a.publishedAt,
            seoScore: a.seoScore,
          },
          adminUid,
          adminName || 'Admin',
        );
      } else if (item.entityType === 'guide') {
        await updateGuidePrimaryPhotoCaption(item.entityId, altValue);
      }
      await onSavedData();
      setMsg(`Saved alt text for "${item.title}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save image alt text.');
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className={`${SEO_CARD} space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
              <ImageIcon className="w-5 h-5 text-purple-400" />
              Image SEO Manager
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Audit missing alt text ({missingAltItems.length} of {imageItems.length} images), flag legacy `/uploads/` paths, and generate clean accessibility-friendly alt descriptions.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={handleGenerateBatch} disabled={generating || visibleItems.length === 0} className={SEO_BTN_PRIMARY}>
              {generating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              Generate AI Alt Text Batch
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            ['missing', `Missing Alt (${missingAltItems.length})`],
            ['legacy', `Legacy Paths (${imageItems.filter((i) => i.isLegacy).length})`],
            ['all', `All Images (${imageItems.length})`],
          ].map(([id, lbl]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id as typeof filter)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                filter === id ? 'bg-[#F97316] text-slate-950' : 'bg-[#0B0D10] text-slate-300 border border-white/10'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        {error && <div className="rounded-xl bg-red-500/15 border border-red-500/30 p-3 text-xs text-red-200">{error}</div>}
        {msg && <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/30 p-3 text-xs text-emerald-200">{msg}</div>}
      </div>

      <div className="space-y-3">
        {visibleItems.length === 0 ? (
          <div className={`${SEO_CARD} text-center py-8 text-xs text-emerald-300`}>
            <CheckCircle2 className="w-6 h-6 mx-auto mb-1.5" />
            All images in this filter look great!
          </div>
        ) : (
          visibleItems.slice(0, 60).map((item) => (
            <div key={item.key} className={`${SEO_CARD} flex flex-col md:flex-row md:items-center justify-between gap-4`}>
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-center gap-2 text-xs">
                  <span className="px-2 py-0.5 rounded bg-white/5 uppercase text-[10px] font-bold text-slate-300">
                    {item.entityType}
                  </span>
                  <span className="font-bold text-white truncate">{item.title}</span>
                  {item.isLegacy && (
                    <span className="inline-flex items-center gap-1 text-amber-300 text-[11px]">
                      <AlertTriangle className="w-3 h-3" /> Legacy /uploads/ URL
                    </span>
                  )}
                </div>
                <div className="font-mono text-[11px] text-slate-400 truncate">{item.imageUrl}</div>
                <input
                  type="text"
                  value={draftAlts[item.key] ?? item.currentAlt}
                  onChange={(e) => setDraftAlts((prev) => ({ ...prev, [item.key]: e.target.value }))}
                  placeholder="Enter concise descriptive alt text..."
                  className={SEO_INPUT}
                />
              </div>

              <button
                type="button"
                disabled={savingKey === item.key}
                onClick={() => handleSaveItem(item)}
                className={SEO_BTN_SECONDARY}
              >
                {savingKey === item.key ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                Save Alt
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
