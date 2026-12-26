import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { DIAGNOSTIC_TOPICS } from '../data/diagnosticsKnowledge';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  type AffiliateClickEvent,
  type ChangelogEntry,
  type CommunityPoll,
  type ContentRevision,
  DEFAULT_AFFILIATE_CONFIG,
  DEFAULT_BRANDING,
  DEFAULT_FEATURE_FLAGS,
  DEFAULT_FOOTER_LINKS,
  DEFAULT_HOMEPAGE_SECTIONS,
  DEFAULT_LEADERBOARD_CONFIG,
  DEFAULT_LEGAL_VERSIONS,
  DEFAULT_MAINTENANCE_MODE,
  DEFAULT_PLATFORM_CONFIG,
  DEFAULT_RATE_LIMITS,
  DEFAULT_SITEMAP_CONFIG,
  DEFAULT_WATCHLIST,
  DEFAULT_WEBHOOK_SECRETS,
  type DiagnosticTopicDoc,
  type FaqGlossaryItem,
  type FeatureRequestItem,
  type FeatureRequestStatus,
  type IntervalOverrideDoc,
  type NewsletterCampaign,
  type ObdOverrideDoc,
  type PlatformConfig,
  type SeoOverride,
  type SiteAnnouncement,
  type SupportTicket,
  type SupportTicketKind,
  type SupportTicketStatus,
  type UrlRedirect,
  type VerificationRequest,
  type VerificationStatus,
  type WebhookSecretsConfig,
} from '../types/adminControls';
import { clampStr, makeSafeId, toIsoString } from './firestoreService';

const PLATFORM_CONFIG_CACHE_KEY = 'wrenchit_platform_config_v1';
const PLATFORM_CONFIG_CACHE_TTL_MS = 5 * 60 * 1000;

function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function getCachedPlatformConfig(): PlatformConfig | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(PLATFORM_CONFIG_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { ts: number; data: PlatformConfig };
    if (!parsed?.data) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

function setCachedPlatformConfig(cfg: PlatformConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      PLATFORM_CONFIG_CACHE_KEY,
      JSON.stringify({ ts: Date.now(), data: cfg }),
    );
  } catch {
    // ignore quota errors
  }
}

const LIVE_OVERRIDE_STORAGE_PREFIX = 'wig_live_override_v1_';
const LIVE_OVERRIDE_EVENT = 'wig:overrides-updated';

function clearLiveOverrideCache(
  key: 'diagnostic_topics' | 'obd_overrides' | 'interval_overrides' | 'seo_overrides' | 'faq_glossary',
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(`${LIVE_OVERRIDE_STORAGE_PREFIX}${key}`);
    window.dispatchEvent(new CustomEvent(LIVE_OVERRIDE_EVENT, { detail: { key } }));
  } catch {
    // ignore
  }
}

function mapPlatformConfig(data: Record<string, unknown>): PlatformConfig {
  const savedSections = safeJsonParse(data.homepageSectionsJson, DEFAULT_HOMEPAGE_SECTIONS);
  const mergedSections = Array.isArray(savedSections) && savedSections.length > 0
    ? [
        ...savedSections,
        ...DEFAULT_HOMEPAGE_SECTIONS.filter(
          (def) => !savedSections.some((s) => s && s.id === def.id),
        ),
      ].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    : DEFAULT_HOMEPAGE_SECTIONS;

  return {
    homepageSections: mergedSections,
    navMenu: safeJsonParse(data.navMenuJson, []),
    footerLinks: safeJsonParse(data.footerLinksJson, DEFAULT_FOOTER_LINKS),
    branding: { ...DEFAULT_BRANDING, ...safeJsonParse(data.brandingJson, {}) },
    maintenanceMode: { ...DEFAULT_MAINTENANCE_MODE, ...safeJsonParse(data.maintenanceModeJson, {}) },
    featureFlags: { ...DEFAULT_FEATURE_FLAGS, ...safeJsonParse(data.featureFlagsJson, {}) },
    rateLimits: { ...DEFAULT_RATE_LIMITS, ...safeJsonParse(data.rateLimitsJson, {}) },
    watchlist: { ...DEFAULT_WATCHLIST, ...safeJsonParse(data.watchlistJson, {}) },
    leaderboard: { ...DEFAULT_LEADERBOARD_CONFIG, ...safeJsonParse(data.leaderboardConfigJson, {}) },
    affiliate: { ...DEFAULT_AFFILIATE_CONFIG, ...safeJsonParse(data.affiliateConfigJson, {}) },
    adSlots: safeJsonParse(data.adSlotsJson, []),
    legalVersions: { ...DEFAULT_LEGAL_VERSIONS, ...safeJsonParse(data.legalVersionsJson, {}) },
    sitemapConfig: { ...DEFAULT_SITEMAP_CONFIG, ...safeJsonParse(data.sitemapConfigJson, {}) },
    updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
    updatedAt: data.updatedAt ? toIsoString(data.updatedAt) : undefined,
  };
}

export async function fetchPlatformConfig(forceRefresh = false): Promise<PlatformConfig> {
  if (!forceRefresh && typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(PLATFORM_CONFIG_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { ts: number; data: PlatformConfig };
        if (parsed?.data && Date.now() - parsed.ts < PLATFORM_CONFIG_CACHE_TTL_MS) {
          return parsed.data;
        }
      }
    } catch {
      // ignore
    }
  }
  try {
    const snap = await getDoc(doc(db, 'platform_config', 'global'));
    if (!snap.exists()) {
      setCachedPlatformConfig(DEFAULT_PLATFORM_CONFIG);
      return DEFAULT_PLATFORM_CONFIG;
    }
    const mapped = mapPlatformConfig(snap.data() as Record<string, unknown>);
    setCachedPlatformConfig(mapped);
    return mapped;
  } catch {
    return getCachedPlatformConfig() || DEFAULT_PLATFORM_CONFIG;
  }
}

export async function savePlatformConfig(
  cfg: PlatformConfig,
  adminUid: string,
): Promise<PlatformConfig> {
  const payload = {
    id: 'global',
    homepageSectionsJson: JSON.stringify(cfg.homepageSections).slice(0, 29500),
    navMenuJson: JSON.stringify(cfg.navMenu).slice(0, 19500),
    footerLinksJson: JSON.stringify(cfg.footerLinks).slice(0, 19500),
    brandingJson: JSON.stringify(cfg.branding).slice(0, 11500),
    maintenanceModeJson: JSON.stringify(cfg.maintenanceMode).slice(0, 7500),
    featureFlagsJson: JSON.stringify(cfg.featureFlags).slice(0, 7500),
    rateLimitsJson: JSON.stringify(cfg.rateLimits).slice(0, 7500),
    watchlistJson: JSON.stringify(cfg.watchlist).slice(0, 39500),
    leaderboardConfigJson: JSON.stringify(cfg.leaderboard).slice(0, 7500),
    affiliateConfigJson: JSON.stringify(cfg.affiliate).slice(0, 11500),
    adSlotsJson: JSON.stringify(cfg.adSlots).slice(0, 39500),
    legalVersionsJson: JSON.stringify(cfg.legalVersions).slice(0, 19500),
    sitemapConfigJson: JSON.stringify(cfg.sitemapConfig).slice(0, 15500),
    updatedBy: adminUid,
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'platform_config', 'global'), payload, { merge: false });
    const next: PlatformConfig = {
      ...cfg,
      updatedBy: adminUid,
      updatedAt: new Date().toISOString(),
    };
    setCachedPlatformConfig(next);
    return next;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'platform_config/global');
    throw err;
  }
}

// ---------- Admin-Only Webhook Secrets ----------
export async function fetchWebhookSecrets(): Promise<WebhookSecretsConfig> {
  try {
    const snap = await getDoc(doc(db, 'admin_secrets', 'webhooks'));
    if (!snap.exists()) return DEFAULT_WEBHOOK_SECRETS;
    const d = snap.data() as Record<string, unknown>;
    return {
      discordWebhookUrl: String(d.discordWebhookUrl || ''),
      slackWebhookUrl: String(d.slackWebhookUrl || ''),
      genericWebhookUrl: String(d.genericWebhookUrl || ''),
      notifyOnReport: d.notifyOnReport !== false,
      notifyOnTicket: d.notifyOnTicket !== false,
      notifyOnVerification: d.notifyOnVerification !== false,
      notifyOnSignup: Boolean(d.notifyOnSignup),
      updatedBy: typeof d.updatedBy === 'string' ? d.updatedBy : undefined,
      updatedAt: d.updatedAt ? toIsoString(d.updatedAt) : undefined,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'admin_secrets/webhooks');
    throw err;
  }
}

export async function saveWebhookSecrets(
  cfg: WebhookSecretsConfig,
  adminUid: string,
): Promise<void> {
  try {
    await setDoc(doc(db, 'admin_secrets', 'webhooks'), {
      discordWebhookUrl: clampStr(cfg.discordWebhookUrl, 400),
      slackWebhookUrl: clampStr(cfg.slackWebhookUrl, 400),
      genericWebhookUrl: clampStr(cfg.genericWebhookUrl, 400),
      notifyOnReport: Boolean(cfg.notifyOnReport),
      notifyOnTicket: Boolean(cfg.notifyOnTicket),
      notifyOnVerification: Boolean(cfg.notifyOnVerification),
      notifyOnSignup: Boolean(cfg.notifyOnSignup),
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'admin_secrets/webhooks');
    throw err;
  }
}

export async function sendTestWebhook(
  url: string,
  channel: 'discord' | 'slack' | 'generic',
): Promise<{ ok: boolean; note: string }> {
  const cleanUrl = url.trim();
  if (!cleanUrl || !cleanUrl.startsWith('https://')) {
    return { ok: false, note: 'Enter a valid https:// webhook URL first.' };
  }
  const body =
    channel === 'discord'
      ? { content: 'WrenchItGuide Admin test notification — webhook connected.' }
      : channel === 'slack'
        ? { text: 'WrenchItGuide Admin test notification — webhook connected.' }
        : { event: 'admin_test', source: 'wrenchitguide', message: 'Webhook test ping', ts: new Date().toISOString() };
  try {
    const res = await fetch(cleanUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (res.ok) return { ok: true, note: `HTTP ${res.status} received from endpoint.` };
    return { ok: false, note: `Endpoint returned HTTP ${res.status}.` };
  } catch {
    return {
      ok: false,
      note: 'Browser CORS blocked the direct response (common for Slack/custom webhooks). Use a server relay if you need confirmed delivery.',
    };
  }
}

// ---------- Diagnostic Center Topics ----------
export async function fetchDiagnosticTopics(includeUnpublished = false): Promise<DiagnosticTopicDoc[]> {
  try {
    const colRef = collection(db, 'diagnostic_topics');
    const q = includeUnpublished
      ? query(colRef, limit(100))
      : query(colRef, where('published', '==', true), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        title: String(data.title || ''),
        shortLabel: String(data.shortLabel || ''),
        category: (data.category || 'Engine') as DiagnosticTopicDoc['category'],
        severity: (data.severity || 'Medium') as DiagnosticTopicDoc['severity'],
        difficulty: (data.difficulty || 'Beginner') as DiagnosticTopicDoc['difficulty'],
        estimatedTime: (data.estimatedTime || '30-60 mins') as DiagnosticTopicDoc['estimatedTime'],
        warningLight: String(data.warningLight || ''),
        component: String(data.component || 'Engine'),
        keywords: Array.isArray(data.keywords) ? data.keywords.map(String) : [],
        description: String(data.description || ''),
        symptomsToLookFor: Array.isArray(data.symptomsToLookFor) ? data.symptomsToLookFor.map(String) : [],
        possibleCauses: Array.isArray(data.possibleCauses) ? data.possibleCauses.map(String) : [],
        diagnosticSteps: Array.isArray(data.diagnosticSteps) ? data.diagnosticSteps.map(String) : [],
        possibleRepairs: Array.isArray(data.possibleRepairs) ? data.possibleRepairs.map(String) : [],
        toolsRequired: Array.isArray(data.toolsRequired) ? data.toolsRequired.map(String) : [],
        safetyWarning: String(data.safetyWarning || ''),
        whenToSeePro: String(data.whenToSeePro || ''),
        sampleCodes: Array.isArray(data.sampleCodes) ? data.sampleCodes.map(String) : [],
        published: data.published !== false,
        updatedAt: data.updatedAt ? toIsoString(data.updatedAt) : undefined,
        updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
      };
    });
  } catch (err) {
    if (includeUnpublished) handleFirestoreError(err, OperationType.LIST, 'diagnostic_topics');
    return [];
  }
}

export async function saveDiagnosticTopic(
  topic: DiagnosticTopicDoc,
  adminUid: string,
): Promise<DiagnosticTopicDoc> {
  const id = (topic.id || makeSafeId('diag')).replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 80);
  const clean: DiagnosticTopicDoc = {
    ...topic,
    id,
    title: clampStr(topic.title, 120),
    shortLabel: clampStr(topic.shortLabel || topic.title, 60),
    component: clampStr(topic.component || 'Engine', 80),
    description: clampStr(topic.description, 1500),
    warningLight: clampStr(topic.warningLight || '', 80),
    safetyWarning: clampStr(topic.safetyWarning || '', 600),
    whenToSeePro: clampStr(topic.whenToSeePro || '', 600),
  };
  await setDoc(doc(db, 'diagnostic_topics', id), {
    ...clean,
    updatedBy: adminUid,
    updatedAt: serverTimestamp(),
  });
  clearLiveOverrideCache('diagnostic_topics');
  return clean;
}

export async function deleteDiagnosticTopic(id: string): Promise<void> {
  await deleteDoc(doc(db, 'diagnostic_topics', id));
  clearLiveOverrideCache('diagnostic_topics');
}

export async function seedDefaultDiagnosticTopics(adminUid: string): Promise<number> {
  const batch = writeBatch(db);
  for (const t of DIAGNOSTIC_TOPICS) {
    batch.set(doc(db, 'diagnostic_topics', t.id), {
      id: t.id,
      title: clampStr(t.title, 120),
      shortLabel: clampStr(t.shortLabel, 60),
      category: t.category,
      severity: t.severity,
      difficulty: t.difficulty,
      estimatedTime: t.estimatedTime,
      warningLight: t.warningLight || '',
      component: clampStr(t.component, 80),
      keywords: t.keywords,
      description: clampStr(t.description, 1500),
      symptomsToLookFor: t.symptomsToLookFor,
      possibleCauses: t.possibleCauses,
      diagnosticSteps: t.diagnosticSteps,
      possibleRepairs: t.possibleRepairs,
      toolsRequired: t.toolsRequired,
      safetyWarning: t.safetyWarning,
      whenToSeePro: t.whenToSeePro,
      sampleCodes: t.sampleCodes,
      published: true,
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    });
  }
  await batch.commit();
  clearLiveOverrideCache('diagnostic_topics');
  return DIAGNOSTIC_TOPICS.length;
}

// ---------- OBD-II Overrides ----------
export async function fetchObdOverrides(): Promise<ObdOverrideDoc[]> {
  try {
    const snap = await getDocs(query(collection(db, 'obd_overrides'), limit(300)));
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        code: d.id,
        title: String(data.title || ''),
        system: String(data.system || 'Powertrain'),
        severity: (data.severity || 'Medium') as ObdOverrideDoc['severity'],
        summary: String(data.summary || ''),
        causes: Array.isArray(data.causes) ? data.causes.map(String) : [],
        nextSteps: Array.isArray(data.nextSteps) ? data.nextSteps.map(String) : [],
        updatedAt: data.updatedAt ? toIsoString(data.updatedAt) : undefined,
        updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
      };
    });
  } catch {
    return [];
  }
}

export async function saveObdOverride(entry: ObdOverrideDoc, adminUid: string): Promise<void> {
  const code = entry.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (!code || code.length < 3 || code.length > 12) {
    throw new Error('OBD code must be 3–12 alphanumeric characters (e.g. P0300).');
  }
  await setDoc(doc(db, 'obd_overrides', code), {
    code,
    title: clampStr(entry.title, 140),
    system: clampStr(entry.system || 'Powertrain', 80),
    severity: entry.severity,
    summary: clampStr(entry.summary, 1200),
    causes: entry.causes.slice(0, 12),
    nextSteps: entry.nextSteps.slice(0, 12),
    updatedBy: adminUid,
    updatedAt: serverTimestamp(),
  });
  clearLiveOverrideCache('obd_overrides');
}

export async function deleteObdOverride(code: string): Promise<void> {
  await deleteDoc(doc(db, 'obd_overrides', code));
  clearLiveOverrideCache('obd_overrides');
}

export async function bulkImportObdCsv(csvText: string, adminUid: string): Promise<number> {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return 0;
  const rows = lines[0].toLowerCase().startsWith('code,') ? lines.slice(1) : lines;
  const batch = writeBatch(db);
  let count = 0;
  for (const row of rows.slice(0, 150)) {
    const parts = row.split(',').map((p) => p.trim().replace(/^"|"$/g, ''));
    const code = (parts[0] || '').toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const title = parts[1] || '';
    if (code.length < 3 || title.length < 2) continue;
    const system = parts[2] || 'Powertrain';
    const severity = (['Low', 'Medium', 'High', 'Safety Critical'].includes(parts[3] || '')
      ? parts[3]
      : 'Medium') as ObdOverrideDoc['severity'];
    const summary = parts[4] || title;
    const causes = parts[5] ? parts[5].split(';').map((s) => s.trim()).filter(Boolean) : [];
    batch.set(doc(db, 'obd_overrides', code), {
      code,
      title: clampStr(title, 140),
      system: clampStr(system, 80),
      severity,
      summary: clampStr(summary, 1200),
      causes: causes.slice(0, 10),
      nextSteps: [],
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    });
    count += 1;
  }
  if (count > 0) {
    await batch.commit();
    clearLiveOverrideCache('obd_overrides');
  }
  return count;
}

// ---------- Interval Overrides ----------
export async function fetchIntervalOverrides(): Promise<IntervalOverrideDoc[]> {
  try {
    const snap = await getDocs(query(collection(db, 'interval_overrides'), limit(200)));
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        serviceType: String(data.serviceType || ''),
        vehicleMatch: String(data.vehicleMatch || 'ALL'),
        intervalMiles: Number(data.intervalMiles || 0),
        intervalMonths: Number(data.intervalMonths || 0),
        sourceType: data.sourceType === 'oem' ? 'oem' : 'guideline',
        sourceNote: String(data.sourceNote || ''),
        updatedAt: data.updatedAt ? toIsoString(data.updatedAt) : undefined,
        updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
      };
    });
  } catch {
    return [];
  }
}

export async function saveIntervalOverride(
  entry: Omit<IntervalOverrideDoc, 'id'> & { id?: string },
  adminUid: string,
): Promise<void> {
  const id = entry.id || makeSafeId('int');
  await setDoc(doc(db, 'interval_overrides', id), {
    id,
    serviceType: clampStr(entry.serviceType, 80),
    vehicleMatch: clampStr(entry.vehicleMatch || 'ALL', 120),
    intervalMiles: Math.max(0, Math.min(500000, Number(entry.intervalMiles) || 0)),
    intervalMonths: Math.max(0, Math.min(240, Number(entry.intervalMonths) || 0)),
    sourceType: entry.sourceType === 'oem' ? 'oem' : 'guideline',
    sourceNote: clampStr(entry.sourceNote, 400),
    updatedBy: adminUid,
    updatedAt: serverTimestamp(),
  });
  clearLiveOverrideCache('interval_overrides');
}

export async function deleteIntervalOverride(id: string): Promise<void> {
  await deleteDoc(doc(db, 'interval_overrides', id));
  clearLiveOverrideCache('interval_overrides');
}

// ---------- FAQ / Glossary / Safety Snippets ----------
export async function fetchFaqGlossary(includeUnpublished = false): Promise<FaqGlossaryItem[]> {
  try {
    const colRef = collection(db, 'faq_glossary');
    const q = includeUnpublished
      ? query(colRef, limit(200))
      : query(colRef, where('published', '==', true), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        kind: (data.kind === 'glossary' || data.kind === 'safety' ? data.kind : 'faq') as FaqGlossaryItem['kind'],
        title: String(data.title || ''),
        body: String(data.body || ''),
        category: String(data.category || 'General'),
        published: data.published !== false,
        updatedAt: data.updatedAt ? toIsoString(data.updatedAt) : undefined,
        updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
      };
    });
  } catch {
    return [];
  }
}

export async function saveFaqGlossaryItem(
  item: Omit<FaqGlossaryItem, 'id'> & { id?: string },
  adminUid: string,
): Promise<void> {
  const id = item.id || makeSafeId('faq');
  await setDoc(doc(db, 'faq_glossary', id), {
    id,
    kind: item.kind,
    title: clampStr(item.title, 180),
    body: clampStr(item.body, 3000),
    category: clampStr(item.category || 'General', 60),
    published: Boolean(item.published),
    updatedBy: adminUid,
    updatedAt: serverTimestamp(),
  });
  clearLiveOverrideCache('faq_glossary');
}

export async function deleteFaqGlossaryItem(id: string): Promise<void> {
  await deleteDoc(doc(db, 'faq_glossary', id));
  clearLiveOverrideCache('faq_glossary');
}

// ---------- URL Redirects ----------
export async function fetchUrlRedirects(): Promise<UrlRedirect[]> {
  try {
    const snap = await getDocs(query(collection(db, 'url_redirects'), limit(200)));
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        fromPath: String(data.fromPath || ''),
        toPath: String(data.toPath || ''),
        statusCode: Number(data.statusCode) === 302 ? 302 : 301,
        enabled: data.enabled !== false,
        note: String(data.note || ''),
        updatedAt: data.updatedAt ? toIsoString(data.updatedAt) : undefined,
        updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
      };
    });
  } catch {
    return [];
  }
}

export async function saveUrlRedirect(
  entry: Omit<UrlRedirect, 'id'> & { id?: string },
  adminUid: string,
): Promise<void> {
  const id = entry.id || makeSafeId('redir');
  await setDoc(doc(db, 'url_redirects', id), {
    id,
    fromPath: clampStr(entry.fromPath, 200),
    toPath: clampStr(entry.toPath, 300),
    statusCode: entry.statusCode === 302 ? 302 : 301,
    enabled: Boolean(entry.enabled),
    note: clampStr(entry.note, 240),
    updatedBy: adminUid,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteUrlRedirect(id: string): Promise<void> {
  await deleteDoc(doc(db, 'url_redirects', id));
}

// ---------- SEO Overrides ----------
export async function fetchSeoOverrides(): Promise<SeoOverride[]> {
  try {
    const snap = await getDocs(query(collection(db, 'seo_overrides'), limit(200)));
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        pathKey: String(data.pathKey || ''),
        metaTitle: String(data.metaTitle || ''),
        metaDescription: String(data.metaDescription || ''),
        canonicalUrl: String(data.canonicalUrl || ''),
        ogImageUrl: String(data.ogImageUrl || ''),
        noindex: Boolean(data.noindex),
        updatedAt: data.updatedAt ? toIsoString(data.updatedAt) : undefined,
        updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
      };
    });
  } catch {
    return [];
  }
}

export async function saveSeoOverride(
  entry: Omit<SeoOverride, 'id'> & { id?: string },
  adminUid: string,
): Promise<void> {
  const id = entry.id || makeSafeId('seo');
  await setDoc(doc(db, 'seo_overrides', id), {
    id,
    pathKey: clampStr(entry.pathKey, 160),
    metaTitle: clampStr(entry.metaTitle, 120),
    metaDescription: clampStr(entry.metaDescription, 320),
    canonicalUrl: clampStr(entry.canonicalUrl, 300),
    ogImageUrl: clampStr(entry.ogImageUrl, 400),
    noindex: Boolean(entry.noindex),
    updatedBy: adminUid,
    updatedAt: serverTimestamp(),
  });
  clearLiveOverrideCache('seo_overrides');
}

export async function deleteSeoOverride(id: string): Promise<void> {
  await deleteDoc(doc(db, 'seo_overrides', id));
  clearLiveOverrideCache('seo_overrides');
}

// ---------- Verification Requests ----------
export async function submitVerificationRequest(input: {
  userId: string;
  username: string;
  certificationType: string;
  credentialsSummary: string;
  proofUrl: string;
}): Promise<void> {
  const id = makeSafeId('ver');
  await setDoc(doc(db, 'verification_requests', id), {
    id,
    userId: input.userId,
    username: clampStr(input.username, 60),
    certificationType: clampStr(input.certificationType, 80),
    credentialsSummary: clampStr(input.credentialsSummary, 1200),
    proofUrl: clampStr(input.proofUrl, 400),
    status: 'pending',
    reviewNote: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function fetchVerificationRequests(): Promise<VerificationRequest[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'verification_requests'), orderBy('createdAt', 'desc'), limit(100)),
    );
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        userId: String(data.userId || ''),
        username: String(data.username || ''),
        credentialsSummary: String(data.credentialsSummary || ''),
        certificationType: String(data.certificationType || ''),
        proofUrl: String(data.proofUrl || ''),
        status: (data.status || 'pending') as VerificationStatus,
        reviewNote: String(data.reviewNote || ''),
        reviewedBy: typeof data.reviewedBy === 'string' ? data.reviewedBy : undefined,
        createdAt: data.createdAt ? toIsoString(data.createdAt) : undefined,
        updatedAt: data.updatedAt ? toIsoString(data.updatedAt) : undefined,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'verification_requests');
    return [];
  }
}

export async function reviewVerificationRequest(
  req: VerificationRequest,
  status: VerificationStatus,
  reviewNote: string,
  adminUid: string,
): Promise<void> {
  await updateDoc(doc(db, 'verification_requests', req.id), {
    status,
    reviewNote: clampStr(reviewNote, 500),
    reviewedBy: adminUid,
    updatedAt: serverTimestamp(),
  });
  if (status === 'approved' && req.userId) {
    try {
      await updateDoc(doc(db, 'users_public', req.userId), {
        accountType: 'verified_mechanic',
        certification: clampStr(req.certificationType || 'Verified Mechanic', 80),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // User doc may differ; admin can manually verify in Users tab
    }
  }
}

export async function deleteVerificationRequest(id: string): Promise<void> {
  await deleteDoc(doc(db, 'verification_requests', id));
}

// ---------- Targeted Announcements ----------
export async function fetchSiteAnnouncements(includeDisabled = false): Promise<SiteAnnouncement[]> {
  try {
    const colRef = collection(db, 'announcements');
    const q = includeDisabled
      ? query(colRef, limit(50))
      : query(colRef, where('enabled', '==', true), limit(20));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        title: String(data.title || ''),
        message: String(data.message || ''),
        format: data.format === 'popup' ? 'popup' : 'banner',
        style: (['info', 'warning', 'success', 'urgent'].includes(String(data.style))
          ? data.style
          : 'info') as SiteAnnouncement['style'],
        audience: (['all', 'guests', 'members', 'admins'].includes(String(data.audience))
          ? data.audience
          : 'all') as SiteAnnouncement['audience'],
        device: (['all', 'desktop', 'mobile'].includes(String(data.device))
          ? data.device
          : 'all') as SiteAnnouncement['device'],
        targetRoutes: Array.isArray(data.targetRoutes) ? data.targetRoutes.map(String) : ['*'],
        ctaLabel: String(data.ctaLabel || ''),
        ctaUrl: String(data.ctaUrl || ''),
        startIso: String(data.startIso || ''),
        endIso: String(data.endIso || ''),
        dismissible: data.dismissible !== false,
        enabled: data.enabled !== false,
        updatedAt: data.updatedAt ? toIsoString(data.updatedAt) : undefined,
        updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
      };
    });
  } catch {
    return [];
  }
}

export async function saveSiteAnnouncement(
  item: Omit<SiteAnnouncement, 'id'> & { id?: string },
  adminUid: string,
): Promise<void> {
  const id = item.id || makeSafeId('ann');
  await setDoc(doc(db, 'announcements', id), {
    id,
    title: clampStr(item.title, 120),
    message: clampStr(item.message, 600),
    format: item.format,
    style: item.style,
    audience: item.audience,
    device: item.device,
    targetRoutes: item.targetRoutes.length > 0 ? item.targetRoutes.slice(0, 20) : ['*'],
    ctaLabel: clampStr(item.ctaLabel, 50),
    ctaUrl: clampStr(item.ctaUrl, 300),
    startIso: clampStr(item.startIso, 40),
    endIso: clampStr(item.endIso, 40),
    dismissible: Boolean(item.dismissible),
    enabled: Boolean(item.enabled),
    updatedBy: adminUid,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteSiteAnnouncement(id: string): Promise<void> {
  await deleteDoc(doc(db, 'announcements', id));
}

// ---------- Community Polls ----------
export async function fetchCommunityPolls(): Promise<CommunityPoll[]> {
  try {
    const snap = await getDocs(query(collection(db, 'community_polls'), limit(40)));
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        question: String(data.question || ''),
        description: String(data.description || ''),
        options: Array.isArray(data.options)
          ? data.options.map((o) => {
              const obj = o as Record<string, unknown>;
              return { id: String(obj.id || ''), label: String(obj.label || '') };
            })
          : [],
        enabled: data.enabled !== false,
        closesIso: String(data.closesIso || ''),
        createdBy: typeof data.createdBy === 'string' ? data.createdBy : undefined,
        createdAt: data.createdAt ? toIsoString(data.createdAt) : undefined,
        updatedAt: data.updatedAt ? toIsoString(data.updatedAt) : undefined,
      };
    });
  } catch {
    return [];
  }
}

export async function saveCommunityPoll(
  poll: Omit<CommunityPoll, 'id'> & { id?: string },
  adminUid: string,
): Promise<void> {
  const id = poll.id || makeSafeId('poll');
  await setDoc(doc(db, 'community_polls', id), {
    id,
    question: clampStr(poll.question, 200),
    description: clampStr(poll.description, 500),
    options: poll.options.slice(0, 8),
    enabled: Boolean(poll.enabled),
    closesIso: clampStr(poll.closesIso, 40),
    createdBy: poll.createdBy || adminUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function deleteCommunityPoll(id: string): Promise<void> {
  await deleteDoc(doc(db, 'community_polls', id));
}

export async function fetchPollVotes(
  pollId: string,
  currentUid?: string,
): Promise<{ counts: Record<string, number>; total: number; myOptionId: string | null }> {
  try {
    const snap = await getDocs(query(collection(db, 'community_polls', pollId, 'votes'), limit(500)));
    const counts: Record<string, number> = {};
    let myOptionId: string | null = null;
    for (const d of snap.docs) {
      const data = d.data() as Record<string, unknown>;
      const optId = String(data.optionId || '');
      if (optId) counts[optId] = (counts[optId] || 0) + 1;
      if (currentUid && d.id === currentUid) myOptionId = optId;
    }
    return { counts, total: snap.size, myOptionId };
  } catch {
    return { counts: {}, total: 0, myOptionId: null };
  }
}

export async function castPollVote(
  pollId: string,
  userId: string,
  optionId: string,
): Promise<void> {
  await setDoc(doc(db, 'community_polls', pollId, 'votes', userId), {
    userId,
    optionId,
    createdAt: serverTimestamp(),
  });
}

// ---------- Feature Requests ----------
export async function fetchFeatureRequests(): Promise<FeatureRequestItem[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'feature_requests'), orderBy('voteCount', 'desc'), limit(100)),
    );
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        title: String(data.title || ''),
        description: String(data.description || ''),
        category: String(data.category || 'Feature'),
        status: (data.status || 'new') as FeatureRequestStatus,
        authorId: String(data.authorId || ''),
        authorName: String(data.authorName || 'Member'),
        voterIds: Array.isArray(data.voterIds) ? data.voterIds.map(String) : [],
        voteCount: Number(data.voteCount || 0),
        adminNote: String(data.adminNote || ''),
        createdAt: data.createdAt ? toIsoString(data.createdAt) : undefined,
        updatedAt: data.updatedAt ? toIsoString(data.updatedAt) : undefined,
      };
    });
  } catch {
    return [];
  }
}

export async function createFeatureRequest(input: {
  title: string;
  description: string;
  category: string;
  authorId: string;
  authorName: string;
}): Promise<void> {
  const id = makeSafeId('freq');
  await setDoc(doc(db, 'feature_requests', id), {
    id,
    title: clampStr(input.title, 120),
    description: clampStr(input.description, 1200),
    category: clampStr(input.category || 'Feature', 40),
    status: 'new',
    authorId: input.authorId,
    authorName: clampStr(input.authorName || 'Member', 60),
    voterIds: [input.authorId],
    voteCount: 1,
    adminNote: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function toggleFeatureRequestVote(
  item: FeatureRequestItem,
  userId: string,
): Promise<FeatureRequestItem> {
  const hasVoted = item.voterIds.includes(userId);
  const nextVoters = hasVoted
    ? item.voterIds.filter((id) => id !== userId)
    : [...item.voterIds, userId].slice(0, 1000);
  await updateDoc(doc(db, 'feature_requests', item.id), {
    voterIds: nextVoters,
    voteCount: nextVoters.length,
    updatedAt: serverTimestamp(),
  });
  return { ...item, voterIds: nextVoters, voteCount: nextVoters.length };
}

export async function updateFeatureRequestAdmin(
  id: string,
  status: FeatureRequestStatus,
  adminNote: string,
): Promise<void> {
  await updateDoc(doc(db, 'feature_requests', id), {
    status,
    adminNote: clampStr(adminNote, 500),
    updatedAt: serverTimestamp(),
  });
}

export async function deleteFeatureRequest(id: string): Promise<void> {
  await deleteDoc(doc(db, 'feature_requests', id));
}

// ---------- Newsletter Campaigns ----------
export async function fetchNewsletterCampaigns(): Promise<NewsletterCampaign[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'newsletter_campaigns'), orderBy('updatedAt', 'desc'), limit(50)),
    );
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        subject: String(data.subject || ''),
        preheader: String(data.preheader || ''),
        bodyMarkdown: String(data.bodyMarkdown || ''),
        segment: (['all', 'homepage', 'footer', 'active'].includes(String(data.segment))
          ? data.segment
          : 'all') as NewsletterCampaign['segment'],
        recipientCount: Number(data.recipientCount || 0),
        status: (['draft', 'ready', 'archived'].includes(String(data.status))
          ? data.status
          : 'draft') as NewsletterCampaign['status'],
        createdBy: typeof data.createdBy === 'string' ? data.createdBy : undefined,
        createdAt: data.createdAt ? toIsoString(data.createdAt) : undefined,
        updatedAt: data.updatedAt ? toIsoString(data.updatedAt) : undefined,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'newsletter_campaigns');
    return [];
  }
}

export async function saveNewsletterCampaign(
  item: Omit<NewsletterCampaign, 'id'> & { id?: string },
  adminUid: string,
): Promise<void> {
  const id = item.id || makeSafeId('camp');
  await setDoc(doc(db, 'newsletter_campaigns', id), {
    id,
    subject: clampStr(item.subject, 160),
    preheader: clampStr(item.preheader, 200),
    bodyMarkdown: clampStr(item.bodyMarkdown, 12000),
    segment: item.segment,
    recipientCount: Number(item.recipientCount || 0),
    status: item.status,
    createdBy: item.createdBy || adminUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function deleteNewsletterCampaign(id: string): Promise<void> {
  await deleteDoc(doc(db, 'newsletter_campaigns', id));
}

// ---------- Affiliate Click Analytics ----------
export function trackAffiliateClick(input: {
  itemId: string;
  itemTitle: string;
  retailerName: string;
  targetUrl: string;
}): void {
  const id = makeSafeId('aff');
  void setDoc(doc(db, 'affiliate_clicks', id), {
    id,
    itemId: clampStr(input.itemId, 120),
    itemTitle: clampStr(input.itemTitle, 160),
    retailerName: clampStr(input.retailerName || 'Retailer', 80),
    targetUrl: clampStr(input.targetUrl, 500),
    createdAt: serverTimestamp(),
  }).catch(() => {
    // Non-blocking telemetry
  });
}

export async function fetchAffiliateClicks(max = 200): Promise<AffiliateClickEvent[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'affiliate_clicks'), orderBy('createdAt', 'desc'), limit(max)),
    );
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        itemId: String(data.itemId || ''),
        itemTitle: String(data.itemTitle || ''),
        retailerName: String(data.retailerName || ''),
        targetUrl: String(data.targetUrl || ''),
        createdAt: data.createdAt ? toIsoString(data.createdAt) : undefined,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'affiliate_clicks');
    return [];
  }
}

export async function deleteAffiliateClick(id: string): Promise<void> {
  await deleteDoc(doc(db, 'affiliate_clicks', id));
}

// ---------- Support Ticket Inbox ----------
export async function submitSupportTicket(input: {
  kind: SupportTicketKind;
  name: string;
  email: string;
  subject: string;
  message: string;
  pageUrl?: string;
}): Promise<void> {
  const id = makeSafeId('tkt');
  await setDoc(doc(db, 'support_tickets', id), {
    id,
    kind: input.kind,
    name: clampStr(input.name, 80),
    email: clampStr(input.email, 160),
    subject: clampStr(input.subject, 140),
    message: clampStr(input.message, 3000),
    pageUrl: clampStr(input.pageUrl || (typeof window !== 'undefined' ? window.location.pathname : '/'), 300),
    status: 'open',
    adminNote: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function fetchSupportTickets(): Promise<SupportTicket[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'support_tickets'), orderBy('createdAt', 'desc'), limit(200)),
    );
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        kind: (data.kind || 'general') as SupportTicketKind,
        name: String(data.name || ''),
        email: String(data.email || ''),
        subject: String(data.subject || ''),
        message: String(data.message || ''),
        pageUrl: String(data.pageUrl || ''),
        status: (data.status || 'open') as SupportTicketStatus,
        adminNote: String(data.adminNote || ''),
        createdAt: data.createdAt ? toIsoString(data.createdAt) : undefined,
        updatedAt: data.updatedAt ? toIsoString(data.updatedAt) : undefined,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'support_tickets');
    return [];
  }
}

export async function updateSupportTicket(
  id: string,
  status: SupportTicketStatus,
  adminNote: string,
): Promise<void> {
  await updateDoc(doc(db, 'support_tickets', id), {
    status,
    adminNote: clampStr(adminNote, 1000),
    updatedAt: serverTimestamp(),
  });
}

export async function deleteSupportTicket(id: string): Promise<void> {
  await deleteDoc(doc(db, 'support_tickets', id));
}

// ---------- Changelog Entries ----------
export async function fetchChangelogEntries(includeUnpublished = false): Promise<ChangelogEntry[]> {
  try {
    const colRef = collection(db, 'changelog_entries');
    const q = includeUnpublished
      ? query(colRef, limit(80))
      : query(colRef, where('published', '==', true), limit(40));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          version: String(data.version || '1.0'),
          title: String(data.title || ''),
          summary: String(data.summary || ''),
          category: (['feature', 'fix', 'content', 'safety'].includes(String(data.category))
            ? data.category
            : 'feature') as ChangelogEntry['category'],
          published: data.published !== false,
          releaseDate: String(data.releaseDate || ''),
          createdAt: data.createdAt ? toIsoString(data.createdAt) : undefined,
          updatedAt: data.updatedAt ? toIsoString(data.updatedAt) : undefined,
        };
      })
      .sort((a, b) => (b.releaseDate || '').localeCompare(a.releaseDate || ''));
  } catch {
    return [];
  }
}

export async function saveChangelogEntry(
  entry: Omit<ChangelogEntry, 'id'> & { id?: string },
): Promise<void> {
  const id = entry.id || makeSafeId('chg');
  await setDoc(doc(db, 'changelog_entries', id), {
    id,
    version: clampStr(entry.version, 30),
    title: clampStr(entry.title, 140),
    summary: clampStr(entry.summary, 2000),
    category: entry.category,
    published: Boolean(entry.published),
    releaseDate: clampStr(entry.releaseDate || new Date().toISOString().slice(0, 10), 30),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function deleteChangelogEntry(id: string): Promise<void> {
  await deleteDoc(doc(db, 'changelog_entries', id));
}

// ---------- Content Revisions & Rollback ----------
export async function saveContentRevision(input: {
  targetType: ContentRevision['targetType'];
  targetId: string;
  label: string;
  snapshot: unknown;
  savedBy: string;
}): Promise<void> {
  const id = makeSafeId('rev');
  await setDoc(doc(db, 'content_revisions', id), {
    id,
    targetType: input.targetType,
    targetId: clampStr(input.targetId, 120),
    label: clampStr(input.label, 160),
    snapshotJson: JSON.stringify(input.snapshot).slice(0, 195000),
    savedBy: clampStr(input.savedBy, 128),
    createdAt: serverTimestamp(),
  });
}

export async function fetchContentRevisions(max = 80): Promise<ContentRevision[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'content_revisions'), orderBy('createdAt', 'desc'), limit(max)),
    );
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        targetType: (data.targetType || 'guide') as ContentRevision['targetType'],
        targetId: String(data.targetId || ''),
        label: String(data.label || ''),
        snapshotJson: String(data.snapshotJson || '{}'),
        savedBy: String(data.savedBy || ''),
        createdAt: data.createdAt ? toIsoString(data.createdAt) : undefined,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'content_revisions');
    return [];
  }
}

export async function deleteContentRevision(id: string): Promise<void> {
  await deleteDoc(doc(db, 'content_revisions', id));
}

// ---------- Quota Audit ----------
export interface QuotaCollectionStat {
  name: string;
  count: number;
}

export async function fetchQuotaAuditSnapshot(): Promise<{
  stats: QuotaCollectionStat[];
  totalDocs: number;
}> {
  const cols = [
    'guides',
    'guide_summaries',
    'vehicles',
    'problems',
    'articles',
    'parts_tools',
    'users_public',
    'help_questions',
    'help_answers',
    'guide_comments',
    'reports',
    'newsletter_subscribers',
    'analytics_events',
    'affiliate_clicks',
    'support_tickets',
    'diagnostic_topics',
    'obd_overrides',
    'content_revisions',
  ];
  const stats = await Promise.all(
    cols.map(async (name) => {
      try {
        const snap = await getCountFromServer(collection(db, name));
        return { name, count: snap.data().count };
      } catch {
        return { name, count: -1 };
      }
    }),
  );
  const totalDocs = stats.reduce((acc, s) => (s.count > 0 ? acc + s.count : acc), 0);
  return { stats, totalDocs };
}

// ---------- GDPR Single-User Export ----------
export async function exportUserGdprJson(uid: string): Promise<Record<string, unknown>> {
  const [pubSnap, privSnap, guidesSnap, questionsSnap] = await Promise.all([
    getDoc(doc(db, 'users_public', uid)).catch(() => null),
    getDoc(doc(db, 'users_private', uid)).catch(() => null),
    getDocs(query(collection(db, 'guides'), where('authorId', '==', uid), limit(100))).catch(() => null),
    getDocs(query(collection(db, 'help_questions'), where('authorId', '==', uid), limit(100))).catch(() => null),
  ]);
  return {
    exportedAt: new Date().toISOString(),
    uid,
    publicProfile: pubSnap?.exists() ? pubSnap.data() : null,
    privateProfile: privSnap?.exists() ? privSnap.data() : null,
    guides: guidesSnap ? guidesSnap.docs.map((d) => ({ id: d.id, ...d.data() })) : [],
    helpQuestions: questionsSnap ? questionsSnap.docs.map((d) => ({ id: d.id, ...d.data() })) : [],
  };
}

// ---------- Bulk Find & Replace (Dry-run + Apply with Revision Snapshot) ----------
export interface FindReplaceMatch {
  collection: 'guides' | 'articles' | 'parts_tools';
  docId: string;
  field: string;
  title: string;
  beforeSnippet: string;
  afterSnippet: string;
}

export async function previewBulkFindReplace(
  findText: string,
  replaceText: string,
  targetCollections: Array<'guides' | 'articles' | 'parts_tools'>,
): Promise<FindReplaceMatch[]> {
  const needle = findText;
  if (!needle || needle.length < 2) return [];
  const matches: FindReplaceMatch[] = [];

  for (const col of targetCollections) {
    const snap = await getDocs(query(collection(db, col), limit(120)));
    const fields =
      col === 'guides'
        ? ['title', 'summary']
        : col === 'articles'
          ? ['title', 'summary', 'content']
          : ['title', 'description', 'retailerUrl', 'compatibilityNote'];

    for (const d of snap.docs) {
      const data = d.data() as Record<string, unknown>;
      const title = String(data.title || d.id);
      for (const field of fields) {
        const val = data[field];
        if (typeof val === 'string' && val.includes(needle)) {
          const idx = val.indexOf(needle);
          const start = Math.max(0, idx - 30);
          const end = Math.min(val.length, idx + needle.length + 30);
          const beforeSnippet = val.slice(start, end);
          const afterSnippet = beforeSnippet.split(needle).join(replaceText);
          matches.push({ collection: col, docId: d.id, field, title, beforeSnippet, afterSnippet });
        }
      }
    }
  }
  return matches;
}

export async function applyBulkFindReplace(
  findText: string,
  replaceText: string,
  matches: FindReplaceMatch[],
  adminUid: string,
): Promise<number> {
  if (!findText || matches.length === 0) return 0;
  const backups: Array<{ col: string; id: string; field: string; value: string }> = [];
  let updated = 0;

  // Group by doc
  const grouped = new Map<string, FindReplaceMatch[]>();
  for (const m of matches) {
    const key = `${m.collection}:${m.docId}`;
    const list = grouped.get(key) || [];
    list.push(m);
    grouped.set(key, list);
  }

  for (const list of grouped.values()) {
    const col = list[0].collection;
    const docId = list[0].docId;
    const ref = doc(db, col, docId);
    const snap = await getDoc(ref);
    if (!snap.exists()) continue;
    const data = snap.data() as Record<string, unknown>;
    const patch: Record<string, unknown> = {};
    for (const m of list) {
      const cur = data[m.field];
      if (typeof cur === 'string' && cur.includes(findText)) {
        backups.push({ col, id: docId, field: m.field, value: cur });
        patch[m.field] = cur.split(findText).join(replaceText);
      }
    }
    if (Object.keys(patch).length > 0) {
      patch.updatedAt = serverTimestamp();
      await updateDoc(ref, patch);
      updated += 1;
    }
  }

  if (backups.length > 0) {
    await saveContentRevision({
      targetType: 'find_replace_batch',
      targetId: `batch_${Date.now()}`,
      label: `Replace "${findText.slice(0, 30)}" -> "${replaceText.slice(0, 30)}" (${updated} docs)`,
      snapshot: backups,
      savedBy: adminUid,
    });
  }
  return updated;
}

export async function linkGuidePartsAndEstimate(
  guideId: string,
  tools: string[],
  parts: string[],
  estimatedCostMin?: number,
  estimatedCostMax?: number,
): Promise<void> {
  const patch: Record<string, unknown> = {
    tools: tools.map((t) => clampStr(t, 120)).filter(Boolean).slice(0, 25),
    parts: parts.map((p) => clampStr(p, 120)).filter(Boolean).slice(0, 25),
    updatedAt: serverTimestamp(),
  };
  if (typeof estimatedCostMin === 'number' && !Number.isNaN(estimatedCostMin)) {
    patch.estimatedCostMin = Math.max(0, Math.round(estimatedCostMin));
  }
  if (typeof estimatedCostMax === 'number' && !Number.isNaN(estimatedCostMax)) {
    patch.estimatedCostMax = Math.max(0, Math.round(estimatedCostMax));
  }
  await updateDoc(doc(db, 'guides', guideId), patch);
}
