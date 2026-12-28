import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { mergeWithTipsLibrary } from '../data/automotiveTipsLibrary';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  type AnalyticsEvent,
  type Article,
  type ArticleCategory,
  type NewsletterSubscriber,
  type PartToolCategory,
  type PartToolItem,
  type ProblemSeverity,
  type SavedDiagnostic,
  type UserCollection,
  type UserNotificationPrefs,
  VALIDATION_LIMITS,
} from '../types/repair';

function toIso(value: unknown): string {
  if (value && typeof (value as { toDate?: unknown }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return typeof value === 'string' ? value : new Date().toISOString();
}

function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function slugifyArticleTitle(title: string): string {
  return (
    title
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, VALIDATION_LIMITS.articleSlugMax) || `article-${Date.now().toString(36)}`
  );
}

function clampSafeUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/src/assets/') || /^https?:\/\//i.test(trimmed)) {
    return trimmed.slice(0, VALIDATION_LIMITS.retailerUrlMax);
  }
  return '';
}

function mapArticle(data: Record<string, unknown>, id: string): Article {
  const pubStatusRaw = String(data.publicationStatus || '');
  const publicationStatus: 'draft' | 'published' | 'scheduled' =
    pubStatusRaw === 'draft' || pubStatusRaw === 'published' || pubStatusRaw === 'scheduled'
      ? pubStatusRaw
      : data.published
        ? 'published'
        : 'draft';
  return {
    id,
    slug: String(data.slug || id),
    title: String(data.title || ''),
    category: (data.category as ArticleCategory) || 'General Car Tips',
    summary: String(data.summary || ''),
    body: String(data.body || ''),
    imageUrl: String(data.imageUrl || ''),
    readingMinutes: Number(data.readingMinutes || 4),
    authorId: String(data.authorId || ''),
    authorName: String(data.authorName || 'AudiDTC'),
    published: Boolean(data.published),
    featured: Boolean(data.featured),
    tags: Array.isArray(data.tags)
      ? data.tags.filter((t): t is string => typeof t === 'string').slice(0, 20)
      : undefined,
    imageAlt: typeof data.imageAlt === 'string' ? data.imageAlt : undefined,
    imageCaption: typeof data.imageCaption === 'string' ? data.imageCaption : undefined,
    seoTitle: typeof data.seoTitle === 'string' ? data.seoTitle : undefined,
    metaDescription: typeof data.metaDescription === 'string' ? data.metaDescription : undefined,
    primaryKeyword: typeof data.primaryKeyword === 'string' ? data.primaryKeyword : undefined,
    secondaryKeywords: Array.isArray(data.secondaryKeywords)
      ? data.secondaryKeywords.filter((k): k is string => typeof k === 'string').slice(0, 15)
      : undefined,
    faqsJson: typeof data.faqsJson === 'string' ? data.faqsJson : undefined,
    publicationStatus,
    scheduledFor: typeof data.scheduledFor === 'string' ? data.scheduledFor : undefined,
    publishedAt: typeof data.publishedAt === 'string' ? data.publishedAt : undefined,
    seoScore: typeof data.seoScore === 'number' ? Math.round(data.seoScore) : undefined,
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

function mapPartTool(data: Record<string, unknown>, id: string): PartToolItem {
  return {
    id,
    title: String(data.title || ''),
    category: (data.category as PartToolCategory) || 'Common Tools',
    description: String(data.description || ''),
    imageUrl: String(data.imageUrl || ''),
    retailerName: String(data.retailerName || ''),
    retailerUrl: String(data.retailerUrl || ''),
    isAffiliate: Boolean(data.isAffiliate),
    compatibilityNote: String(data.compatibilityNote || ''),
    published: Boolean(data.published),
    createdBy: String(data.createdBy || ''),
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

function mapSavedDiagnostic(data: Record<string, unknown>, id: string): SavedDiagnostic {
  return {
    id,
    ownerId: String(data.ownerId || ''),
    garageCarId: String(data.garageCarId || ''),
    vehicleLabel: String(data.vehicleLabel || ''),
    query: String(data.query || ''),
    title: String(data.title || ''),
    severity: (data.severity as ProblemSeverity) || 'Medium',
    dtcCode: String(data.dtcCode || ''),
    summary: String(data.summary || ''),
    possibleCauses: Array.isArray(data.possibleCauses)
      ? data.possibleCauses.filter((c): c is string => typeof c === 'string')
      : [],
    notes: String(data.notes || ''),
    createdAt: toIso(data.createdAt),
  };
}

function mapCollection(data: Record<string, unknown>, id: string): UserCollection {
  return {
    id,
    ownerId: String(data.ownerId || ''),
    title: String(data.title || ''),
    description: String(data.description || ''),
    guideIds: Array.isArray(data.guideIds)
      ? data.guideIds.filter((g): g is string => typeof g === 'string')
      : [],
    articleIds: Array.isArray(data.articleIds)
      ? data.articleIds.filter((a): a is string => typeof a === 'string')
      : [],
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

// ============================================================================
// ARTICLES (Automotive Tips & Learning Center)
// ============================================================================
const articlesChangeListeners = new Set<() => void>();

export function subscribeArticlesChanged(listener: () => void): () => void {
  articlesChangeListeners.add(listener);
  return () => {
    articlesChangeListeners.delete(listener);
  };
}

function notifyArticlesChanged(): void {
  for (const listener of articlesChangeListeners) {
    try {
      listener();
    } catch {
      // Ignore individual listener failures
    }
  }
}

export async function fetchPublishedArticles(maxItems = 100): Promise<Article[]> {
  try {
    const q = query(
      collection(db, 'articles'),
      where('published', '==', true),
      limit(maxItems),
    );
    const snap = await getDocs(q);
    const remote = snap.docs.map((d) => mapArticle(d.data(), d.id));
    return mergeWithTipsLibrary(remote, false);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'articles');
    return mergeWithTipsLibrary([], false);
  }
}

export async function adminFetchAllArticles(): Promise<Article[]> {
  try {
    const snap = await getDocs(query(collection(db, 'articles'), limit(120)));
    const remote = snap.docs.map((d) => mapArticle(d.data(), d.id));
    return mergeWithTipsLibrary(remote, true);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'articles');
    throw err;
  }
}

export async function adminSaveArticle(
  input: {
    id?: string;
    title: string;
    slug?: string;
    category: ArticleCategory;
    summary: string;
    body: string;
    imageUrl: string;
    readingMinutes: number;
    published: boolean;
    featured: boolean;
    tags?: string[];
    imageAlt?: string;
    imageCaption?: string;
    seoTitle?: string;
    metaDescription?: string;
    primaryKeyword?: string;
    secondaryKeywords?: string[];
    faqsJson?: string;
    publicationStatus?: 'draft' | 'published' | 'scheduled';
    scheduledFor?: string;
    publishedAt?: string;
    seoScore?: number;
  },
  authorId: string,
  authorName: string,
): Promise<string> {
  const id = input.id || makeSafeId('art');
  const rawSlug = slugifyArticleTitle(input.slug || input.title);
  const safeSlug = rawSlug.length >= 2 ? rawSlug.slice(0, 120) : `tip-${Date.now().toString(36)}`;
  const cleanTitle = input.title.trim().slice(0, 160);
  const cleanBody = input.body.trim().slice(0, VALIDATION_LIMITS.articleBodyMax);
  const wordCount = cleanBody.split(/\s+/).filter(Boolean).length;
  const readingMinutes = Math.max(
    1,
    Math.min(60, Math.round(input.readingMinutes || Math.ceil(wordCount / 210))),
  );
  const status: 'draft' | 'published' | 'scheduled' =
    input.publicationStatus || (input.published ? 'published' : 'draft');
  const isPublished = status === 'published';

  const payload: Record<string, unknown> = {
    id,
    slug: safeSlug,
    title: cleanTitle,
    category: String(input.category || 'General Car Tips').trim().slice(0, 60) || 'General Car Tips',
    summary: input.summary.trim().slice(0, 320),
    body: cleanBody,
    imageUrl: clampSafeUrl(input.imageUrl),
    readingMinutes,
    authorId,
    authorName: authorName.trim().slice(0, 50) || 'Admin',
    published: isPublished,
    featured: Boolean(input.featured),
    publicationStatus: status,
    updatedAt: serverTimestamp(),
  };

  if (Array.isArray(input.tags)) {
    payload.tags = input.tags
      .map((t) => String(t).trim().slice(0, 40))
      .filter(Boolean)
      .slice(0, 20);
  }
  if (typeof input.imageAlt === 'string') {
    payload.imageAlt = input.imageAlt.trim().slice(0, 240);
  }
  if (typeof input.imageCaption === 'string') {
    payload.imageCaption = input.imageCaption.trim().slice(0, 240);
  }
  if (typeof input.seoTitle === 'string') {
    payload.seoTitle = input.seoTitle.trim().slice(0, 160);
  }
  if (typeof input.metaDescription === 'string') {
    payload.metaDescription = input.metaDescription.trim().slice(0, 320);
  }
  if (typeof input.primaryKeyword === 'string') {
    payload.primaryKeyword = input.primaryKeyword.trim().slice(0, 100);
  }
  if (Array.isArray(input.secondaryKeywords)) {
    payload.secondaryKeywords = input.secondaryKeywords
      .map((k) => String(k).trim().slice(0, 60))
      .filter(Boolean)
      .slice(0, 15);
  }
  if (typeof input.faqsJson === 'string') {
    payload.faqsJson = input.faqsJson.slice(0, 12000);
  }
  if (typeof input.scheduledFor === 'string') {
    payload.scheduledFor = input.scheduledFor.trim().slice(0, 60);
  }
  if (isPublished) {
    payload.publishedAt = (input.publishedAt || new Date().toISOString()).slice(0, 60);
  } else if (typeof input.publishedAt === 'string') {
    payload.publishedAt = input.publishedAt.trim().slice(0, 60);
  }
  if (typeof input.seoScore === 'number' && Number.isFinite(input.seoScore)) {
    payload.seoScore = Math.max(0, Math.min(100, Math.round(input.seoScore)));
  }

  try {
    const ref = doc(db, 'articles', id);
    if (input.id) {
      const existingSnap = await getDoc(ref);
      if (existingSnap.exists()) {
        await updateDoc(ref, payload);
      } else {
        await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
      }
    } else {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    }
    notifyArticlesChanged();
    return id;
  } catch (err) {
    handleFirestoreError(err, input.id ? OperationType.UPDATE : OperationType.CREATE, `articles/${id}`);
    throw err;
  }
}

export async function adminDeleteArticle(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'articles', id));
    notifyArticlesChanged();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `articles/${id}`);
    throw err;
  }
}

// ============================================================================
// PARTS & TOOLS CENTER
// ============================================================================
export async function fetchPublishedPartsTools(maxItems = 80): Promise<PartToolItem[]> {
  try {
    const q = query(
      collection(db, 'parts_tools'),
      where('published', '==', true),
      limit(maxItems),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapPartTool(d.data(), d.id))
      .sort((a, b) => a.title.localeCompare(b.title));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'parts_tools');
    return [];
  }
}

export async function adminFetchAllPartsTools(): Promise<PartToolItem[]> {
  try {
    const snap = await getDocs(query(collection(db, 'parts_tools'), limit(150)));
    return snap.docs
      .map((d) => mapPartTool(d.data(), d.id))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'parts_tools');
    throw err;
  }
}

export async function adminSavePartTool(
  input: {
    id?: string;
    title: string;
    category: PartToolCategory;
    description: string;
    imageUrl: string;
    retailerName: string;
    retailerUrl: string;
    isAffiliate: boolean;
    compatibilityNote: string;
    published: boolean;
  },
  adminUid: string,
): Promise<string> {
  const id = input.id || makeSafeId('pt');
  const payload = {
    id,
    title: input.title.trim().slice(0, VALIDATION_LIMITS.partTitleMax),
    category: input.category,
    description: input.description.trim().slice(0, VALIDATION_LIMITS.partDescMax),
    imageUrl: clampSafeUrl(input.imageUrl),
    retailerName: input.retailerName.trim().slice(0, VALIDATION_LIMITS.retailerNameMax),
    retailerUrl: clampSafeUrl(input.retailerUrl),
    isAffiliate: Boolean(input.isAffiliate),
    compatibilityNote: input.compatibilityNote.trim().slice(0, VALIDATION_LIMITS.compatibilityNoteMax),
    published: Boolean(input.published),
    createdBy: adminUid,
    updatedAt: serverTimestamp(),
  };
  try {
    const ref = doc(db, 'parts_tools', id);
    if (input.id) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, input.id ? OperationType.UPDATE : OperationType.CREATE, `parts_tools/${id}`);
    throw err;
  }
}

export async function adminDeletePartTool(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'parts_tools', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `parts_tools/${id}`);
    throw err;
  }
}

// ============================================================================
// NEWSLETTER SUBSCRIBERS
// ============================================================================
export async function subscribeToNewsletter(email: string, source = 'homepage'): Promise<void> {
  const cleanEmail = email.trim().toLowerCase().slice(0, VALIDATION_LIMITS.newsletterEmailMax);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  const id = makeSafeId('sub');
  try {
    await setDoc(doc(db, 'newsletter_subscribers', id), {
      id,
      email: cleanEmail,
      source: source.trim().slice(0, 40) || 'homepage',
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `newsletter_subscribers/${id}`);
    throw err;
  }
}

export async function adminFetchNewsletterSubscribers(): Promise<NewsletterSubscriber[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'newsletter_subscribers'), orderBy('createdAt', 'desc'), limit(250)),
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        email: String(data.email || ''),
        source: String(data.source || 'homepage'),
        createdAt: toIso(data.createdAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'newsletter_subscribers');
    throw err;
  }
}

export async function adminDeleteNewsletterSubscriber(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'newsletter_subscribers', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `newsletter_subscribers/${id}`);
    throw err;
  }
}

// ============================================================================
// SAVED DIAGNOSTICS (My Garage)
// ============================================================================
export async function fetchMySavedDiagnostics(ownerId: string): Promise<SavedDiagnostic[]> {
  try {
    const q = query(
      collection(db, 'saved_diagnostics'),
      where('ownerId', '==', ownerId),
      limit(60),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapSavedDiagnostic(d.data(), d.id))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'saved_diagnostics');
    return [];
  }
}

export async function saveDiagnosticToGarage(
  ownerId: string,
  input: {
    garageCarId: string;
    vehicleLabel: string;
    query: string;
    title: string;
    severity: ProblemSeverity;
    dtcCode: string;
    summary: string;
    possibleCauses: string[];
    notes?: string;
  },
): Promise<SavedDiagnostic> {
  const id = makeSafeId('diag');
  const docData = {
    id,
    ownerId,
    garageCarId: input.garageCarId.slice(0, 128),
    vehicleLabel: input.vehicleLabel.slice(0, 140),
    query: input.query.slice(0, 160),
    title: input.title.trim().slice(0, VALIDATION_LIMITS.diagnosticTitleMax),
    severity: input.severity,
    dtcCode: input.dtcCode.trim().toUpperCase().slice(0, 16),
    summary: input.summary.trim().slice(0, 500),
    possibleCauses: input.possibleCauses.slice(0, 12).map((c) => c.slice(0, 160)),
    notes: (input.notes || '').trim().slice(0, VALIDATION_LIMITS.diagnosticNotesMax),
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'saved_diagnostics', id), docData);
    return {
      ...docData,
      createdAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `saved_diagnostics/${id}`);
    throw err;
  }
}

export async function deleteSavedDiagnostic(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'saved_diagnostics', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `saved_diagnostics/${id}`);
    throw err;
  }
}

// ============================================================================
// PERSONAL COLLECTIONS
// ============================================================================
export async function fetchMyCollections(ownerId: string): Promise<UserCollection[]> {
  try {
    const q = query(
      collection(db, 'user_collections'),
      where('ownerId', '==', ownerId),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapCollection(d.data(), d.id))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'user_collections');
    return [];
  }
}

export async function saveUserCollection(
  ownerId: string,
  input: {
    id?: string;
    title: string;
    description: string;
    guideIds: string[];
    articleIds: string[];
  },
): Promise<UserCollection> {
  const id = input.id || makeSafeId('col');
  const payload = {
    id,
    ownerId,
    title: input.title.trim().slice(0, VALIDATION_LIMITS.collectionTitleMax),
    description: input.description.trim().slice(0, VALIDATION_LIMITS.collectionDescMax),
    guideIds: Array.from(new Set(input.guideIds)).slice(0, 50),
    articleIds: Array.from(new Set(input.articleIds)).slice(0, 50),
    updatedAt: serverTimestamp(),
  };
  const now = new Date().toISOString();
  try {
    const ref = doc(db, 'user_collections', id);
    if (input.id) {
      await updateDoc(ref, {
        title: payload.title,
        description: payload.description,
        guideIds: payload.guideIds,
        articleIds: payload.articleIds,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    }
    return { ...payload, createdAt: now, updatedAt: now };
  } catch (err) {
    handleFirestoreError(err, input.id ? OperationType.UPDATE : OperationType.CREATE, `user_collections/${id}`);
    throw err;
  }
}

export async function deleteUserCollection(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'user_collections', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `user_collections/${id}`);
    throw err;
  }
}

// ============================================================================
// NOTIFICATION PREFERENCES
// ============================================================================
export const DEFAULT_NOTIFICATION_PREFS = (uid: string): UserNotificationPrefs => ({
  uid,
  upcomingMaintenance: true,
  savedGuideUpdates: true,
  communityReplies: true,
  newTutorials: false,
  accountActivity: true,
  updatedAt: new Date().toISOString(),
});

export async function fetchUserNotificationPrefs(uid: string): Promise<UserNotificationPrefs> {
  try {
    const snap = await getDoc(doc(db, 'user_preferences', uid));
    if (!snap.exists()) return DEFAULT_NOTIFICATION_PREFS(uid);
    const data = snap.data();
    return {
      uid,
      upcomingMaintenance: data.upcomingMaintenance !== false,
      savedGuideUpdates: data.savedGuideUpdates !== false,
      communityReplies: data.communityReplies !== false,
      newTutorials: Boolean(data.newTutorials),
      accountActivity: data.accountActivity !== false,
      updatedAt: toIso(data.updatedAt),
    };
  } catch {
    return DEFAULT_NOTIFICATION_PREFS(uid);
  }
}

export async function saveUserNotificationPrefs(prefs: UserNotificationPrefs): Promise<void> {
  try {
    await setDoc(doc(db, 'user_preferences', prefs.uid), {
      uid: prefs.uid,
      upcomingMaintenance: Boolean(prefs.upcomingMaintenance),
      savedGuideUpdates: Boolean(prefs.savedGuideUpdates),
      communityReplies: Boolean(prefs.communityReplies),
      newTutorials: Boolean(prefs.newTutorials),
      accountActivity: Boolean(prefs.accountActivity),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `user_preferences/${prefs.uid}`);
    throw err;
  }
}

// ============================================================================
// PRIVACY-SAFE ANALYTICS EVENTS (Admin read only)
// ============================================================================
const SESSION_KEY = 'wig_analytics_session_v1';
const VISITOR_KEY = 'wig_analytics_returning_v1';
const DEDUPE_SET = new Set<string>();

export function getAnalyticsSessionInfo(): { sessionId: string; isNewVisitor: boolean } {
  if (typeof window === 'undefined') {
    return { sessionId: 'ssr', isNewVisitor: false };
  }
  let sessionId = '';
  try {
    sessionId = sessionStorage.getItem(SESSION_KEY) || '';
    if (!sessionId) {
      sessionId = makeSafeId('s');
      sessionStorage.setItem(SESSION_KEY, sessionId);
    }
  } catch {
    sessionId = 'anon';
  }
  let isNewVisitor = false;
  try {
    const seen = localStorage.getItem(VISITOR_KEY);
    if (!seen) {
      isNewVisitor = true;
      localStorage.setItem(VISITOR_KEY, new Date().toISOString());
    }
  } catch {
    isNewVisitor = false;
  }
  return { sessionId, isNewVisitor };
}

export function trackAnalyticsEvent(
  eventType: AnalyticsEvent['eventType'],
  targetId: string,
  label: string,
  meta?: Record<string, string | number | boolean | undefined>,
  dedupeKey?: string,
): void {
  const cleanLabel = label.trim().slice(0, 160);
  if (!cleanLabel) return;

  // Deduplicate repeated render-triggered events within the same tab session
  const shouldAutoDedupe =
    eventType === 'guide_view' ||
    eventType === 'article_view' ||
    eventType === 'diagnostic_view' ||
    eventType === 'obd_view' ||
    eventType === 'recommendation_impression';
  const effectiveDedupe = dedupeKey || (shouldAutoDedupe ? `${eventType}:${targetId}` : '');
  if (effectiveDedupe) {
    if (DEDUPE_SET.has(effectiveDedupe)) return;
    if (DEDUPE_SET.size > 1500) DEDUPE_SET.clear();
    DEDUPE_SET.add(effectiveDedupe);
  }

  const { sessionId, isNewVisitor } = getAnalyticsSessionInfo();
  const payloadMeta: Record<string, string | number | boolean> = {
    sessionId,
    isNewVisitor,
  };
  if (meta) {
    for (const [k, v] of Object.entries(meta)) {
      if (v === undefined || v === null || v === '') continue;
      if (typeof v === 'string') payloadMeta[k] = v.slice(0, 120);
      else if (typeof v === 'number' || typeof v === 'boolean') payloadMeta[k] = v;
    }
  }

  const id = makeSafeId('ev');
  const metaJson = JSON.stringify(payloadMeta).slice(0, 1200);
  setDoc(doc(db, 'analytics_events', id), {
    id,
    eventType,
    targetId: targetId.trim().slice(0, 140),
    label: cleanLabel,
    metaJson,
    createdAt: serverTimestamp(),
  }).catch(() => {
    // Non-blocking best effort telemetry
  });
}

export async function adminFetchAnalyticsEvents(maxItems = 1000): Promise<AnalyticsEvent[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'analytics_events'), orderBy('createdAt', 'desc'), limit(maxItems)),
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        eventType: (data.eventType as AnalyticsEvent['eventType']) || 'page_view',
        targetId: String(data.targetId || ''),
        label: String(data.label || ''),
        metaJson: typeof data.metaJson === 'string' ? data.metaJson : undefined,
        createdAt: toIso(data.createdAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'analytics_events');
    return [];
  }
}
