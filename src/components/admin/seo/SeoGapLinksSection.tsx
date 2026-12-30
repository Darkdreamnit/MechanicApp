import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ExternalLink,
  Lightbulb,
  Link2,
  Loader2,
  Plus,
  Search,
  Sparkles,
} from 'lucide-react';
import { adminSaveArticle } from '../../../services/platformService';
import {
  buildInternalLinkGraph,
  runAiContentGapAnalysis,
  runAiPageSeoOptimization,
} from '../../../services/seoCommandService';
import type { Article } from '../../../types/repair';
import type {
  ContentGapOpportunity,
  GapCreateArticlePrefill,
  SeoInventoryItem,
} from '../../../types/seoSuite';
import { SEO_BTN_GHOST, SEO_BTN_PRIMARY, SEO_BTN_SECONDARY, SEO_CARD, SEO_INPUT } from './SeoCharts';

export function SeoContentGapSection({
  onCreateGapArticle,
}: {
  onCreateGapArticle: (prefill: GapCreateArticlePrefill) => void;
}) {
  const [focusTopic, setFocusTopic] = useState('');
  const [loading, setLoading] = useState(false);
  const [gaps, setGaps] = useState<ContentGapOpportunity[]>([]);
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [error, setError] = useState<string | null>(null);

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const resp = await runAiContentGapAnalysis(focusTopic.trim());
      setGaps(resp.gaps || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Content gap analysis failed.');
    } finally {
      setLoading(false);
    }
  };

  const filteredGaps = useMemo(
    () => gaps.filter((g) => typeFilter === 'all' || g.gapType === typeFilter),
    [gaps, typeFilter],
  );

  return (
    <div className="space-y-5">
      <div className={`${SEO_CARD} space-y-4`}>
        <div>
          <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
            <Lightbulb className="w-5 h-5 text-amber-400" />
            Content Gap Analysis &amp; Automotive Coverage Planner
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Inspect WrenchItGuide&apos;s published catalog against common car-owner diagnostic questions, incomplete clusters, unanswered FAQs, and cannibalization risks.
          </p>
        </div>

        <form onSubmit={handleAnalyze} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={focusTopic}
            onChange={(e) => setFocusTopic(e.target.value)}
            placeholder="Optional focus area (e.g., winter battery care, EV cooling systems, brake noise, OBD-II fuel trims)"
            className={`${SEO_INPUT} flex-1`}
          />
          <button type="submit" disabled={loading} className={SEO_BTN_PRIMARY}>
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            Run Content Gap Analysis
          </button>
        </form>

        {gaps.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-2 border-t border-white/10">
            {[
              ['all', `All (${gaps.length})`],
              ['uncovered_topic', 'Uncovered Topics'],
              ['missing_subtopic', 'Missing Subtopics'],
              ['incomplete_cluster', 'Incomplete Clusters'],
              ['unanswered_faq', 'Unanswered FAQs'],
              ['cannibalization_risk', 'Cannibalization Risks'],
              ['expansion_candidate', 'Expansion Candidates'],
              ['internal_linking_gap', 'Internal Linking Gaps'],
            ].map(([id, lbl]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTypeFilter(id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                  typeFilter === id ? 'bg-[#F97316] text-slate-950' : 'bg-[#0B0D10] text-slate-300 border border-white/10'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        )}

        {error && <div className="rounded-xl bg-red-500/15 border border-red-500/30 p-3 text-xs text-red-200">{error}</div>}
      </div>

      {filteredGaps.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredGaps.map((g, idx) => (
            <div key={`${g.topic}_${idx}`} className={`${SEO_CARD} space-y-3 flex flex-col justify-between`}>
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2 py-0.5 rounded bg-white/5 text-[10px] font-bold uppercase text-blue-300">
                    {g.gapType.replace(/_/g, ' ')}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                      g.priority === 'high'
                        ? 'bg-red-500/20 text-red-300'
                        : g.priority === 'medium'
                          ? 'bg-amber-500/20 text-amber-200'
                          : 'bg-slate-700 text-slate-300'
                    }`}
                  >
                    {g.priority} priority
                  </span>
                </div>
                <h3 className="text-sm font-bold text-white">{g.suggestedArticleTitle || g.topic}</h3>
                <p className="text-xs text-slate-300">{g.reason}</p>
                <div className="text-[11px] text-orange-300">
                  Category: {g.suggestedCategory} · Primary Keyword: <strong>{g.primaryKeyword}</strong>
                </div>
                {g.existingRelatedUrl && (
                  <div className="text-[11px] font-mono text-slate-400">Related page: {g.existingRelatedUrl}</div>
                )}
                {g.suggestedOutline.length > 0 && (
                  <ul className="list-disc pl-4 text-[11px] text-slate-300 space-y-0.5">
                    {g.suggestedOutline.map((o, i) => <li key={i}>{o}</li>)}
                  </ul>
                )}
              </div>

              <div className="pt-3 border-t border-white/10 flex justify-end">
                <button
                  type="button"
                  onClick={() =>
                    onCreateGapArticle({
                      topic: g.suggestedArticleTitle || g.topic,
                      category: g.suggestedCategory || 'General Car Tips',
                      primaryKeyword: g.primaryKeyword,
                      secondaryKeywords: g.secondaryKeywords || [],
                      outline: g.suggestedOutline || [],
                    })
                  }
                  className={SEO_BTN_PRIMARY}
                >
                  <Plus className="w-3.5 h-3.5" />
                  Create Article
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function SeoInternalLinkManagerSection({
  inventory,
  articles,
  adminUid,
  adminName,
  onSavedData,
  onOpenUrl,
}: {
  inventory: SeoInventoryItem[];
  articles: Article[];
  adminUid: string;
  adminName: string;
  onSavedData: () => Promise<void>;
  onOpenUrl: (path: string) => void;
}) {
  const graph = useMemo(() => buildInternalLinkGraph(inventory), [inventory]);
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'orphans' | 'low-inlinks' | 'broken' | 'weak-anchors'>('all');
  const [suggestingPath, setSuggestingPath] = useState<string | null>(null);
  const [aiLinks, setAiLinks] = useState<{
    sourceArticle: Article;
    links: Array<{ targetUrl: string; anchorText: string; placementHint: string }>;
  } | null>(null);
  const [inserting, setInserting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const verifiedUrlSet = useMemo(() => new Set(inventory.filter((i) => i.isPublished).map((i) => i.path)), [inventory]);

  const filteredNodes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return graph.nodes.filter((n) => {
      if (filterMode === 'orphans' && !(n.path !== '/' && n.incoming.length === 0 && (n.entityType === 'article' || n.entityType === 'guide'))) {
        return false;
      }
      if (filterMode === 'low-inlinks' && !(n.path !== '/' && n.incoming.length <= 2)) return false;
      if (filterMode === 'broken' && !n.outgoing.some((o) => o.broken)) return false;
      if (filterMode === 'weak-anchors' && !n.outgoing.some((o) => o.weakAnchor)) return false;
      if (!q) return true;
      return `${n.title} ${n.path}`.toLowerCase().includes(q);
    });
  }, [filterMode, graph.nodes, search]);

  const handleSuggestLinksForNode = async (path: string) => {
    const slug = path.replace(/^\/tips\//, '');
    const article = articles.find((a) => (a.slug || a.id) === slug || `/tips/${encodeURIComponent(a.slug || a.id)}` === path);
    if (!article) {
      setError('AI contextual link insertion is available for Learning Center articles.');
      return;
    }
    setSuggestingPath(path);
    setError(null);
    setNotice(null);
    try {
      const resp = await runAiPageSeoOptimization('suggest_internal_links', {
        title: article.title,
        path,
        entityType: 'article',
        bodyText: article.body,
        availableInternalUrls: inventory
          .filter((i) => i.isPublished && i.path !== path)
          .slice(0, 60)
          .map((i) => ({ path: i.path, title: i.title })),
      });
      const verified = (resp.result.suggestedInternalLinks || []).filter((l) => verifiedUrlSet.has(l.targetUrl));
      setAiLinks({ sourceArticle: article, links: verified });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate internal link suggestions.');
    } finally {
      setSuggestingPath(null);
    }
  };

  const handleInsertLinks = async (linksToInsert: Array<{ targetUrl: string; anchorText: string }>) => {
    if (!aiLinks || linksToInsert.length === 0) return;
    setInserting(true);
    setError(null);
    try {
      const art = aiLinks.sourceArticle;
      const appendix = `\n\n## Helpful Next Guides\n${linksToInsert
        .map((l) => `- [${l.anchorText}](${l.targetUrl})`)
        .join('\n')}`;
      await adminSaveArticle(
        {
          id: art.id,
          title: art.title,
          slug: art.slug,
          category: art.category,
          summary: art.summary,
          body: `${art.body.trim()}${appendix}`,
          imageUrl: art.imageUrl,
          readingMinutes: art.readingMinutes,
          published: art.published,
          featured: art.featured,
          tags: art.tags,
          imageAlt: art.imageAlt,
          imageCaption: art.imageCaption,
          seoTitle: art.seoTitle,
          metaDescription: art.metaDescription,
          primaryKeyword: art.primaryKeyword,
          secondaryKeywords: art.secondaryKeywords,
          faqsJson: art.faqsJson,
          publicationStatus: art.publicationStatus,
          scheduledFor: art.scheduledFor,
          publishedAt: art.publishedAt,
          seoScore: art.seoScore,
        },
        adminUid,
        adminName || 'Admin',
      );
      setNotice(`Added ${linksToInsert.length} verified internal link(s) to "${art.title}".`);
      setAiLinks(null);
      await onSavedData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to insert internal links.');
    } finally {
      setInserting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className={`${SEO_CARD} space-y-4`}>
        <div>
          <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
            <Link2 className="w-5 h-5 text-blue-400" />
            Internal Link Manager &amp; Link Graph Analyzer
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Inspect incoming/outgoing internal links, spot orphan or low-inlink pages, catch weak anchors (&quot;click here&quot;), and add verified cross-links between real pages.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { label: 'Total Graph Nodes', val: graph.nodes.length, mode: 'all' as const },
            { label: 'Orphan Pages', val: graph.orphans.length, mode: 'orphans' as const },
            { label: 'Low Inlinks (≤2)', val: graph.lowInlinks.length, mode: 'low-inlinks' as const },
            { label: 'Broken Internal Links', val: graph.brokenLinks.length, mode: 'broken' as const },
            { label: 'Weak Anchors', val: graph.weakAnchors.length, mode: 'weak-anchors' as const },
          ].map((b) => (
            <button
              key={b.mode}
              type="button"
              onClick={() => setFilterMode(b.mode)}
              className={`text-left rounded-xl p-3 border cursor-pointer transition-colors ${
                filterMode === b.mode ? 'bg-orange-500/15 border-orange-500/40' : 'bg-[#0B0D10] border-white/10 hover:border-white/25'
              }`}
            >
              <div className="text-[10px] uppercase text-slate-400">{b.label}</div>
              <div className="text-xl font-extrabold text-white tabular-nums mt-1">{b.val}</div>
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter pages by path or title..."
            className={`${SEO_INPUT} pl-9`}
          />
        </div>

        {error && <div className="rounded-xl bg-red-500/15 border border-red-500/30 p-3 text-xs text-red-200">{error}</div>}
        {notice && <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/30 p-3 text-xs text-emerald-200">{notice}</div>}
      </div>

      {aiLinks && (
        <div className={`${SEO_CARD} border-blue-500/35 space-y-3`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white">
                Verified Internal Link Suggestions for &quot;{aiLinks.sourceArticle.title}&quot;
              </h3>
              <p className="text-[11px] text-slate-400">All target URLs are verified against live published WrenchItGuide pages.</p>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setAiLinks(null)} className={SEO_BTN_GHOST}>
                Dismiss
              </button>
              <button
                type="button"
                disabled={inserting || aiLinks.links.length === 0}
                onClick={() => handleInsertLinks(aiLinks.links)}
                className={SEO_BTN_PRIMARY}
              >
                {inserting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                Insert All Verified Links
              </button>
            </div>
          </div>

          {aiLinks.links.length === 0 ? (
            <p className="text-xs text-slate-400">No new verified links were suggested.</p>
          ) : (
            <div className="space-y-2">
              {aiLinks.links.map((l, idx) => (
                <div key={idx} className="rounded-xl bg-[#0B0D10] border border-white/10 p-3 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-semibold text-white">Anchor: &quot;{l.anchorText}&quot;</div>
                    <div className="font-mono text-orange-300 text-[11px]">{l.targetUrl}</div>
                    <div className="text-[11px] text-slate-400">{l.placementHint}</div>
                  </div>
                  <button
                    type="button"
                    disabled={inserting}
                    onClick={() => handleInsertLinks([l])}
                    className={SEO_BTN_SECONDARY}
                  >
                    Insert Link
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {graph.brokenLinks.length > 0 && filterMode === 'broken' && (
        <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-4 space-y-2 text-xs">
          <div className="font-bold text-red-200 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-red-400" />
            Broken Internal Links Detected
          </div>
          {graph.brokenLinks.map((b, i) => (
            <div key={i} className="text-red-200 font-mono">
              {b.sourcePath} → <span className="underline">{b.href}</span> (&quot;{b.anchor}&quot;)
            </div>
          ))}
        </div>
      )}

      <div className={`${SEO_CARD} overflow-x-auto`}>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-white/10 text-[10px] uppercase tracking-wider text-slate-400">
            <tr>
              <th className="py-2 pr-3">Page</th>
              <th className="py-2 pr-3">Type</th>
              <th className="py-2 pr-3">Incoming</th>
              <th className="py-2 pr-3">Outgoing</th>
              <th className="py-2 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {filteredNodes.slice(0, 100).map((n) => (
              <tr key={n.path} className="hover:bg-white/[0.02]">
                <td className="py-2.5 pr-3">
                  <div className="font-semibold text-white truncate max-w-md">{n.title}</div>
                  <div className="font-mono text-[11px] text-orange-300 truncate max-w-md">{n.path}</div>
                </td>
                <td className="py-2.5 pr-3 uppercase text-slate-400">{n.entityType}</td>
                <td className="py-2.5 pr-3 tabular-nums">
                  <span className={n.incoming.length === 0 && n.path !== '/' ? 'text-amber-300 font-bold' : 'text-emerald-300'}>
                    {n.incoming.length}
                  </span>
                </td>
                <td className="py-2.5 pr-3 tabular-nums text-slate-300">
                  {n.outgoing.length}
                  {n.outgoing.some((o) => o.broken) && <span className="ml-1.5 text-red-400 font-bold">(Broken)</span>}
                </td>
                <td className="py-2.5 text-right space-x-1.5 whitespace-nowrap">
                  {n.entityType === 'article' && (
                    <button
                      type="button"
                      disabled={suggestingPath === n.path}
                      onClick={() => handleSuggestLinksForNode(n.path)}
                      className={SEO_BTN_SECONDARY}
                    >
                      {suggestingPath === n.path ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                      Suggest Links
                    </button>
                  )}
                  <button type="button" onClick={() => onOpenUrl(n.path)} className={SEO_BTN_GHOST}>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
