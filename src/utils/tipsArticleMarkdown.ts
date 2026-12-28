import type { Article } from '../types/repair';
import type {
  TipsArticleDraftState,
  TipsArticleSection,
  TipsFaqItem,
  TipsSeoChecklistItem,
  TipsSiteLinkCandidate,
} from '../types/tipsCreator';

export function makeSectionId(prefix = 'sec'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function isSafeArticleHref(rawUrl: string): boolean {
  const url = rawUrl.trim();
  if (!url) return false;
  if (url.startsWith('/') && !url.startsWith('//')) return true;
  if (url.startsWith('#')) return true;
  return /^https?:\/\/[^\s]+$/i.test(url);
}

export function isSafeArticleImageUrl(rawUrl: string): boolean {
  const url = rawUrl.trim();
  if (!url) return false;
  if (url.startsWith('/src/assets/') || url.startsWith('/uploads/')) return true;
  return /^https?:\/\/[^\s]+$/i.test(url);
}

export function createEmptyDraft(category = 'General Car Tips'): TipsArticleDraftState {
  return {
    title: '',
    slug: '',
    category,
    tags: [],
    summary: '',
    introduction: '',
    sections: [],
    faqs: [],
    conclusion: '',
    imageUrl: '',
    imageAlt: '',
    imageCaption: '',
    seoTitle: '',
    metaDescription: '',
    primaryKeyword: '',
    secondaryKeywords: [],
    internalLinks: [],
    imageSuggestions: [],
    readingMinutes: 4,
    featured: false,
    publicationStatus: 'draft',
    scheduledFor: '',
    publishedAt: '',
  };
}

export function safeParseFaqs(faqsJson?: string): TipsFaqItem[] {
  if (!faqsJson) return [];
  try {
    const parsed = JSON.parse(faqsJson);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is TipsFaqItem =>
        Boolean(item && typeof item.question === 'string' && typeof item.answer === 'string'),
      )
      .map((item) => ({
        question: item.question.trim().slice(0, 180),
        answer: item.answer.trim().slice(0, 700),
      }))
      .filter((item) => item.question && item.answer)
      .slice(0, 10);
  } catch {
    return [];
  }
}

export function serializeFaqsToJson(faqs: TipsFaqItem[]): string {
  const clean = faqs
    .map((f) => ({
      question: f.question.trim().slice(0, 180),
      answer: f.answer.trim().slice(0, 700),
    }))
    .filter((f) => f.question && f.answer)
    .slice(0, 10);
  if (clean.length === 0) return '';
  return JSON.stringify(clean).slice(0, 11800);
}

function escapeTableCell(value: string): string {
  return value.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').trim();
}

export function serializeDraftToMarkdown(draft: TipsArticleDraftState): string {
  const blocks: string[] = [];

  if (draft.introduction.trim()) {
    blocks.push(draft.introduction.trim());
  }

  for (const section of draft.sections) {
    const headingText = section.heading.trim();
    if (headingText) {
      const prefix = section.headingLevel === 3 ? '###' : '##';
      blocks.push(`${prefix} ${headingText}`);
    }

    for (const para of section.paragraphs) {
      const cleaned = para.trim();
      if (cleaned) blocks.push(cleaned);
    }

    const items = (section.listItems || []).map((i) => i.trim()).filter(Boolean);
    if (items.length > 0 && section.listType !== 'none') {
      const formatted =
        section.listType === 'numbered'
          ? items.map((item, idx) => `${idx + 1}. ${item}`)
          : items.map((item) => `- ${item}`);
      blocks.push(formatted.join('\n'));
    }

    if (
      section.table &&
      section.table.headers.length >= 2 &&
      section.table.rows.length >= 1
    ) {
      const headers = section.table.headers.map((h) => escapeTableCell(h || 'Column'));
      const sep = headers.map(() => '---');
      const rows = section.table.rows.map((row) =>
        headers.map((_, colIdx) => escapeTableCell(row[colIdx] || '')),
      );
      blocks.push(
        [
          `| ${headers.join(' | ')} |`,
          `| ${sep.join(' | ')} |`,
          ...rows.map((r) => `| ${r.join(' | ')} |`),
        ].join('\n'),
      );
    }

    if (section.imageUrl && isSafeArticleImageUrl(section.imageUrl)) {
      const alt = (section.imageAlt || headingText || draft.title || 'Automotive tip image')
        .replace(/[\[\]]/g, '')
        .trim();
      blocks.push(`![${alt}](${section.imageUrl.trim()})`);
      if (section.imageCaption?.trim()) {
        blocks.push(`*${section.imageCaption.trim()}*`);
      }
    }
  }

  if (draft.conclusion.trim()) {
    blocks.push(`## Final Thoughts\n\n${draft.conclusion.trim()}`);
  }

  return blocks.join('\n\n').trim();
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split(/(?<!\\)\|/).map((cell) => cell.replace(/\\\|/g, '|').trim());
}

export function parseMarkdownToDraftSections(article: Article): TipsArticleDraftState {
  const lines = (article.body || '').split(/\r?\n/);
  const introParas: string[] = [];
  const sections: TipsArticleSection[] = [];
  let conclusionParas: string[] = [];
  let current: TipsArticleSection | null = null;
  let inConclusion = false;

  let i = 0;
  while (i < lines.length) {
    const raw = lines[i];
    const line = raw.trim();
    if (!line) {
      i++;
      continue;
    }

    // Heading detection
    if (line.startsWith('## ') || line.startsWith('### ')) {
      const headingLevel: 2 | 3 = line.startsWith('### ') ? 3 : 2;
      const heading = line.slice(headingLevel + 1).trim();
      if (headingLevel === 2 && /^(final thoughts|conclusion|wrapping up|bottom line)$/i.test(heading)) {
        inConclusion = true;
        current = null;
      } else {
        inConclusion = false;
        current = {
          id: makeSectionId(),
          heading,
          headingLevel,
          paragraphs: [],
          listType: 'none',
          listItems: [],
          table: null,
        };
        sections.push(current);
      }
      i++;
      continue;
    }

    // Markdown image detection
    const imgMatch = /^!\[([^\]]*)\]\(([^)]+)\)$/.exec(line);
    if (imgMatch && current) {
      current.imageAlt = imgMatch[1].trim();
      current.imageUrl = imgMatch[2].trim();
      // Optional italic caption on next non-empty line
      const nextRaw = (lines[i + 1] || '').trim();
      const capMatch = /^\*([^*]+)\*$/.exec(nextRaw);
      if (capMatch) {
        current.imageCaption = capMatch[1].trim();
        i += 2;
        continue;
      }
      i++;
      continue;
    }

    // Markdown table detection
    if (
      line.startsWith('|') &&
      i + 1 < lines.length &&
      /^\|?[\s:-]+\|[\s|:-]+\|?$/.test(lines[i + 1].trim())
    ) {
      const headers = splitTableRow(line);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(splitTableRow(lines[i].trim()));
        i++;
      }
      if (!current) {
        current = {
          id: makeSectionId(),
          heading: 'Quick Reference',
          headingLevel: 2,
          paragraphs: [],
          listType: 'none',
          listItems: [],
          table: null,
        };
        sections.push(current);
      }
      current.table = { headers, rows };
      continue;
    }

    // Bullet list
    if (line.startsWith('- ') || line.startsWith('* ')) {
      if (!current) {
        current = {
          id: makeSectionId(),
          heading: 'Key Takeaways',
          headingLevel: 2,
          paragraphs: [],
          listType: 'bullet',
          listItems: [],
          table: null,
        };
        sections.push(current);
      }
      current.listType = 'bullet';
      current.listItems = [...(current.listItems || []), line.slice(2).trim()];
      i++;
      continue;
    }

    // Numbered list
    if (/^\d+\.\s+/.test(line)) {
      if (!current) {
        current = {
          id: makeSectionId(),
          heading: 'Step-by-Step Tips',
          headingLevel: 2,
          paragraphs: [],
          listType: 'numbered',
          listItems: [],
          table: null,
        };
        sections.push(current);
      }
      current.listType = 'numbered';
      current.listItems = [...(current.listItems || []), line.replace(/^\d+\.\s+/, '').trim()];
      i++;
      continue;
    }

    // Paragraph
    if (inConclusion) {
      conclusionParas.push(line);
    } else if (current) {
      current.paragraphs.push(line);
    } else {
      introParas.push(line);
    }
    i++;
  }

  return {
    id: article.id,
    title: article.title,
    slug: article.slug,
    category: article.category || 'General Car Tips',
    tags: article.tags || [],
    summary: article.summary || '',
    introduction: introParas.join('\n\n'),
    sections,
    faqs: safeParseFaqs(article.faqsJson),
    conclusion: conclusionParas.join('\n\n'),
    imageUrl: article.imageUrl || '',
    imageAlt: article.imageAlt || '',
    imageCaption: article.imageCaption || '',
    seoTitle: article.seoTitle || article.title || '',
    metaDescription: article.metaDescription || article.summary || '',
    primaryKeyword: article.primaryKeyword || '',
    secondaryKeywords: article.secondaryKeywords || [],
    internalLinks: [],
    imageSuggestions: [],
    readingMinutes: article.readingMinutes || 4,
    featured: Boolean(article.featured),
    publicationStatus:
      article.publicationStatus || (article.published ? 'published' : 'draft'),
    scheduledFor: article.scheduledFor || '',
    publishedAt: article.publishedAt || '',
    createdAt: article.createdAt,
    updatedAt: article.updatedAt,
  };
}

export function countDraftWords(draft: TipsArticleDraftState): number {
  const parts: string[] = [
    draft.introduction,
    draft.conclusion,
    ...draft.sections.flatMap((s) => [
      s.heading,
      ...s.paragraphs,
      ...(s.listItems || []),
      ...(s.table ? [...s.table.headers, ...s.table.rows.flat()] : []),
    ]),
    ...draft.faqs.flatMap((f) => [f.question, f.answer]),
  ];
  return parts.join(' ').trim().split(/\s+/).filter(Boolean).length;
}

export function estimateDraftReadingMinutes(draft: TipsArticleDraftState): number {
  const words = countDraftWords(draft);
  return Math.max(1, Math.min(60, Math.ceil(words / 210)));
}

export function buildRealSiteLinkPool(articles: Article[]): TipsSiteLinkCandidate[] {
  const corePages: TipsSiteLinkCandidate[] = [
    { label: 'Repair Guides Library', url: '/guides', type: 'page' },
    { label: 'Diagnostic Center', url: '/diagnostics', type: 'page' },
    { label: 'OBD2 Code Lookup', url: '/obd-codes', type: 'page' },
    { label: 'Maintenance Planner', url: '/maintenance', type: 'page' },
    { label: 'Parts & Tools Center', url: '/parts-tools', type: 'page' },
    { label: 'AI Photo Assistant', url: '/photo-assistant', type: 'page' },
    { label: 'Automotive Tips & Learning Center', url: '/tips', type: 'page' },
    { label: 'Community Help Q&A', url: '/needs-help', type: 'page' },
  ];
  const articleLinks: TipsSiteLinkCandidate[] = articles
    .filter((a) => a.published && a.slug && a.title)
    .slice(0, 20)
    .map((a) => ({
      label: a.title.slice(0, 90),
      url: `/tips/${a.slug}`,
      type: 'article' as const,
    }));
  return [...corePages, ...articleLinks];
}

export function evaluateSeoChecklist(draft: TipsArticleDraftState): {
  score: number;
  status: 'Strong' | 'Good' | 'Needs Work';
  items: TipsSeoChecklistItem[];
} {
  const wordCount = countDraftWords(draft);
  const bodyMarkdown = serializeDraftToMarkdown(draft);
  const bodyLower = bodyMarkdown.toLowerCase();
  const titleLower = (draft.seoTitle || draft.title).trim().toLowerCase();
  const metaLen = (draft.metaDescription || '').trim().length;
  const kw = draft.primaryKeyword.trim().toLowerCase();
  const hasInternalLink = /\]\(\/[^)\s]+\)/.test(bodyMarkdown) || draft.internalLinks.length > 0;
  const h2Count = draft.sections.filter((s) => s.headingLevel === 2 && s.heading.trim()).length;
  const longParas = draft.sections.flatMap((s) => s.paragraphs).filter((p) => p.split(/\s+/).length > 130).length;

  const items: TipsSeoChecklistItem[] = [
    {
      id: 'title',
      label: 'Title Optimization',
      passed: titleLower.length >= 25 && titleLower.length <= 70,
      detail:
        titleLower.length === 0
          ? 'Add a clear, engaging SEO title (25–70 chars).'
          : `${titleLower.length} chars (target 25–70 chars).`,
    },
    {
      id: 'keyword',
      label: 'Keyword Placement',
      passed: Boolean(kw) && titleLower.includes(kw) && bodyLower.includes(kw),
      detail: !kw
        ? 'Set a primary keyword to track natural placement.'
        : titleLower.includes(kw) && bodyLower.includes(kw)
          ? `"${draft.primaryKeyword}" appears in title and body.`
          : 'Include the primary keyword naturally in the title and body.',
    },
    {
      id: 'headings',
      label: 'Heading Structure',
      passed: h2Count >= 3,
      detail: `${h2Count} H2 section${h2Count === 1 ? '' : 's'} (aim for 3+).`,
    },
    {
      id: 'readability',
      label: 'Readability',
      passed: longParas === 0 && draft.introduction.trim().length > 0,
      detail:
        longParas > 0
          ? `${longParas} paragraph(s) are very long — break them up.`
          : 'Short, scannable paragraphs with a clear intro.',
    },
    {
      id: 'links',
      label: 'Internal Linking',
      passed: hasInternalLink,
      detail: hasInternalLink
        ? 'Includes verified internal AudiDTC/WrenchItGuide links.'
        : 'Insert at least one suggested internal link into a section.',
    },
    {
      id: 'meta',
      label: 'Meta Description',
      passed: metaLen >= 110 && metaLen <= 165,
      detail: `${metaLen} chars (ideal 110–165 chars).`,
    },
    {
      id: 'completeness',
      label: 'Content Completeness',
      passed: wordCount >= 450 && draft.conclusion.trim().length > 20,
      detail: `${wordCount} words${draft.faqs.length > 0 ? ` · ${draft.faqs.length} FAQs` : ''} (aim for 450+ words + conclusion).`,
    },
  ];

  const passedCount = items.filter((item) => item.passed).length;
  const score = Math.round((passedCount / items.length) * 100);
  const status: 'Strong' | 'Good' | 'Needs Work' =
    score >= 85 ? 'Strong' : score >= 55 ? 'Good' : 'Needs Work';
  return { score, status, items };
}
