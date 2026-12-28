export const TIPS_CREATOR_CATEGORIES = [
  'General Car Tips',
  'Maintenance Tips',
  'DIY Automotive Tips',
  'Car Care',
  'Fuel Economy',
  'Driving Tips',
  'Seasonal Car Care',
  'Automotive Technology',
  'Safety Tips',
  'Tools & Equipment',
  'Common Car Problems',
  'Money-Saving Tips',
  'Car Ownership Advice',
  'Cleaning & Detailing',
] as const;

export type TipsCreatorDefaultCategory = (typeof TIPS_CREATOR_CATEGORIES)[number];

export type ArticleLengthOption = 'short' | 'standard' | 'detailed';

export const ARTICLE_LENGTH_OPTIONS: Array<{
  id: ArticleLengthOption;
  label: string;
  words: string;
  targetMin: number;
  targetMax: number;
}> = [
  { id: 'short', label: 'Short', words: '500–700 words', targetMin: 500, targetMax: 700 },
  { id: 'standard', label: 'Standard', words: '800–1,200 words', targetMin: 800, targetMax: 1200 },
  { id: 'detailed', label: 'Detailed', words: '1,500–2,000 words', targetMin: 1500, targetMax: 2000 },
];

export type ArticleWritingStyle =
  | 'Friendly and conversational'
  | 'Professional automotive expert'
  | 'Beginner-friendly'
  | 'Experienced mechanic'
  | 'Informative and educational';

export const ARTICLE_WRITING_STYLES: ArticleWritingStyle[] = [
  'Friendly and conversational',
  'Professional automotive expert',
  'Beginner-friendly',
  'Experienced mechanic',
  'Informative and educational',
];

export type TipsPublicationStatus = 'draft' | 'published' | 'scheduled';

export type TipsAssistAction =
  | 'improve_writing'
  | 'make_natural'
  | 'make_engaging'
  | 'simplify'
  | 'add_more_tips'
  | 'expand_section'
  | 'shorten_section'
  | 'improve_intro'
  | 'generate_faqs'
  | 'improve_conclusion'
  | 'rewrite_paragraph'
  | 'improve_readability'
  | 'remove_repetition'
  | 'fix_grammar';

export interface TipsArticleSection {
  id: string;
  heading: string;
  headingLevel: 2 | 3;
  paragraphs: string[];
  listType?: 'none' | 'bullet' | 'numbered';
  listItems?: string[];
  table?: {
    headers: string[];
    rows: string[][];
  } | null;
  imageUrl?: string;
  imageAlt?: string;
  imageCaption?: string;
  imageSuggestion?: string;
}

export interface TipsFaqItem {
  question: string;
  answer: string;
}

export interface TipsInternalLinkSuggestion {
  label: string;
  url: string;
  reason: string;
}

export interface TipsImageSuggestion {
  placement: 'featured' | string;
  prompt: string;
  caption: string;
  altText: string;
}

export interface TipsSeoData {
  seoTitle: string;
  metaDescription: string;
  slug: string;
  primaryKeyword: string;
  secondaryKeywords: string[];
  excerpt: string;
  imageAlt: string;
  internalLinks: TipsInternalLinkSuggestion[];
}

export interface TipsGeneratedArticle {
  title: string;
  category: string;
  tags: string[];
  introduction: string;
  sections: TipsArticleSection[];
  faqs: TipsFaqItem[];
  conclusion: string;
  readingMinutes: number;
  structureNote: string;
  seo: TipsSeoData;
  imageSuggestions: TipsImageSuggestion[];
}

export interface TipsTopicIdea {
  title: string;
  category: string;
  primaryKeyword: string;
  shortDescription: string;
  suggestedOutline: string[];
}

export interface TipsSiteLinkCandidate {
  label: string;
  url: string;
  type: 'page' | 'article' | 'diagnostic' | 'obd';
}

export interface TipsSeoChecklistItem {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface TipsArticleDraftState {
  id?: string;
  title: string;
  slug: string;
  category: string;
  tags: string[];
  summary: string;
  introduction: string;
  sections: TipsArticleSection[];
  faqs: TipsFaqItem[];
  conclusion: string;
  imageUrl: string;
  imageAlt: string;
  imageCaption: string;
  seoTitle: string;
  metaDescription: string;
  primaryKeyword: string;
  secondaryKeywords: string[];
  internalLinks: TipsInternalLinkSuggestion[];
  imageSuggestions: TipsImageSuggestion[];
  readingMinutes: number;
  featured: boolean;
  publicationStatus: TipsPublicationStatus;
  scheduledFor: string;
  publishedAt: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ArticleCreatorConfig {
  customCategories: string[];
  updatedBy?: string;
  updatedAt?: string;
}
