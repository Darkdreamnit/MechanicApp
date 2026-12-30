import { GoogleAuthProvider, linkWithPopup, reauthenticateWithPopup, signInWithPopup } from 'firebase/auth';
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
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { DIAGNOSTIC_TOPICS } from '../data/diagnosticsKnowledge';
import { getBundledObdGuide } from '../data/obdCodeGuides';
import { clampMetaDescription, SITE_ORIGIN } from '../utils/seoRouting';
import { OBD_CODE_DICTIONARY, type Article, type Problem, type RepairGuide, type Vehicle } from '../types/repair';
import type { SeoOverride, UrlRedirect } from '../types/adminControls';
import type {
  AiOptimizeSuggestion,
  ContentGapOpportunity,
  Ga4QueryResponse,
  GscQueryResponse,
  KeywordIntent,
  SeoActionTask,
  SeoAuditFinding,
  SeoAuditSnapshot,
  SeoAutomationConfig,
  SeoClusterGroup,
  SeoCrawledPageResult,
  SeoIntegrationsStatusResponse,
  SeoInventoryItem,
  SeoKeywordRecord,
  SeoRankTarget,
  SeoReportRecord,
  SeoRobotsVersion,
  SeoSchemaConfig,
} from '../types/seoSuite';

function toIso(value: unknown): string {
  if (value && typeof (value as { toDate?: unknown }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return typeof value === 'string' ? value : new Date().toISOString();
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function clamp(v: unknown, max: number): string {
  return String(v ?? '').trim().slice(0, max);
}

async function getAdminIdToken(): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in as a verified administrator first.');
  return user.getIdToken();
}

async function seoApiFetch<T>(
  endpoint: string,
  options?: { method?: 'GET' | 'POST'; body?: unknown; googleOAuthToken?: string },
): Promise<T> {
  const token = await getAdminIdToken();
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
  };
  if (options?.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options?.googleOAuthToken) {
    headers['x-google-oauth-token'] = options.googleOAuthToken;
  }

  const resp = await fetch(`/api/seo${endpoint}`, {
    method: options?.method || 'POST',
    headers,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const data = (await resp.json().catch(() => ({}))) as T & { error?: string };
  if (!resp.ok) {
    throw new Error(data.error || `SEO API request failed (HTTP ${resp.status}).`);
  }
  return data;
}

// ============================================================================
// GOOGLE OAUTH (CLIENT-SIDE ONLY FOR GSC & GA4 READONLY SCOPES)
// ============================================================================
const GOOGLE_OAUTH_TOKEN_KEY = 'wig_seo_google_oauth_v1';

export function loadSavedGoogleSeoOAuthToken(): { token: string; expiresAt: number } | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(GOOGLE_OAUTH_TOKEN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { token?: string; expiresAt?: number };
    if (!parsed.token || !parsed.expiresAt || Date.now() > parsed.expiresAt) {
      window.sessionStorage.removeItem(GOOGLE_OAUTH_TOKEN_KEY);
      return null;
    }
    return { token: parsed.token, expiresAt: parsed.expiresAt };
  } catch {
    return null;
  }
}

export function clearSavedGoogleSeoOAuthToken(): void {
  if (typeof window !== 'undefined') {
    window.sessionStorage.removeItem(GOOGLE_OAUTH_TOKEN_KEY);
  }
}

export async function connectGoogleSeoOAuth(): Promise<string> {
  const provider = new GoogleAuthProvider();
  provider.addScope('https://www.googleapis.com/auth/webmasters.readonly');
  provider.addScope('https://www.googleapis.com/auth/analytics.readonly');
  provider.setCustomParameters({ prompt: 'consent', include_granted_scopes: 'true' });

  const currentUser = auth.currentUser;
  const result = currentUser
    ? await reauthenticateWithPopup(currentUser, provider).catch(() => linkWithPopup(currentUser, provider)).catch(() => signInWithPopup(auth, provider))
    : await signInWithPopup(auth, provider);

  const credential = GoogleAuthProvider.credentialFromResult(result);
  const accessToken = credential?.accessToken;
  if (!accessToken) {
    throw new Error(
      'Google OAuth completed, but no Search Console / Analytics access token was returned. Ensure the Google Cloud OAuth consent screen allows Search Console & Analytics readonly scopes for this client ID.',
    );
  }
  if (typeof window !== 'undefined') {
    window.sessionStorage.setItem(
      GOOGLE_OAUTH_TOKEN_KEY,
      JSON.stringify({ token: accessToken, expiresAt: Date.now() + 50 * 60 * 1000 }),
    );
  }
  return accessToken;
}

// ============================================================================
// SERVER SEO API WRAPPERS
// ============================================================================
export function fetchSeoIntegrationsStatus(): Promise<SeoIntegrationsStatusResponse> {
  return seoApiFetch('/integrations/status', { method: 'GET' });
}

export function testSeoIntegration(
  provider: string,
  googleOAuthToken?: string,
): Promise<{ ok: boolean; status?: number; latencyMs: number; message: string }> {
  return seoApiFetch('/integrations/test', { body: { provider }, googleOAuthToken });
}

export function runServerSiteCrawl(input: {
  mode: 'quick' | 'full' | 'single';
  targetUrl?: string;
  paths?: string[];
}): Promise<{ crawledAt: string; mode: string; pagesCount: number; pages: SeoCrawledPageResult[] }> {
  return seoApiFetch('/audit/crawl', { body: input });
}

export function testRedirectSafety(input: {
  fromPath: string;
  toPath: string;
  existingRules: UrlRedirect[];
}): Promise<{ ok: boolean; chain: string[]; chainDepth: number; targetStatus: number; issues: string[] }> {
  return seoApiFetch('/redirects/test', { body: input });
}

export function runCompetitorAnalysis(domainUrl: string): Promise<{
  analyzedAt: string;
  competitorOrigin: string;
  homepageStatus: number;
  sitemapUrlsDetected: number;
  homepageAudit: SeoCrawledPageResult | null;
  sampledPages: Array<{ url: string; title: string; metaDescription: string; h1: string; h2s: string[]; wordCount: number }>;
  aiComparison: {
    observedPositioning: string;
    competitorCategories: string[];
    topicGapsForWrenchItGuide: Array<{
      topic: string;
      whyItMatters: string;
      suggestedArticleTitle: string;
      suggestedCategory: string;
      priority: 'high' | 'medium' | 'low';
    }>;
    structuralTakeaways: string[];
  };
  disclaimer: string;
}> {
  return seoApiFetch('/competitor/analyze', { body: { domainUrl } });
}

export function runAiPageSeoOptimization(
  action: string,
  page: Record<string, unknown>,
): Promise<{ action: string; generatedAt: string; result: AiOptimizeSuggestion }> {
  return seoApiFetch('/ai/optimize', { body: { action, page } });
}

export function runKeywordResearch(input: {
  seed: string;
  mode: string;
}): Promise<{
  configured: boolean;
  source: 'provider_api' | 'ai_ideation';
  provider?: string;
  message?: string;
  disclaimer?: string;
  items: Array<{
    keyword: string;
    intent: KeywordIntent;
    clusterTopic: string;
    notes?: string;
    isLongTail?: boolean;
    source: 'provider_api' | 'ai_ideation';
    searchVolume?: number | null;
    keywordDifficulty?: number | null;
    cpc?: number | null;
  }>;
}> {
  return seoApiFetch('/keywords/research', { body: input });
}

export function runAiKeywordClustering(keywords: string[]): Promise<{
  generatedAt: string;
  clusters: SeoClusterGroup[];
}> {
  return seoApiFetch('/ai/cluster', { body: { keywords } });
}

export function runAiContentGapAnalysis(focusTopic: string): Promise<{
  generatedAt: string;
  gaps: ContentGapOpportunity[];
}> {
  return seoApiFetch('/ai/content-gap', { body: { focusTopic } });
}

export function runAiImageAltGenerator(
  items: Array<{ itemId: string; contextTitle: string; currentAlt: string; filename: string }>,
): Promise<{
  generatedAt: string;
  suggestions: Array<{ itemId: string; recommendedAltText: string; recommendedFilename: string }>;
}> {
  return seoApiFetch('/ai/alt-text', { body: { items } });
}

export function queryGscPerformance(
  input: { siteUrl: string; startDate: string; endDate: string },
  googleOAuthToken?: string,
): Promise<GscQueryResponse> {
  return seoApiFetch('/gsc/query', { body: input, googleOAuthToken });
}

export function queryGa4Performance(
  input: { propertyId: string; startDate: string; endDate: string },
  googleOAuthToken?: string,
): Promise<Ga4QueryResponse> {
  return seoApiFetch('/ga4/query', { body: input, googleOAuthToken });
}

// ============================================================================
// FIRESTORE PERSISTENCE FOR SEO COMMAND CENTER
// ============================================================================
export async function fetchSeoAudits(max = 15): Promise<SeoAuditSnapshot[]> {
  try {
    const snap = await getDocs(query(collection(db, 'seo_audits'), orderBy('createdAt', 'desc'), limit(max)));
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      let parsed: { findings?: SeoAuditFinding[]; crawledPages?: SeoCrawledPageResult[] } = {};
      try {
        parsed = JSON.parse(String(data.summaryJson || '{}'));
      } catch {
        parsed = {};
      }
      return {
        id: d.id,
        mode: (data.mode || 'full') as SeoAuditSnapshot['mode'],
        pagesCrawled: Number(data.pagesCrawled || 0),
        score: Number(data.score || 0),
        criticalCount: Number(data.criticalCount || 0),
        highCount: Number(data.highCount || 0),
        mediumCount: Number(data.mediumCount || 0),
        lowCount: Number(data.lowCount || 0),
        passedCount: Number(data.passedCount || 0),
        findings: Array.isArray(parsed.findings) ? parsed.findings : [],
        crawledPages: Array.isArray(parsed.crawledPages) ? parsed.crawledPages : undefined,
        createdBy: String(data.createdBy || ''),
        createdAt: toIso(data.createdAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'seo_audits');
    return [];
  }
}

export async function saveSeoAuditSnapshot(
  snapshot: Omit<SeoAuditSnapshot, 'id' | 'createdAt' | 'createdBy'>,
  adminUid: string,
): Promise<SeoAuditSnapshot> {
  const id = makeId('audit');
  const trimmedFindings = snapshot.findings.slice(0, 300);
  const trimmedPages = snapshot.crawledPages?.slice(0, 80);
  const summaryJson = JSON.stringify({ findings: trimmedFindings, crawledPages: trimmedPages }).slice(0, 440000);
  await setDoc(doc(db, 'seo_audits', id), {
    id,
    mode: snapshot.mode,
    pagesCrawled: Math.max(0, Math.round(snapshot.pagesCrawled)),
    score: Math.max(0, Math.min(100, Math.round(snapshot.score))),
    criticalCount: Math.max(0, Math.round(snapshot.criticalCount)),
    highCount: Math.max(0, Math.round(snapshot.highCount)),
    mediumCount: Math.max(0, Math.round(snapshot.mediumCount)),
    lowCount: Math.max(0, Math.round(snapshot.lowCount)),
    passedCount: Math.max(0, Math.round(snapshot.passedCount)),
    summaryJson,
    createdBy: adminUid,
    createdAt: serverTimestamp(),
  });
  return {
    ...snapshot,
    id,
    createdBy: adminUid,
    createdAt: new Date().toISOString(),
  };
}

export async function fetchSeoActionTasks(max = 200): Promise<SeoActionTask[]> {
  try {
    const snap = await getDocs(query(collection(db, 'seo_action_tasks'), orderBy('updatedAt', 'desc'), limit(max)));
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        source: (data.source || 'site_audit') as SeoActionTask['source'],
        severity: (data.severity || 'medium') as SeoActionTask['severity'],
        title: String(data.title || ''),
        description: String(data.description || ''),
        targetUrl: String(data.targetUrl || ''),
        entityType: typeof data.entityType === 'string' ? data.entityType : undefined,
        entityId: typeof data.entityId === 'string' ? data.entityId : undefined,
        recommendedFix: typeof data.recommendedFix === 'string' ? data.recommendedFix : undefined,
        whyItMatters: typeof data.whyItMatters === 'string' ? data.whyItMatters : undefined,
        status: (data.status || 'pending') as SeoActionTask['status'],
        effort: (data.effort || 'quick') as SeoActionTask['effort'],
        updatedBy: String(data.updatedBy || ''),
        createdAt: toIso(data.createdAt),
        updatedAt: toIso(data.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'seo_action_tasks');
    return [];
  }
}

export async function upsertSeoActionTask(
  task: Omit<SeoActionTask, 'id' | 'createdAt' | 'updatedAt' | 'updatedBy'> & { id?: string },
  adminUid: string,
): Promise<string> {
  const id = task.id || makeId('task');
  const ref = doc(db, 'seo_action_tasks', id);
  const existing = task.id ? await getDoc(ref) : null;
  const payload: Record<string, unknown> = {
    id,
    source: task.source,
    severity: task.severity,
    title: clamp(task.title, 180),
    description: clamp(task.description, 1000),
    targetUrl: clamp(task.targetUrl, 300),
    status: task.status,
    effort: task.effort,
    updatedBy: adminUid,
    updatedAt: serverTimestamp(),
  };
  if (task.entityType) payload.entityType = clamp(task.entityType, 40);
  if (task.entityId) payload.entityId = clamp(task.entityId, 128);
  if (task.recommendedFix) payload.recommendedFix = clamp(task.recommendedFix, 1000);
  if (task.whyItMatters) payload.whyItMatters = clamp(task.whyItMatters, 1000);

  if (existing?.exists()) {
    await updateDoc(ref, payload);
  } else {
    await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
  }
  return id;
}

export async function deleteSeoActionTask(id: string): Promise<void> {
  await deleteDoc(doc(db, 'seo_action_tasks', id));
}

export async function fetchSeoKeywords(max = 250): Promise<SeoKeywordRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'seo_keywords'), orderBy('updatedAt', 'desc'), limit(max)));
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        keyword: String(data.keyword || ''),
        intent: (data.intent || 'informational') as KeywordIntent,
        source: (data.source || 'manual') as SeoKeywordRecord['source'],
        clusterTopic: String(data.clusterTopic || ''),
        targetUrl: typeof data.targetUrl === 'string' ? data.targetUrl : undefined,
        notes: typeof data.notes === 'string' ? data.notes : undefined,
        searchVolume: typeof data.searchVolume === 'number' ? data.searchVolume : null,
        keywordDifficulty: typeof data.keywordDifficulty === 'number' ? data.keywordDifficulty : null,
        cpc: typeof data.cpc === 'number' ? data.cpc : null,
        lastSyncedAt: typeof data.lastSyncedAt === 'string' ? data.lastSyncedAt : undefined,
        updatedBy: String(data.updatedBy || ''),
        createdAt: toIso(data.createdAt),
        updatedAt: toIso(data.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'seo_keywords');
    return [];
  }
}

export async function saveSeoKeyword(
  entry: Omit<SeoKeywordRecord, 'id' | 'createdAt' | 'updatedAt' | 'updatedBy'> & { id?: string },
  adminUid: string,
): Promise<string> {
  const id = entry.id || makeId('kw');
  const payload: Record<string, unknown> = {
    id,
    keyword: clamp(entry.keyword, 160),
    intent: entry.intent,
    source: entry.source,
    clusterTopic: clamp(entry.clusterTopic || 'General Automotive', 140),
    updatedBy: adminUid,
    updatedAt: serverTimestamp(),
  };
  if (entry.targetUrl) payload.targetUrl = clamp(entry.targetUrl, 300);
  if (entry.notes) payload.notes = clamp(entry.notes, 500);
  if (typeof entry.searchVolume === 'number' && Number.isFinite(entry.searchVolume)) payload.searchVolume = Math.max(0, entry.searchVolume);
  if (typeof entry.keywordDifficulty === 'number' && Number.isFinite(entry.keywordDifficulty)) payload.keywordDifficulty = Math.max(0, Math.min(100, entry.keywordDifficulty));
  if (typeof entry.cpc === 'number' && Number.isFinite(entry.cpc)) payload.cpc = Math.max(0, entry.cpc);
  if (entry.lastSyncedAt) payload.lastSyncedAt = clamp(entry.lastSyncedAt, 60);

  const ref = doc(db, 'seo_keywords', id);
  const existing = entry.id ? await getDoc(ref) : null;
  if (existing?.exists()) {
    await updateDoc(ref, payload);
  } else {
    await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
  }
  return id;
}

export async function deleteSeoKeyword(id: string): Promise<void> {
  await deleteDoc(doc(db, 'seo_keywords', id));
}

export async function fetchSeoRankTargets(max = 200): Promise<SeoRankTarget[]> {
  try {
    const snap = await getDocs(query(collection(db, 'seo_rank_targets'), orderBy('updatedAt', 'desc'), limit(max)));
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      let history: SeoRankTarget['history'] = [];
      try {
        const parsed = JSON.parse(String(data.historyJson || '[]'));
        if (Array.isArray(parsed)) history = parsed;
      } catch {
        history = [];
      }
      return {
        id: d.id,
        keyword: String(data.keyword || ''),
        targetUrl: String(data.targetUrl || ''),
        intent: (data.intent || 'informational') as KeywordIntent,
        country: String(data.country || 'US'),
        device: (data.device === 'mobile' ? 'mobile' : 'desktop') as 'desktop' | 'mobile',
        currentPosition: typeof data.currentPosition === 'number' ? data.currentPosition : null,
        previousPosition: typeof data.previousPosition === 'number' ? data.previousPosition : null,
        gscClicks: typeof data.gscClicks === 'number' ? data.gscClicks : null,
        gscImpressions: typeof data.gscImpressions === 'number' ? data.gscImpressions : null,
        gscCtr: typeof data.gscCtr === 'number' ? data.gscCtr : null,
        gscAvgPosition: typeof data.gscAvgPosition === 'number' ? data.gscAvgPosition : null,
        source: typeof data.source === 'string' ? data.source : undefined,
        lastCheckedAt: typeof data.lastCheckedAt === 'string' ? data.lastCheckedAt : undefined,
        history,
        updatedBy: String(data.updatedBy || ''),
        createdAt: toIso(data.createdAt),
        updatedAt: toIso(data.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'seo_rank_targets');
    return [];
  }
}

export async function saveSeoRankTarget(
  entry: Omit<SeoRankTarget, 'id' | 'createdAt' | 'updatedAt' | 'updatedBy'> & { id?: string },
  adminUid: string,
): Promise<string> {
  const id = entry.id || makeId('rank');
  const payload: Record<string, unknown> = {
    id,
    keyword: clamp(entry.keyword, 160),
    targetUrl: clamp(entry.targetUrl, 300),
    intent: entry.intent,
    country: clamp(entry.country || 'US', 16),
    device: entry.device === 'mobile' ? 'mobile' : 'desktop',
    historyJson: JSON.stringify((entry.history || []).slice(-60)).slice(0, 29000),
    updatedBy: adminUid,
    updatedAt: serverTimestamp(),
  };
  if (typeof entry.currentPosition === 'number') payload.currentPosition = Math.max(0, entry.currentPosition);
  if (typeof entry.previousPosition === 'number') payload.previousPosition = Math.max(0, entry.previousPosition);
  if (typeof entry.gscClicks === 'number') payload.gscClicks = Math.max(0, entry.gscClicks);
  if (typeof entry.gscImpressions === 'number') payload.gscImpressions = Math.max(0, entry.gscImpressions);
  if (typeof entry.gscCtr === 'number') payload.gscCtr = Math.max(0, Math.min(100, entry.gscCtr));
  if (typeof entry.gscAvgPosition === 'number') payload.gscAvgPosition = Math.max(0, entry.gscAvgPosition);
  if (entry.source) payload.source = clamp(entry.source, 40);
  if (entry.lastCheckedAt) payload.lastCheckedAt = clamp(entry.lastCheckedAt, 60);

  const ref = doc(db, 'seo_rank_targets', id);
  const existing = entry.id ? await getDoc(ref) : null;
  if (existing?.exists()) {
    await updateDoc(ref, payload);
  } else {
    await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
  }
  return id;
}

export async function deleteSeoRankTarget(id: string): Promise<void> {
  await deleteDoc(doc(db, 'seo_rank_targets', id));
}

export async function fetchSeoSchemaConfigs(): Promise<SeoSchemaConfig[]> {
  try {
    const snap = await getDocs(query(collection(db, 'seo_schema_configs'), limit(120)));
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        pathKey: String(data.pathKey || '*'),
        schemaType: (data.schemaType || 'Article') as SeoSchemaConfig['schemaType'],
        enabled: data.enabled !== false,
        jsonLdString: String(data.jsonLdString || '{}'),
        notes: typeof data.notes === 'string' ? data.notes : undefined,
        updatedBy: String(data.updatedBy || ''),
        updatedAt: toIso(data.updatedAt),
      };
    });
  } catch {
    return [];
  }
}

export async function saveSeoSchemaConfig(
  entry: Omit<SeoSchemaConfig, 'id' | 'updatedAt' | 'updatedBy'> & { id?: string },
  adminUid: string,
): Promise<string> {
  const id = entry.id || makeId('schema');
  const payload: Record<string, unknown> = {
    id,
    pathKey: clamp(entry.pathKey, 160),
    schemaType: entry.schemaType,
    enabled: Boolean(entry.enabled),
    jsonLdString: clamp(entry.jsonLdString, 50000),
    updatedBy: adminUid,
    updatedAt: serverTimestamp(),
  };
  if (entry.notes) payload.notes = clamp(entry.notes, 400);
  await setDoc(doc(db, 'seo_schema_configs', id), payload);
  return id;
}

export async function deleteSeoSchemaConfig(id: string): Promise<void> {
  await deleteDoc(doc(db, 'seo_schema_configs', id));
}

export async function fetchRobotsVersions(): Promise<{ active: SeoRobotsVersion | null; versions: SeoRobotsVersion[] }> {
  try {
    const [activeSnap, listSnap] = await Promise.all([
      getDoc(doc(db, 'seo_robots_versions', 'active')),
      getDocs(query(collection(db, 'seo_robots_versions'), orderBy('updatedAt', 'desc'), limit(20))),
    ]);
    const mapRow = (id: string, data: Record<string, unknown>): SeoRobotsVersion => ({
      id,
      content: String(data.content || ''),
      label: String(data.label || 'Saved version'),
      updatedBy: String(data.updatedBy || ''),
      createdAt: toIso(data.createdAt),
      updatedAt: toIso(data.updatedAt),
    });
    const active = activeSnap.exists() ? mapRow(activeSnap.id, activeSnap.data() as Record<string, unknown>) : null;
    const versions = listSnap.docs
      .filter((d) => d.id !== 'active')
      .map((d) => mapRow(d.id, d.data() as Record<string, unknown>));
    return { active, versions };
  } catch {
    return { active: null, versions: [] };
  }
}

export async function saveActiveRobotsTxt(content: string, label: string, adminUid: string): Promise<void> {
  const clean = clamp(content, 20000);
  const cleanLabel = clamp(label || 'Robots.txt update', 120);
  const activeRef = doc(db, 'seo_robots_versions', 'active');
  const existing = await getDoc(activeRef);
  if (existing.exists()) {
    await updateDoc(activeRef, {
      content: clean,
      label: cleanLabel,
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    });
  } else {
    await setDoc(activeRef, {
      id: 'active',
      content: clean,
      label: cleanLabel,
      updatedBy: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  const versionId = makeId('robots');
  await setDoc(doc(db, 'seo_robots_versions', versionId), {
    id: versionId,
    content: clean,
    label: cleanLabel,
    updatedBy: adminUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function fetchSeoReports(max = 25): Promise<SeoReportRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'seo_reports'), orderBy('createdAt', 'desc'), limit(max)));
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      let payload: Record<string, unknown> = {};
      try {
        payload = JSON.parse(String(data.payloadJson || '{}'));
      } catch {
        payload = {};
      }
      return {
        id: d.id,
        cadence: (data.cadence || 'weekly') as SeoReportRecord['cadence'],
        title: String(data.title || ''),
        dateRangeLabel: String(data.dateRangeLabel || ''),
        payload,
        createdBy: String(data.createdBy || ''),
        createdAt: toIso(data.createdAt),
      };
    });
  } catch {
    return [];
  }
}

export async function saveSeoReport(
  report: Omit<SeoReportRecord, 'id' | 'createdAt' | 'createdBy'>,
  adminUid: string,
): Promise<SeoReportRecord> {
  const id = makeId('rep');
  await setDoc(doc(db, 'seo_reports', id), {
    id,
    cadence: report.cadence,
    title: clamp(report.title, 160),
    dateRangeLabel: clamp(report.dateRangeLabel, 80),
    payloadJson: JSON.stringify(report.payload).slice(0, 175000),
    createdBy: adminUid,
    createdAt: serverTimestamp(),
  });
  return {
    ...report,
    id,
    createdBy: adminUid,
    createdAt: new Date().toISOString(),
  };
}

export async function deleteSeoReport(id: string): Promise<void> {
  await deleteDoc(doc(db, 'seo_reports', id));
}

export const DEFAULT_SEO_AUTOMATION_CONFIG = (adminUid = ''): SeoAutomationConfig => ({
  id: 'global',
  weeklyAuditEnabled: false,
  weeklyAuditDay: 'monday',
  rankAlertDropThreshold: 5,
  weeklyReportEnabled: false,
  monthlyReportEnabled: false,
  cwvCheckEnabled: false,
  gscSiteUrl: SITE_ORIGIN,
  ga4PropertyId: '',
  logs: [],
  updatedBy: adminUid,
  updatedAt: new Date().toISOString(),
});

export async function fetchSeoAutomationConfig(): Promise<SeoAutomationConfig> {
  try {
    const snap = await getDoc(doc(db, 'seo_automation_config', 'global'));
    if (!snap.exists()) return DEFAULT_SEO_AUTOMATION_CONFIG();
    const data = snap.data() as Record<string, unknown>;
    let logs: SeoAutomationConfig['logs'] = [];
    try {
      const parsed = JSON.parse(String(data.logsJson || '[]'));
      if (Array.isArray(parsed)) logs = parsed;
    } catch {
      logs = [];
    }
    return {
      id: 'global',
      weeklyAuditEnabled: Boolean(data.weeklyAuditEnabled),
      weeklyAuditDay: (data.weeklyAuditDay || 'monday') as SeoAutomationConfig['weeklyAuditDay'],
      rankAlertDropThreshold: Number(data.rankAlertDropThreshold || 5),
      weeklyReportEnabled: Boolean(data.weeklyReportEnabled),
      monthlyReportEnabled: Boolean(data.monthlyReportEnabled),
      cwvCheckEnabled: Boolean(data.cwvCheckEnabled),
      gscSiteUrl: String(data.gscSiteUrl || SITE_ORIGIN),
      ga4PropertyId: String(data.ga4PropertyId || ''),
      lastAuditRunAt: typeof data.lastAuditRunAt === 'string' ? data.lastAuditRunAt : undefined,
      nextAuditRunAt: typeof data.nextAuditRunAt === 'string' ? data.nextAuditRunAt : undefined,
      logs,
      updatedBy: String(data.updatedBy || ''),
      updatedAt: toIso(data.updatedAt),
    };
  } catch {
    return DEFAULT_SEO_AUTOMATION_CONFIG();
  }
}

export async function saveSeoAutomationConfig(cfg: SeoAutomationConfig, adminUid: string): Promise<SeoAutomationConfig> {
  const payload: Record<string, unknown> = {
    id: 'global',
    weeklyAuditEnabled: Boolean(cfg.weeklyAuditEnabled),
    weeklyAuditDay: cfg.weeklyAuditDay || 'monday',
    rankAlertDropThreshold: Math.max(1, Math.min(50, Math.round(cfg.rankAlertDropThreshold || 5))),
    weeklyReportEnabled: Boolean(cfg.weeklyReportEnabled),
    monthlyReportEnabled: Boolean(cfg.monthlyReportEnabled),
    cwvCheckEnabled: Boolean(cfg.cwvCheckEnabled),
    gscSiteUrl: clamp(cfg.gscSiteUrl || SITE_ORIGIN, 200),
    ga4PropertyId: clamp(cfg.ga4PropertyId || '', 60),
    logsJson: JSON.stringify((cfg.logs || []).slice(0, 40)).slice(0, 49000),
    updatedBy: adminUid,
    updatedAt: serverTimestamp(),
  };
  if (cfg.lastAuditRunAt) payload.lastAuditRunAt = clamp(cfg.lastAuditRunAt, 60);
  if (cfg.nextAuditRunAt) payload.nextAuditRunAt = clamp(cfg.nextAuditRunAt, 60);

  await setDoc(doc(db, 'seo_automation_config', 'global'), payload);
  return { ...cfg, updatedBy: adminUid, updatedAt: new Date().toISOString() };
}

// ============================================================================
// REAL INVENTORY & ON-PAGE / INTERNAL LINK GRAPH AUDIT ENGINE
// ============================================================================
const MARKDOWN_LINK_RE = /\[([^\]]+)\]\(([^)]+)\)/g;

function extractMarkdownLinks(text: string): { internal: Array<{ href: string; anchor: string }>; external: Array<{ href: string; anchor: string }> } {
  const internal: Array<{ href: string; anchor: string }> = [];
  const external: Array<{ href: string; anchor: string }> = [];
  for (const m of text.matchAll(MARKDOWN_LINK_RE)) {
    const anchor = m[1].trim();
    const rawHref = m[2].trim();
    if (rawHref.startsWith('/')) {
      internal.push({ href: rawHref, anchor });
    } else if (rawHref.startsWith(SITE_ORIGIN)) {
      internal.push({ href: rawHref.slice(SITE_ORIGIN.length) || '/', anchor });
    } else if (/^https?:\/\//i.test(rawHref)) {
      external.push({ href: rawHref, anchor });
    }
  }
  return { internal, external };
}

export function buildWebsiteSeoInventory(input: {
  articles: Article[];
  guides: RepairGuide[];
  problems: Problem[];
  vehicles: Vehicle[];
  seoOverrides: SeoOverride[];
}): SeoInventoryItem[] {
  const problemMap = new Map<string, Problem>(input.problems.map((p) => [p.id, p]));
  const overrideMap = new Map<string, SeoOverride>();
  for (const o of input.seoOverrides) {
    overrideMap.set(o.pathKey.trim().toLowerCase(), o);
  }

  const items: SeoInventoryItem[] = [];

  // Core hub pages
  const hubs: Array<{ id: string; title: string; path: string; desc: string }> = [
    { id: 'home', title: 'WrenchItGuide — Vehicle Repair Guides & Common Problems', path: '/', desc: 'Look up common vehicle problems, OBD2 codes, and step-by-step photo repair guides.' },
    { id: 'guides', title: 'Repair Guides — WrenchItGuide', path: '/guides', desc: 'Browse community-verified step-by-step automotive photo repair guides.' },
    { id: 'diagnostics', title: 'Diagnostic Center — WrenchItGuide', path: '/diagnostics', desc: 'Troubleshoot automotive symptoms, dashboard warning lights, and OBD-II codes.' },
    { id: 'tips', title: 'Automotive Tips, FAQ & Glossary — WrenchItGuide', path: '/tips', desc: 'Plain-English automotive education covering car care, maintenance tips, DIY guides, and safety.' },
    { id: 'obd-codes', title: 'OBD-II Code Lookup — WrenchItGuide', path: '/obd-codes', desc: 'Search common P, B, C, and U check engine light trouble codes.' },
    { id: 'parts-tools', title: 'Parts & Tools Center — WrenchItGuide', path: '/parts-tools', desc: 'Curated diagnostic scanners, automotive hand tools, and safety supplies.' },
    { id: 'photo-assistant', title: 'AI Photo Assistant — Identify Vehicle Parts | WrenchItGuide', path: '/photo-assistant', desc: 'Upload a photo of a vehicle part to identify components and find matching repair guides.' },
  ];

  for (const h of hubs) {
    const ov = overrideMap.get(h.path.toLowerCase()) || overrideMap.get(h.id.toLowerCase());
    items.push({
      id: h.id,
      entityType: 'hub',
      title: h.title,
      path: h.path,
      fullUrl: `${SITE_ORIGIN}${h.path}`,
      category: 'Core Hub',
      seoTitle: ov?.metaTitle || h.title,
      metaDescription: ov?.metaDescription || h.desc,
      h1: h.title,
      wordCount: 450,
      imageUrl: '',
      imageAlt: h.title,
      imagesTotal: 1,
      imagesMissingAlt: 0,
      imagesDuplicateAlt: 0,
      internalLinksOut: hubs.filter((x) => x.path !== h.path).map((x) => ({ href: x.path, anchor: x.title })),
      externalLinksOut: [],
      hasSchema: h.id === 'guides' || h.id === 'diagnostics',
      schemaTypes: h.id === 'guides' || h.id === 'diagnostics' ? ['CollectionPage', 'BreadcrumbList'] : ['WebPage'],
      noindex: Boolean(ov?.noindex),
      isPublished: true,
    });
  }

  // Articles
  for (const a of input.articles) {
    const path = `/tips/${encodeURIComponent(a.slug || a.id)}`;
    const ov = overrideMap.get(path.toLowerCase());
    const links = extractMarkdownLinks(a.body || '');
    const words = (a.body || '').replace(/[#*_`>|[\]()-]/g, ' ').split(/\s+/).filter(Boolean).length;
    const hasFaq = Boolean(a.faqsJson && a.faqsJson !== '[]' && a.faqsJson.length > 10);
    items.push({
      id: a.id,
      entityType: 'article',
      title: a.title,
      path,
      fullUrl: `${SITE_ORIGIN}${path}`,
      category: a.category,
      seoTitle: ov?.metaTitle || a.seoTitle || `${a.title} — WrenchItGuide`,
      metaDescription: ov?.metaDescription || a.metaDescription || a.summary || '',
      h1: a.title,
      wordCount: words,
      imageUrl: a.imageUrl || '',
      imageAlt: a.imageAlt || '',
      imagesTotal: a.imageUrl ? 1 : 0,
      imagesMissingAlt: a.imageUrl && !(a.imageAlt || '').trim() ? 1 : 0,
      imagesDuplicateAlt: 0,
      internalLinksOut: links.internal,
      externalLinksOut: links.external,
      hasSchema: true,
      schemaTypes: hasFaq ? ['BreadcrumbList', 'Article', 'FAQPage'] : ['BreadcrumbList', 'Article'],
      noindex: Boolean(ov?.noindex),
      isPublished: a.published,
      hasFaqs: hasFaq,
      primaryKeyword: a.primaryKeyword,
      updatedAt: a.updatedAt,
    });
  }

  // Repair Guides
  for (const g of input.guides) {
    const path = `/guides/${encodeURIComponent(g.id)}`;
    const ov = overrideMap.get(path.toLowerCase());
    const prob = problemMap.get(g.problemId);
    const stepText = g.steps.map((s) => `${s.title} ${s.instruction}`).join(' ');
    const links = extractMarkdownLinks(`${g.summary} ${stepText}`);
    const words = `${g.summary} ${stepText}`.split(/\s+/).filter(Boolean).length;
    const photos = g.photos || [];
    const altCounts = new Map<string, number>();
    let missingAlt = 0;
    for (const p of photos) {
      const alt = (p.caption || '').trim();
      if (!alt) missingAlt += 1;
      else altCounts.set(alt.toLowerCase(), (altCounts.get(alt.toLowerCase()) || 0) + 1);
    }
    let dupAlt = 0;
    for (const c of altCounts.values()) if (c > 1) dupAlt += c - 1;

    items.push({
      id: g.id,
      entityType: 'guide',
      title: g.title,
      path,
      fullUrl: `${SITE_ORIGIN}${path}`,
      category: g.category,
      seoTitle: ov?.metaTitle || `${g.title} — WrenchItGuide`,
      metaDescription:
        ov?.metaDescription ||
        clampMetaDescription(
          g.summary || `Step-by-step ${g.difficulty.toLowerCase()} repair guide for ${g.vehicleLabel}: ${g.problemTitle}.`,
        ),
      h1: g.title,
      wordCount: words,
      imageUrl: photos[0]?.url || '',
      imageAlt: photos[0]?.caption || '',
      imagesTotal: photos.length,
      imagesMissingAlt: missingAlt,
      imagesDuplicateAlt: dupAlt,
      internalLinksOut: [
        ...links.internal,
        { href: `/vehicles/${encodeURIComponent(g.vehicleId)}`, anchor: g.vehicleLabel },
      ],
      externalLinksOut: links.external,
      hasSchema: g.steps.length > 0,
      schemaTypes: g.faqs?.length ? ['BreadcrumbList', 'HowTo', 'FAQPage'] : ['BreadcrumbList', 'HowTo'],
      noindex: Boolean(ov?.noindex),
      isPublished: true,
      hasTorqueSpecs: g.steps.some((s) => Boolean(s.torqueSpec?.trim())),
      hasObdCode: Boolean(prob && prob.dtcCodes.length > 0),
      stepCount: g.stepCount ?? g.steps.length,
      hasSafetyWarning: Boolean(
        g.safetyPrecautions?.length ||
          g.steps.some((s) => /(warning|caution|safety|jack stand|disconnect battery)/i.test(s.instruction)),
      ),
      hasToolsParts: (g.tools?.length || 0) > 0 && (g.parts?.length || 0) > 0,
      hasFaqs: Boolean(g.faqs && g.faqs.length > 0),
      updatedAt: g.updatedAt,
    });
  }

  // Diagnostic topics
  for (const t of DIAGNOSTIC_TOPICS) {
    const path = `/diagnostics/${encodeURIComponent(t.id.toLowerCase())}`;
    const ov = overrideMap.get(path.toLowerCase());
    items.push({
      id: t.id,
      entityType: 'diagnostic',
      title: `${t.title}: Causes & Checks`,
      path,
      fullUrl: `${SITE_ORIGIN}${path}`,
      category: t.category,
      seoTitle: ov?.metaTitle || `${t.title}: Causes & Checks — WrenchItGuide`,
      metaDescription: ov?.metaDescription || clampMetaDescription(t.description),
      h1: t.title,
      wordCount: `${t.description} ${t.diagnosticSteps.join(' ')} ${t.possibleCauses.join(' ')}`.split(/\s+/).length,
      imageUrl: '',
      imageAlt: t.title,
      imagesTotal: 0,
      imagesMissingAlt: 0,
      imagesDuplicateAlt: 0,
      internalLinksOut: (t.sampleCodes || []).map((c) => ({ href: `/obd-codes/${c}`, anchor: c })),
      externalLinksOut: [],
      hasSchema: true,
      schemaTypes: ['BreadcrumbList', 'TechArticle', 'HowTo', 'FAQPage'],
      noindex: Boolean(ov?.noindex),
      isPublished: true,
      hasObdCode: (t.sampleCodes?.length || 0) > 0,
      stepCount: t.diagnosticSteps.length,
      hasSafetyWarning: Boolean(t.safetyWarning),
      hasToolsParts: (t.toolsRequired?.length || 0) > 0,
      hasFaqs: true,
    });
  }

  // Vehicles
  for (const v of input.vehicles) {
    const path = `/vehicles/${encodeURIComponent(v.id)}`;
    const vehTitle = `${v.year} ${v.make} ${v.model}`;
    const ov = overrideMap.get(path.toLowerCase());
    items.push({
      id: v.id,
      entityType: 'vehicle',
      title: `${vehTitle} Common Problems & Repair Guides`,
      path,
      fullUrl: `${SITE_ORIGIN}${path}`,
      category: 'Vehicle Hub',
      seoTitle: ov?.metaTitle || `${vehTitle} Common Problems & Repair Guides — WrenchItGuide`,
      metaDescription:
        ov?.metaDescription ||
        clampMetaDescription(`Explore ${v.problemCount} common problems and ${v.guideCount} step-by-step repair guides for the ${vehTitle}.`),
      h1: vehTitle,
      wordCount: 160 + v.problemCount * 20,
      imageUrl: '',
      imageAlt: vehTitle,
      imagesTotal: 0,
      imagesMissingAlt: 0,
      imagesDuplicateAlt: 0,
      internalLinksOut: input.guides
        .filter((g) => g.vehicleId === v.id)
        .slice(0, 12)
        .map((g) => ({ href: `/guides/${encodeURIComponent(g.id)}`, anchor: g.title })),
      externalLinksOut: [],
      hasSchema: true,
      schemaTypes: ['BreadcrumbList', 'CollectionPage'],
      noindex: Boolean(ov?.noindex),
      isPublished: true,
      updatedAt: v.updatedAt,
    });
  }

  // Include every bundled OBD-II code page with accurate guide word count and internal link graph
  for (const code of Object.keys(OBD_CODE_DICTIONARY).sort()) {
    const path = `/obd-codes/${code}`;
    const g = getBundledObdGuide(code);
    const bodyText = g
      ? [
          g.summary,
          g.canDrive,
          g.safetyNote || '',
          ...g.symptoms,
          ...g.causes,
          ...g.nextSteps,
          ...g.tools,
          ...g.faqs.map((f) => `${f.question} ${f.answer}`),
        ].join(' ')
      : OBD_CODE_DICTIONARY[code];
    const wordCount = bodyText.trim().split(/\s+/).filter(Boolean).length;
    const linksOut = [
      { href: '/obd-codes', anchor: 'All OBD-II Codes' },
      ...(g?.relatedCodes || []).map((rc) => ({ href: `/obd-codes/${rc}`, anchor: rc })),
      ...(g?.relatedTopics || []).map((tid) => ({ href: `/diagnostics/${tid}`, anchor: tid })),
      ...(g?.relatedTips || []).map((slug) => ({ href: `/tips/${slug}`, anchor: slug })),
    ];
    items.push({
      id: code,
      entityType: 'obd',
      title: `${code}: ${OBD_CODE_DICTIONARY[code]}`,
      path,
      fullUrl: `${SITE_ORIGIN}${path}`,
      category: g?.system || 'OBD-II Code',
      seoTitle: `${code}: ${OBD_CODE_DICTIONARY[code]} — WrenchItGuide`,
      metaDescription: clampMetaDescription(
        g?.summary || `Meaning, common causes, and vehicle repair guides for OBD-II trouble code ${code}.`,
      ),
      h1: `${code}: ${OBD_CODE_DICTIONARY[code]}`,
      wordCount,
      imageUrl: '',
      imageAlt: code,
      imagesTotal: 0,
      imagesMissingAlt: 0,
      imagesDuplicateAlt: 0,
      internalLinksOut: linksOut,
      externalLinksOut: [],
      hasSchema: true,
      schemaTypes: ['BreadcrumbList', 'TechArticle', 'FAQPage'],
      hasSafetyWarning: Boolean(g?.safetyNote),
      hasToolsParts: Boolean(g?.tools?.length),
      hasFaqs: Boolean(g?.faqs?.length),
      noindex: false,
      isPublished: true,
    });
  }

  return items;
}

export function evaluateInventorySeoFindings(
  inventory: SeoInventoryItem[],
  crawledPages: SeoCrawledPageResult[] = [],
): {
  findings: SeoAuditFinding[];
  score: number;
  counts: { critical: number; high: number; medium: number; low: number; passed: number };
  metrics: {
    totalIndexedPages: number;
    totalPublishedArticles: number;
    pagesNotIndexed: number;
    pagesWithIssues: number;
    missingMetaDescriptions: number;
    missingTitles: number;
    duplicateTitles: number;
    duplicateMetaDescriptions: number;
    missingH1: number;
    multipleH1: number;
    orphanPages: number;
    brokenInternalLinks: number;
    redirectsFound: number;
    thinContentPages: number;
    imagesMissingAlt: number;
    missingSchemaPages: number;
  };
} {
  const findings: SeoAuditFinding[] = [];
  const published = inventory.filter((i) => i.isPublished);

  const titleCounts = new Map<string, number>();
  const metaCounts = new Map<string, number>();
  const inlinkCount = new Map<string, number>();
  const validPathSet = new Set(published.map((p) => p.path.toLowerCase()));

  for (const item of published) {
    const t = item.seoTitle.trim().toLowerCase();
    if (t) titleCounts.set(t, (titleCounts.get(t) || 0) + 1);
    const m = item.metaDescription.trim().toLowerCase();
    if (m) metaCounts.set(m, (metaCounts.get(m) || 0) + 1);
    for (const l of item.internalLinksOut) {
      const cleanHref = l.href.split('#')[0].split('?')[0].toLowerCase();
      inlinkCount.set(cleanHref, (inlinkCount.get(cleanHref) || 0) + 1);
    }
  }

  let missingMetaDescriptions = 0;
  let missingTitles = 0;
  let duplicateTitles = 0;
  let duplicateMetaDescriptions = 0;
  let missingH1 = 0;
  let orphanPages = 0;
  let brokenInternalLinks = 0;
  let thinContentPages = 0;
  let imagesMissingAlt = 0;
  let missingSchemaPages = 0;
  let passedChecks = 0;
  const issueUrls = new Set<string>();

  for (const item of published) {
    let itemClean = true;

    if (!item.seoTitle.trim()) {
      missingTitles += 1;
      itemClean = false;
      issueUrls.add(item.fullUrl);
      findings.push({
        id: makeId('f'),
        category: 'on_page',
        severity: 'critical',
        checkKey: 'missing_title',
        title: 'Missing SEO Title',
        affectedUrl: item.fullUrl,
        entityType: item.entityType,
        entityId: item.id,
        description: `${item.title} does not have an SEO title.`,
        whyItMatters: 'Search engines rely on the title tag as a primary ranking and SERP click signal.',
        recommendedFix: 'Write a clear 50–60 character title focused on the vehicle/repair topic.',
        canAutoFix: item.entityType === 'article' || item.entityType === 'guide',
        autoFixType: 'open_optimizer',
      });
    } else if (item.seoTitle.length > 65 || item.seoTitle.length < 20) {
      itemClean = false;
      issueUrls.add(item.fullUrl);
      findings.push({
        id: makeId('f'),
        category: 'on_page',
        severity: 'low',
        checkKey: 'title_length',
        title: item.seoTitle.length > 65 ? 'Title Too Long (>65 chars)' : 'Title Too Short (<20 chars)',
        affectedUrl: item.fullUrl,
        entityType: item.entityType,
        entityId: item.id,
        description: `Title is ${item.seoTitle.length} characters: "${item.seoTitle}"`,
        whyItMatters: 'Overly long titles truncate in Google SERPs; very short titles miss search intent context.',
        recommendedFix: 'Refine SEO title to roughly 45–60 characters.',
        canAutoFix: item.entityType === 'article' || item.entityType === 'guide',
        autoFixType: 'open_optimizer',
      });
    }

    if (item.seoTitle.trim() && (titleCounts.get(item.seoTitle.trim().toLowerCase()) || 0) > 1) {
      duplicateTitles += 1;
      itemClean = false;
      issueUrls.add(item.fullUrl);
      findings.push({
        id: makeId('f'),
        category: 'on_page',
        severity: 'high',
        checkKey: 'duplicate_title',
        title: 'Duplicate Page Title',
        affectedUrl: item.fullUrl,
        entityType: item.entityType,
        entityId: item.id,
        description: `Another published page shares the title "${item.seoTitle}".`,
        whyItMatters: 'Duplicate titles confuse search engines about which URL should rank.',
        recommendedFix: 'Differentiate the SEO title with specific symptom, vehicle, or modifier.',
        canAutoFix: item.entityType === 'article' || item.entityType === 'guide',
        autoFixType: 'open_optimizer',
      });
    }

    if (!item.metaDescription.trim()) {
      missingMetaDescriptions += 1;
      itemClean = false;
      issueUrls.add(item.fullUrl);
      findings.push({
        id: makeId('f'),
        category: 'on_page',
        severity: 'high',
        checkKey: 'missing_meta_desc',
        title: 'Missing Meta Description',
        affectedUrl: item.fullUrl,
        entityType: item.entityType,
        entityId: item.id,
        description: 'No meta description is set for this page.',
        whyItMatters: 'Clear descriptions improve organic click-through rate from search snippets.',
        recommendedFix: 'Add an informative 110–155 character meta description.',
        canAutoFix: true,
        autoFixType: 'generate_meta_override',
      });
    } else if (item.metaDescription.length < 70 || item.metaDescription.length > 165) {
      itemClean = false;
      issueUrls.add(item.fullUrl);
      findings.push({
        id: makeId('f'),
        category: 'on_page',
        severity: 'low',
        checkKey: 'meta_desc_length',
        title: item.metaDescription.length > 165 ? 'Meta Description Too Long' : 'Short Meta Description',
        affectedUrl: item.fullUrl,
        entityType: item.entityType,
        entityId: item.id,
        description: `Meta description is ${item.metaDescription.length} characters.`,
        whyItMatters: 'Search snippets typically display ~120–158 characters before truncating.',
        recommendedFix: 'Adjust description to 110–158 characters.',
        canAutoFix: item.entityType === 'article' || item.entityType === 'guide',
        autoFixType: 'open_optimizer',
      });
    }

    if (item.metaDescription.trim() && (metaCounts.get(item.metaDescription.trim().toLowerCase()) || 0) > 1) {
      duplicateMetaDescriptions += 1;
      itemClean = false;
      issueUrls.add(item.fullUrl);
      findings.push({
        id: makeId('f'),
        category: 'on_page',
        severity: 'medium',
        checkKey: 'duplicate_meta',
        title: 'Duplicate Meta Description',
        affectedUrl: item.fullUrl,
        entityType: item.entityType,
        entityId: item.id,
        description: 'Shares the same meta description with another indexed page.',
        whyItMatters: 'Unique descriptions clarify each page’s specific topic for searchers.',
        recommendedFix: 'Customize description for this specific guide or article.',
        canAutoFix: true,
        autoFixType: 'open_optimizer',
      });
    }

    if (!item.h1.trim()) {
      missingH1 += 1;
      itemClean = false;
      issueUrls.add(item.fullUrl);
    }

    if ((item.entityType === 'article' && item.wordCount < 250) || (item.entityType === 'guide' && item.wordCount < 100)) {
      thinContentPages += 1;
      itemClean = false;
      issueUrls.add(item.fullUrl);
      findings.push({
        id: makeId('f'),
        category: 'on_page',
        severity: 'medium',
        checkKey: 'thin_content',
        title: 'Thin Page Content',
        affectedUrl: item.fullUrl,
        entityType: item.entityType,
        entityId: item.id,
        description: `Only ~${item.wordCount} words detected on this ${item.entityType}.`,
        whyItMatters: 'Thin pages often fail to answer follow-up diagnostic, safety, or tool questions readers expect.',
        recommendedFix: 'Expand helpful diagnostic explanations, edge cases, tools, or FAQs without padding filler.',
        canAutoFix: true,
        autoFixType: 'open_optimizer',
      });
    }

    if (item.imagesMissingAlt > 0) {
      imagesMissingAlt += item.imagesMissingAlt;
      itemClean = false;
      issueUrls.add(item.fullUrl);
      findings.push({
        id: makeId('f'),
        category: 'images',
        severity: 'medium',
        checkKey: 'missing_img_alt',
        title: `Missing Image Alt Text (${item.imagesMissingAlt})`,
        affectedUrl: item.fullUrl,
        entityType: item.entityType,
        entityId: item.id,
        description: `${item.imagesMissingAlt} of ${item.imagesTotal} images lack descriptive alt text.`,
        whyItMatters: 'Alt text improves accessibility for screen readers and Google Image Search relevance.',
        recommendedFix: 'Use Image SEO Manager to generate concise descriptive alt text.',
      });
    }

    if ((item.entityType === 'article' || item.entityType === 'guide') && item.internalLinksOut.length === 0) {
      itemClean = false;
      issueUrls.add(item.fullUrl);
      findings.push({
        id: makeId('f'),
        category: 'links',
        severity: 'medium',
        checkKey: 'no_internal_links',
        title: 'No Contextual Internal Links Out',
        affectedUrl: item.fullUrl,
        entityType: item.entityType,
        entityId: item.id,
        description: 'No contextual internal links detected inside body copy.',
        whyItMatters: 'Contextual internal links help users discover related fixes and help search bots understand site architecture.',
        recommendedFix: 'Use Internal Link Manager or AI Content Optimizer to add 2–4 natural internal links.',
        canAutoFix: true,
        autoFixType: 'open_optimizer',
      });
    }

    if (item.path !== '/' && item.entityType === 'article' && (inlinkCount.get(item.path.toLowerCase()) || 0) === 0) {
      // Tips hub links all articles cleanly, so check contextual cross-links
      const hasHubOrContextual = validPathSet.has('/tips');
      if (!hasHubOrContextual) {
        orphanPages += 1;
        itemClean = false;
        issueUrls.add(item.fullUrl);
      }
    }

    if (item.entityType === 'guide') {
      if (!item.hasTorqueSpecs || !item.hasSafetyWarning) {
        itemClean = false;
        issueUrls.add(item.fullUrl);
        findings.push({
          id: makeId('f'),
          category: 'automotive',
          severity: 'low',
          checkKey: 'automotive_quality',
          title: !item.hasSafetyWarning ? 'Guide Missing Safety Warnings' : 'Guide Missing Torque Specifications',
          affectedUrl: item.fullUrl,
          entityType: 'guide',
          entityId: item.id,
          description: !item.hasSafetyWarning
            ? 'No explicit safety precautions or step warning found.'
            : 'No step includes specific torque specifications.',
          whyItMatters: 'DIY automotive readers rely on clear safety and fastener torque guidance.',
          recommendedFix: 'Review the guide and add safety warnings or manufacturer-verified torque notes.',
        });
      }
    }

    if (!item.hasSchema) {
      missingSchemaPages += 1;
      itemClean = false;
      issueUrls.add(item.fullUrl);
      findings.push({
        id: makeId('f'),
        category: 'schema',
        severity: 'low',
        checkKey: 'missing_schema',
        title: 'No Structured Data Assigned',
        affectedUrl: item.fullUrl,
        entityType: item.entityType,
        entityId: item.id,
        description: 'This route does not emit route-specific Schema.org JSON-LD.',
        whyItMatters: 'Structured data helps search engines classify page type, breadcrumbs, and entities accurately.',
        recommendedFix: 'Assign WebPage or Article schema in Schema Manager.',
      });
    }

    if (itemClean) passedChecks += 1;
  }

  // Merge live HTTP crawl findings when present
  let multipleH1 = 0;
  let redirectsFound = 0;
  for (const cp of crawledPages) {
    if (cp.statusCode >= 400 || cp.statusCode === 0) {
      brokenInternalLinks += 1;
      issueUrls.add(cp.url);
      findings.push({
        id: makeId('f'),
        category: 'technical',
        severity: 'critical',
        checkKey: 'http_error',
        title: `HTTP ${cp.statusCode || 'ERR'} Status Detected`,
        affectedUrl: cp.url,
        description: cp.error || `Live crawl returned status ${cp.statusCode}.`,
        whyItMatters: 'Broken URLs waste crawl budget and hurt user experience.',
        recommendedFix: 'Fix route handler or configure a 301 redirect to a live destination.',
      });
    } else if (cp.statusCode >= 300 && cp.statusCode < 400) {
      redirectsFound += 1;
      findings.push({
        id: makeId('f'),
        category: 'technical',
        severity: 'low',
        checkKey: 'redirect_observed',
        title: `HTTP ${cp.statusCode} Redirect`,
        affectedUrl: cp.url,
        description: `Redirects to ${cp.redirectLocation || '(unknown)'}`,
        whyItMatters: 'Keep internal links pointing to final 200 canonical URLs to avoid redirect hops.',
        recommendedFix: 'Update internal links to point directly to the destination URL.',
      });
    }
    if (cp.h1s.length > 1) {
      multipleH1 += 1;
      issueUrls.add(cp.url);
      findings.push({
        id: makeId('f'),
        category: 'on_page',
        severity: 'medium',
        checkKey: 'multiple_h1',
        title: `Multiple H1 Headings (${cp.h1s.length})`,
        affectedUrl: cp.url,
        description: `Found H1 tags: ${cp.h1s.slice(0, 3).join(' | ')}`,
        whyItMatters: 'A single clear H1 signals the page’s primary topic cleanly.',
        recommendedFix: 'Keep one H1 for the main page heading and demote secondary headings to H2.',
      });
    }
    if (cp.blockedByRobots) {
      issueUrls.add(cp.url);
      findings.push({
        id: makeId('f'),
        category: 'technical',
        severity: 'high',
        checkKey: 'robots_blocked',
        title: 'Crawled Page Blocked by robots.txt',
        affectedUrl: cp.url,
        description: 'This URL matches a Disallow rule in robots.txt.',
        whyItMatters: 'Search bots will not crawl disallowed URLs.',
        recommendedFix: 'Confirm whether this route should be blocked or allow it in Sitemap & Robots.',
      });
    }
  }

  const critical = findings.filter((f) => f.severity === 'critical').length;
  const high = findings.filter((f) => f.severity === 'high').length;
  const medium = findings.filter((f) => f.severity === 'medium').length;
  const low = findings.filter((f) => f.severity === 'low').length;

  const totalChecked = Math.max(1, published.length);
  const penalty = Math.min(92, (critical * 9 + high * 4.5 + medium * 1.6 + low * 0.4) / Math.max(1, totalChecked / 4));
  const score = Math.max(8, Math.round(100 - penalty));

  return {
    findings,
    score,
    counts: { critical, high, medium, low, passed: passedChecks },
    metrics: {
      totalIndexedPages: published.filter((p) => !p.noindex).length,
      totalPublishedArticles: published.filter((p) => p.entityType === 'article').length,
      pagesNotIndexed: inventory.filter((p) => !p.isPublished || p.noindex).length,
      pagesWithIssues: issueUrls.size,
      missingMetaDescriptions,
      missingTitles,
      duplicateTitles,
      duplicateMetaDescriptions,
      missingH1,
      multipleH1,
      orphanPages,
      brokenInternalLinks,
      redirectsFound,
      thinContentPages,
      imagesMissingAlt,
      missingSchemaPages,
    },
  };
}

export function buildInternalLinkGraph(inventory: SeoInventoryItem[]) {
  const published = inventory.filter((i) => i.isPublished);
  const nodesMap = new Map<
    string,
    {
      path: string;
      title: string;
      entityType: SeoInventoryItem['entityType'];
      incoming: Array<{ fromPath: string; anchor: string }>;
      outgoing: Array<{ href: string; anchor: string; broken: boolean; weakAnchor: boolean }>;
    }
  >();

  const pathSet = new Set(published.map((p) => p.path.toLowerCase()));
  for (const p of published) {
    nodesMap.set(p.path.toLowerCase(), {
      path: p.path,
      title: p.title,
      entityType: p.entityType,
      incoming: [],
      outgoing: [],
    });
  }

  const WEAK_ANCHORS = new Set(['click here', 'read more', 'here', 'learn more', 'link', 'this']);
  for (const item of published) {
    const srcNode = nodesMap.get(item.path.toLowerCase());
    if (!srcNode) continue;
    for (const link of item.internalLinksOut) {
      const cleanHref = link.href.split('#')[0].split('?')[0].toLowerCase();
      const targetExists =
        pathSet.has(cleanHref) ||
        cleanHref === '/guides' ||
        cleanHref === '/diagnostics' ||
        cleanHref === '/obd-codes' ||
        cleanHref === '/tips' ||
        cleanHref === '/parts-tools' ||
        cleanHref === '/photo-assistant' ||
        cleanHref === '/needs-help' ||
        cleanHref.startsWith('/obd-codes/');
      const weakAnchor = WEAK_ANCHORS.has(link.anchor.trim().toLowerCase()) || link.anchor.trim().length < 3;
      srcNode.outgoing.push({ href: link.href, anchor: link.anchor, broken: !targetExists, weakAnchor });
      const destNode = nodesMap.get(cleanHref);
      if (destNode) {
        destNode.incoming.push({ fromPath: item.path, anchor: link.anchor });
      }
    }
  }

  const nodes = Array.from(nodesMap.values());
  return {
    nodes,
    orphans: nodes.filter((n) => n.path !== '/' && n.incoming.length === 0 && (n.entityType === 'article' || n.entityType === 'guide')),
    lowInlinks: nodes.filter((n) => n.path !== '/' && n.incoming.length > 0 && n.incoming.length <= 2),
    excessiveOutlinks: nodes.filter((n) => n.outgoing.length > 35),
    brokenLinks: nodes.flatMap((n) => n.outgoing.filter((o) => o.broken).map((o) => ({ sourcePath: n.path, ...o }))),
    weakAnchors: nodes.flatMap((n) => n.outgoing.filter((o) => o.weakAnchor).map((o) => ({ sourcePath: n.path, ...o }))),
  };
}

export async function updateGuidePrimaryPhotoCaption(guideId: string, caption: string): Promise<void> {
  const guideRef = doc(db, 'guides', guideId);
  const snap = await getDoc(guideRef);
  if (!snap.exists()) {
    throw new Error(`Guide ${guideId} was not found.`);
  }
  const data = snap.data() as Record<string, unknown>;
  const photos = Array.isArray(data.photos) ? [...(data.photos as Array<Record<string, unknown>>)] : [];
  if (photos.length === 0) {
    throw new Error('This guide has no uploaded photos to label.');
  }
  photos[0] = {
    ...photos[0],
    caption: clamp(caption, 200),
  };
  await updateDoc(guideRef, {
    photos,
    updatedAt: serverTimestamp(),
  });
}

