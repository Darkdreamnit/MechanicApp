import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Clock,
  GraduationCap,
  Search,
  Share2,
  Check,
  BookOpen,
  HelpCircle,
  ShieldAlert,
  ChevronRight,
  Wrench,
  Activity,
  ScanLine,
  Camera,
  CalendarCheck,
  MessageSquare,
  Package,
  Edit3,
} from 'lucide-react';
import {
  DIAGNOSTICS_IMAGE_PATH,
  MAINTENANCE_IMAGE_PATH,
  BRAKE_GUIDE_IMAGE_PATH,
} from '../data/catalogConstants';
import {
  getBookmarkedArticleIds,
  recordRecentItem,
  toggleBookmarkedArticle,
} from '../lib/engagementStore';
import {
  getLiveFaqGlossary,
  subscribeOverrideUpdates,
} from '../services/liveOverridesService';
import { trackAnalyticsEvent } from '../services/platformService';
import { fetchCustomArticleCategories } from '../services/tipsCreatorService';
import type { FaqGlossaryItem } from '../types/adminControls';
import { ARTICLE_CATEGORIES, type Article, type ArticleCategory } from '../types/repair';
import { safeParseFaqs } from '../utils/tipsArticleMarkdown';
import { ArticleMarkdownBody, parseArticleBlocks } from './ArticleMarkdownBody';
import { MediaImage } from './MediaImage';

interface LearningCenterViewProps {
  articles: Article[];
  loading?: boolean;
  initialSlug?: string | null;
  onSelectArticleSlug?: (slug: string | null) => void;
  onNavigatePath?: (path: string) => void;
  isAdmin?: boolean;
  onOpenAdminArticles?: () => void;
  onEditArticle?: (article: Article) => void;
}

interface ContextualToolLink {
  href: string;
  label: string;
  description: string;
  icon: 'maintenance' | 'diagnostics' | 'obd' | 'parts' | 'photo' | 'guides' | 'help';
}

const TOOL_CATALOG: Record<ContextualToolLink['icon'], ContextualToolLink> = {
  maintenance: {
    href: '/maintenance',
    label: 'Maintenance Planner',
    description: 'Log fluid changes, tire rotations, and upcoming service intervals.',
    icon: 'maintenance',
  },
  diagnostics: {
    href: '/diagnostics',
    label: 'Diagnostic Center',
    description: 'Narrow down noises, leaks, starting issues, and symptoms step by step.',
    icon: 'diagnostics',
  },
  obd: {
    href: '/obd-codes',
    label: 'OBD2 Code Lookup',
    description: 'Decode check engine trouble codes, severity, and likely causes.',
    icon: 'obd',
  },
  parts: {
    href: '/parts-tools',
    label: 'Parts & Tools Center',
    description: 'Browse dependable everyday hand tools, scanners, and maintenance gear.',
    icon: 'parts',
  },
  photo: {
    href: '/photo-assistant',
    label: 'AI Photo Assistant',
    description: 'Upload a photo of an under-hood part or leak to identify it quickly.',
    icon: 'photo',
  },
  guides: {
    href: '/guides',
    label: 'Repair Guides Library',
    description: 'Step-by-step vehicle repair walk-throughs written by experienced DIYers.',
    icon: 'guides',
  },
  help: {
    href: '/needs-help',
    label: 'Ask the Community',
    description: 'Post a symptom or question and get practical feedback from fellow owners.',
    icon: 'help',
  },
};

function getContextualToolLinks(article: Article): ContextualToolLink[] {
  const hay = `${article.category} ${(article.tags || []).join(' ')} ${article.title}`.toLowerCase();
  const picks: ContextualToolLink['icon'][] = [];
  const add = (k: ContextualToolLink['icon']) => {
    if (!picks.includes(k)) picks.push(k);
  };

  if (/obd|check engine|warning light|dashboard|code|misfire/.test(hay)) {
    add('obd');
    add('diagnostics');
    add('photo');
  } else if (/noise|squeak|rattle|hum|battery|cool|overheat|trouble|problem|brake/.test(hay)) {
    add('diagnostics');
    add('guides');
    add('obd');
  } else if (/tool|garage|jack|lift|diy|emergency|kit|filter|wiper/.test(hay)) {
    add('parts');
    add('guides');
    add('photo');
  } else if (/fluid|oil|tire|schedule|winter|summer|season|mileage|fuel|mpg|save|money|used car/.test(hay)) {
    add('maintenance');
    add('diagnostics');
    add('guides');
  } else if (/wash|detail|clean|interior|paint/.test(hay)) {
    add('parts');
    add('maintenance');
    add('guides');
  }

  for (const fallback of ['maintenance', 'diagnostics', 'guides', 'help'] as const) {
    if (picks.length >= 3) break;
    add(fallback);
  }
  return picks.slice(0, 3).map((k) => TOOL_CATALOG[k]);
}

function renderToolIcon(icon: ContextualToolLink['icon']) {
  const cls = 'w-4 h-4 text-orange-600 dark:text-orange-400 shrink-0';
  switch (icon) {
    case 'maintenance':
      return <CalendarCheck className={cls} />;
    case 'diagnostics':
      return <Activity className={cls} />;
    case 'obd':
      return <ScanLine className={cls} />;
    case 'parts':
      return <Package className={cls} />;
    case 'photo':
      return <Camera className={cls} />;
    case 'guides':
      return <Wrench className={cls} />;
    case 'help':
      return <MessageSquare className={cls} />;
  }
}

function getRelatedArticles(active: Article, all: Article[], limit = 3): Article[] {
  const others = all.filter((a) => a.id !== active.id);
  const activeCat = (active.category || '').trim().toLowerCase();
  const activeTokens = new Set(
    [
      ...(active.tags || []),
      ...(active.secondaryKeywords || []),
      active.primaryKeyword || '',
      active.title,
    ]
      .join(' ')
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 4),
  );

  return others
    .map((candidate) => {
      let score = 0;
      if ((candidate.category || '').trim().toLowerCase() === activeCat) score += 10;
      const candText = `${candidate.category} ${(candidate.tags || []).join(' ')} ${candidate.primaryKeyword || ''} ${candidate.title}`.toLowerCase();
      for (const token of activeTokens) {
        if (candText.includes(token)) score += 1;
      }
      if (candidate.featured) score += 0.5;
      return { candidate, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((row) => row.candidate);
}

function isPlainLeftClick(e: React.MouseEvent<HTMLAnchorElement>): boolean {
  return e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
}

const FALLBACK_IMAGES = [
  MAINTENANCE_IMAGE_PATH,
  DIAGNOSTICS_IMAGE_PATH,
  BRAKE_GUIDE_IMAGE_PATH,
];

// Markdown block parsing is shared via ArticleMarkdownBody.tsx

export function LearningCenterView({
  articles,
  loading = false,
  initialSlug = null,
  onSelectArticleSlug,
  onNavigatePath,
  isAdmin = false,
  onOpenAdminArticles,
  onEditArticle,
}: LearningCenterViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<'All' | 'Saved' | ArticleCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>(() => getBookmarkedArticleIds());
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [sectionTab, setSectionTab] = useState<'articles' | 'reference'>('articles');
  const [faqItems, setFaqItems] = useState<FaqGlossaryItem[]>([]);
  const [faqLoaded, setFaqLoaded] = useState(false);
  const [faqKindFilter, setFaqKindFilter] = useState<'all' | 'faq' | 'glossary' | 'safety'>('all');
  const [customCategories, setCustomCategories] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    void fetchCustomArticleCategories().then((cats) => {
      if (active) setCustomCategories(cats);
    });
    return () => {
      active = false;
    };
  }, [articles.length]);

  const normalizeCat = (value: string) => value.trim().toLowerCase();

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const a of articles) {
      const key = normalizeCat(a.category || 'General Car Tips');
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return counts;
  }, [articles]);

  const categoryTabs = useMemo(() => {
    const seen = new Set<string>();
    const ordered: string[] = [];
    for (const raw of [
      ...ARTICLE_CATEGORIES,
      ...customCategories,
      ...articles.map((a) => a.category),
    ]) {
      const clean = String(raw || '').trim();
      const key = normalizeCat(clean);
      if (!clean || seen.has(key)) continue;
      seen.add(key);
      ordered.push(clean);
    }
    const populated = ordered.filter((cat) => (categoryCounts.get(normalizeCat(cat)) || 0) > 0);
    const empty = ordered.filter((cat) => (categoryCounts.get(normalizeCat(cat)) || 0) === 0);
    return [...populated, ...empty];
  }, [articles, customCategories, categoryCounts]);

  useEffect(() => {
    let active = true;
    const loadFaq = (force = false) => {
      void getLiveFaqGlossary(force).then((rows) => {
        if (active) {
          setFaqItems(rows);
          setFaqLoaded(true);
        }
      });
    };
    loadFaq(false);
    const unsub = subscribeOverrideUpdates('faq_glossary', () => loadFaq(true));
    return () => {
      active = false;
      unsub();
    };
  }, []);

  const filteredFaqItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return faqItems.filter((item) => {
      if (faqKindFilter !== 'all' && item.kind !== faqKindFilter) return false;
      if (!q) return true;
      return `${item.title} ${item.body} ${item.category} ${item.kind}`.toLowerCase().includes(q);
    });
  }, [faqItems, faqKindFilter, searchQuery]);

  const activeArticle = useMemo(() => {
    if (!initialSlug) return null;
    return articles.find((a) => a.slug === initialSlug || a.id === initialSlug) || null;
  }, [articles, initialSlug]);

  useEffect(() => {
    if (!activeArticle) return;
    recordRecentItem({
      id: activeArticle.id,
      type: 'article',
      title: activeArticle.title,
      subtitle: `${activeArticle.category} · ${activeArticle.readingMinutes} min read`,
    });
    trackAnalyticsEvent('article_view', activeArticle.id, activeArticle.title);
  }, [activeArticle]);

  const filteredArticles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return articles.filter((a) => {
      if (selectedCategory === 'Saved' && !bookmarkedIds.includes(a.id)) return false;
      if (
        selectedCategory !== 'All' &&
        selectedCategory !== 'Saved' &&
        normalizeCat(a.category || '') !== normalizeCat(selectedCategory)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        (a.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [articles, selectedCategory, searchQuery, bookmarkedIds]);

  const groupedSections = useMemo(() => {
    const byKey = new Map<string, { label: string; items: Article[] }>();
    for (const art of filteredArticles) {
      const cleanLabel = String(art.category || 'General Car Tips').trim() || 'General Car Tips';
      const key = normalizeCat(cleanLabel);
      const existing = byKey.get(key);
      if (existing) {
        existing.items.push(art);
      } else {
        byKey.set(key, { label: cleanLabel, items: [art] });
      }
    }
    const result: Array<{ label: string; items: Article[] }> = [];
    for (const cat of categoryTabs) {
      const entry = byKey.get(normalizeCat(cat));
      if (entry && entry.items.length > 0) {
        result.push(entry);
        byKey.delete(normalizeCat(cat));
      }
    }
    for (const entry of byKey.values()) {
      result.push(entry);
    }
    return result;
  }, [filteredArticles, categoryTabs]);

  const featuredSectionArticles = useMemo(
    () => filteredArticles.filter((a) => a.featured),
    [filteredArticles],
  );

  const handleToggleBookmark = (articleId: string) => {
    toggleBookmarkedArticle(articleId);
    setBookmarkedIds(getBookmarkedArticleIds());
  };

  const handleShare = async (article: Article) => {
    const url = `${window.location.origin}/tips/${encodeURIComponent(article.slug || article.id)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(article.id);
      setTimeout(() => setCopiedId(null), 2200);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleArticleAnchorClick = (slug: string) => (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!isPlainLeftClick(e)) return;
    e.preventDefault();
    if (onSelectArticleSlug) {
      onSelectArticleSlug(slug);
    } else if (onNavigatePath) {
      onNavigatePath(`/tips/${encodeURIComponent(slug)}`);
    }
  };

  const handlePathAnchorClick = (href: string) => (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!isPlainLeftClick(e)) return;
    if (href === '/tips' && onSelectArticleSlug) {
      e.preventDefault();
      onSelectArticleSlug(null);
      return;
    }
    if (onNavigatePath) {
      e.preventDefault();
      onNavigatePath(href);
    }
  };

  if (activeArticle) {
    const blocks = parseArticleBlocks(activeArticle.body);
    const toc = blocks.filter(
      (s): s is { type: 'heading'; text: string; id: string } => s.type === 'heading' && Boolean(s.id),
    );
    const faqs = safeParseFaqs(activeArticle.faqsJson);
    const isSaved = bookmarkedIds.includes(activeArticle.id);
    const related = getRelatedArticles(activeArticle, articles, 3);
    const toolLinks = getContextualToolLinks(activeArticle);
    const imageSrc =
      activeArticle.imageUrl || FALLBACK_IMAGES[Math.abs(activeArticle.title.length) % FALLBACK_IMAGES.length];

    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          <a
            href="/"
            onClick={handlePathAnchorClick('/')}
            className="hover:text-orange-600 dark:hover:text-orange-400 transition-colors"
          >
            Home
          </a>
          <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-60" aria-hidden="true" />
          <a
            href="/tips"
            onClick={handlePathAnchorClick('/tips')}
            className="hover:text-orange-600 dark:hover:text-orange-400 transition-colors"
          >
            Automotive Tips
          </a>
          <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-60" aria-hidden="true" />
          <a
            href="/tips"
            onClick={(e) => {
              if (!isPlainLeftClick(e)) return;
              e.preventDefault();
              setSelectedCategory(activeArticle.category);
              onSelectArticleSlug?.(null);
            }}
            className="hover:text-orange-600 dark:hover:text-orange-400 transition-colors"
          >
            {activeArticle.category}
          </a>
          <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-60" aria-hidden="true" />
          <span className="text-slate-800 dark:text-slate-200 font-medium truncate max-w-[240px] sm:max-w-md" aria-current="page">
            {activeArticle.title}
          </span>
        </nav>

        <a
          href="/tips"
          onClick={handlePathAnchorClick('/tips')}
          className="inline-flex items-center gap-2 min-h-[40px] text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-orange-600 dark:hover:text-orange-400 transition-colors mb-5"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Automotive Tips
        </a>

        <article className="bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
          <div className="aspect-[21/9] w-full bg-slate-100 dark:bg-[#0B0D10] overflow-hidden relative">
            <MediaImage
              src={imageSrc}
              alt={activeArticle.imageAlt || activeArticle.title}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
            <div className="absolute bottom-5 left-6 right-6">
              <p className="text-xs font-semibold uppercase tracking-wider text-orange-300 mb-2">
                {activeArticle.category}
              </p>
              <h1 className="font-display text-2xl sm:text-4xl font-bold text-white leading-tight max-w-3xl">
                {activeArticle.title}
              </h1>
            </div>
          </div>
          {activeArticle.imageCaption && (
            <p className="px-6 pt-3 text-xs text-slate-500 dark:text-slate-400 italic text-center">
              {activeArticle.imageCaption}
            </p>
          )}

          <div className="p-6 sm:p-8 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600 dark:text-slate-400">
              <span className="font-medium text-slate-900 dark:text-slate-200">
                {activeArticle.authorName || 'WrenchItGuide'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Clock className="w-3.5 h-3.5" />
                {activeArticle.readingMinutes} min read
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                Updated {new Date(activeArticle.updatedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isAdmin && onEditArticle && (
                <button
                  type="button"
                  onClick={() => onEditArticle(activeArticle)}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl text-sm font-semibold border bg-blue-600/15 hover:bg-blue-600/25 border-blue-500/35 text-blue-700 dark:text-blue-300 transition-colors cursor-pointer"
                  aria-label={`Edit ${activeArticle.title}`}
                >
                  <Edit3 className="w-4 h-4" />
                  Edit Article
                </button>
              )}
              <button
                type="button"
                onClick={() => handleToggleBookmark(activeArticle.id)}
                className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl text-sm font-medium border transition-colors cursor-pointer ${
                  isSaved
                    ? 'bg-orange-500/15 border-orange-500/40 text-orange-600 dark:text-orange-300'
                    : 'bg-slate-50 dark:bg-[#1D2432] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-orange-400/50'
                }`}
              >
                {isSaved ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                {isSaved ? 'Saved' : 'Bookmark'}
              </button>
              <button
                type="button"
                onClick={() => handleShare(activeArticle)}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl text-sm font-medium border bg-slate-50 dark:bg-[#1D2432] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-orange-400/50 transition-colors cursor-pointer"
              >
                {copiedId === activeArticle.id ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-500" />
                    Link copied
                  </>
                ) : (
                  <>
                    <Share2 className="w-4 h-4" />
                    Share
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-[1fr_240px] gap-8">
            <div className="space-y-5 max-w-none">
              <p className="text-base sm:text-lg leading-relaxed text-slate-700 dark:text-slate-200 font-medium">
                {activeArticle.summary}
              </p>

              <ArticleMarkdownBody
                body={activeArticle.body}
                faqs={faqs}
                onNavigatePath={onNavigatePath}
              />

              {activeArticle.tags && activeArticle.tags.length > 0 && (
                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-medium text-slate-700 dark:text-slate-300">Topics:</span>
                  {activeArticle.tags.map((tag, i) => (
                    <span
                      key={i}
                      className="px-2.5 py-1 rounded-md bg-slate-100 dark:bg-[#0B0D10] border border-slate-200 dark:border-slate-800"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {toc.length > 0 && (
              <aside className="hidden lg:block">
                <div className="sticky top-24 bg-slate-50 dark:bg-[#0B0D10] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
                    On this page
                  </p>
                  <nav className="space-y-2">
                    {toc.map((item) => (
                      <a
                        key={item.id}
                        href={`#${item.id}`}
                        className="block text-sm text-slate-600 dark:text-slate-300 hover:text-orange-600 dark:hover:text-orange-400 transition-colors leading-snug"
                      >
                        {item.text}
                      </a>
                    ))}
                  </nav>
                </div>
              </aside>
            )}
          </div>
        </article>

        <section className="mt-10">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white mb-4">
            Helpful Tools &amp; Next Steps
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {toolLinks.map((tool) => (
              <a
                key={tool.href}
                href={tool.href}
                onClick={handlePathAnchorClick(tool.href)}
                className="group bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 hover:border-orange-500/50 rounded-xl p-4 transition-colors block"
              >
                <div className="flex items-center gap-2 mb-1.5">
                  {renderToolIcon(tool.icon)}
                  <span className="font-semibold text-slate-900 dark:text-white group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors">
                    {tool.label}
                  </span>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-snug">
                  {tool.description}
                </p>
              </a>
            ))}
          </div>
        </section>

        {related.length > 0 && (
          <section className="mt-10">
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white mb-4">
              Related Automotive Tips
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {related.map((item) => {
                const itemSlug = item.slug || item.id;
                const itemHref = `/tips/${encodeURIComponent(itemSlug)}`;
                return (
                  <div
                    key={item.id}
                    className="group text-left bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 hover:border-orange-500/50 rounded-xl p-4 transition-colors flex flex-col justify-between gap-3"
                  >
                    <a
                      href={itemHref}
                      onClick={handleArticleAnchorClick(itemSlug)}
                      className="block"
                    >
                      <p className="text-xs font-medium text-orange-600 dark:text-orange-400 mb-1">
                        {item.category} · {item.readingMinutes} min read
                      </p>
                      <p className="font-semibold text-slate-900 dark:text-white group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors leading-snug mb-1.5">
                        {item.title}
                      </p>
                      <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-2">
                        {item.summary}
                      </p>
                    </a>
                    {isAdmin && onEditArticle && (
                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                        <button
                          type="button"
                          onClick={() => onEditArticle(item)}
                          className="inline-flex items-center gap-1 min-h-[32px] px-2.5 rounded-lg bg-blue-600/15 hover:bg-blue-600/25 border border-blue-500/30 text-xs font-medium text-blue-700 dark:text-blue-300 transition-colors cursor-pointer"
                          aria-label={`Edit ${item.title}`}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-orange-600 dark:text-orange-400 mb-2">
            <GraduationCap className="w-4 h-4" />
            Automotive Tips & Learning Center
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white tracking-tight">
            Build Real Mechanical Confidence
          </h1>
          <p className="mt-2 text-slate-600 dark:text-slate-400 text-base leading-relaxed">
            Practical, beginner-friendly articles covering maintenance schedules, diagnostics, tools, electrical basics, and smart ownership habits.
          </p>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              sectionTab === 'reference'
                ? 'Search FAQ, glossary & safety...'
                : 'Search tips & articles...'
            }
            className="w-full min-h-[42px] pl-10 pr-4 rounded-xl bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-orange-500"
          />
        </div>
      </div>

      {/* Section Switcher: Articles vs FAQ & Glossary */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-[#131720] border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setSectionTab('articles')}
            className={`min-h-[38px] px-4 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
              sectionTab === 'articles'
                ? 'bg-white dark:bg-[#1D2432] text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Articles ({articles.length})
          </button>
          <button
            type="button"
            onClick={() => setSectionTab('reference')}
            className={`min-h-[38px] px-4 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
              sectionTab === 'reference'
                ? 'bg-white dark:bg-[#1D2432] text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            FAQ &amp; Glossary{faqLoaded ? ` (${faqItems.length})` : ''}
          </button>
        </div>

        {sectionTab === 'reference' && (
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {([
              { id: 'all', label: 'All' },
              { id: 'faq', label: 'FAQ' },
              { id: 'glossary', label: 'Glossary' },
              { id: 'safety', label: 'Safety' },
            ] as const).map((tab) => {
              const active = faqKindFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFaqKindFilter(tab.id)}
                  className={`min-h-[36px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#F97316] border-[#F97316] text-white'
                      : 'bg-white dark:bg-[#131720] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-orange-400/50'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {sectionTab === 'reference' ? (
        !faqLoaded ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-32 rounded-2xl bg-slate-100 dark:bg-[#131720] border border-slate-200 dark:border-slate-800 animate-pulse"
              />
            ))}
          </div>
        ) : filteredFaqItems.length === 0 ? (
          <div className="bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center max-w-2xl mx-auto">
            <HelpCircle className="w-10 h-10 text-slate-400 mx-auto mb-3" />
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white mb-2">
              {faqItems.length === 0
                ? 'No FAQ or glossary entries published yet'
                : 'No matching entries found'}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {faqItems.length === 0
                ? 'Entries added in the Admin FAQ & Glossary editor will appear here automatically.'
                : 'Try clearing your search or switching the entry type filter above.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredFaqItems.map((item) => {
              const isSafety = item.kind === 'safety';
              const isGlossary = item.kind === 'glossary';
              return (
                <article
                  key={item.id}
                  className={`rounded-2xl p-5 border space-y-2 ${
                    isSafety
                      ? 'bg-rose-50/70 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30'
                      : 'bg-white dark:bg-[#131720] border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span
                      className={`inline-flex items-center gap-1 font-semibold uppercase tracking-wide ${
                        isSafety
                          ? 'text-rose-600 dark:text-rose-400'
                          : isGlossary
                            ? 'text-blue-600 dark:text-blue-400'
                            : 'text-orange-600 dark:text-orange-400'
                      }`}
                    >
                      {isSafety ? (
                        <ShieldAlert className="w-3.5 h-3.5" />
                      ) : isGlossary ? (
                        <BookOpen className="w-3.5 h-3.5" />
                      ) : (
                        <HelpCircle className="w-3.5 h-3.5" />
                      )}
                      {item.kind}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">{item.category}</span>
                  </div>
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white leading-snug">
                    {item.title}
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                    {item.body}
                  </p>
                </article>
              );
            })}
          </div>
        )
      ) : (
        <>
          {/* Category Filter Strip */}
          <div className="flex items-center gap-2 overflow-x-auto pb-2 no-scrollbar">
            {(['All', 'Saved', ...categoryTabs] as const).map((cat) => {
              const active = selectedCategory === cat;
              const count =
                cat === 'All'
                  ? articles.length
                  : cat === 'Saved'
                    ? bookmarkedIds.length
                    : categoryCounts.get(normalizeCat(cat)) || 0;
              const label =
                count > 0 || cat === 'All' || cat === 'Saved' ? `${cat} (${count})` : cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`min-h-[38px] px-3.5 rounded-xl text-sm font-medium whitespace-nowrap border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#F97316] border-[#F97316] text-white'
                      : count > 0 || cat === 'All' || cat === 'Saved'
                        ? 'bg-white dark:bg-[#131720] border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 hover:border-orange-400/50'
                        : 'bg-white dark:bg-[#131720] border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:border-orange-400/50'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-80 rounded-2xl bg-slate-100 dark:bg-[#131720] border border-slate-200 dark:border-slate-800 animate-pulse"
                />
              ))}
            </div>
          ) : filteredArticles.length === 0 ? (
            <div className="bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center max-w-2xl mx-auto">
              <BookOpen className="w-10 h-10 text-slate-400 mx-auto mb-3" />
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white mb-2">
                {articles.length === 0
                  ? 'Learning Center articles are coming soon'
                  : selectedCategory !== 'All' && selectedCategory !== 'Saved'
                    ? `No articles in ${selectedCategory} yet`
                    : 'No matching articles found'}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mb-5">
                {articles.length === 0
                  ? 'Our editorial library is ready to grow. Once articles are published from the Admin Console, they will appear here organized by topic.'
                  : 'Try clearing your search filter or browsing another automotive topic above.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                {articles.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory('All');
                      setSearchQuery('');
                    }}
                    className="min-h-[40px] px-4 rounded-xl bg-slate-100 dark:bg-[#1D2432] text-sm font-medium text-slate-900 dark:text-white hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                  >
                    Reset filters
                  </button>
                )}
                {isAdmin && onOpenAdminArticles && (
                  <button
                    type="button"
                    onClick={onOpenAdminArticles}
                    className="min-h-[40px] px-4 rounded-xl bg-[#F97316] text-sm font-semibold text-white hover:bg-[#EA580C] transition-colors cursor-pointer"
                  >
                    Publish an article in Admin
                  </button>
                )}
              </div>
            </div>
          ) : (() => {
            const renderArticleCard = (article: Article, idx: number) => {
              const isSaved = bookmarkedIds.includes(article.id);
              const imageSrc = article.imageUrl || FALLBACK_IMAGES[idx % FALLBACK_IMAGES.length];
              const articleSlug = article.slug || article.id;
              const articleHref = `/tips/${encodeURIComponent(articleSlug)}`;
              return (
                <article
                  key={article.id}
                  className="group bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 hover:border-orange-500/50 rounded-2xl overflow-hidden flex flex-col transition-all duration-200 shadow-sm hover:shadow-md"
                >
                  <a
                    href={articleHref}
                    onClick={handleArticleAnchorClick(articleSlug)}
                    className="aspect-[16/10] w-full bg-slate-100 dark:bg-[#0B0D10] overflow-hidden block"
                  >
                    <MediaImage
                      src={imageSrc}
                      alt={article.imageAlt || article.title}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  </a>
                  <div className="p-5 flex-1 flex flex-col">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 mb-2">
                      <span className="font-semibold text-orange-600 dark:text-orange-400 truncate">
                        {article.category}
                      </span>
                      <span className="tabular-nums whitespace-nowrap">{article.readingMinutes} min read</span>
                    </div>
                    <a
                      href={articleHref}
                      onClick={handleArticleAnchorClick(articleSlug)}
                      className="text-left font-display text-lg font-bold text-slate-900 dark:text-white group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors leading-snug mb-2 block"
                    >
                      {article.title}
                    </a>
                    <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-3 leading-relaxed mb-4 flex-1">
                      {article.summary}
                    </p>
                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                      <a
                        href={articleHref}
                        onClick={handleArticleAnchorClick(articleSlug)}
                        className="inline-flex items-center gap-1 text-sm font-semibold text-slate-900 dark:text-white hover:text-orange-600 dark:hover:text-orange-400"
                      >
                        Read article
                        <ArrowRight className="w-4 h-4" />
                      </a>
                      <div className="flex items-center gap-2">
                        {isAdmin && onEditArticle && (
                          <button
                            type="button"
                            onClick={() => onEditArticle(article)}
                            className="inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-lg bg-blue-600/15 hover:bg-blue-600/25 border border-blue-500/30 text-xs font-medium text-blue-700 dark:text-blue-300 transition-colors cursor-pointer"
                            aria-label={`Edit ${article.title}`}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            Edit
                          </button>
                        )}
                        <button
                          type="button"
                          aria-label={isSaved ? 'Remove bookmark' : 'Bookmark article'}
                          onClick={() => handleToggleBookmark(article.id)}
                          className={`min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                            isSaved
                              ? 'bg-orange-500/15 border-orange-500/40 text-orange-600 dark:text-orange-300'
                              : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:text-orange-500'
                          }`}
                        >
                          {isSaved ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            };

            const showGroupedView = selectedCategory === 'All' && !searchQuery.trim();
            if (!showGroupedView) {
              return (
                <section className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                    <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                      {searchQuery.trim()
                        ? `Search Results (${filteredArticles.length})`
                        : selectedCategory === 'Saved'
                          ? `Saved Articles (${filteredArticles.length})`
                          : `${selectedCategory} (${filteredArticles.length})`}
                    </h2>
                    {selectedCategory !== 'All' && (
                      <button
                        type="button"
                        onClick={() => setSelectedCategory('All')}
                        className="text-xs font-semibold text-orange-600 dark:text-orange-400 hover:underline cursor-pointer"
                      >
                        View all sections
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredArticles.map((article, idx) => renderArticleCard(article, idx))}
                  </div>
                </section>
              );
            }

            return (
              <div className="space-y-10">
                {featuredSectionArticles.length > 0 && (
                  <section className="space-y-4">
                    <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
                      <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                        Featured Tips
                      </h2>
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                        {featuredSectionArticles.length}{' '}
                        {featuredSectionArticles.length === 1 ? 'article' : 'articles'}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {featuredSectionArticles.map((article, idx) => renderArticleCard(article, idx))}
                    </div>
                  </section>
                )}

                {groupedSections.map((group) => (
                  <section key={group.label} className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
                      <div className="flex items-baseline gap-2.5">
                        <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                          {group.label}
                        </h2>
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                          {group.items.length} {group.items.length === 1 ? 'article' : 'articles'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedCategory(group.label)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-orange-600 dark:text-orange-400 hover:underline cursor-pointer"
                      >
                        View section
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {group.items.map((article, idx) => renderArticleCard(article, idx))}
                    </div>
                  </section>
                ))}
              </div>
            );
          })()}
        </>
      )}
    </div>
  );
}
