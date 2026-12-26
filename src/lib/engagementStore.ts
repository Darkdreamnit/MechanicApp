export interface RecentItem {
  id: string;
  type: 'guide' | 'article' | 'obd';
  title: string;
  subtitle: string;
  viewedAt: string;
}

const RECENT_ITEMS_KEY = 'wig_recent_items_v1';
const RECENT_SEARCHES_KEY = 'wig_recent_searches_v1';
const STEP_PROGRESS_KEY = 'wig_step_progress_v1';
const COMPLETED_GUIDES_KEY = 'wig_completed_guides_v1';
const BOOKMARKED_ARTICLES_KEY = 'wig_bookmarked_articles_v1';
const BOOKMARKED_GUIDES_KEY = 'wig_bookmarked_guides_v1';

export const ENGAGEMENT_CHANGE_EVENT = 'wig-engagement-updated';

function emitChange(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(ENGAGEMENT_CHANGE_EVENT));
  }
}

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    emitChange();
  } catch {
    // Ignore storage quota errors
  }
}

export function getRecentItems(): RecentItem[] {
  const list = readJson<RecentItem[]>(RECENT_ITEMS_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function recordRecentItem(item: Omit<RecentItem, 'viewedAt'>): void {
  const current = getRecentItems().filter(
    (entry) => !(entry.id === item.id && entry.type === item.type),
  );
  writeJson(RECENT_ITEMS_KEY, [
    { ...item, viewedAt: new Date().toISOString() },
    ...current,
  ].slice(0, 14));
}

export function getRecentSearches(): string[] {
  const list = readJson<string[]>(RECENT_SEARCHES_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function recordRecentSearch(queryText: string): void {
  const clean = queryText.trim().slice(0, 80);
  if (clean.length < 2) return;
  const current = getRecentSearches().filter((s) => s.toLowerCase() !== clean.toLowerCase());
  writeJson(RECENT_SEARCHES_KEY, [clean, ...current].slice(0, 8));
}

export function clearRecentSearches(): void {
  writeJson(RECENT_SEARCHES_KEY, []);
}

export function getGuideStepProgress(guideId: string): number[] {
  const map = readJson<Record<string, number[]>>(STEP_PROGRESS_KEY, {});
  const list = map[guideId];
  return Array.isArray(list) ? list : [];
}

export function toggleGuideStepDone(guideId: string, stepNumber: number): number[] {
  const map = readJson<Record<string, number[]>>(STEP_PROGRESS_KEY, {});
  const current = Array.isArray(map[guideId]) ? map[guideId] : [];
  const next = current.includes(stepNumber)
    ? current.filter((n) => n !== stepNumber)
    : [...current, stepNumber].sort((a, b) => a - b);
  map[guideId] = next;
  writeJson(STEP_PROGRESS_KEY, map);
  return next;
}

export function getCompletedGuideIds(): string[] {
  const list = readJson<string[]>(COMPLETED_GUIDES_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function markGuideCompleted(guideId: string, completed: boolean): void {
  const current = getCompletedGuideIds().filter((id) => id !== guideId);
  writeJson(COMPLETED_GUIDES_KEY, completed ? [guideId, ...current] : current);
}

export function getBookmarkedArticleIds(): string[] {
  const list = readJson<string[]>(BOOKMARKED_ARTICLES_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function toggleBookmarkedArticle(articleId: string): boolean {
  const current = getBookmarkedArticleIds();
  const exists = current.includes(articleId);
  writeJson(
    BOOKMARKED_ARTICLES_KEY,
    exists ? current.filter((id) => id !== articleId) : [articleId, ...current],
  );
  return !exists;
}

export function getBookmarkedGuideIds(): string[] {
  const list = readJson<string[]>(BOOKMARKED_GUIDES_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function toggleBookmarkedGuide(guideId: string): boolean {
  const current = getBookmarkedGuideIds();
  const exists = current.includes(guideId);
  writeJson(
    BOOKMARKED_GUIDES_KEY,
    exists ? current.filter((id) => id !== guideId) : [guideId, ...current],
  );
  return !exists;
}
