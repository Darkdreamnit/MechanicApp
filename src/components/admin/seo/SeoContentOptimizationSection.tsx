import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Eye,
  Loader2,
  Save,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { saveSeoOverride } from '../../../services/adminSuiteService';
import { adminUpdateGuideFromAiEditor, fetchGuideById } from '../../../services/firestoreService';
import { adminSaveArticle } from '../../../services/platformService';
import { runAiPageSeoOptimization } from '../../../services/seoCommandService';
import type { Article, RepairGuide } from '../../../types/repair';
import type { AiOptimizeSuggestion, SeoInventoryItem } from '../../../types/seoSuite';
import { SEO_BTN_GHOST, SEO_BTN_PRIMARY, SEO_BTN_SECONDARY, SEO_CARD, SEO_INPUT } from './SeoCharts';

const AI_ACTIONS: Array<{ id: string; label: string }> = [
  { id: 'optimize_this_page', label: 'Optimize This Page' },
  { id: 'improve_seo_title', label: 'Improve SEO Title' },
  { id: 'rewrite_meta_description', label: 'Rewrite Meta Description' },
  { id: 'improve_headings', label: 'Improve Headings' },
  { id: 'find_keyword_opportunities', label: 'Find Keyword Opportunities' },
  { id: 'improve_content_structure', label: 'Improve Content Structure' },
  { id: 'suggest_internal_links', label: 'Suggest Internal Links' },
  { id: 'generate_faqs', label: 'Generate FAQs' },
  { id: 'improve_readability', label: 'Improve Readability' },
  { id: 'find_missing_topics', label: 'Find Missing Topics' },
  { id: 'analyze_search_intent', label: 'Analyze Search Intent' },
];

export function SeoContentOptimizationSection({
  inventory,
  articles,
  guides,
  adminUid,
  adminName,
  initialSelectedKey,
  onEditArticle,
  onEditGuide,
  onSavedData,
}: {
  inventory: SeoInventoryItem[];
  articles: Article[];
  guides: RepairGuide[];
  adminUid: string;
  adminName: string;
  initialSelectedKey?: string | null;
  onEditArticle?: (article: Article) => void;
  onEditGuide: (guide: RepairGuide) => void;
  onSavedData: () => Promise<void>;
}) {
  const optimizableItems = useMemo(
    () => inventory.filter((i) => i.entityType === 'article' || i.entityType === 'guide' || i.entityType === 'diagnostic'),
    [inventory],
  );

  const [selectedKey, setSelectedKey] = useState<string>('');
  const [searchFilter, setSearchFilter] = useState('');
  const [runningAction, setRunningAction] = useState<string | null>(null);
  const [suggestion, setSuggestion] = useState<AiOptimizeSuggestion | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Explicit Review-Before-Apply checkboxes
  const [applySeoTitle, setApplySeoTitle] = useState(true);
  const [applyMetaDesc, setApplyMetaDesc] = useState(true);
  const [applySummary, setApplySummary] = useState(false);
  const [applyKeywords, setApplyKeywords] = useState(true);
  const [applyFaqs, setApplyFaqs] = useState(false);
  const [applyLinks, setApplyLinks] = useState(false);
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    if (initialSelectedKey) {
      setSelectedKey(initialSelectedKey);
    } else if (!selectedKey && optimizableItems.length > 0) {
      setSelectedKey(`${optimizableItems[0].entityType}:${optimizableItems[0].id}`);
    }
  }, [initialSelectedKey, optimizableItems, selectedKey]);

  const filteredSelectOptions = useMemo(() => {
    const q = searchFilter.trim().toLowerCase();
    return optimizableItems.filter((i) => !q || `${i.title} ${i.path} ${i.category}`.toLowerCase().includes(q));
  }, [optimizableItems, searchFilter]);

  const selectedItem = useMemo(
    () => optimizableItems.find((i) => `${i.entityType}:${i.id}` === selectedKey) || optimizableItems[0] || null,
    [optimizableItems, selectedKey],
  );

  const matchedArticle = useMemo(
    () => (selectedItem?.entityType === 'article' ? articles.find((a) => a.id === selectedItem.id) || null : null),
    [articles, selectedItem],
  );

  const matchedGuide = useMemo(
    () => (selectedItem?.entityType === 'guide' ? guides.find((g) => g.id === selectedItem.id) || null : null),
    [guides, selectedItem],
  );

  const verifiedInternalPaths = useMemo(
    () =>
      inventory
        .filter((i) => i.isPublished)
        .slice(0, 60)
        .map((i) => ({ path: i.path, title: i.title })),
    [inventory],
  );

  const runAction = async (actionId: string) => {
    if (!selectedItem) return;
    setRunningAction(actionId);
    setError(null);
    setNotice(null);
    try {
      let bodyText = selectedItem.metaDescription;
      if (matchedArticle) bodyText = matchedArticle.body;
      else if (matchedGuide) {
        bodyText = `${matchedGuide.summary}\n${matchedGuide.steps.map((s) => `${s.title}: ${s.instruction}`).join('\n')}`;
      }

      const resp = await runAiPageSeoOptimization(actionId, {
        title: selectedItem.title,
        path: selectedItem.path,
        entityType: selectedItem.entityType,
        seoTitle: selectedItem.seoTitle,
        metaDescription: selectedItem.metaDescription,
        summary: matchedArticle?.summary || matchedGuide?.summary || selectedItem.metaDescription,
        primaryKeyword: selectedItem.primaryKeyword || '',
        bodyText,
        availableInternalUrls: verifiedInternalPaths,
      });
      setSuggestion(resp.result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI SEO optimization request failed.');
    } finally {
      setRunningAction(null);
    }
  };

  const handleApplyApprovedChanges = async () => {
    if (!selectedItem || !suggestion) return;
    setApplying(true);
    setError(null);
    setNotice(null);

    try {
      if (matchedArticle) {
        let nextBody = matchedArticle.body;
        if (applyLinks && suggestion.suggestedInternalLinks.length > 0) {
          const validLinks = suggestion.suggestedInternalLinks.filter((l) => l.targetUrl.startsWith('/'));
          if (validLinks.length > 0) {
            const linksSection = `\n\n## Related WrenchItGuide Resources\n${validLinks
              .map((l) => `- [${l.anchorText}](${l.targetUrl})`)
              .join('\n')}`;
            nextBody = `${nextBody.trim()}${linksSection}`;
          }
        }

        const existingFaqs = (() => {
          try {
            return JSON.parse(matchedArticle.faqsJson || '[]') as Array<{ question: string; answer: string }>;
          } catch {
            return [];
          }
        })();
        const nextFaqs =
          applyFaqs && suggestion.generatedFaqs.length > 0
            ? [...existingFaqs, ...suggestion.generatedFaqs].slice(0, 10)
            : existingFaqs;

        await adminSaveArticle(
          {
            id: matchedArticle.id,
            title: matchedArticle.title,
            slug: matchedArticle.slug,
            category: matchedArticle.category,
            summary: applySummary && suggestion.proposedSummary ? suggestion.proposedSummary : matchedArticle.summary,
            body: nextBody,
            imageUrl: matchedArticle.imageUrl,
            readingMinutes: matchedArticle.readingMinutes,
            published: matchedArticle.published,
            featured: matchedArticle.featured,
            tags: matchedArticle.tags,
            imageAlt: matchedArticle.imageAlt,
            imageCaption: matchedArticle.imageCaption,
            seoTitle: applySeoTitle ? suggestion.proposedSeoTitle : matchedArticle.seoTitle,
            metaDescription: applyMetaDesc ? suggestion.proposedMetaDescription : matchedArticle.metaDescription,
            primaryKeyword: applyKeywords ? suggestion.primaryKeyword : matchedArticle.primaryKeyword,
            secondaryKeywords: applyKeywords ? suggestion.secondaryKeywords : matchedArticle.secondaryKeywords,
            faqsJson: JSON.stringify(nextFaqs),
            publicationStatus: matchedArticle.publicationStatus,
            scheduledFor: matchedArticle.scheduledFor,
            publishedAt: matchedArticle.publishedAt,
            seoScore: matchedArticle.seoScore,
          },
          adminUid,
          adminName || 'Admin',
        );
        setNotice(`Saved approved SEO updates to article "${matchedArticle.title}".`);
      } else if (matchedGuide) {
        const liveGuide = await fetchGuideById(matchedGuide.id);
        if (!liveGuide) {
          throw new Error('Could not fetch live Firestore document for this repair guide.');
        }

        // Update summary/FAQs on guide safely in place, and save SEO Title / Meta Description override cleanly for the route
        const patch: Record<string, unknown> = {};
        if (applySummary && suggestion.proposedSummary) patch.summary = suggestion.proposedSummary;
        if (applyFaqs && suggestion.generatedFaqs.length > 0) {
          patch.faqs = [...(liveGuide.faqs || []), ...suggestion.generatedFaqs].slice(0, 12);
        }
        if (Object.keys(patch).length > 0) {
          const res = await adminUpdateGuideFromAiEditor(liveGuide.id, patch, {
            expectedUpdatedAt: liveGuide.updatedAt,
          });
          if (res.status === 'conflict') {
            throw new Error('Guide was modified elsewhere. Refresh and retry.');
          }
        }
        if (applySeoTitle || applyMetaDesc) {
          await saveSeoOverride(
            {
              pathKey: selectedItem.path,
              metaTitle: applySeoTitle ? suggestion.proposedSeoTitle.slice(0, 120) : selectedItem.seoTitle.slice(0, 120),
              metaDescription: applyMetaDesc
                ? suggestion.proposedMetaDescription.slice(0, 320)
                : selectedItem.metaDescription.slice(0, 320),
              canonicalUrl: '',
              ogImageUrl: '',
              noindex: false,
            },
            adminUid,
          );
        }
        setNotice(`Saved approved SEO updates for repair guide "${matchedGuide.title}" without overwriting guide steps or photos.`);
      } else {
        await saveSeoOverride(
          {
            pathKey: selectedItem.path,
            metaTitle: applySeoTitle ? suggestion.proposedSeoTitle.slice(0, 120) : selectedItem.seoTitle.slice(0, 120),
            metaDescription: applyMetaDesc
              ? suggestion.proposedMetaDescription.slice(0, 320)
              : selectedItem.metaDescription.slice(0, 320),
            canonicalUrl: '',
            ogImageUrl: '',
            noindex: false,
          },
          adminUid,
        );
        setNotice(`Saved SEO title & meta override for ${selectedItem.path}.`);
      }

      await onSavedData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save SEO changes.');
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Page Picker */}
      <div className={`${SEO_CARD} space-y-4`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#F97316]" />
              AI SEO Optimization Assistant &amp; Content Auditor
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Analyze articles, repair guides, and diagnostic pages for on-page SEO and automotive repair depth. AI suggestions always require your explicit review before saving.
            </p>
          </div>

          {selectedItem && (
            <div className="flex items-center gap-2">
              {matchedArticle && onEditArticle && (
                <button type="button" onClick={() => onEditArticle(matchedArticle)} className={SEO_BTN_GHOST}>
                  <Edit3 className="w-3.5 h-3.5" />
                  Open in Article Creator
                </button>
              )}
              {matchedGuide && (
                <button type="button" onClick={() => onEditGuide(matchedGuide)} className={SEO_BTN_GHOST}>
                  <Edit3 className="w-3.5 h-3.5" />
                  Open in Guide Editor
                </button>
              )}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <input
            type="text"
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            placeholder="Filter pages by title or URL..."
            className={`${SEO_INPUT} md:col-span-4`}
          />
          <select
            value={selectedItem ? `${selectedItem.entityType}:${selectedItem.id}` : ''}
            onChange={(e) => {
              setSelectedKey(e.target.value);
              setSuggestion(null);
            }}
            className={`${SEO_INPUT} md:col-span-8`}
          >
            {filteredSelectOptions.map((item) => (
              <option key={`${item.entityType}:${item.id}`} value={`${item.entityType}:${item.id}`}>
                [{item.entityType.toUpperCase()}] {item.title} ({item.path})
              </option>
            ))}
          </select>
        </div>

        {error && <div className="rounded-xl bg-red-500/15 border border-red-500/30 p-3 text-xs text-red-200">{error}</div>}
        {notice && <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/30 p-3 text-xs text-emerald-200">{notice}</div>}
      </div>

      {selectedItem && (
        <>
          {/* Current Quality + Live SERP Preview */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className={`${SEO_CARD} lg:col-span-6 space-y-3`}>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <Eye className="w-4 h-4 text-blue-400" />
                Live Search Snippet &amp; On-Page Metrics
              </h3>
              <div className="rounded-xl bg-white p-4 text-left shadow-sm">
                <div className="text-[11px] text-[#4d5156] truncate">{selectedItem.fullUrl}</div>
                <div className="text-[#1a0dab] text-base font-medium leading-snug mt-1">
                  {selectedItem.seoTitle || selectedItem.title}
                </div>
                <p className="text-xs text-[#4d5156] leading-relaxed mt-1">
                  {selectedItem.metaDescription || '(No meta description set)'}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="rounded-xl bg-[#0B0D10] border border-white/10 p-2.5">
                  <div className="text-[10px] text-slate-400">Title Length</div>
                  <div className={`font-bold ${selectedItem.seoTitle.length <= 65 && selectedItem.seoTitle.length >= 20 ? 'text-emerald-400' : 'text-amber-300'}`}>
                    {selectedItem.seoTitle.length} chars
                  </div>
                </div>
                <div className="rounded-xl bg-[#0B0D10] border border-white/10 p-2.5">
                  <div className="text-[10px] text-slate-400">Meta Length</div>
                  <div className={`font-bold ${selectedItem.metaDescription.length <= 165 && selectedItem.metaDescription.length >= 70 ? 'text-emerald-400' : 'text-amber-300'}`}>
                    {selectedItem.metaDescription.length} chars
                  </div>
                </div>
                <div className="rounded-xl bg-[#0B0D10] border border-white/10 p-2.5">
                  <div className="text-[10px] text-slate-400">Word Count</div>
                  <div className="font-bold text-white">{selectedItem.wordCount}</div>
                </div>
                <div className="rounded-xl bg-[#0B0D10] border border-white/10 p-2.5">
                  <div className="text-[10px] text-slate-400">Internal Links</div>
                  <div className={`font-bold ${selectedItem.internalLinksOut.length > 0 ? 'text-emerald-400' : 'text-amber-300'}`}>
                    {selectedItem.internalLinksOut.length} out
                  </div>
                </div>
              </div>
            </div>

            <div className={`${SEO_CARD} lg:col-span-6 space-y-3`}>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <Wrench className="w-4 h-4 text-orange-400" />
                Automotive Repair &amp; Content Quality Checklist
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {[
                  { label: 'SEO Title Present', ok: selectedItem.seoTitle.trim().length >= 20 },
                  { label: 'Meta Description Ready', ok: selectedItem.metaDescription.trim().length >= 70 },
                  { label: 'Contextual Internal Links', ok: selectedItem.internalLinksOut.length > 0 },
                  { label: 'Schema.org JSON-LD', ok: selectedItem.hasSchema },
                  { label: 'Images Have Alt Text', ok: selectedItem.imagesMissingAlt === 0 },
                  { label: 'FAQ Schema / Q&A', ok: Boolean(selectedItem.hasFaqs) },
                  ...(selectedItem.entityType === 'guide'
                    ? [
                        { label: '3+ Repair Steps', ok: (selectedItem.stepCount || 0) >= 3 },
                        { label: 'Safety Warnings Included', ok: Boolean(selectedItem.hasSafetyWarning) },
                        { label: 'Torque Specs Provided', ok: Boolean(selectedItem.hasTorqueSpecs) },
                        { label: 'Tools & Parts Listed', ok: Boolean(selectedItem.hasToolsParts) },
                      ]
                    : []),
                ].map((chk) => (
                  <div
                    key={chk.label}
                    className={`rounded-xl px-3 py-2 border flex items-center gap-2 ${
                      chk.ok
                        ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-200'
                        : 'bg-amber-500/10 border-amber-500/25 text-amber-200'
                    }`}
                  >
                    <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${chk.ok ? 'text-emerald-400' : 'text-amber-400'}`} />
                    <span>{chk.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 11 AI Optimization Action Buttons */}
          <div className={`${SEO_CARD} space-y-3`}>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                AI Optimization Actions (Gemini)
              </h3>
              <span className="text-[11px] text-slate-400">
                Suggestions are AI-generated estimates — review &amp; approve below before saving.
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {AI_ACTIONS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  disabled={Boolean(runningAction)}
                  onClick={() => runAction(a.id)}
                  className={a.id === 'optimize_this_page' ? SEO_BTN_PRIMARY : SEO_BTN_SECONDARY}
                >
                  {runningAction === a.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  {a.label}
                </button>
              ))}
            </div>
          </div>

          {/* Side-by-Side Review & Explicit Save */}
          {suggestion && (
            <div className={`${SEO_CARD} border-orange-500/35 space-y-4`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="px-2 py-0.5 rounded-md bg-orange-500/20 text-orange-300 text-[10px] font-bold uppercase">
                    AI Proposal — Pending Admin Approval
                  </span>
                  <h3 className="text-sm font-bold text-white mt-1">{suggestion.summaryAssessment}</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Search Intent: <strong className="text-slate-200 capitalize">{suggestion.searchIntent}</strong> — {suggestion.intentAlignmentNote}
                  </p>
                </div>
                <button type="button" onClick={handleApplyApprovedChanges} disabled={applying} className={SEO_BTN_PRIMARY}>
                  {applying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  Apply Checked Changes
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <label className="rounded-xl bg-[#0B0D10] border border-white/10 p-3.5 space-y-1.5 cursor-pointer">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white inline-flex items-center gap-2">
                      <input type="checkbox" checked={applySeoTitle} onChange={(e) => setApplySeoTitle(e.target.checked)} />
                      Proposed SEO Title
                    </span>
                    <span className="text-[11px] text-slate-400">{suggestion.proposedSeoTitle.length} chars</span>
                  </div>
                  <div className="text-emerald-300 font-medium">{suggestion.proposedSeoTitle}</div>
                  <div className="text-[11px] text-slate-500">Current: {selectedItem.seoTitle}</div>
                </label>

                <label className="rounded-xl bg-[#0B0D10] border border-white/10 p-3.5 space-y-1.5 cursor-pointer">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white inline-flex items-center gap-2">
                      <input type="checkbox" checked={applyMetaDesc} onChange={(e) => setApplyMetaDesc(e.target.checked)} />
                      Proposed Meta Description
                    </span>
                    <span className="text-[11px] text-slate-400">{suggestion.proposedMetaDescription.length} chars</span>
                  </div>
                  <div className="text-emerald-300">{suggestion.proposedMetaDescription}</div>
                  <div className="text-[11px] text-slate-500">Current: {selectedItem.metaDescription}</div>
                </label>

                <label className="rounded-xl bg-[#0B0D10] border border-white/10 p-3.5 space-y-1.5 cursor-pointer">
                  <span className="font-bold text-white inline-flex items-center gap-2">
                    <input type="checkbox" checked={applySummary} onChange={(e) => setApplySummary(e.target.checked)} />
                    Proposed Summary ({selectedItem.entityType === 'guide' ? 'Guide Summary' : 'Article Summary'})
                  </span>
                  <div className="text-slate-200">{suggestion.proposedSummary}</div>
                </label>

                <label className="rounded-xl bg-[#0B0D10] border border-white/10 p-3.5 space-y-1.5 cursor-pointer">
                  <span className="font-bold text-white inline-flex items-center gap-2">
                    <input type="checkbox" checked={applyKeywords} onChange={(e) => setApplyKeywords(e.target.checked)} />
                    Target Keywords
                  </span>
                  <div className="text-orange-300 font-semibold">Primary: {suggestion.primaryKeyword}</div>
                  <div className="text-slate-300">Secondary: {suggestion.secondaryKeywords.join(', ') || 'None'}</div>
                </label>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 text-xs">
                <div className="rounded-xl bg-[#0B0D10] border border-white/10 p-3.5 space-y-1.5">
                  <div className="font-bold text-white">Headings &amp; Structure Fixes</div>
                  <ul className="list-disc pl-4 space-y-1 text-slate-300">
                    {suggestion.recommendedHeadings.map((h, i) => <li key={i}>{h}</li>)}
                    {suggestion.structuralFixes.map((s, i) => <li key={`sf_${i}`} className="text-amber-200">{s}</li>)}
                  </ul>
                </div>

                <div className="rounded-xl bg-[#0B0D10] border border-white/10 p-3.5 space-y-1.5">
                  <div className="font-bold text-white">Missing Topics, Readability &amp; Auto Checks</div>
                  <ul className="list-disc pl-4 space-y-1 text-slate-300">
                    {suggestion.missingTopicsAndSubtopics.map((t, i) => <li key={i}>{t}</li>)}
                    {suggestion.readabilityImprovements.map((r, i) => <li key={`rd_${i}`} className="text-blue-200">{r}</li>)}
                    {suggestion.automotiveSpecificChecks.map((a, i) => <li key={`au_${i}`} className="text-orange-200">{a}</li>)}
                  </ul>
                </div>

                <div className="rounded-xl bg-[#0B0D10] border border-white/10 p-3.5 space-y-2">
                  <label className="font-bold text-white inline-flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={applyFaqs} onChange={(e) => setApplyFaqs(e.target.checked)} />
                    Generated FAQs ({suggestion.generatedFaqs.length})
                  </label>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto">
                    {suggestion.generatedFaqs.map((f, i) => (
                      <div key={i} className="text-[11px] border-b border-white/5 pb-1">
                        <div className="font-semibold text-white">{f.question}</div>
                        <div className="text-slate-400">{f.answer}</div>
                      </div>
                    ))}
                  </div>

                  {matchedArticle && (
                    <label className="font-bold text-white inline-flex items-center gap-2 cursor-pointer pt-2 border-t border-white/10">
                      <input type="checkbox" checked={applyLinks} onChange={(e) => setApplyLinks(e.target.checked)} />
                      Append Verified Internal Links ({suggestion.suggestedInternalLinks.length})
                    </label>
                  )}
                  <div className="space-y-1">
                    {suggestion.suggestedInternalLinks.map((l, i) => (
                      <div key={i} className="text-[11px] text-slate-300">
                        <span className="font-mono text-orange-300">{l.targetUrl}</span> — &quot;{l.anchorText}&quot;
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
