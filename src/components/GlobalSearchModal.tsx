import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BookOpen,
  Car,
  Clock,
  Cpu,
  GraduationCap,
  HelpCircle,
  Search,
  SlidersHorizontal,
  Wrench,
  X,
} from 'lucide-react';
import { DIAGNOSTIC_TOPICS } from '../data/diagnosticsKnowledge';
import {
  clearRecentSearches,
  getRecentSearches,
  recordRecentSearch,
} from '../lib/engagementStore';
import { trackAnalyticsEvent } from '../services/platformService';
import {
  type Article,
  type HelpQuestion,
  OBD_CODE_DICTIONARY,
  type PartToolItem,
  type RepairGuide,
  type Vehicle,
} from '../types/repair';
import { formatVehicleTitle } from '../utils/vehicleMatching';

type SearchCategory =
  | 'all'
  | 'guides'
  | 'diagnostics'
  | 'codes'
  | 'vehicles'
  | 'tips'
  | 'tools'
  | 'community';

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
  guides: RepairGuide[];
  articles: Article[];
  vehicles: Vehicle[];
  partsTools: PartToolItem[];
  helpQuestions: HelpQuestion[];
  onOpenGuide: (guide: RepairGuide) => void;
  onOpenArticle: (article: Article) => void;
  onOpenVehicle: (vehicleId: string) => void;
  onOpenObdCode: (code: string) => void;
  onOpenDiagnosticTopic: (topicId: string) => void;
  onOpenPartsTools: () => void;
  onOpenQuestion: (questionId: string) => void;
}

const POPULAR_SEARCHES = [
  'P0300',
  'Brake noise',
  'Oil change',
  'Overheating',
  'Dead battery',
  'P0171',
];

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'that',
  'this',
  'from',
  'when',
  'how',
  'why',
  'what',
  'does',
  'are',
  'was',
  'but',
  'not',
  'your',
  'car',
  'vehicle',
  'help',
  'fix',
  'repair',
  'issue',
]);

const CATEGORY_TABS: Array<{ id: SearchCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'guides', label: 'Guides' },
  { id: 'diagnostics', label: 'Symptoms' },
  { id: 'codes', label: 'OBD-II' },
  { id: 'vehicles', label: 'Vehicles' },
  { id: 'tips', label: 'Tips' },
  { id: 'tools', label: 'Parts & Tools' },
  { id: 'community', label: 'Q&A' },
];

const OBD_CODE_RE = /\b([pbcu][0-9a-f]{3,4})\b/i;

function tokenizeQuery(raw: string): string[] {
  return Array.from(
    new Set(
      raw
        .toLowerCase()
        .replace(/[^a-z0-9.\s-]+/g, ' ')
        .split(/\s+/)
        .map((t) => t.trim())
        .filter((t) => t.length >= 2 && !STOP_WORDS.has(t)),
    ),
  );
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function HighlightText({ text, query }: { text: string; query: string }) {
  const tokens = tokenizeQuery(query).slice(0, 5);
  if (!text || tokens.length === 0) return <>{text}</>;
  const pattern = new RegExp(`(${tokens.map(escapeRegExp).join('|')})`, 'gi');
  const parts = text.split(pattern);
  const lowerTokens = new Set(tokens.map((t) => t.toLowerCase()));
  return (
    <>
      {parts.map((part, idx) =>
        lowerTokens.has(part.toLowerCase()) ? (
          <mark
            key={idx}
            className="bg-[#F97316]/25 text-orange-200 rounded px-0.5 font-semibold"
          >
            {part}
          </mark>
        ) : (
          <React.Fragment key={idx}>{part}</React.Fragment>
        ),
      )}
    </>
  );
}

function scoreFields(
  rawQuery: string,
  tokens: string[],
  primaryText: string,
  secondaryText: string,
  exactCodeHint?: string,
): number {
  const q = rawQuery.toLowerCase().trim();
  const primary = primaryText.toLowerCase();
  const secondary = secondaryText.toLowerCase();
  const combined = `${primary} ${secondary}`;
  let score = 0;

  if (exactCodeHint && exactCodeHint.toLowerCase() === q) {
    score += 200;
  }
  const codeMatch = rawQuery.match(OBD_CODE_RE);
  if (codeMatch && combined.includes(codeMatch[1].toLowerCase())) {
    score += 120;
  }

  if (primary === q) score += 160;
  else if (primary.startsWith(q)) score += 95;
  else if (primary.includes(q)) score += 75;
  else if (secondary.includes(q)) score += 35;

  if (tokens.length > 0) {
    let matchedAll = true;
    for (const token of tokens) {
      if (primary.includes(token)) {
        score += 26;
      } else if (secondary.includes(token)) {
        score += 12;
      } else {
        matchedAll = false;
      }
    }
    if (matchedAll && tokens.length > 1) {
      score += 32;
    }
  }

  return score;
}

export function GlobalSearchModal({
  open,
  onClose,
  guides,
  articles,
  vehicles,
  partsTools,
  helpQuestions,
  onOpenGuide,
  onOpenArticle,
  onOpenVehicle,
  onOpenObdCode,
  onOpenDiagnosticTopic,
  onOpenPartsTools,
  onOpenQuestion,
}: GlobalSearchModalProps) {
  const [queryText, setQueryText] = useState('');
  const [category, setCategory] = useState<SearchCategory>('all');
  const [recent, setRecent] = useState<string[]>([]);
  const [showFilters, setShowFilters] = useState(false);
  const [filterYear, setFilterYear] = useState('');
  const [filterMake, setFilterMake] = useState('');
  const [filterModel, setFilterModel] = useState('');
  const [filterEngine, setFilterEngine] = useState('');
  const [autocompleteOpen, setAutocompleteOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const lastZeroLoggedRef = useRef<string>('');

  useEffect(() => {
    if (!open) return;
    setRecent(getRecentSearches());
    setTimeout(() => inputRef.current?.focus(), 30);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const obdEntries = useMemo(() => Object.entries(OBD_CODE_DICTIONARY), []);

  const vehicleMap = useMemo(() => new Map(vehicles.map((v) => [v.id, v])), [vehicles]);

  // Real vehicle filter options derived strictly from catalog vehicles
  const yearOptions = useMemo(
    () =>
      Array.from(new Set(vehicles.map((v) => String(v.year)))).sort(
        (a, b) => Number(b) - Number(a),
      ),
    [vehicles],
  );
  const makeOptions = useMemo(
    () =>
      Array.from(
        new Set(
          vehicles
            .filter((v) => !filterYear || String(v.year) === filterYear)
            .map((v) => v.make),
        ),
      ).sort(),
    [vehicles, filterYear],
  );
  const modelOptions = useMemo(
    () =>
      Array.from(
        new Set(
          vehicles
            .filter(
              (v) =>
                (!filterYear || String(v.year) === filterYear) &&
                (!filterMake || v.make === filterMake),
            )
            .map((v) => v.model),
        ),
      ).sort(),
    [vehicles, filterYear, filterMake],
  );
  const engineOptions = useMemo(
    () =>
      Array.from(
        new Set(
          vehicles
            .filter(
              (v) =>
                (!filterYear || String(v.year) === filterYear) &&
                (!filterMake || v.make === filterMake) &&
                (!filterModel || v.model === filterModel) &&
                Boolean(v.engine),
            )
            .map((v) => v.engine),
        ),
      ).sort(),
    [vehicles, filterYear, filterMake, filterModel],
  );

  const hasVehicleFilter = Boolean(filterYear || filterMake || filterModel || filterEngine);

  const vehicleMatchesFilter = (v?: Vehicle | null, fallbackLabel?: string) => {
    if (!hasVehicleFilter) return true;
    if (v) {
      if (filterYear && String(v.year) !== filterYear) return false;
      if (filterMake && v.make !== filterMake) return false;
      if (filterModel && v.model !== filterModel) return false;
      if (filterEngine && v.engine !== filterEngine) return false;
      return true;
    }
    const label = (fallbackLabel || '').toLowerCase();
    if (filterYear && !label.includes(filterYear.toLowerCase())) return false;
    if (filterMake && !label.includes(filterMake.toLowerCase())) return false;
    if (filterModel && !label.includes(filterModel.toLowerCase())) return false;
    if (filterEngine && !label.includes(filterEngine.toLowerCase())) return false;
    return true;
  };

  // Real-content autocomplete suggestions (only backed by existing catalog records)
  const autocompleteSuggestions = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (q.length < 2) return [] as Array<{ label: string; kind: string; value: string }>;
    const seen = new Set<string>();
    const items: Array<{ label: string; kind: string; value: string }> = [];
    const push = (label: string, kind: string, value = label) => {
      const k = label.toLowerCase();
      if (seen.has(k) || items.length >= 6) return;
      seen.add(k);
      items.push({ label, kind, value });
    };

    for (const [code, desc] of obdEntries) {
      if (code.toLowerCase().startsWith(q)) {
        push(`${code} — ${desc}`, 'OBD-II', code);
      }
    }
    for (const topic of DIAGNOSTIC_TOPICS) {
      if (topic.title.toLowerCase().includes(q)) {
        push(topic.title, 'Symptom', topic.title);
      }
    }
    for (const g of guides) {
      if (g.moderationStatus !== 'rejected' && g.title.toLowerCase().includes(q)) {
        push(g.title, 'Guide', g.title);
      }
    }
    for (const v of vehicles) {
      const title = formatVehicleTitle(v);
      if (title.toLowerCase().includes(q)) {
        push(title, 'Vehicle', title);
      }
    }
    return items;
  }, [queryText, obdEntries, guides, vehicles]);

  const results = useMemo(() => {
    const raw = queryText.trim();
    const tokens = tokenizeQuery(raw);
    if (!raw && !hasVehicleFilter) {
      return {
        guides: [] as RepairGuide[],
        articles: [] as Article[],
        diagnostics: [] as typeof DIAGNOSTIC_TOPICS,
        codes: [] as Array<[string, string]>,
        vehicles: [] as Vehicle[],
        tools: [] as PartToolItem[],
        questions: [] as HelpQuestion[],
      };
    }

    const matchGuides = guides
      .filter((g) => g.moderationStatus !== 'rejected')
      .filter((g) => vehicleMatchesFilter(vehicleMap.get(g.vehicleId), g.vehicleLabel))
      .map((g) => {
        const s = raw
          ? scoreFields(
              raw,
              tokens,
              `${g.title} ${g.problemTitle}`,
              `${g.vehicleLabel} ${g.category} ${g.summary} ${(g.parts || []).join(' ')} ${(g.tools || []).join(' ')}`,
            )
          : 50;
        return { item: g, score: s + Math.min(10, (g.helpfulCount || 0) * 0.5) };
      })
      .filter((x) => x.score >= (raw ? 12 : 1))
      .sort((a, b) => b.score - a.score)
      .slice(0, 8)
      .map((x) => x.item);

    const matchCodes = raw
      ? obdEntries
          .map(([code, desc]) => ({
            item: [code, desc] as [string, string],
            score: scoreFields(raw, tokens, code, desc, code),
          }))
          .filter((x) => x.score >= 12)
          .sort((a, b) => b.score - a.score)
          .slice(0, 6)
          .map((x) => x.item)
      : [];

    const matchDiagnostics = raw
      ? DIAGNOSTIC_TOPICS.map((t) => ({
          item: t,
          score: scoreFields(
            raw,
            tokens,
            t.title,
            `${t.component} ${t.description} ${t.keywords.join(' ')} ${t.sampleCodes.join(' ')}`,
          ),
        }))
          .filter((x) => x.score >= 12)
          .sort((a, b) => b.score - a.score)
          .slice(0, 6)
          .map((x) => x.item)
      : [];

    const matchVehicles = vehicles
      .filter((v) => vehicleMatchesFilter(v))
      .map((v) => ({
        item: v,
        score: raw
          ? scoreFields(raw, tokens, formatVehicleTitle(v), `${v.year} ${v.make} ${v.model} ${v.engine} ${v.trim || ''}`)
          : 50,
      }))
      .filter((x) => x.score >= (raw ? 12 : 1))
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map((x) => x.item);

    const matchArticles = raw
      ? articles
          .map((a) => ({
            item: a,
            score: scoreFields(raw, tokens, a.title, `${a.category} ${a.summary}`),
          }))
          .filter((x) => x.score >= 12)
          .sort((a, b) => b.score - a.score)
          .slice(0, 5)
          .map((x) => x.item)
      : [];

    const matchTools = raw
      ? partsTools
          .map((t) => ({
            item: t,
            score: scoreFields(raw, tokens, t.title, `${t.category} ${t.description}`),
          }))
          .filter((x) => x.score >= 12)
          .sort((a, b) => b.score - a.score)
          .slice(0, 5)
          .map((x) => x.item)
      : [];

    const matchQuestions = raw
      ? helpQuestions
          .filter((hq) => vehicleMatchesFilter(undefined, hq.vehicleLabel))
          .map((hq) => ({
            item: hq,
            score: scoreFields(
              raw,
              tokens,
              `${hq.title} ${hq.dtcCode}`,
              `${hq.vehicleLabel} ${hq.category} ${hq.details}`,
            ),
          }))
          .filter((x) => x.score >= 12)
          .sort((a, b) => b.score - a.score)
          .slice(0, 5)
          .map((x) => x.item)
      : [];

    return {
      guides: matchGuides,
      articles: matchArticles,
      diagnostics: matchDiagnostics,
      codes: matchCodes,
      vehicles: matchVehicles,
      tools: matchTools,
      questions: matchQuestions,
    };
  }, [
    queryText,
    guides,
    articles,
    vehicles,
    partsTools,
    helpQuestions,
    obdEntries,
    vehicleMap,
    filterYear,
    filterMake,
    filterModel,
    filterEngine,
    hasVehicleFilter,
  ]);

  if (!open) return null;

  const hasQuery = queryText.trim().length > 0 || hasVehicleFilter;
  const totalCount =
    results.guides.length +
    results.articles.length +
    results.diagnostics.length +
    results.codes.length +
    results.vehicles.length +
    results.tools.length +
    results.questions.length;

  const commitSearch = (q: string) => {
    const clean = q.trim();
    if (clean.length < 2) return;
    recordRecentSearch(clean);
    setRecent(getRecentSearches());
    setAutocompleteOpen(false);
    trackAnalyticsEvent('search', clean.toLowerCase().slice(0, 80), clean, {
      searchCategory: category,
      resultCount: totalCount,
      vehicleMake: filterMake || undefined,
    });
    if (totalCount === 0 && lastZeroLoggedRef.current !== clean.toLowerCase()) {
      lastZeroLoggedRef.current = clean.toLowerCase();
      trackAnalyticsEvent('search_zero', clean.toLowerCase().slice(0, 80), clean, {
        searchCategory: category,
        resultCount: 0,
        vehicleMake: filterMake || undefined,
      });
    }
  };

  const trackClick = (targetId: string, label: string, resultType: string) => {
    if (queryText.trim().length >= 2) {
      commitSearch(queryText);
      trackAnalyticsEvent('search_click', targetId, queryText.trim() || label, {
        searchCategory: resultType,
        resultCount: totalCount,
      });
    }
  };

  const show = (tab: SearchCategory) => category === 'all' || category === tab;

  const clearVehicleFilters = () => {
    setFilterYear('');
    setFilterMake('');
    setFilterModel('');
    setFilterEngine('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center p-3 sm:p-6 pt-10 sm:pt-16 print:hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Smart search"
    >
      <button
        type="button"
        aria-label="Close search"
        onClick={onClose}
        className="absolute inset-0 bg-black/75 backdrop-blur-xs"
      />
      <div className="relative w-full max-w-2xl rounded-2xl bg-[#131720] border border-white/15 shadow-2xl overflow-hidden flex flex-col max-h-[82vh]">
        {/* Search Input Row */}
        <div className="relative flex items-center gap-2.5 px-4 py-3.5 border-b border-white/10">
          <Search className="w-5 h-5 text-[#F97316] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={queryText}
            onChange={(e) => {
              setQueryText(e.target.value);
              setAutocompleteOpen(true);
            }}
            onFocus={() => setAutocompleteOpen(true)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && queryText.trim()) commitSearch(queryText);
            }}
            placeholder="Describe a symptom, enter a code (P0300), part, or vehicle..."
            aria-label="Search WrenchItGuide"
            className="flex-1 min-w-0 bg-transparent text-sm sm:text-base text-white placeholder:text-slate-500 focus:outline-none"
          />
          {queryText && (
            <button
              type="button"
              onClick={() => {
                setQueryText('');
                setAutocompleteOpen(false);
              }}
              aria-label="Clear search"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            aria-expanded={showFilters}
            title="Filter by vehicle"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer shrink-0 transition-colors ${
              showFilters || hasVehicleFilter
                ? 'bg-[#F97316]/20 text-[#F97316] border border-[#F97316]/40'
                : 'bg-white/5 hover:bg-white/10 text-slate-300 border border-transparent'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Vehicle</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-slate-300 cursor-pointer shrink-0"
          >
            Esc
          </button>

          {/* Real-Content Autocomplete Suggestions */}
          {autocompleteOpen && autocompleteSuggestions.length > 0 && (
            <div className="absolute left-0 right-0 top-full z-20 bg-[#0F131B] border-b border-white/15 shadow-xl divide-y divide-white/5">
              {autocompleteSuggestions.map((sug) => (
                <button
                  key={`${sug.kind}-${sug.label}`}
                  type="button"
                  onClick={() => {
                    setQueryText(sug.value);
                    setAutocompleteOpen(false);
                    inputRef.current?.focus();
                  }}
                  className="w-full px-4 py-2 text-left flex items-center justify-between gap-3 hover:bg-white/[0.06] cursor-pointer"
                >
                  <span className="text-xs text-slate-200 truncate">
                    <HighlightText text={sug.label} query={queryText} />
                  </span>
                  <span className="text-[10px] font-medium text-slate-400 shrink-0">
                    {sug.kind}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Optional Vehicle Narrowing Bar */}
        {showFilters && (
          <div className="px-4 py-2.5 bg-[#0B0D10] border-b border-white/10 space-y-2">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <select
                value={filterYear}
                onChange={(e) => {
                  setFilterYear(e.target.value);
                  setFilterMake('');
                  setFilterModel('');
                  setFilterEngine('');
                }}
                aria-label="Filter by year"
                className="min-h-[34px] px-2 rounded-lg bg-[#131720] border border-white/10 text-xs text-slate-200"
              >
                <option value="">All Years</option>
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
              <select
                value={filterMake}
                onChange={(e) => {
                  setFilterMake(e.target.value);
                  setFilterModel('');
                  setFilterEngine('');
                }}
                aria-label="Filter by make"
                className="min-h-[34px] px-2 rounded-lg bg-[#131720] border border-white/10 text-xs text-slate-200"
              >
                <option value="">All Makes</option>
                {makeOptions.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <select
                value={filterModel}
                onChange={(e) => {
                  setFilterModel(e.target.value);
                  setFilterEngine('');
                }}
                aria-label="Filter by model"
                className="min-h-[34px] px-2 rounded-lg bg-[#131720] border border-white/10 text-xs text-slate-200"
              >
                <option value="">All Models</option>
                {modelOptions.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <select
                value={filterEngine}
                onChange={(e) => setFilterEngine(e.target.value)}
                aria-label="Filter by engine"
                className="min-h-[34px] px-2 rounded-lg bg-[#131720] border border-white/10 text-xs text-slate-200"
              >
                <option value="">All Engines</option>
                {engineOptions.map((eng) => (
                  <option key={eng} value={eng}>
                    {eng}
                  </option>
                ))}
              </select>
            </div>
            {hasVehicleFilter && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={clearVehicleFilters}
                  className="text-[11px] font-medium text-orange-300 hover:text-orange-200 cursor-pointer"
                >
                  Clear vehicle filter
                </button>
              </div>
            )}
          </div>
        )}

        {/* Category Filters */}
        <div className="flex items-center gap-1.5 px-4 py-2 border-b border-white/10 overflow-x-auto">
          {CATEGORY_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategory(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                category === tab.id
                  ? 'bg-[#F97316] text-slate-950'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-5" onClick={() => setAutocompleteOpen(false)}>
          {!hasQuery ? (
            <div className="space-y-5">
              {recent.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-400 inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      Recent Searches
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        clearRecentSearches();
                        setRecent([]);
                      }}
                      className="text-xs text-slate-500 hover:text-slate-300 cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {recent.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => {
                          setQueryText(item);
                          setAutocompleteOpen(false);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#0B0D10] hover:bg-[#1D2432] border border-white/10 text-xs text-slate-200 cursor-pointer"
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <span className="text-xs font-semibold text-slate-400">Popular Searches</span>
                <div className="flex flex-wrap gap-2">
                  {POPULAR_SEARCHES.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => {
                        setQueryText(item);
                        setAutocompleteOpen(false);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#0B0D10] hover:bg-[#1D2432] border border-white/10 text-xs text-slate-200 cursor-pointer"
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl bg-[#0B0D10] border border-white/10 p-3.5 text-xs text-slate-400">
                Tip: Try natural descriptions like{' '}
                <span className="text-slate-200 font-medium">&ldquo;rough idle misfire&rdquo;</span>,
                OBD-II codes like <span className="text-slate-200 font-mono">P0300</span>, or use
                the <span className="text-slate-200 font-medium">Vehicle</span> button to narrow by
                year, make, model, and engine.
              </div>
            </div>
          ) : totalCount === 0 ? (
            <div className="py-10 text-center space-y-3">
              <p className="text-sm font-medium text-white max-w-md mx-auto">
                We couldn&apos;t find an exact match. Try searching by your vehicle, trouble code,
                or a different description of the problem.
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                {POPULAR_SEARCHES.slice(0, 4).map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => {
                      clearVehicleFilters();
                      setQueryText(item);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#0B0D10] hover:bg-[#1D2432] border border-white/10 text-xs text-slate-200 cursor-pointer"
                  >
                    {item}
                  </button>
                ))}
              </div>
              {queryText.trim().length >= 2 && (
                <button
                  type="button"
                  onClick={() => commitSearch(queryText)}
                  className="text-xs text-orange-300 hover:text-orange-200 underline underline-offset-2 cursor-pointer"
                >
                  Request a guide for &ldquo;{queryText.trim()}&rdquo;
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-5">
              {show('codes') && results.codes.length > 0 && (
                <section className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-400 px-1">OBD-II Codes</div>
                  {results.codes.map(([code, desc]) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => {
                        trackClick(code, code, 'obd_code');
                        onClose();
                        onOpenObdCode(code);
                      }}
                      className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl hover:bg-white/[0.06] text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Cpu className="w-4 h-4 text-blue-400 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-sm font-mono font-semibold text-white">
                            <HighlightText text={code} query={queryText} />
                          </div>
                          <div className="text-xs text-slate-400 truncate">
                            <HighlightText text={desc} query={queryText} />
                          </div>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-500 shrink-0" />
                    </button>
                  ))}
                </section>
              )}

              {show('guides') && results.guides.length > 0 && (
                <section className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-400 px-1">Repair Guides</div>
                  {results.guides.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => {
                        trackClick(g.id, g.title, 'guide');
                        onClose();
                        onOpenGuide(g);
                      }}
                      className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl hover:bg-white/[0.06] text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <BookOpen className="w-4 h-4 text-emerald-400 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-white truncate">
                            <HighlightText text={g.title} query={queryText} />
                          </div>
                          <div className="text-xs text-slate-400 truncate">
                            <HighlightText text={g.vehicleLabel} query={queryText} /> · {g.difficulty} · {g.estimatedTime}
                          </div>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-500 shrink-0" />
                    </button>
                  ))}
                </section>
              )}

              {show('diagnostics') && results.diagnostics.length > 0 && (
                <section className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-400 px-1">
                    Diagnostic Topics
                  </div>
                  {results.diagnostics.map((topic) => (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => {
                        trackClick(topic.id, topic.title, 'diagnostic');
                        onClose();
                        onOpenDiagnosticTopic(topic.id);
                      }}
                      className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl hover:bg-white/[0.06] text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Activity className="w-4 h-4 text-[#F97316] shrink-0" />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-white truncate">
                            <HighlightText text={topic.title} query={queryText} />
                          </div>
                          <div className="text-xs text-slate-400 truncate">
                            {topic.severity} · {topic.component}
                          </div>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-500 shrink-0" />
                    </button>
                  ))}
                </section>
              )}

              {show('vehicles') && results.vehicles.length > 0 && (
                <section className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-400 px-1">Vehicles</div>
                  {results.vehicles.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        trackClick(v.id, formatVehicleTitle(v), 'vehicle');
                        onClose();
                        onOpenVehicle(v.id);
                      }}
                      className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl hover:bg-white/[0.06] text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Car className="w-4 h-4 text-slate-300 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-white truncate">
                            <HighlightText text={formatVehicleTitle(v)} query={queryText} />
                          </div>
                          <div className="text-xs text-slate-400 truncate">
                            {v.problemCount} problems · {v.guideCount} guides
                          </div>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-500 shrink-0" />
                    </button>
                  ))}
                </section>
              )}

              {show('tips') && results.articles.length > 0 && (
                <section className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-400 px-1">Automotive Tips</div>
                  {results.articles.map((art) => (
                    <button
                      key={art.id}
                      type="button"
                      onClick={() => {
                        trackClick(art.id, art.title, 'tip');
                        onClose();
                        onOpenArticle(art);
                      }}
                      className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl hover:bg-white/[0.06] text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <GraduationCap className="w-4 h-4 text-amber-400 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-white truncate">
                            <HighlightText text={art.title} query={queryText} />
                          </div>
                          <div className="text-xs text-slate-400 truncate">
                            {art.category} · {art.readingMinutes} min read
                          </div>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-500 shrink-0" />
                    </button>
                  ))}
                </section>
              )}

              {show('tools') && results.tools.length > 0 && (
                <section className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-400 px-1">Parts &amp; Tools</div>
                  {results.tools.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        trackClick(item.id, item.title, 'tool');
                        onClose();
                        onOpenPartsTools();
                      }}
                      className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl hover:bg-white/[0.06] text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Wrench className="w-4 h-4 text-orange-400 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-white truncate">
                            <HighlightText text={item.title} query={queryText} />
                          </div>
                          <div className="text-xs text-slate-400 truncate">{item.category}</div>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-500 shrink-0" />
                    </button>
                  ))}
                </section>
              )}

              {show('community') && results.questions.length > 0 && (
                <section className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-400 px-1">Community Q&amp;A</div>
                  {results.questions.map((hq) => (
                    <button
                      key={hq.id}
                      type="button"
                      onClick={() => {
                        trackClick(hq.id, hq.title, 'qa');
                        onClose();
                        onOpenQuestion(hq.id);
                      }}
                      className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl hover:bg-white/[0.06] text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <HelpCircle className="w-4 h-4 text-sky-400 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-white truncate">
                            <HighlightText text={hq.title} query={queryText} />
                          </div>
                          <div className="text-xs text-slate-400 truncate">
                            {hq.vehicleLabel || hq.category} · {hq.status}
                          </div>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-500 shrink-0" />
                    </button>
                  ))}
                </section>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
