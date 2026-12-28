import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  ArticleLengthOption,
  ArticleWritingStyle,
  TipsAssistAction,
  TipsFaqItem,
  TipsGeneratedArticle,
  TipsImageSuggestion,
  TipsSeoData,
  TipsSiteLinkCandidate,
  TipsTopicIdea,
} from '../types/tipsCreator';

async function postAuthedJson<T>(url: string, body: Record<string, unknown>): Promise<T> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in as an administrator to use AI tools.');
  }
  const token = await user.getIdToken();
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
  let payload: Record<string, unknown> = {};
  try {
    payload = (await res.json()) as Record<string, unknown>;
  } catch {
    // Non-JSON response
  }
  if (!res.ok) {
    const errMsg =
      typeof payload.error === 'string' && payload.error
        ? payload.error
        : `Request failed (${res.status}).`;
    throw new Error(errMsg);
  }
  return payload as T;
}

export async function generateTipsArticle(params: {
  topic: string;
  category: string;
  length: ArticleLengthOption;
  style: ArticleWritingStyle;
  additionalInstructions: string;
  suggestedOutline?: string[];
  siteLinks: TipsSiteLinkCandidate[];
}): Promise<TipsGeneratedArticle> {
  const data = await postAuthedJson<{ article: TipsGeneratedArticle }>(
    '/api/tips-creator/generate',
    params,
  );
  return data.article;
}

export type AssistResult =
  | { kind: 'faqs'; faqs: TipsFaqItem[] }
  | { kind: 'text'; text: string }
  | {
      kind: 'section';
      section: {
        heading: string;
        paragraphs: string[];
        listType: 'none' | 'bullet' | 'numbered';
        listItems: string[];
      };
    };

export async function assistTipsArticle(params: {
  action: TipsAssistAction;
  articleTitle: string;
  style: ArticleWritingStyle;
  customPrompt?: string;
  targetHeading?: string;
  targetText: string;
  targetListItems?: string[];
  existingHeadings: string[];
}): Promise<AssistResult> {
  return postAuthedJson<AssistResult>('/api/tips-creator/assist', params);
}

export async function generateTipsIdeas(params: {
  category?: string;
  theme?: string;
  existingTitles: string[];
  categories: string[];
}): Promise<TipsTopicIdea[]> {
  const data = await postAuthedJson<{ ideas: TipsTopicIdea[] }>(
    '/api/tips-creator/ideas',
    params,
  );
  return data.ideas || [];
}

export async function refreshTipsSeo(params: {
  title: string;
  category: string;
  summary: string;
  headings: string[];
  contentSnippet: string;
  siteLinks: TipsSiteLinkCandidate[];
}): Promise<TipsSeoData> {
  const data = await postAuthedJson<{ seo: TipsSeoData }>(
    '/api/tips-creator/seo',
    params,
  );
  return data.seo;
}

export async function generateTipsImageSuggestions(params: {
  title: string;
  category: string;
  headings: string[];
}): Promise<TipsImageSuggestion[]> {
  const data = await postAuthedJson<{ suggestions: TipsImageSuggestion[] }>(
    '/api/tips-creator/images',
    params,
  );
  return data.suggestions || [];
}

// ============================================================================
// CUSTOM ARTICLE CATEGORIES (Firestore: article_creator_config/global)
// ============================================================================
export async function fetchCustomArticleCategories(): Promise<string[]> {
  try {
    const snap = await getDoc(doc(db, 'article_creator_config', 'global'));
    if (!snap.exists()) return [];
    const raw = snap.data().customCategories;
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((c): c is string => typeof c === 'string')
      .map((c) => c.trim().slice(0, 50))
      .filter(Boolean)
      .slice(0, 30);
  } catch {
    return [];
  }
}

export async function saveCustomArticleCategories(
  categories: string[],
  adminUid: string,
): Promise<string[]> {
  const clean = Array.from(
    new Set(
      categories
        .map((c) => c.trim().slice(0, 50))
        .filter((c) => c.length >= 2),
    ),
  ).slice(0, 30);
  try {
    await setDoc(doc(db, 'article_creator_config', 'global'), {
      customCategories: clean,
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    });
    return clean;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'article_creator_config/global');
    throw err;
  }
}
