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
  | 'tips'
  | 'diagnostics'
  | 'codes'
  | 'vehicles'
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

const CATEGORY_TABS: Array<{ id: SearchCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'guides', label: 'Guides' },
  { id: 'diagnostics', label: 'Symptoms' },
  { id: 'codes', label: 'OBD-II' },
  { id: 'tips', label: 'Tips' },
  { id: 'vehicles', label: 'Vehicles' },
  { id: 'tools', label: 'Parts & Tools' },
  { id: 'community', label: 'Q&A' },
];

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
  const inputRef = useRef<HTMLInputElement | null>(null);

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

  const results = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (!q) {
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
      .filter((g) =>
        `${g.title} ${g.vehicleLabel} ${g.problemTitle} ${g.category} ${g.summary}`
          .toLowerCase()
          .includes(q),
      )
      .slice(0, 6);

    const matchArticles = articles
      .filter((a) => `${a.title} ${a.category} ${a.summary}`.toLowerCase().includes(q))
      .slice(0, 5);

    const matchDiagnostics = DIAGNOSTIC_TOPICS.filter((t) =>
      `${t.title} ${t.component} ${t.description} ${t.keywords.join(' ')} ${t.sampleCodes.join(' ')}`
        .toLowerCase()
        .includes(q),
    ).slice(0, 5);

    const matchCodes = obdEntries
      .filter(([code, desc]) => code.toLowerCase().includes(q) || desc.toLowerCase().includes(q))
      .slice(0, 6);

    const matchVehicles = vehicles
      .filter((v) => formatVehicleTitle(v).toLowerCase().includes(q))
      .slice(0, 5);

    const matchTools = partsTools
      .filter((t) => `${t.title} ${t.category} ${t.description}`.toLowerCase().includes(q))
      .slice(0, 5);

    const matchQuestions = helpQuestions
      .filter((hq) =>
        `${hq.title} ${hq.vehicleLabel} ${hq.dtcCode} ${hq.details}`.toLowerCase().includes(q),
      )
      .slice(0, 5);

    return {
      guides: matchGuides,
      articles: matchArticles,
      diagnostics: matchDiagnostics,
      codes: matchCodes,
      vehicles: matchVehicles,
      tools: matchTools,
      questions: matchQuestions,
    };
  }, [queryText, guides, articles, vehicles, partsTools, helpQuestions, obdEntries]);

  if (!open) return null;

  const commitSearch = (q: string) => {
    const clean = q.trim();
    if (clean.length >= 2) {
      recordRecentSearch(clean);
      trackAnalyticsEvent('search', clean.toLowerCase().slice(0, 60), clean);
      setRecent(getRecentSearches());
    }
  };

  const hasQuery = queryText.trim().length > 0;
  const totalCount =
    results.guides.length +
    results.articles.length +
    results.diagnostics.length +
    results.codes.length +
    results.vehicles.length +
    results.tools.length +
    results.questions.length;

  const show = (tab: SearchCategory) => category === 'all' || category === tab;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center p-3 sm:p-6 pt-12 sm:pt-20 print:hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Global search"
    >
      <button
        type="button"
        aria-label="Close search"
        onClick={onClose}
        className="absolute inset-0 bg-black/75 backdrop-blur-xs"
      />
      <div className="relative w-full max-w-2xl rounded-2xl bg-[#131720] border border-white/15 shadow-2xl overflow-hidden flex flex-col max-h-[80vh]">
        {/* Search Input Row */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/10">
          <Search className="w-5 h-5 text-[#F97316] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && hasQuery) commitSearch(queryText);
            }}
            placeholder="Search guides, OBD-II codes, symptoms, vehicles, tips, tools..."
            aria-label="Search WrenchItGuide"
            className="flex-1 min-w-0 bg-transparent text-sm sm:text-base text-white placeholder:text-slate-500 focus:outline-none"
          />
          {hasQuery && (
            <button
              type="button"
              onClick={() => setQueryText('')}
              aria-label="Clear search"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-slate-300 cursor-pointer shrink-0"
          >
            Esc
          </button>
        </div>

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
        <div className="flex-1 overflow-y-auto p-4 space-y-5">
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
                        onClick={() => setQueryText(item)}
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
                      onClick={() => setQueryText(item)}
                      className="px-3 py-1.5 rounded-lg bg-[#0B0D10] hover:bg-[#1D2432] border border-white/10 text-xs text-slate-200 cursor-pointer"
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : totalCount === 0 ? (
            <div className="py-10 text-center space-y-2">
              <p className="text-sm font-medium text-white">No matches for &ldquo;{queryText}&rdquo;</p>
              <p className="text-xs text-slate-400">
                Try a trouble code like P0300, a symptom like overheating, or a vehicle make.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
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
                        commitSearch(queryText);
                        onClose();
                        onOpenDiagnosticTopic(topic.id);
                      }}
                      className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl hover:bg-white/[0.06] text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Activity className="w-4 h-4 text-[#F97316] shrink-0" />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-white truncate">{topic.title}</div>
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

              {show('codes') && results.codes.length > 0 && (
                <section className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-400 px-1">OBD-II Codes</div>
                  {results.codes.map(([code, desc]) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => {
                        commitSearch(code);
                        onClose();
                        onOpenObdCode(code);
                      }}
                      className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl hover:bg-white/[0.06] text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Cpu className="w-4 h-4 text-blue-400 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-sm font-mono font-semibold text-white">{code}</div>
                          <div className="text-xs text-slate-400 truncate">{desc}</div>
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
                        commitSearch(queryText);
                        onClose();
                        onOpenGuide(g);
                      }}
                      className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl hover:bg-white/[0.06] text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <BookOpen className="w-4 h-4 text-emerald-400 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-white truncate">{g.title}</div>
                          <div className="text-xs text-slate-400 truncate">
                            {g.vehicleLabel} · {g.difficulty} · {g.estimatedTime}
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
                        commitSearch(queryText);
                        onClose();
                        onOpenArticle(art);
                      }}
                      className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl hover:bg-white/[0.06] text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <GraduationCap className="w-4 h-4 text-amber-400 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-white truncate">{art.title}</div>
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

              {show('vehicles') && results.vehicles.length > 0 && (
                <section className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-400 px-1">Vehicles</div>
                  {results.vehicles.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        commitSearch(queryText);
                        onClose();
                        onOpenVehicle(v.id);
                      }}
                      className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl hover:bg-white/[0.06] text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Car className="w-4 h-4 text-slate-300 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-white truncate">
                            {formatVehicleTitle(v)}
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

              {show('tools') && results.tools.length > 0 && (
                <section className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-400 px-1">Parts &amp; Tools</div>
                  {results.tools.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        commitSearch(queryText);
                        onClose();
                        onOpenPartsTools();
                      }}
                      className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl hover:bg-white/[0.06] text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Wrench className="w-4 h-4 text-orange-400 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-white truncate">{item.title}</div>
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
                        commitSearch(queryText);
                        onClose();
                        onOpenQuestion(hq.id);
                      }}
                      className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl hover:bg-white/[0.06] text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <HelpCircle className="w-4 h-4 text-sky-400 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-white truncate">{hq.title}</div>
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
