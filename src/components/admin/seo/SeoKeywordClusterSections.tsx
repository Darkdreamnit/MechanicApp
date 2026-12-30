import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  Layers,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  deleteSeoKeyword,
  runAiKeywordClustering,
  runKeywordResearch,
  saveSeoKeyword,
} from '../../../services/seoCommandService';
import type {
  GapCreateArticlePrefill,
  KeywordIntent,
  SeoClusterGroup,
  SeoKeywordRecord,
} from '../../../types/seoSuite';
import {
  downloadCsvFile,
  SEO_BTN_GHOST,
  SEO_BTN_PRIMARY,
  SEO_BTN_SECONDARY,
  SEO_CARD,
  SEO_INPUT,
} from './SeoCharts';

export function SeoKeywordResearchSection({
  savedKeywords,
  adminUid,
  onReloadKeywords,
  onCreateArticleFromKeyword,
}: {
  savedKeywords: SeoKeywordRecord[];
  adminUid: string;
  onReloadKeywords: () => Promise<void>;
  onCreateArticleFromKeyword: (prefill: GapCreateArticlePrefill) => void;
}) {
  const [seed, setSeed] = useState('');
  const [mode, setMode] = useState('all');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<
    Array<{
      keyword: string;
      intent: KeywordIntent;
      clusterTopic: string;
      notes?: string;
      source: 'provider_api' | 'ai_ideation';
      searchVolume?: number | null;
      keywordDifficulty?: number | null;
      cpc?: number | null;
    }>
  >([]);
  const [disclaimer, setDisclaimer] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [libraryFilter, setLibraryFilter] = useState('');
  const [intentFilter, setIntentFilter] = useState<'all' | KeywordIntent>('all');
  const csvRef = useRef<HTMLInputElement | null>(null);

  const handleResearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!seed.trim()) return;
    setLoading(true);
    setError(null);
    setDisclaimer(null);
    try {
      const resp = await runKeywordResearch({ seed: seed.trim(), mode });
      setResults(resp.items || []);
      setDisclaimer(resp.message || resp.disclaimer || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Keyword research failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveToDb = async (item: (typeof results)[number]) => {
    await saveSeoKeyword(
      {
        keyword: item.keyword,
        intent: item.intent,
        source: item.source,
        clusterTopic: item.clusterTopic || 'General Automotive',
        notes: item.notes,
        searchVolume: item.searchVolume ?? null,
        keywordDifficulty: item.keywordDifficulty ?? null,
        cpc: item.cpc ?? null,
        lastSyncedAt: new Date().toISOString(),
      },
      adminUid,
    );
    await onReloadKeywords();
  };

  const handleCsvImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length < 2) throw new Error('CSV must include a header row and at least one keyword row.');
      const headers = lines[0].split(',').map((h) => h.trim().toLowerCase().replace(/["']/g, ''));
      const kwIdx = headers.findIndex((h) => h.includes('keyword') || h.includes('query'));
      const volIdx = headers.findIndex((h) => h.includes('volume') || h.includes('searches'));
      const kdIdx = headers.findIndex((h) => h.includes('difficulty') || h === 'kd');
      const cpcIdx = headers.findIndex((h) => h.includes('cpc'));
      const intentIdx = headers.findIndex((h) => h.includes('intent'));
      const clusterIdx = headers.findIndex((h) => h.includes('cluster') || h.includes('topic'));
      if (kwIdx === -1) throw new Error('CSV must include a "keyword" column.');

      let imported = 0;
      for (const line of lines.slice(1, 101)) {
        const cols = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
        const kw = cols[kwIdx];
        if (!kw) continue;
        const intentRaw = (cols[intentIdx] || 'informational').toLowerCase();
        const intent: KeywordIntent =
          intentRaw === 'commercial' || intentRaw === 'transactional' || intentRaw === 'navigational' || intentRaw === 'question'
            ? intentRaw
            : 'informational';
        const vol = volIdx >= 0 && cols[volIdx] && !Number.isNaN(Number(cols[volIdx])) ? Number(cols[volIdx]) : null;
        const kd = kdIdx >= 0 && cols[kdIdx] && !Number.isNaN(Number(cols[kdIdx])) ? Number(cols[kdIdx]) : null;
        const cpc = cpcIdx >= 0 && cols[cpcIdx] && !Number.isNaN(Number(cols[cpcIdx].replace('$', ''))) ? Number(cols[cpcIdx].replace('$', '')) : null;
        await saveSeoKeyword(
          {
            keyword: kw,
            intent,
            source: 'csv_import',
            clusterTopic: cols[clusterIdx] || 'Imported CSV',
            searchVolume: vol,
            keywordDifficulty: kd,
            cpc,
            lastSyncedAt: new Date().toISOString(),
          },
          adminUid,
        );
        imported += 1;
      }
      await onReloadKeywords();
      setDisclaimer(`Imported ${imported} real CSV keyword records into Keyword Database.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse keyword CSV.');
    } finally {
      if (csvRef.current) csvRef.current.value = '';
    }
  };

  const filteredSaved = useMemo(() => {
    const q = libraryFilter.trim().toLowerCase();
    return savedKeywords.filter((k) => {
      if (intentFilter !== 'all' && k.intent !== intentFilter) return false;
      if (!q) return true;
      return `${k.keyword} ${k.clusterTopic} ${k.source}`.toLowerCase().includes(q);
    });
  }, [intentFilter, libraryFilter, savedKeywords]);

  return (
    <div className="space-y-5">
      <div className={`${SEO_CARD} space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
              <Search className="w-5 h-5 text-blue-400" />
              Keyword Research &amp; Saved Keyword Database
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Discover automotive search intent patterns via AI semantic ideation or import verified search volume/KD metrics from CSV exports.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input ref={csvRef} type="file" accept=".csv,text/csv" className="hidden" onChange={handleCsvImport} />
            <button type="button" onClick={() => csvRef.current?.click()} className={SEO_BTN_SECONDARY}>
              <Upload className="w-3.5 h-3.5" />
              Import CSV (Vol/KD/CPC)
            </button>
            <button
              type="button"
              onClick={() =>
                downloadCsvFile(
                  `wrenchitguide-keywords-${new Date().toISOString().slice(0, 10)}.csv`,
                  ['Keyword', 'Intent', 'Cluster', 'Source', 'Volume', 'KD', 'CPC'],
                  filteredSaved.map((k) => [k.keyword, k.intent, k.clusterTopic, k.source, k.searchVolume ?? '', k.keywordDifficulty ?? '', k.cpc ?? '']),
                )
              }
              className={SEO_BTN_GHOST}
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        <form onSubmit={handleResearch} className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <input
            type="text"
            value={seed}
            onChange={(e) => setSeed(e.target.value)}
            placeholder="Seed keyword (e.g., car battery dies overnight, P0171 lean code, brake squeal)"
            className={`${SEO_INPUT} md:col-span-6`}
          />
          <select value={mode} onChange={(e) => setMode(e.target.value)} className={`${SEO_INPUT} md:col-span-3`}>
            <option value="all">All Intent Types</option>
            <option value="informational">Informational</option>
            <option value="question">Question-Based</option>
            <option value="long_tail">Long-Tail Variations</option>
            <option value="symptom">Problem / Symptom Modifiers</option>
            <option value="commercial">Commercial Investigation</option>
            <option value="transactional">Transactional</option>
          </select>
          <button type="submit" disabled={loading || !seed.trim()} className={`${SEO_BTN_PRIMARY} md:col-span-3`}>
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            Generate Keyword Ideas
          </button>
        </form>

        {error && <div className="rounded-xl bg-red-500/15 border border-red-500/30 p-3 text-xs text-red-200">{error}</div>}
        {disclaimer && <div className="rounded-xl bg-blue-500/10 border border-blue-500/30 p-3 text-xs text-blue-200">{disclaimer}</div>}
      </div>

      {/* Research Results */}
      {results.length > 0 && (
        <div className={`${SEO_CARD} overflow-x-auto space-y-3`}>
          <h3 className="text-sm font-bold text-white">Research Results ({results.length})</h3>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 text-[10px] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="py-2 pr-3">Keyword</th>
                <th className="py-2 pr-3">Intent</th>
                <th className="py-2 pr-3">Topic Cluster</th>
                <th className="py-2 pr-3">Volume</th>
                <th className="py-2 pr-3">KD</th>
                <th className="py-2 pr-3">Source</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {results.map((r, i) => (
                <tr key={`${r.keyword}_${i}`}>
                  <td className="py-2.5 pr-3 font-semibold text-white">{r.keyword}</td>
                  <td className="py-2.5 pr-3 capitalize text-slate-300">{r.intent}</td>
                  <td className="py-2.5 pr-3 text-slate-300">{r.clusterTopic}</td>
                  <td className="py-2.5 pr-3 tabular-nums text-slate-400">{r.searchVolume ?? 'Unverified'}</td>
                  <td className="py-2.5 pr-3 tabular-nums text-slate-400">{r.keywordDifficulty ?? 'Unverified'}</td>
                  <td className="py-2.5 pr-3">
                    <span className="px-2 py-0.5 rounded bg-white/5 text-[10px] text-slate-300">
                      {r.source === 'provider_api' ? 'External API' : 'AI Ideation'}
                    </span>
                  </td>
                  <td className="py-2.5 text-right space-x-1.5 whitespace-nowrap">
                    <button type="button" onClick={() => handleSaveToDb(r)} className={SEO_BTN_GHOST}>
                      <Plus className="w-3.5 h-3.5" />
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onCreateArticleFromKeyword({
                          topic: r.keyword,
                          category: 'General Car Tips',
                          primaryKeyword: r.keyword,
                          secondaryKeywords: [],
                          outline: [`What causes ${r.keyword}?`, 'Step-by-step inspection checklist', 'When to seek professional diagnostics'],
                        })
                      }
                      className={SEO_BTN_SECONDARY}
                    >
                      Create Article
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Persistent Keyword Database */}
      <div className={`${SEO_CARD} space-y-3`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-white">Saved Keyword Database ({savedKeywords.length})</h3>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={libraryFilter}
              onChange={(e) => setLibraryFilter(e.target.value)}
              placeholder="Filter saved keywords..."
              className={`${SEO_INPUT} w-52`}
            />
            <select
              value={intentFilter}
              onChange={(e) => setIntentFilter(e.target.value as typeof intentFilter)}
              className={`${SEO_INPUT} w-auto`}
            >
              <option value="all">All Intents</option>
              <option value="informational">Informational</option>
              <option value="question">Question</option>
              <option value="commercial">Commercial</option>
              <option value="transactional">Transactional</option>
              <option value="navigational">Navigational</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 text-[10px] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="py-2 pr-3">Keyword</th>
                <th className="py-2 pr-3">Intent</th>
                <th className="py-2 pr-3">Cluster</th>
                <th className="py-2 pr-3">Vol / KD / CPC</th>
                <th className="py-2 pr-3">Source</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {filteredSaved.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-400">
                    No saved keywords yet. Save researched ideas or import a CSV above.
                  </td>
                </tr>
              ) : (
                filteredSaved.map((k) => (
                  <tr key={k.id}>
                    <td className="py-2.5 pr-3 font-semibold text-white">{k.keyword}</td>
                    <td className="py-2.5 pr-3 capitalize text-slate-300">{k.intent}</td>
                    <td className="py-2.5 pr-3 text-slate-300">{k.clusterTopic}</td>
                    <td className="py-2.5 pr-3 tabular-nums text-slate-300">
                      {k.searchVolume ?? '—'} / {k.keywordDifficulty ?? '—'} / {k.cpc !== null && k.cpc !== undefined ? `$${k.cpc}` : '—'}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-400">{k.source}</td>
                    <td className="py-2.5 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() =>
                          onCreateArticleFromKeyword({
                            topic: k.keyword,
                            category: 'Maintenance Tips',
                            primaryKeyword: k.keyword,
                            secondaryKeywords: [],
                            outline: [],
                          })
                        }
                        className={SEO_BTN_GHOST}
                      >
                        Create Article
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteSeoKeyword(k.id);
                          await onReloadKeywords();
                        }}
                        className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function SeoKeywordClusteringSection({
  savedKeywords,
  onCreateArticleFromCluster,
}: {
  savedKeywords: SeoKeywordRecord[];
  onCreateArticleFromCluster: (prefill: GapCreateArticlePrefill) => void;
}) {
  const [rawInput, setRawInput] = useState('');
  const [clusters, setClusters] = useState<SeoClusterGroup[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCluster = async (e: React.FormEvent) => {
    e.preventDefault();
    const list = rawInput
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (list.length < 2) {
      setError('Enter at least 2 keywords separated by lines or commas.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const resp = await runAiKeywordClustering(list);
      setClusters(resp.clusters || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Clustering failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className={`${SEO_CARD} space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
              <Layers className="w-5 h-5 text-purple-400" />
              Keyword Clustering &amp; Topic Discovery
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Group keywords into canonical topic clusters, flag potential cannibalization against existing WrenchItGuide pages, and launch new articles directly.
            </p>
          </div>
          {savedKeywords.length > 0 && (
            <button
              type="button"
              onClick={() => setRawInput(savedKeywords.slice(0, 80).map((k) => k.keyword).join('\n'))}
              className={SEO_BTN_SECONDARY}
            >
              Load Saved Keywords ({Math.min(80, savedKeywords.length)})
            </button>
          )}
        </div>

        <form onSubmit={handleCluster} className="space-y-3">
          <textarea
            rows={5}
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            placeholder={'Paste keywords (one per line or comma-separated):\nhow to test car battery\nbattery voltage with engine off\nbattery keeps dying overnight\nclean corroded battery terminals'}
            className={`${SEO_INPUT} py-2.5 font-mono`}
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-400">Up to 150 keywords per clustering batch.</span>
            <button type="submit" disabled={loading} className={SEO_BTN_PRIMARY}>
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              Cluster Keywords with AI
            </button>
          </div>
        </form>

        {error && <div className="rounded-xl bg-red-500/15 border border-red-500/30 p-3 text-xs text-red-200">{error}</div>}
      </div>

      {clusters.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {clusters.map((c, idx) => (
            <div key={`${c.primaryKeyword}_${idx}`} className={`${SEO_CARD} space-y-3 flex flex-col justify-between`}>
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="px-2 py-0.5 rounded bg-purple-500/20 text-purple-200 text-[10px] font-bold uppercase">
                    {c.intent}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-white/5 text-[10px] font-semibold text-slate-300">
                    {c.actionRecommendation.replace(/_/g, ' ')}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-white">{c.suggestedTitle || c.primaryTopic}</h3>
                <div className="text-xs text-orange-300 font-semibold">Primary Keyword: {c.primaryKeyword}</div>
                <div className="text-xs text-slate-300">
                  Secondary: {c.secondaryKeywords.join(', ') || 'None'}
                </div>
                {c.matchedExistingUrl && (
                  <div className="text-[11px] text-blue-300 font-mono">
                    Matched Existing Page: {c.matchedExistingUrl}
                  </div>
                )}
                {c.cannibalizationNote && (
                  <div className="text-[11px] text-amber-200/90 bg-amber-500/10 border border-amber-500/25 rounded-lg p-2">
                    {c.cannibalizationNote}
                  </div>
                )}
                <div className="text-[11px] text-slate-400">
                  <strong className="text-slate-300">Suggested H2 Outline:</strong>
                  <ul className="list-disc pl-4 mt-1 space-y-0.5">
                    {c.suggestedH2s.map((h, i) => <li key={i}>{h}</li>)}
                  </ul>
                </div>
              </div>

              <div className="pt-3 border-t border-white/10 flex justify-end">
                <button
                  type="button"
                  onClick={() =>
                    onCreateArticleFromCluster({
                      topic: c.suggestedTitle || c.primaryTopic,
                      category: 'General Car Tips',
                      primaryKeyword: c.primaryKeyword,
                      secondaryKeywords: c.secondaryKeywords,
                      outline: c.suggestedH2s,
                    })
                  }
                  className={SEO_BTN_PRIMARY}
                >
                  Create Article from Cluster
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
