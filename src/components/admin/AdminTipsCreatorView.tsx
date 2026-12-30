import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  CheckCircle2,
  Copy,
  Edit3,
  Eye,
  FileText,
  Image as ImageIcon,
  Lightbulb,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Table2,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { isLibraryArticleId } from '../../data/automotiveTipsLibrary';
import {
  adminDeleteArticle,
  adminFetchAllArticles,
  adminSaveArticle,
  slugifyArticleTitle,
} from '../../services/platformService';
import {
  assistTipsArticle,
  fetchCustomArticleCategories,
  generateTipsArticle,
  generateTipsIdeas,
  generateTipsImageSuggestions,
  refreshTipsSeo,
  saveCustomArticleCategories,
} from '../../services/tipsCreatorService';
import { uploadRepairPhoto } from '../../services/uploadService';
import type { Article } from '../../types/repair';
import {
  ARTICLE_LENGTH_OPTIONS,
  ARTICLE_WRITING_STYLES,
  type ArticleLengthOption,
  type ArticleWritingStyle,
  TIPS_CREATOR_CATEGORIES,
  type TipsArticleDraftState,
  type TipsArticleSection,
  type TipsAssistAction,
  type TipsPublicationStatus,
  type TipsTopicIdea,
} from '../../types/tipsCreator';
import {
  buildRealSiteLinkPool,
  countDraftWords,
  createEmptyDraft,
  estimateDraftReadingMinutes,
  evaluateSeoChecklist,
  makeSectionId,
  parseMarkdownToDraftSections,
  serializeDraftToMarkdown,
  serializeFaqsToJson,
} from '../../utils/tipsArticleMarkdown';
import { MediaImage } from '../MediaImage';
import { AdminTipsCreatorPreviewModal } from './AdminTipsCreatorPreviewModal';

type CreatorTab = 'dashboard' | 'generator' | 'editor' | 'ideas';

const TOPIC_EXAMPLES = [
  '10 Things Every Car Owner Should Know',
  'Simple Tricks to Make Your Car Battery Last Longer',
  'Things You Should Never Do to Your Car',
  'How to Keep Your Car Running Smoothly',
  'Dashboard Warning Lights Explained Simply',
  'Smart Ways to Save Money on Car Maintenance',
];

const AI_TOOLBAR_ACTIONS: Array<{
  action: TipsAssistAction;
  label: string;
  target: 'section' | 'intro' | 'conclusion' | 'faqs';
}> = [
  { action: 'improve_writing', label: 'Improve Writing', target: 'section' },
  { action: 'make_natural', label: 'Make More Natural', target: 'section' },
  { action: 'make_engaging', label: 'Make More Engaging', target: 'section' },
  { action: 'simplify', label: 'Simplify Explanation', target: 'section' },
  { action: 'add_more_tips', label: 'Add More Tips', target: 'section' },
  { action: 'expand_section', label: 'Expand This Section', target: 'section' },
  { action: 'shorten_section', label: 'Shorten This Section', target: 'section' },
  { action: 'improve_intro', label: 'Improve Introduction', target: 'intro' },
  { action: 'generate_faqs', label: 'Generate FAQs', target: 'faqs' },
  { action: 'improve_conclusion', label: 'Improve Conclusion', target: 'conclusion' },
];

export function AdminTipsCreatorView({
  adminUid,
  adminName,
  onChanged,
  initialEditArticle = null,
  editArticleNonce = 0,
  initialGapPrefill = null,
  gapPrefillNonce = 0,
}: {
  adminUid: string;
  adminName: string;
  onChanged?: () => void;
  initialEditArticle?: Article | null;
  editArticleNonce?: number;
  initialGapPrefill?: {
    topic: string;
    category: string;
    primaryKeyword: string;
    secondaryKeywords: string[];
    outline: string[];
  } | null;
  gapPrefillNonce?: number;
}) {
  const [activeTab, setActiveTab] = useState<CreatorTab>('dashboard');
  const [articles, setArticles] = useState<Article[]>([]);
  const [customCategories, setCustomCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Dashboard filters
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<'all' | TipsPublicationStatus>('all');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  // Generator state (strictly general automotive — NO vehicle selectors)
  const [genTopic, setGenTopic] = useState('');
  const [genCategory, setGenCategory] = useState<string>(TIPS_CREATOR_CATEGORIES[0]);
  const [genLength, setGenLength] = useState<ArticleLengthOption>('standard');
  const [genStyle, setGenStyle] = useState<ArticleWritingStyle>('Friendly and conversational');
  const [genInstructions, setGenInstructions] = useState('');
  const [genOutline, setGenOutline] = useState<string[]>([]);
  const [generating, setGenerating] = useState(false);

  // Custom category manager
  const [showCatManager, setShowCatManager] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [savingCats, setSavingCats] = useState(false);

  // Editor state
  const [draft, setDraft] = useState<TipsArticleDraftState>(() => createEmptyDraft());
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const [editorRailTab, setEditorRailTab] = useState<'seo' | 'images' | 'publish'>('seo');
  const [assistPrompt, setAssistPrompt] = useState('');
  const [assistingKey, setAssistingKey] = useState<string | null>(null);
  const [refreshingSeo, setRefreshingSeo] = useState(false);
  const [loadingImages, setLoadingImages] = useState(false);
  const [uploadingHero, setUploadingHero] = useState(false);
  const [uploadingSectionId, setUploadingSectionId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [autosaveState, setAutosaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [lastSavedSignature, setLastSavedSignature] = useState<string>('');
  const [showPreview, setShowPreview] = useState(false);
  const [previewDraft, setPreviewDraft] = useState<TipsArticleDraftState | null>(null);
  const [structureNote, setStructureNote] = useState('');

  // Inline hyperlink helper
  const [linkModalSecId, setLinkModalSecId] = useState<string | null>(null);
  const [linkLabel, setLinkLabel] = useState('');
  const [linkUrl, setLinkUrl] = useState('');

  // Ideas state
  const [ideaCategory, setIdeaCategory] = useState<string>('');
  const [ideaTheme, setIdeaTheme] = useState('');
  const [ideas, setIdeas] = useState<TipsTopicIdea[]>([]);
  const [loadingIdeas, setLoadingIdeas] = useState(false);

  const heroFileRef = useRef<HTMLInputElement | null>(null);
  const handledEditNonceRef = useRef<number>(0);
  const handledGapNonceRef = useRef<number>(0);

  const allCategories = useMemo(
    () => Array.from(new Set<string>([...TIPS_CREATOR_CATEGORIES, ...customCategories])),
    [customCategories],
  );

  const siteLinkPool = useMemo(() => buildRealSiteLinkPool(articles), [articles]);
  const seoEvaluation = useMemo(() => evaluateSeoChecklist(draft), [draft]);
  const wordCount = useMemo(() => countDraftWords(draft), [draft]);

  const draftSignature = useMemo(
    () =>
      JSON.stringify({
        id: draft.id || '',
        title: draft.title,
        slug: draft.slug,
        category: draft.category,
        summary: draft.summary,
        introduction: draft.introduction,
        sections: draft.sections,
        faqs: draft.faqs,
        conclusion: draft.conclusion,
        imageUrl: draft.imageUrl,
        imageAlt: draft.imageAlt,
        imageCaption: draft.imageCaption,
        seoTitle: draft.seoTitle,
        metaDescription: draft.metaDescription,
        primaryKeyword: draft.primaryKeyword,
        secondaryKeywords: draft.secondaryKeywords,
        tags: draft.tags,
        featured: draft.featured,
        publicationStatus: draft.publicationStatus,
        scheduledFor: draft.scheduledFor,
      }),
    [draft],
  );

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [rows, cats] = await Promise.all([
        adminFetchAllArticles(),
        fetchCustomArticleCategories(),
      ]);
      setArticles(rows);
      setCustomCategories(cats);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load articles.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 3600);
  };

  // Persist helper used by manual actions & autosave
  const persistDraft = useCallback(
    async (
      targetDraft: TipsArticleDraftState,
      statusOverride?: TipsPublicationStatus,
      isAuto = false,
    ): Promise<string | null> => {
      const cleanTitle = targetDraft.title.trim();
      const bodyMd = serializeDraftToMarkdown(targetDraft);
      if (cleanTitle.length < 4 || bodyMd.length < 20) {
        if (!isAuto) {
          setError('Add a title (4+ characters) and article content (20+ characters) before saving.');
        }
        return null;
      }

      const nextStatus: TipsPublicationStatus = statusOverride || targetDraft.publicationStatus;
      const summaryFallback =
        targetDraft.summary.trim() ||
        targetDraft.metaDescription.trim() ||
        targetDraft.introduction.trim().slice(0, 220) ||
        cleanTitle;

      const evalScore = evaluateSeoChecklist(targetDraft).score;
      const readMins = estimateDraftReadingMinutes(targetDraft);

      if (isAuto) {
        setAutosaveState('saving');
      } else {
        setSaving(true);
        setError(null);
      }

      try {
        const savedId = await adminSaveArticle(
          {
            id: targetDraft.id,
            title: cleanTitle,
            slug: targetDraft.slug || slugifyArticleTitle(cleanTitle),
            category: targetDraft.category,
            summary: summaryFallback.slice(0, 320),
            body: bodyMd,
            imageUrl: targetDraft.imageUrl,
            readingMinutes: readMins,
            published: nextStatus === 'published',
            featured: targetDraft.featured,
            tags: targetDraft.tags,
            imageAlt: targetDraft.imageAlt,
            imageCaption: targetDraft.imageCaption,
            seoTitle: targetDraft.seoTitle,
            metaDescription: targetDraft.metaDescription,
            primaryKeyword: targetDraft.primaryKeyword,
            secondaryKeywords: targetDraft.secondaryKeywords,
            faqsJson: serializeFaqsToJson(targetDraft.faqs),
            publicationStatus: nextStatus,
            scheduledFor: nextStatus === 'scheduled' ? targetDraft.scheduledFor : '',
            publishedAt:
              nextStatus === 'published'
                ? targetDraft.publishedAt || new Date().toISOString()
                : targetDraft.publishedAt,
            seoScore: evalScore,
          },
          adminUid,
          adminName || 'Admin',
        );

        const updatedDraft: TipsArticleDraftState = {
          ...targetDraft,
          id: savedId,
          slug: targetDraft.slug || slugifyArticleTitle(cleanTitle),
          summary: summaryFallback.slice(0, 320),
          readingMinutes: readMins,
          publicationStatus: nextStatus,
          publishedAt:
            nextStatus === 'published'
              ? targetDraft.publishedAt || new Date().toISOString()
              : targetDraft.publishedAt,
          updatedAt: new Date().toISOString(),
        };

        setDraft(updatedDraft);
        setLastSavedSignature(
          JSON.stringify({
            id: updatedDraft.id || '',
            title: updatedDraft.title,
            slug: updatedDraft.slug,
            category: updatedDraft.category,
            summary: updatedDraft.summary,
            introduction: updatedDraft.introduction,
            sections: updatedDraft.sections,
            faqs: updatedDraft.faqs,
            conclusion: updatedDraft.conclusion,
            imageUrl: updatedDraft.imageUrl,
            imageAlt: updatedDraft.imageAlt,
            imageCaption: updatedDraft.imageCaption,
            seoTitle: updatedDraft.seoTitle,
            metaDescription: updatedDraft.metaDescription,
            primaryKeyword: updatedDraft.primaryKeyword,
            secondaryKeywords: updatedDraft.secondaryKeywords,
            tags: updatedDraft.tags,
            featured: updatedDraft.featured,
            publicationStatus: updatedDraft.publicationStatus,
            scheduledFor: updatedDraft.scheduledFor,
          }),
        );

        if (isAuto) {
          setAutosaveState('saved');
        } else {
          flashNotice(
            nextStatus === 'published'
              ? 'Article published to Learning Center.'
              : nextStatus === 'scheduled'
                ? 'Article scheduled.'
                : targetDraft.id
                  ? 'Article changes saved.'
                  : 'Draft saved.',
          );
          const refreshed = await adminFetchAllArticles();
          setArticles(refreshed);
          onChanged?.();
        }
        return savedId;
      } catch (err) {
        if (isAuto) {
          setAutosaveState('error');
        } else {
          setError(err instanceof Error ? err.message : 'Unable to save article.');
        }
        return null;
      } finally {
        if (!isAuto) setSaving(false);
      }
    },
    [adminName, adminUid, onChanged],
  );

  // Debounced autosave while editing an existing or started article
  useEffect(() => {
    if (activeTab !== 'editor') return;
    if (!draft.id) return; // Avoid auto-creating orphan drafts before first manual save/generate
    if (!draftSignature || draftSignature === lastSavedSignature) return;
    if (saving || assistingKey) return;

    const timer = window.setTimeout(() => {
      void persistDraft(draft, undefined, true);
    }, 2800);
    return () => window.clearTimeout(timer);
  }, [activeTab, assistingKey, draft, draftSignature, lastSavedSignature, persistDraft, saving]);

  // Dashboard metrics
  const stats = useMemo(() => {
    const now = Date.now();
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    const published = articles.filter((a) => a.published).length;
    const drafts = articles.filter((a) => !a.published).length;
    const recentlyCreated = articles.filter(
      (a) => now - new Date(a.createdAt).getTime() <= sevenDaysMs,
    ).length;
    const recentlyUpdated = articles.filter(
      (a) => now - new Date(a.updatedAt).getTime() <= sevenDaysMs,
    ).length;
    return { total: articles.length, published, drafts, recentlyCreated, recentlyUpdated };
  }, [articles]);

  const filteredArticles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return articles.filter((a) => {
      const status: TipsPublicationStatus =
        a.publicationStatus || (a.published ? 'published' : 'draft');
      if (statusFilter !== 'all' && status !== statusFilter) return false;
      if (categoryFilter !== 'All' && a.category !== categoryFilter) return false;
      if (!q) return true;
      return `${a.title} ${a.category} ${a.summary} ${a.primaryKeyword || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [articles, categoryFilter, search, statusFilter]);

  const openArticleInEditor = useCallback((article: Article) => {
    const parsed = parseMarkdownToDraftSections(article);
    setDraft(parsed);
    setSelectedSectionId(parsed.sections[0]?.id || null);
    setStructureNote('');
    setAutosaveState('idle');
    setLastSavedSignature(
      JSON.stringify({
        id: parsed.id || '',
        title: parsed.title,
        slug: parsed.slug,
        category: parsed.category,
        summary: parsed.summary,
        introduction: parsed.introduction,
        sections: parsed.sections,
        faqs: parsed.faqs,
        conclusion: parsed.conclusion,
        imageUrl: parsed.imageUrl,
        imageAlt: parsed.imageAlt,
        imageCaption: parsed.imageCaption,
        seoTitle: parsed.seoTitle,
        metaDescription: parsed.metaDescription,
        primaryKeyword: parsed.primaryKeyword,
        secondaryKeywords: parsed.secondaryKeywords,
        tags: parsed.tags,
        featured: parsed.featured,
        publicationStatus: parsed.publicationStatus,
        scheduledFor: parsed.scheduledFor,
      }),
    );
    setActiveTab('editor');
  }, []);

  useEffect(() => {
    if (!initialEditArticle || !editArticleNonce) return;
    if (handledEditNonceRef.current === editArticleNonce) return;
    handledEditNonceRef.current = editArticleNonce;
    openArticleInEditor(initialEditArticle);
  }, [initialEditArticle, editArticleNonce, openArticleInEditor]);

  useEffect(() => {
    if (!initialGapPrefill || !gapPrefillNonce) return;
    if (handledGapNonceRef.current === gapPrefillNonce) return;
    handledGapNonceRef.current = gapPrefillNonce;
    setGenTopic(initialGapPrefill.topic || '');
    const matchedCat = allCategories.find(
      (c) => c.toLowerCase() === (initialGapPrefill.category || '').toLowerCase(),
    );
    if (matchedCat) setGenCategory(matchedCat);
    setGenOutline(Array.isArray(initialGapPrefill.outline) ? initialGapPrefill.outline : []);
    const kwNote = [
      initialGapPrefill.primaryKeyword ? `Target primary keyword: ${initialGapPrefill.primaryKeyword}.` : '',
      initialGapPrefill.secondaryKeywords?.length
        ? `Include helpful context on: ${initialGapPrefill.secondaryKeywords.join(', ')}.`
        : '',
    ]
      .filter(Boolean)
      .join(' ');
    setGenInstructions(kwNote);
    setActiveTab('generator');
  }, [allCategories, gapPrefillNonce, initialGapPrefill]);

  const handleDuplicate = async (article: Article) => {
    setError(null);
    try {
      const copyTitle = `${article.title} (Copy)`.slice(0, 155);
      await adminSaveArticle(
        {
          title: copyTitle,
          slug: slugifyArticleTitle(`${article.slug}-copy-${Date.now().toString(36).slice(-4)}`),
          category: article.category,
          summary: article.summary,
          body: article.body,
          imageUrl: article.imageUrl,
          readingMinutes: article.readingMinutes,
          published: false,
          featured: false,
          tags: article.tags,
          imageAlt: article.imageAlt,
          imageCaption: article.imageCaption,
          seoTitle: article.seoTitle,
          metaDescription: article.metaDescription,
          primaryKeyword: article.primaryKeyword,
          secondaryKeywords: article.secondaryKeywords,
          faqsJson: article.faqsJson,
          publicationStatus: 'draft',
          seoScore: article.seoScore,
        },
        adminUid,
        adminName || 'Admin',
      );
      flashNotice('Article duplicated as draft.');
      await loadAll();
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to duplicate article.');
    }
  };

  const handleTogglePublish = async (article: Article) => {
    setError(null);
    const nextPub = !article.published;
    try {
      await adminSaveArticle(
        {
          id: article.id,
          title: article.title,
          slug: article.slug,
          category: article.category,
          summary: article.summary,
          body: article.body,
          imageUrl: article.imageUrl,
          readingMinutes: article.readingMinutes,
          published: nextPub,
          featured: article.featured,
          tags: article.tags,
          imageAlt: article.imageAlt,
          imageCaption: article.imageCaption,
          seoTitle: article.seoTitle,
          metaDescription: article.metaDescription,
          primaryKeyword: article.primaryKeyword,
          secondaryKeywords: article.secondaryKeywords,
          faqsJson: article.faqsJson,
          publicationStatus: nextPub ? 'published' : 'draft',
          publishedAt: nextPub ? new Date().toISOString() : article.publishedAt,
          seoScore: article.seoScore,
        },
        adminUid,
        adminName || 'Admin',
      );
      flashNotice(nextPub ? 'Article published.' : 'Article unpublished (moved to draft).');
      await loadAll();
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update publication status.');
    }
  };

  const handleDeleteConfirm = async (id: string) => {
    setError(null);
    try {
      const target = articles.find((a) => a.id === id);
      if (target && isLibraryArticleId(id)) {
        await adminSaveArticle(
          {
            id: target.id,
            title: target.title,
            slug: target.slug,
            category: target.category,
            summary: target.summary,
            body: target.body,
            imageUrl: target.imageUrl,
            readingMinutes: target.readingMinutes,
            published: false,
            featured: false,
            tags: target.tags,
            imageAlt: target.imageAlt,
            imageCaption: target.imageCaption,
            seoTitle: target.seoTitle,
            metaDescription: target.metaDescription,
            primaryKeyword: target.primaryKeyword,
            secondaryKeywords: target.secondaryKeywords,
            faqsJson: target.faqsJson,
            publicationStatus: 'draft',
            seoScore: target.seoScore,
          },
          adminUid,
          adminName || 'Admin',
        );
        setPendingDeleteId(null);
        flashNotice('Library guide moved to Draft and hidden from Automotive Tips.');
      } else {
        await adminDeleteArticle(id);
        setPendingDeleteId(null);
        if (draft.id === id) {
          setDraft(createEmptyDraft());
        }
        flashNotice('Article deleted.');
      }
      await loadAll();
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete article.');
    }
  };

  const handleAddCategory = async () => {
    const clean = newCategoryName.trim().slice(0, 50);
    if (clean.length < 2) return;
    if (allCategories.some((c) => c.toLowerCase() === clean.toLowerCase())) {
      setNewCategoryName('');
      return;
    }
    setSavingCats(true);
    setError(null);
    try {
      const updated = await saveCustomArticleCategories([...customCategories, clean], adminUid);
      setCustomCategories(updated);
      setGenCategory(clean);
      setNewCategoryName('');
      flashNotice(`Added category "${clean}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save custom category.');
    } finally {
      setSavingCats(false);
    }
  };

  const handleRemoveCustomCategory = async (name: string) => {
    setSavingCats(true);
    setError(null);
    try {
      const updated = await saveCustomArticleCategories(
        customCategories.filter((c) => c !== name),
        adminUid,
      );
      setCustomCategories(updated);
      if (genCategory === name) setGenCategory(TIPS_CREATOR_CATEGORIES[0]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove custom category.');
    } finally {
      setSavingCats(false);
    }
  };

  const handleGenerateArticle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (genTopic.trim().length < 4) {
      setError('Enter an article topic (at least 4 characters).');
      return;
    }
    setGenerating(true);
    setError(null);
    try {
      const generated = await generateTipsArticle({
        topic: genTopic.trim(),
        category: genCategory,
        length: genLength,
        style: genStyle,
        additionalInstructions: genInstructions.trim(),
        suggestedOutline: genOutline,
        siteLinks: siteLinkPool,
      });

      const nextDraft: TipsArticleDraftState = {
        title: generated.title,
        slug: generated.seo.slug || slugifyArticleTitle(generated.title),
        category: genCategory || generated.category,
        tags: generated.tags || [],
        summary: generated.seo.excerpt || generated.introduction.slice(0, 220),
        introduction: generated.introduction,
        sections: generated.sections,
        faqs: generated.faqs || [],
        conclusion: generated.conclusion,
        imageUrl: '',
        imageAlt: generated.seo.imageAlt || generated.title,
        imageCaption: generated.imageSuggestions[0]?.caption || '',
        seoTitle: generated.seo.seoTitle || generated.title,
        metaDescription: generated.seo.metaDescription || '',
        primaryKeyword: generated.seo.primaryKeyword || '',
        secondaryKeywords: generated.seo.secondaryKeywords || [],
        internalLinks: generated.seo.internalLinks || [],
        imageSuggestions: generated.imageSuggestions || [],
        readingMinutes: generated.readingMinutes || 4,
        featured: false,
        publicationStatus: 'draft',
        scheduledFor: '',
        publishedAt: '',
      };

      setDraft(nextDraft);
      setSelectedSectionId(nextDraft.sections[0]?.id || null);
      setStructureNote(generated.structureNote || '');
      setLastSavedSignature('');
      setAutosaveState('idle');
      setActiveTab('editor');
      flashNotice('Draft generated! Review, customize, and publish when ready.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate article.');
    } finally {
      setGenerating(false);
    }
  };

  // Section helpers
  const updateSection = (id: string, updater: (sec: TipsArticleSection) => TipsArticleSection) => {
    setDraft((prev) => ({
      ...prev,
      sections: prev.sections.map((s) => (s.id === id ? updater(s) : s)),
    }));
  };

  const addSection = (level: 2 | 3 = 2) => {
    const newSec: TipsArticleSection = {
      id: makeSectionId(),
      heading: level === 2 ? 'New Section' : 'Sub-point',
      headingLevel: level,
      paragraphs: [''],
      listType: 'none',
      listItems: [],
      table: null,
    };
    setDraft((prev) => ({ ...prev, sections: [...prev.sections, newSec] }));
    setSelectedSectionId(newSec.id);
  };

  const removeSection = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      sections: prev.sections.filter((s) => s.id !== id),
    }));
    if (selectedSectionId === id) setSelectedSectionId(null);
  };

  const moveSection = (idx: number, dir: -1 | 1) => {
    setDraft((prev) => {
      const next = [...prev.sections];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return { ...prev, sections: next };
    });
  };

  // Targeted AI assist — NEVER overwrites unrelated sections
  const runAiAssist = async (action: TipsAssistAction, targetSectionOverride?: TipsArticleSection) => {
    const section =
      targetSectionOverride ||
      draft.sections.find((s) => s.id === selectedSectionId) ||
      draft.sections[0];

    const key = `${action}:${section?.id || 'global'}`;
    setAssistingKey(key);
    setError(null);

    try {
      const otherHeadings = draft.sections
        .filter((s) => s.id !== section?.id)
        .map((s) => s.heading)
        .filter(Boolean);

      if (action === 'generate_faqs') {
        const res = await assistTipsArticle({
          action,
          articleTitle: draft.title,
          style: genStyle,
          customPrompt: assistPrompt.trim(),
          targetText: draft.summary || draft.introduction,
          existingHeadings: draft.sections.map((s) => s.heading).filter(Boolean),
        });
        if (res.kind === 'faqs') {
          setDraft((prev) => ({ ...prev, faqs: [...prev.faqs, ...res.faqs].slice(0, 10) }));
          flashNotice(`Added ${res.faqs.length} FAQ item${res.faqs.length === 1 ? '' : 's'}.`);
        }
        return;
      }

      if (action === 'improve_intro') {
        const res = await assistTipsArticle({
          action,
          articleTitle: draft.title,
          style: genStyle,
          customPrompt: assistPrompt.trim(),
          targetText: draft.introduction || draft.summary || draft.title,
          existingHeadings: draft.sections.map((s) => s.heading).filter(Boolean),
        });
        if (res.kind === 'text') {
          setDraft((prev) => ({ ...prev, introduction: res.text }));
          flashNotice('Introduction updated.');
        }
        return;
      }

      if (action === 'improve_conclusion') {
        const res = await assistTipsArticle({
          action,
          articleTitle: draft.title,
          style: genStyle,
          customPrompt: assistPrompt.trim(),
          targetText: draft.conclusion || draft.summary || draft.title,
          existingHeadings: draft.sections.map((s) => s.heading).filter(Boolean),
        });
        if (res.kind === 'text') {
          setDraft((prev) => ({ ...prev, conclusion: res.text }));
          flashNotice('Conclusion updated.');
        }
        return;
      }

      if (!section) {
        setError('Select or add a section first before running section-level AI editing.');
        return;
      }

      const res = await assistTipsArticle({
        action,
        articleTitle: draft.title,
        style: genStyle,
        customPrompt: assistPrompt.trim(),
        targetHeading: section.heading,
        targetText: section.paragraphs.join('\n\n'),
        targetListItems: section.listItems || [],
        existingHeadings: otherHeadings,
      });

      if (res.kind === 'section') {
        updateSection(section.id, (prev) => ({
          ...prev,
          heading: res.section.heading || prev.heading,
          paragraphs: res.section.paragraphs.length > 0 ? res.section.paragraphs : prev.paragraphs,
          listType: res.section.listType,
          listItems: res.section.listItems,
        }));
        flashNotice(`Updated "${section.heading}" without changing other sections.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI editing action failed.');
    } finally {
      setAssistingKey(null);
    }
  };

  const handleRefreshSeo = async () => {
    setRefreshingSeo(true);
    setError(null);
    try {
      const seo = await refreshTipsSeo({
        title: draft.title,
        category: draft.category,
        summary: draft.summary,
        headings: draft.sections.map((s) => s.heading).filter(Boolean),
        contentSnippet: serializeDraftToMarkdown(draft).slice(0, 3200),
        siteLinks: siteLinkPool,
      });
      setDraft((prev) => ({
        ...prev,
        seoTitle: seo.seoTitle,
        metaDescription: seo.metaDescription,
        slug: seo.slug || prev.slug,
        primaryKeyword: seo.primaryKeyword,
        secondaryKeywords: seo.secondaryKeywords,
        summary: seo.excerpt || prev.summary,
        imageAlt: seo.imageAlt || prev.imageAlt,
        internalLinks: seo.internalLinks,
      }));
      flashNotice('SEO metadata refreshed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not refresh SEO metadata.');
    } finally {
      setRefreshingSeo(false);
    }
  };

  const handleFetchImageSuggestions = async () => {
    setLoadingImages(true);
    setError(null);
    try {
      const suggestions = await generateTipsImageSuggestions({
        title: draft.title,
        category: draft.category,
        headings: draft.sections.map((s) => s.heading).filter(Boolean),
      });
      setDraft((prev) => ({ ...prev, imageSuggestions: suggestions }));
      flashNotice(`Generated ${suggestions.length} image suggestions.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load image suggestions.');
    } finally {
      setLoadingImages(false);
    }
  };

  const handleHeroUpload = async (file: File) => {
    setUploadingHero(true);
    setError(null);
    try {
      const url = await uploadRepairPhoto(file, { folder: 'photos', maxDimension: 1200 });
      setDraft((prev) => ({ ...prev, imageUrl: url }));
      flashNotice('Featured image uploaded.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Featured image upload failed.');
    } finally {
      setUploadingHero(false);
    }
  };

  const handleSectionImageUpload = async (sectionId: string, file: File) => {
    setUploadingSectionId(sectionId);
    setError(null);
    try {
      const url = await uploadRepairPhoto(file, { folder: 'photos', maxDimension: 1200 });
      updateSection(sectionId, (sec) => ({
        ...sec,
        imageUrl: url,
        imageAlt: sec.imageAlt || sec.heading || draft.title,
      }));
      flashNotice('Section image uploaded.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Section image upload failed.');
    } finally {
      setUploadingSectionId(null);
    }
  };

  const handleInsertInternalLink = (label: string, url: string) => {
    const targetId = selectedSectionId || draft.sections[0]?.id;
    if (!targetId) {
      setDraft((prev) => ({
        ...prev,
        conclusion: `${prev.conclusion}\n\nRelated resource: [${label}](${url})`.trim(),
      }));
      flashNotice(`Added link to Conclusion.`);
      return;
    }
    updateSection(targetId, (sec) => {
      const paras = [...sec.paragraphs];
      const linkMd = `See also: [${label}](${url}).`;
      if (paras.length === 0) paras.push(linkMd);
      else paras[paras.length - 1] = `${paras[paras.length - 1]} ${linkMd}`.trim();
      return { ...sec, paragraphs: paras };
    });
    flashNotice(`Inserted link into "${draft.sections.find((s) => s.id === targetId)?.heading || 'section'}".`);
  };

  const handleGenerateIdeas = async () => {
    setLoadingIdeas(true);
    setError(null);
    try {
      const rows = await generateTipsIdeas({
        category: ideaCategory || undefined,
        theme: ideaTheme.trim() || undefined,
        existingTitles: articles.map((a) => a.title),
        categories: allCategories,
      });
      setIdeas(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate article ideas.');
    } finally {
      setLoadingIdeas(false);
    }
  };

  const launchIdeaInGenerator = (idea: TipsTopicIdea) => {
    setGenTopic(idea.title);
    setGenCategory(allCategories.includes(idea.category) ? idea.category : TIPS_CREATOR_CATEGORIES[0]);
    setGenOutline(idea.suggestedOutline);
    setGenInstructions(
      `Focus naturally on the primary keyword "${idea.primaryKeyword}". ${idea.shortDescription}`,
    );
    setActiveTab('generator');
  };

  const seoBadgeColor = (score?: number) => {
    if (score === undefined) return 'text-slate-400 bg-white/5 border-white/10';
    if (score >= 85) return 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30';
    if (score >= 55) return 'text-amber-300 bg-amber-500/10 border-amber-500/30';
    return 'text-rose-300 bg-rose-500/10 border-rose-500/30';
  };

  return (
    <div className="space-y-6">
      {/* Header & Tab Strip */}
      <div className="rounded-2xl border border-white/10 bg-[#0B0D10] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-[#E11D48]">
            <Sparkles className="w-3.5 h-3.5" />
            AudiDTC.com · General Automotive Content Studio
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
            AI Tips &amp; Tricks Article Creator
          </h2>
          <p className="text-sm text-slate-400 max-w-2xl">
            Write helpful, everyday automotive tips for any driver — no vehicle make, model, or engine setup required.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setDraft(createEmptyDraft(allCategories[0]));
              setSelectedSectionId(null);
              setLastSavedSignature('');
              setActiveTab('editor');
            }}
            className="min-h-[38px] px-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Blank Article
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('generator')}
            className="min-h-[38px] px-4 rounded-xl bg-[#BB0A30] hover:bg-[#9E0828] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-lg shadow-[#BB0A30]/20"
          >
            <Wand2 className="w-3.5 h-3.5" />
            Create With AI
          </button>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center gap-2 border-b border-white/10 pb-3">
        {(
          [
            { id: 'dashboard', label: 'Articles Dashboard', icon: FileText },
            { id: 'generator', label: 'AI Generator', icon: Sparkles },
            {
              id: 'editor',
              label: draft.id ? 'Article Editor (Saved)' : 'Article Editor',
              icon: Edit3,
            },
            { id: 'ideas', label: 'Topic Ideas', icon: Lightbulb },
          ] as const
        ).map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`min-h-[38px] px-4 rounded-xl text-sm font-medium inline-flex items-center gap-2 border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#BB0A30] border-[#BB0A30] text-white'
                  : 'bg-[#131720] border-white/10 text-slate-300 hover:border-white/25 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200 flex items-center justify-between gap-3">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-red-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {notice && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200 inline-flex items-center gap-2 w-full">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 1: DASHBOARD                                                  */}
      {/* ================================================================= */}
      {activeTab === 'dashboard' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {[
              { label: 'Total Articles', value: stats.total, accent: 'text-white' },
              { label: 'Published', value: stats.published, accent: 'text-emerald-400' },
              { label: 'Drafts', value: stats.drafts, accent: 'text-amber-400' },
              { label: 'Recently Created', value: stats.recentlyCreated, accent: 'text-rose-400' },
              { label: 'Recently Updated', value: stats.recentlyUpdated, accent: 'text-slate-200' },
            ].map((card) => (
              <div
                key={card.label}
                className="rounded-2xl border border-white/10 bg-[#131720] p-4 space-y-1"
              >
                <p className="text-xs font-medium text-slate-400">{card.label}</p>
                <p className={`font-display text-2xl font-bold tabular-nums ${card.accent}`}>
                  {card.value}
                </p>
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search articles by title, keyword, or category..."
                className="w-full min-h-[40px] pl-10 pr-4 rounded-xl bg-[#131720] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#BB0A30]"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="min-h-[40px] px-3 rounded-xl bg-[#131720] border border-white/10 text-sm text-white"
            >
              <option value="All">All Categories</option>
              {allCategories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | TipsPublicationStatus)}
              className="min-h-[40px] px-3 rounded-xl bg-[#131720] border border-white/10 text-sm text-white"
            >
              <option value="all">All Statuses</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="scheduled">Scheduled</option>
            </select>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#131720] overflow-x-auto">
            {loading ? (
              <p className="p-6 text-sm text-slate-400">Loading Learning Center articles...</p>
            ) : filteredArticles.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <p className="text-sm text-slate-400">
                  {articles.length === 0
                    ? 'No articles yet. Open AI Generator to create your first general automotive tips article.'
                    : 'No articles match your current search or filter.'}
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('generator')}
                  className="min-h-[38px] px-4 rounded-xl bg-[#BB0A30] hover:bg-[#9E0828] text-white text-xs font-semibold cursor-pointer"
                >
                  Open AI Generator
                </button>
              </div>
            ) : (
              <table className="w-full text-sm text-left min-w-[820px]">
                <thead className="bg-[#0B0D10] text-xs uppercase tracking-wider text-slate-400 border-b border-white/10">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Article Title</th>
                    <th className="px-4 py-3 font-semibold">Category</th>
                    <th className="px-4 py-3 font-semibold">SEO Status</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Created</th>
                    <th className="px-4 py-3 font-semibold">Updated</th>
                    <th className="px-4 py-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {filteredArticles.map((art) => {
                    const status: TipsPublicationStatus =
                      art.publicationStatus || (art.published ? 'published' : 'draft');
                    return (
                      <tr key={art.id} className="hover:bg-white/[0.02]">
                        <td className="px-4 py-3.5 max-w-[280px]">
                          <p className="font-semibold text-white truncate">{art.title}</p>
                          <p className="text-xs text-slate-500 truncate mt-0.5">
                            {art.readingMinutes} min read{art.featured ? ' · Featured' : ''}
                            {isLibraryArticleId(art.id) ? ' · Library' : ''}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 text-slate-300 text-xs whitespace-nowrap">
                          {art.category}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded-md border text-xs font-medium tabular-nums ${seoBadgeColor(art.seoScore)}`}
                          >
                            {art.seoScore !== undefined ? `${art.seoScore}/100` : 'Unscored'}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded-md border text-xs font-medium capitalize ${
                              status === 'published'
                                ? 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30'
                                : status === 'scheduled'
                                  ? 'text-sky-300 bg-sky-500/10 border-sky-500/30'
                                  : 'text-amber-300 bg-amber-500/10 border-amber-500/30'
                            }`}
                          >
                            {status}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-400 tabular-nums whitespace-nowrap">
                          {new Date(art.createdAt).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-400 tabular-nums whitespace-nowrap">
                          {new Date(art.updatedAt).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              title="Edit"
                              onClick={() => openArticleInEditor(art)}
                              className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Preview"
                              onClick={() => {
                                setPreviewDraft(parseMarkdownToDraftSections(art));
                                setShowPreview(true);
                              }}
                              className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Duplicate"
                              onClick={() => handleDuplicate(art)}
                              className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleTogglePublish(art)}
                              className={`min-h-[30px] px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                                art.published
                                  ? 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-300'
                                  : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300'
                              }`}
                            >
                              {art.published ? 'Unpublish' : 'Publish'}
                            </button>
                            {pendingDeleteId === art.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteConfirm(art.id)}
                                  className="min-h-[30px] px-2.5 rounded-lg bg-[#BB0A30] text-white text-[11px] font-semibold cursor-pointer"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPendingDeleteId(null)}
                                  className="min-h-[30px] px-2 rounded-lg bg-white/10 text-slate-300 text-[11px] cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                title="Delete"
                                onClick={() => setPendingDeleteId(art.id)}
                                className="p-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-300 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: SIMPLE ARTICLE GENERATOR (NO VEHICLE FIELDS)               */}
      {/* ================================================================= */}
      {activeTab === 'generator' && (
        <form
          onSubmit={handleGenerateArticle}
          className="rounded-2xl border border-white/10 bg-[#131720] p-6 space-y-6"
        >
          <div className="space-y-2">
            <label className="block text-sm font-semibold text-white">Article Topic</label>
            <input
              required
              value={genTopic}
              onChange={(e) => setGenTopic(e.target.value)}
              placeholder="e.g., Simple Tricks to Make Your Car Battery Last Longer"
              className="w-full min-h-[46px] px-4 rounded-xl bg-[#0B0D10] border border-white/15 text-base text-white placeholder:text-slate-500 focus:outline-none focus:border-[#BB0A30]"
            />
            <div className="flex flex-wrap gap-2 pt-1">
              {TOPIC_EXAMPLES.map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => setGenTopic(example)}
                  className="text-xs px-2.5 py-1.5 rounded-lg bg-[#0B0D10] border border-white/10 hover:border-[#BB0A30]/70 text-slate-300 hover:text-white transition-colors cursor-pointer"
                >
                  {example}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-sm font-semibold text-white">Article Category</label>
                <button
                  type="button"
                  onClick={() => setShowCatManager((v) => !v)}
                  className="text-xs font-medium text-rose-400 hover:text-rose-300 cursor-pointer"
                >
                  {showCatManager ? 'Done' : '+ Manage Categories'}
                </button>
              </div>
              <select
                value={genCategory}
                onChange={(e) => setGenCategory(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0D10] border border-white/15 text-sm text-white focus:outline-none focus:border-[#BB0A30]"
              >
                {allCategories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>

              {showCatManager && (
                <div className="rounded-xl border border-white/10 bg-[#0B0D10] p-3 space-y-2.5">
                  <div className="flex gap-2">
                    <input
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      placeholder="Add custom category..."
                      className="flex-1 min-h-[34px] px-3 rounded-lg bg-[#131720] border border-white/10 text-xs text-white"
                    />
                    <button
                      type="button"
                      disabled={savingCats || newCategoryName.trim().length < 2}
                      onClick={handleAddCategory}
                      className="min-h-[34px] px-3 rounded-lg bg-[#BB0A30] hover:bg-[#9E0828] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                  {customCategories.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {customCategories.map((cat) => (
                        <span
                          key={cat}
                          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-white/5 border border-white/10 text-xs text-slate-200"
                        >
                          {cat}
                          <button
                            type="button"
                            onClick={() => handleRemoveCustomCategory(cat)}
                            className="text-slate-400 hover:text-rose-400 cursor-pointer"
                            aria-label={`Remove ${cat}`}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-semibold text-white">Writing Style</label>
              <select
                value={genStyle}
                onChange={(e) => setGenStyle(e.target.value as ArticleWritingStyle)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0D10] border border-white/15 text-sm text-white focus:outline-none focus:border-[#BB0A30]"
              >
                {ARTICLE_WRITING_STYLES.map((style) => (
                  <option key={style} value={style}>{style}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-semibold text-white">Article Length</label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {ARTICLE_LENGTH_OPTIONS.map((opt) => {
                const active = genLength === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setGenLength(opt.id)}
                    className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#BB0A30]/15 border-[#BB0A30] text-white'
                        : 'bg-[#0B0D10] border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <p className="font-semibold text-sm">{opt.label}</p>
                    <p className="text-xs text-slate-400 mt-0.5">{opt.words}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {genOutline.length > 0 && (
            <div className="rounded-xl border border-[#BB0A30]/35 bg-[#BB0A30]/10 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-rose-300">
                  Suggested Outline from Topic Ideas
                </p>
                <button
                  type="button"
                  onClick={() => setGenOutline([])}
                  className="text-xs text-slate-300 hover:text-white cursor-pointer"
                >
                  Clear outline
                </button>
              </div>
              <ol className="list-decimal pl-5 text-sm text-slate-200 space-y-1">
                {genOutline.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ol>
            </div>
          )}

          <div className="space-y-2">
            <label className="block text-sm font-semibold text-white">
              Additional Instructions <span className="text-slate-500 font-normal">(Optional)</span>
            </label>
            <textarea
              rows={3}
              value={genInstructions}
              onChange={(e) => setGenInstructions(e.target.value)}
              placeholder="Any specific angle, everyday examples to include, myths to bust, or seasonal focus..."
              className="w-full p-3.5 rounded-xl bg-[#0B0D10] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#BB0A30]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-white/10">
            <p className="text-xs text-slate-400">
              AI generates natural prose, structure, FAQs, SEO metadata, and photo suggestions as an editable draft. Nothing auto-publishes.
            </p>
            <button
              type="submit"
              disabled={generating}
              className="min-h-[46px] px-7 rounded-xl bg-[#BB0A30] hover:bg-[#9E0828] disabled:opacity-60 text-white text-sm font-bold tracking-wide inline-flex items-center gap-2 cursor-pointer shadow-lg shadow-[#BB0A30]/25"
            >
              {generating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Generating Article...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  GENERATE ARTICLE
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* ================================================================= */}
      {/* TAB 3: AI ARTICLE EDITOR                                          */}
      {/* ================================================================= */}
      {activeTab === 'editor' && (
        <div className="space-y-4">
          {/* Top sticky action bar */}
          <div className="rounded-2xl border border-white/10 bg-[#0B0D10] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
              <span className="font-semibold text-white">
                {draft.id ? 'Editing Saved Article' : 'New Draft'}
              </span>
              <span>·</span>
              <span className="tabular-nums">{wordCount} words</span>
              <span>·</span>
              <span className="tabular-nums">{estimateDraftReadingMinutes(draft)} min read</span>
              {draft.id && (
                <>
                  <span>·</span>
                  <span>
                    {autosaveState === 'saving'
                      ? 'Autosaving...'
                      : autosaveState === 'saved'
                        ? 'Autosaved'
                        : autosaveState === 'error'
                          ? 'Autosave paused'
                          : 'Autosave ready'}
                  </span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setPreviewDraft(draft);
                  setShowPreview(true);
                }}
                className="min-h-[36px] px-3 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                Preview
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => persistDraft(draft, 'draft')}
                className="min-h-[36px] px-3.5 rounded-lg bg-white/10 hover:bg-white/15 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
              >
                Save Draft
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => persistDraft(draft, 'published')}
                className="min-h-[36px] px-4 rounded-lg bg-[#BB0A30] hover:bg-[#9E0828] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                {draft.id && draft.publicationStatus === 'published'
                  ? 'Update Published Article'
                  : 'Publish'}
              </button>
            </div>
          </div>

          {structureNote && (
            <div className="rounded-xl border border-white/10 bg-[#131720] px-4 py-2.5 text-xs text-slate-300">
              <span className="font-semibold text-rose-400">Structure note:</span> {structureNote}
            </div>
          )}

          {/* AI Assistant Toolbar */}
          <div className="rounded-2xl border border-white/10 bg-[#131720] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-rose-400 inline-flex items-center gap-1.5">
                <Wand2 className="w-3.5 h-3.5" />
                AI Writing Assistant
              </p>
              <span className="text-[11px] text-slate-400">
                Section actions only edit the selected section — unrelated sections stay untouched.
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {AI_TOOLBAR_ACTIONS.map((item) => {
                const isBusy = assistingKey?.startsWith(`${item.action}:`);
                return (
                  <button
                    key={item.action}
                    type="button"
                    disabled={Boolean(assistingKey)}
                    onClick={() => runAiAssist(item.action)}
                    className="min-h-[32px] px-3 rounded-lg bg-[#0B0D10] hover:bg-[#BB0A30]/20 border border-white/10 hover:border-[#BB0A30]/60 disabled:opacity-50 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    {isBusy && <Loader2 className="w-3 h-3 animate-spin text-rose-400" />}
                    {item.label}
                  </button>
                );
              })}
            </div>
            <input
              value={assistPrompt}
              onChange={(e) => setAssistPrompt(e.target.value)}
              placeholder="Optional guidance for the next AI edit (e.g., 'add a winter driving example' or 'keep tone lighter')..."
              className="w-full min-h-[36px] px-3 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-white placeholder:text-slate-500"
            />
          </div>

          {/* Main 2-column editor layout */}
          <div className="grid grid-cols-1 xl:grid-cols-[1fr_340px] gap-5 items-start">
            {/* Left column: Article content */}
            <div className="space-y-4">
              <div className="rounded-2xl border border-white/10 bg-[#131720] p-5 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-[1fr_220px] gap-4">
                  <label className="block space-y-1.5 text-sm">
                    <span className="text-slate-300 font-medium">Article Title</span>
                    <input
                      value={draft.title}
                      onChange={(e) => setDraft((prev) => ({ ...prev, title: e.target.value }))}
                      placeholder="Clear, engaging headline..."
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#0B0D10] border border-white/15 text-white font-semibold"
                    />
                  </label>
                  <label className="block space-y-1.5 text-sm">
                    <span className="text-slate-300 font-medium">Category</span>
                    <select
                      value={draft.category}
                      onChange={(e) => setDraft((prev) => ({ ...prev, category: e.target.value }))}
                      className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0D10] border border-white/15 text-white text-sm"
                    >
                      {allCategories.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="block space-y-1.5 text-sm">
                  <span className="text-slate-300 font-medium">Short Summary / Excerpt</span>
                  <textarea
                    rows={2}
                    maxLength={320}
                    value={draft.summary}
                    onChange={(e) => setDraft((prev) => ({ ...prev, summary: e.target.value }))}
                    placeholder="Shown on Learning Center cards and article header..."
                    className="w-full p-3 rounded-xl bg-[#0B0D10] border border-white/15 text-sm text-white"
                  />
                </label>

                <label className="block space-y-1.5 text-sm">
                  <span className="text-slate-300 font-medium">Introduction</span>
                  <textarea
                    rows={4}
                    value={draft.introduction}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, introduction: e.target.value }))
                    }
                    placeholder="Hook everyday drivers with a relatable opening..."
                    className="w-full p-3 rounded-xl bg-[#0B0D10] border border-white/15 text-sm text-white leading-relaxed"
                  />
                </label>
              </div>

              {/* Editable sections */}
              <div className="space-y-3">
                {draft.sections.map((sec, idx) => {
                  const selected = sec.id === selectedSectionId;
                  return (
                    <div
                      key={sec.id}
                      onClick={() => setSelectedSectionId(sec.id)}
                      className={`rounded-2xl border bg-[#131720] p-4 space-y-3 transition-colors ${
                        selected ? 'border-[#BB0A30]' : 'border-white/10 hover:border-white/20'
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={sec.headingLevel}
                          onChange={(e) =>
                            updateSection(sec.id, (prev) => ({
                              ...prev,
                              headingLevel: Number(e.target.value) === 3 ? 3 : 2,
                            }))
                          }
                          className="min-h-[34px] px-2 rounded-lg bg-[#0B0D10] border border-white/10 text-xs font-semibold text-rose-400"
                        >
                          <option value={2}>H2</option>
                          <option value={3}>H3</option>
                        </select>
                        <input
                          value={sec.heading}
                          onChange={(e) =>
                            updateSection(sec.id, (prev) => ({ ...prev, heading: e.target.value }))
                          }
                          placeholder="Section heading..."
                          className="flex-1 min-w-[180px] min-h-[34px] px-3 rounded-lg bg-[#0B0D10] border border-white/10 text-sm font-semibold text-white"
                        />
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            title="Move up"
                            onClick={() => moveSection(idx, -1)}
                            disabled={idx === 0}
                            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-30 text-slate-300 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Move down"
                            onClick={() => moveSection(idx, 1)}
                            disabled={idx === draft.sections.length - 1}
                            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-30 text-slate-300 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Remove section"
                            onClick={() => removeSection(sec.id)}
                            className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-300 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <textarea
                        rows={Math.max(3, sec.paragraphs.length * 2)}
                        value={sec.paragraphs.join('\n\n')}
                        onChange={(e) => {
                          const nextParas = e.target.value.split(/\n{2,}/);
                          updateSection(sec.id, (prev) => ({ ...prev, paragraphs: nextParas }));
                        }}
                        placeholder="Write section paragraphs (separate paragraphs with a blank line)..."
                        className="w-full p-3 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-slate-100 leading-relaxed"
                      />

                      {/* Quick section controls */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(
                          [
                            ['improve_writing', 'Rewrite'],
                            ['expand_section', 'Expand'],
                            ['shorten_section', 'Shorten'],
                            ['improve_readability', 'Readability'],
                            ['remove_repetition', 'Trim Repetition'],
                            ['fix_grammar', 'Fix Grammar'],
                          ] as Array<[TipsAssistAction, string]>
                        ).map(([action, label]) => (
                          <button
                            key={action}
                            type="button"
                            disabled={Boolean(assistingKey)}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedSectionId(sec.id);
                              void runAiAssist(action, sec);
                            }}
                            className="min-h-[28px] px-2.5 rounded-md bg-white/5 hover:bg-[#BB0A30]/20 text-[11px] font-medium text-slate-300 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                          >
                            {assistingKey === `${action}:${sec.id}` && (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            )}
                            {label}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setLinkModalSecId(linkModalSecId === sec.id ? null : sec.id);
                            setLinkLabel('');
                            setLinkUrl('');
                          }}
                          className="min-h-[28px] px-2.5 rounded-md bg-white/5 hover:bg-white/10 text-[11px] text-slate-300 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Link2 className="w-3 h-3" />
                          Insert Link
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            updateSection(sec.id, (prev) =>
                              prev.table
                                ? { ...prev, table: null }
                                : {
                                    ...prev,
                                    table: {
                                      headers: ['Item', 'Tip / Interval'],
                                      rows: [
                                        ['Example', 'Add detail'],
                                      ],
                                    },
                                  },
                            );
                          }}
                          className="min-h-[28px] px-2.5 rounded-md bg-white/5 hover:bg-white/10 text-[11px] text-slate-300 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Table2 className="w-3 h-3" />
                          {sec.table ? 'Remove Table' : 'Add Table'}
                        </button>
                        <label className="min-h-[28px] px-2.5 rounded-md bg-white/5 hover:bg-white/10 text-[11px] text-slate-300 inline-flex items-center gap-1 cursor-pointer">
                          {uploadingSectionId === sec.id ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <ImageIcon className="w-3 h-3" />
                          )}
                          Add Image
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) void handleSectionImageUpload(sec.id, file);
                              e.target.value = '';
                            }}
                          />
                        </label>
                      </div>

                      {linkModalSecId === sec.id && (
                        <div className="rounded-xl border border-white/10 bg-[#0B0D10] p-3 flex flex-wrap gap-2 items-center">
                          <input
                            value={linkLabel}
                            onChange={(e) => setLinkLabel(e.target.value)}
                            placeholder="Link text"
                            className="flex-1 min-w-[130px] min-h-[32px] px-2.5 rounded-lg bg-[#131720] border border-white/10 text-xs text-white"
                          />
                          <input
                            value={linkUrl}
                            onChange={(e) => setLinkUrl(e.target.value)}
                            placeholder="/diagnostics or https://..."
                            className="flex-1 min-w-[180px] min-h-[32px] px-2.5 rounded-lg bg-[#131720] border border-white/10 text-xs text-white"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (!linkLabel.trim() || !linkUrl.trim()) return;
                              updateSection(sec.id, (prev) => {
                                const paras = [...prev.paragraphs];
                                const md = `[${linkLabel.trim()}](${linkUrl.trim()})`;
                                if (paras.length === 0) paras.push(md);
                                else paras[paras.length - 1] = `${paras[paras.length - 1]} ${md}`.trim();
                                return { ...prev, paragraphs: paras };
                              });
                              setLinkModalSecId(null);
                            }}
                            className="min-h-[32px] px-3 rounded-lg bg-[#BB0A30] text-white text-xs font-semibold cursor-pointer"
                          >
                            Insert
                          </button>
                        </div>
                      )}

                      {/* List editor */}
                      <div className="space-y-2 pt-1 border-t border-white/5">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-medium text-slate-400">List:</span>
                          <select
                            value={sec.listType || 'none'}
                            onChange={(e) =>
                              updateSection(sec.id, (prev) => ({
                                ...prev,
                                listType: e.target.value as 'none' | 'bullet' | 'numbered',
                                listItems:
                                  e.target.value !== 'none' && (!prev.listItems || prev.listItems.length === 0)
                                    ? ['']
                                    : prev.listItems,
                              }))
                            }
                            className="min-h-[28px] px-2 rounded-md bg-[#0B0D10] border border-white/10 text-[11px] text-slate-200"
                          >
                            <option value="none">No list</option>
                            <option value="bullet">Bullet points</option>
                            <option value="numbered">Numbered list</option>
                          </select>
                        </div>
                        {sec.listType && sec.listType !== 'none' && (
                          <textarea
                            rows={Math.max(2, (sec.listItems || []).length)}
                            value={(sec.listItems || []).join('\n')}
                            onChange={(e) =>
                              updateSection(sec.id, (prev) => ({
                                ...prev,
                                listItems: e.target.value.split('\n'),
                              }))
                            }
                            placeholder="One list item per line..."
                            className="w-full p-2.5 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-slate-200"
                          />
                        )}
                      </div>

                      {/* Table builder */}
                      {sec.table && (
                        <div className="space-y-2 pt-2 border-t border-white/10 overflow-x-auto">
                          <table className="w-full text-xs">
                            <thead>
                              <tr>
                                {sec.table.headers.map((h, ci) => (
                                  <th key={ci} className="p-1">
                                    <input
                                      value={h}
                                      onChange={(e) =>
                                        updateSection(sec.id, (prev) => {
                                          if (!prev.table) return prev;
                                          const headers = [...prev.table.headers];
                                          headers[ci] = e.target.value;
                                          return { ...prev, table: { ...prev.table, headers } };
                                        })
                                      }
                                      className="w-full min-h-[30px] px-2 rounded bg-[#0B0D10] border border-white/15 text-white font-semibold"
                                    />
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {sec.table.rows.map((row, ri) => (
                                <tr key={ri}>
                                  {sec.table!.headers.map((_, ci) => (
                                    <td key={ci} className="p-1">
                                      <input
                                        value={row[ci] || ''}
                                        onChange={(e) =>
                                          updateSection(sec.id, (prev) => {
                                            if (!prev.table) return prev;
                                            const rows = prev.table.rows.map((r) => [...r]);
                                            rows[ri][ci] = e.target.value;
                                            return { ...prev, table: { ...prev.table, rows } };
                                          })
                                        }
                                        className="w-full min-h-[28px] px-2 rounded bg-[#0B0D10] border border-white/10 text-slate-200"
                                      />
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                updateSection(sec.id, (prev) =>
                                  prev.table
                                    ? {
                                        ...prev,
                                        table: {
                                          ...prev.table,
                                          rows: [
                                            ...prev.table.rows,
                                            prev.table.headers.map(() => ''),
                                          ],
                                        },
                                      }
                                    : prev,
                                )
                              }
                              className="text-[11px] px-2 py-1 rounded bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
                            >
                              + Row
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateSection(sec.id, (prev) =>
                                  prev.table && prev.table.headers.length < 6
                                    ? {
                                        ...prev,
                                        table: {
                                          headers: [...prev.table.headers, 'Column'],
                                          rows: prev.table.rows.map((r) => [...r, '']),
                                        },
                                      }
                                    : prev,
                                )
                              }
                              className="text-[11px] px-2 py-1 rounded bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
                            >
                              + Column
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Section inline image preview */}
                      {sec.imageUrl && (
                        <div className="pt-2 border-t border-white/10 grid grid-cols-1 sm:grid-cols-[120px_1fr] gap-3 items-start">
                          <div className="aspect-video rounded-lg overflow-hidden bg-[#0B0D10] border border-white/10">
                            <MediaImage
                              src={sec.imageUrl}
                              alt={sec.imageAlt || sec.heading}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <input
                              value={sec.imageAlt || ''}
                              onChange={(e) =>
                                updateSection(sec.id, (prev) => ({
                                  ...prev,
                                  imageAlt: e.target.value,
                                }))
                              }
                              placeholder="Accessible alt text..."
                              className="w-full min-h-[30px] px-2.5 rounded bg-[#0B0D10] border border-white/10 text-xs text-white"
                            />
                            <input
                              value={sec.imageCaption || ''}
                              onChange={(e) =>
                                updateSection(sec.id, (prev) => ({
                                  ...prev,
                                  imageCaption: e.target.value,
                                }))
                              }
                              placeholder="Caption (optional)..."
                              className="w-full min-h-[30px] px-2.5 rounded bg-[#0B0D10] border border-white/10 text-xs text-slate-300"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                updateSection(sec.id, (prev) => ({
                                  ...prev,
                                  imageUrl: '',
                                  imageAlt: '',
                                  imageCaption: '',
                                }))
                              }
                              className="text-[11px] text-rose-400 hover:text-rose-300 cursor-pointer"
                            >
                              Remove section image
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => addSection(2)}
                    className="min-h-[38px] px-4 rounded-xl bg-[#131720] hover:bg-white/5 border border-dashed border-white/20 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add H2 Section
                  </button>
                  <button
                    type="button"
                    onClick={() => addSection(3)}
                    className="min-h-[38px] px-4 rounded-xl bg-[#131720] hover:bg-white/5 border border-dashed border-white/20 text-xs font-semibold text-slate-300 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add H3 Sub-section
                  </button>
                </div>
              </div>

              {/* Conclusion */}
              <div className="rounded-2xl border border-white/10 bg-[#131720] p-5 space-y-2">
                <label className="block text-sm font-semibold text-white">Conclusion</label>
                <textarea
                  rows={3}
                  value={draft.conclusion}
                  onChange={(e) => setDraft((prev) => ({ ...prev, conclusion: e.target.value }))}
                  placeholder="Wrap up with one practical takeaway..."
                  className="w-full p-3 rounded-xl bg-[#0B0D10] border border-white/15 text-sm text-white leading-relaxed"
                />
              </div>

              {/* FAQs */}
              <div className="rounded-2xl border border-white/10 bg-[#131720] p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-white">FAQs ({draft.faqs.length})</h3>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={Boolean(assistingKey)}
                      onClick={() => runAiAssist('generate_faqs')}
                      className="min-h-[32px] px-3 rounded-lg bg-[#BB0A30]/20 hover:bg-[#BB0A30]/30 border border-[#BB0A30]/50 text-xs font-medium text-rose-200 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" />
                      Generate FAQs
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          faqs: [...prev.faqs, { question: '', answer: '' }],
                        }))
                      }
                      className="min-h-[32px] px-3 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-slate-200 cursor-pointer"
                    >
                      + Add FAQ
                    </button>
                  </div>
                </div>
                {draft.faqs.map((faq, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-white/10 bg-[#0B0D10] p-3 space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        value={faq.question}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            faqs: prev.faqs.map((f, i) =>
                              i === idx ? { ...f, question: e.target.value } : f,
                            ),
                          }))
                        }
                        placeholder="Question..."
                        className="flex-1 min-h-[34px] px-2.5 rounded-lg bg-[#131720] border border-white/10 text-xs font-semibold text-white"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            faqs: prev.faqs.filter((_, i) => i !== idx),
                          }))
                        }
                        className="p-1.5 rounded-lg bg-red-500/10 text-red-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={faq.answer}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          faqs: prev.faqs.map((f, i) =>
                            i === idx ? { ...f, answer: e.target.value } : f,
                          ),
                        }))
                      }
                      placeholder="Clear, plain-English answer..."
                      className="w-full p-2.5 rounded-lg bg-[#131720] border border-white/10 text-xs text-slate-200"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Right rail: SEO / Images / Publishing */}
            <aside className="rounded-2xl border border-white/10 bg-[#131720] overflow-hidden xl:sticky xl:top-20">
              <div className="grid grid-cols-3 border-b border-white/10 bg-[#0B0D10]">
                {(
                  [
                    ['seo', 'SEO'],
                    ['images', 'Images'],
                    ['publish', 'Publish'],
                  ] as const
                ).map(([tab, label]) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setEditorRailTab(tab)}
                    className={`min-h-[40px] text-xs font-semibold transition-colors cursor-pointer ${
                      editorRailTab === tab
                        ? 'text-white border-b-2 border-[#BB0A30] bg-[#131720]'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="p-4 space-y-4">
                {editorRailTab === 'seo' && (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs text-slate-400">SEO Readiness</p>
                        <p className="text-lg font-bold text-white tabular-nums">
                          {seoEvaluation.score}/100{' '}
                          <span className="text-xs font-medium text-rose-400">
                            {seoEvaluation.status}
                          </span>
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={refreshingSeo}
                        onClick={handleRefreshSeo}
                        className="min-h-[32px] px-2.5 rounded-lg bg-[#BB0A30] hover:bg-[#9E0828] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RefreshCw className={`w-3 h-3 ${refreshingSeo ? 'animate-spin' : ''}`} />
                        Auto-SEO
                      </button>
                    </div>

                    <div className="space-y-3 text-xs">
                      <label className="block space-y-1">
                        <span className="text-slate-300">SEO Title</span>
                        <input
                          value={draft.seoTitle}
                          onChange={(e) =>
                            setDraft((prev) => ({ ...prev, seoTitle: e.target.value }))
                          }
                          className="w-full min-h-[34px] px-2.5 rounded-lg bg-[#0B0D10] border border-white/10 text-white"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-slate-300">
                          Meta Description ({draft.metaDescription.length}/165)
                        </span>
                        <textarea
                          rows={3}
                          value={draft.metaDescription}
                          onChange={(e) =>
                            setDraft((prev) => ({ ...prev, metaDescription: e.target.value }))
                          }
                          className="w-full p-2.5 rounded-lg bg-[#0B0D10] border border-white/10 text-white"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-slate-300">URL Slug</span>
                        <input
                          value={draft.slug}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              slug: slugifyArticleTitle(e.target.value),
                            }))
                          }
                          className="w-full min-h-[34px] px-2.5 rounded-lg bg-[#0B0D10] border border-white/10 text-slate-200 font-mono"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-slate-300">Primary Keyword</span>
                        <input
                          value={draft.primaryKeyword}
                          onChange={(e) =>
                            setDraft((prev) => ({ ...prev, primaryKeyword: e.target.value }))
                          }
                          className="w-full min-h-[34px] px-2.5 rounded-lg bg-[#0B0D10] border border-white/10 text-white"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-slate-300">Secondary Keywords (comma separated)</span>
                        <input
                          value={draft.secondaryKeywords.join(', ')}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              secondaryKeywords: e.target.value
                                .split(',')
                                .map((s) => s.trim())
                                .filter(Boolean),
                            }))
                          }
                          className="w-full min-h-[34px] px-2.5 rounded-lg bg-[#0B0D10] border border-white/10 text-white"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-slate-300">Tags (comma separated)</span>
                        <input
                          value={draft.tags.join(', ')}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              tags: e.target.value
                                .split(',')
                                .map((s) => s.trim())
                                .filter(Boolean),
                            }))
                          }
                          className="w-full min-h-[34px] px-2.5 rounded-lg bg-[#0B0D10] border border-white/10 text-white"
                        />
                      </label>
                    </div>

                    {/* Checklist */}
                    <div className="pt-3 border-t border-white/10 space-y-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        SEO Checklist
                      </p>
                      {seoEvaluation.items.map((item) => (
                        <div key={item.id} className="flex items-start gap-2 text-xs">
                          <CheckCircle2
                            className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                              item.passed ? 'text-emerald-400' : 'text-slate-600'
                            }`}
                          />
                          <div>
                            <p className={item.passed ? 'text-slate-200 font-medium' : 'text-slate-400'}>
                              {item.label}
                            </p>
                            <p className="text-[11px] text-slate-500">{item.detail}</p>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Verified internal link suggestions */}
                    <div className="pt-3 border-t border-white/10 space-y-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Verified Internal Links
                      </p>
                      {(draft.internalLinks.length > 0
                        ? draft.internalLinks
                        : siteLinkPool.slice(0, 5).map((p) => ({
                            label: p.label,
                            url: p.url,
                            reason: 'Existing site section',
                          }))
                      ).map((link, idx) => (
                        <div
                          key={idx}
                          className="rounded-lg bg-[#0B0D10] border border-white/10 p-2.5 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-white truncate">{link.label}</p>
                            <p className="text-[11px] text-slate-500 truncate">{link.url}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleInsertInternalLink(link.label, link.url)}
                            className="shrink-0 text-[11px] px-2 py-1 rounded bg-white/10 hover:bg-[#BB0A30] text-white cursor-pointer"
                          >
                            Insert
                          </button>
                        </div>
                      ))}
                    </div>
                  </>
                )}

                {editorRailTab === 'images' && (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-white">Featured Image</p>
                      {draft.imageUrl && (
                        <div className="aspect-video rounded-xl overflow-hidden bg-[#0B0D10] border border-white/10">
                          <MediaImage
                            src={draft.imageUrl}
                            alt={draft.imageAlt || draft.title || 'Featured image'}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}
                      <input
                        ref={heroFileRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void handleHeroUpload(file);
                          e.target.value = '';
                        }}
                      />
                      <button
                        type="button"
                        disabled={uploadingHero}
                        onClick={() => heroFileRef.current?.click()}
                        className="w-full min-h-[38px] rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-50 text-xs font-semibold text-white inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {uploadingHero ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Upload className="w-3.5 h-3.5" />
                        )}
                        Upload Featured Image
                      </button>
                      <input
                        value={draft.imageUrl}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, imageUrl: e.target.value }))
                        }
                        placeholder="Or paste image URL (https://...)"
                        className="w-full min-h-[34px] px-2.5 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-white"
                      />
                      <input
                        value={draft.imageAlt}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, imageAlt: e.target.value }))
                        }
                        placeholder="Descriptive alt text..."
                        className="w-full min-h-[34px] px-2.5 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-white"
                      />
                      <input
                        value={draft.imageCaption}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, imageCaption: e.target.value }))
                        }
                        placeholder="Optional image caption..."
                        className="w-full min-h-[34px] px-2.5 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-slate-300"
                      />
                    </div>

                    <div className="pt-3 border-t border-white/10 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-white">AI Image Ideas</p>
                        <button
                          type="button"
                          disabled={loadingImages}
                          onClick={handleFetchImageSuggestions}
                          className="text-[11px] font-medium text-rose-400 hover:text-rose-300 cursor-pointer"
                        >
                          {loadingImages ? 'Loading...' : 'Refresh Ideas'}
                        </button>
                      </div>
                      {draft.imageSuggestions.length === 0 ? (
                        <p className="text-xs text-slate-500">
                          Click Refresh Ideas to get realistic photography suggestions, captions, and alt text.
                        </p>
                      ) : (
                        draft.imageSuggestions.map((img, idx) => (
                          <div
                            key={idx}
                            className="rounded-xl bg-[#0B0D10] border border-white/10 p-3 space-y-1.5 text-xs"
                          >
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-rose-400">
                              {img.placement}
                            </p>
                            <p className="text-slate-200 leading-snug">{img.prompt}</p>
                            <p className="text-[11px] text-slate-400">
                              <span className="text-slate-500">Alt:</span> {img.altText}
                            </p>
                            <button
                              type="button"
                              onClick={() =>
                                setDraft((prev) => ({
                                  ...prev,
                                  imageAlt: img.altText,
                                  imageCaption: img.caption,
                                }))
                              }
                              className="text-[11px] font-medium text-rose-400 hover:text-rose-300 cursor-pointer"
                            >
                              Apply alt text &amp; caption to featured
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}

                {editorRailTab === 'publish' && (
                  <div className="space-y-4 text-xs">
                    <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.featured}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, featured: e.target.checked }))
                        }
                      />
                      Feature on homepage / top of Learning Center
                    </label>

                    <div className="space-y-1.5">
                      <label className="block text-slate-300 font-medium inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5" />
                        Schedule Publication (Optional)
                      </label>
                      <input
                        type="datetime-local"
                        value={draft.scheduledFor ? draft.scheduledFor.slice(0, 16) : ''}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            scheduledFor: e.target.value
                              ? new Date(e.target.value).toISOString()
                              : '',
                          }))
                        }
                        className="w-full min-h-[36px] px-2.5 rounded-lg bg-[#0B0D10] border border-white/10 text-white"
                      />
                      <button
                        type="button"
                        disabled={saving || !draft.scheduledFor}
                        onClick={() => persistDraft(draft, 'scheduled')}
                        className="w-full min-h-[34px] rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 disabled:opacity-40 text-sky-200 font-semibold cursor-pointer"
                      >
                        Schedule Publication
                      </button>
                    </div>

                    <div className="pt-3 border-t border-white/10 space-y-2">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => persistDraft(draft, 'draft')}
                        className="w-full min-h-[38px] rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-50 text-white font-semibold cursor-pointer"
                      >
                        {draft.id ? 'Save Draft / Unpublish' : 'Save Draft'}
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => persistDraft(draft, 'published')}
                        className="w-full min-h-[38px] rounded-xl bg-[#BB0A30] hover:bg-[#9E0828] disabled:opacity-50 text-white font-semibold cursor-pointer"
                      >
                        {draft.id ? 'Update & Publish Article' : 'Publish Now'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </aside>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 4: AI TOPIC IDEA GENERATOR                                    */}
      {/* ================================================================= */}
      {activeTab === 'ideas' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-white/10 bg-[#131720] p-5 flex flex-col md:flex-row gap-3 items-stretch md:items-end">
            <label className="block space-y-1.5 text-sm md:w-64">
              <span className="text-slate-300 font-medium">Category Focus</span>
              <select
                value={ideaCategory}
                onChange={(e) => setIdeaCategory(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0D10] border border-white/15 text-sm text-white"
              >
                <option value="">Any general category</option>
                {allCategories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="block space-y-1.5 text-sm flex-1">
              <span className="text-slate-300 font-medium">Theme or Angle (Optional)</span>
              <input
                value={ideaTheme}
                onChange={(e) => setIdeaTheme(e.target.value)}
                placeholder="e.g., winter prep, first-time car owners, saving gas..."
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#0B0D10] border border-white/15 text-sm text-white placeholder:text-slate-500"
              />
            </label>
            <button
              type="button"
              disabled={loadingIdeas}
              onClick={handleGenerateIdeas}
              className="min-h-[42px] px-5 rounded-xl bg-[#BB0A30] hover:bg-[#9E0828] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            >
              {loadingIdeas ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Thinking...
                </>
              ) : (
                <>
                  <Lightbulb className="w-4 h-4" />
                  Generate Article Ideas
                </>
              )}
            </button>
          </div>

          {ideas.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#131720] p-10 text-center text-sm text-slate-400">
              Click <span className="text-white font-semibold">Generate Article Ideas</span> to get 6–8 fresh, general automotive topics complete with keywords and suggested outlines.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {ideas.map((idea, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-white/10 bg-[#131720] p-5 flex flex-col justify-between gap-4 hover:border-[#BB0A30]/50 transition-colors"
                >
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-rose-400">{idea.category}</span>
                      <span className="text-slate-500">
                        Keyword: <span className="text-slate-300">{idea.primaryKeyword}</span>
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-bold text-white leading-snug">
                      {idea.title}
                    </h3>
                    <p className="text-sm text-slate-300 leading-relaxed">
                      {idea.shortDescription}
                    </p>
                    {idea.suggestedOutline.length > 0 && (
                      <ul className="space-y-1 pl-4 list-disc text-xs text-slate-400">
                        {idea.suggestedOutline.map((point, pi) => (
                          <li key={pi}>{point}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => launchIdeaInGenerator(idea)}
                    className="min-h-[38px] px-4 rounded-xl bg-[#BB0A30] hover:bg-[#9E0828] text-white text-xs font-bold tracking-wide inline-flex items-center justify-center gap-2 cursor-pointer self-start"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    CREATE ARTICLE
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {showPreview && previewDraft && (
        <AdminTipsCreatorPreviewModal
          draft={previewDraft}
          authorName={adminName || 'AudiDTC'}
          onClose={() => {
            setShowPreview(false);
            setPreviewDraft(null);
          }}
        />
      )}
    </div>
  );
}
