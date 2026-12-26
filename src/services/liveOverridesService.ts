import {
  fetchDiagnosticTopics,
  fetchFaqGlossary,
  fetchIntervalOverrides,
  fetchObdOverrides,
  fetchSeoOverrides,
} from './adminSuiteService';
import type {
  DiagnosticTopicDoc,
  FaqGlossaryItem,
  IntervalOverrideDoc,
  ObdOverrideDoc,
  SeoOverride,
} from '../types/adminControls';
import { DIAGNOSTIC_TOPICS, type DiagnosticTopic } from '../data/diagnosticsKnowledge';

const TTL_MS = 5 * 60 * 1000;

export type OverrideCacheKey =
  | 'diagnostic_topics'
  | 'obd_overrides'
  | 'interval_overrides'
  | 'seo_overrides'
  | 'faq_glossary';

const STORAGE_PREFIX = 'wig_live_override_v1_';
const EVENT_NAME = 'wig:overrides-updated';

function readCache<T>(key: OverrideCacheKey): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { ts: number; data: T };
    if (!parsed || Date.now() - parsed.ts > TTL_MS) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

function writeCache<T>(key: OverrideCacheKey, data: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `${STORAGE_PREFIX}${key}`,
      JSON.stringify({ ts: Date.now(), data }),
    );
  } catch {
    // ignore quota errors
  }
}

export function invalidateOverrideCache(key: OverrideCacheKey): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(`${STORAGE_PREFIX}${key}`);
    window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: { key } }));
  } catch {
    // ignore
  }
}

export function subscribeOverrideUpdates(
  key: OverrideCacheKey,
  callback: () => void,
): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (ev: Event) => {
    const custom = ev as CustomEvent<{ key?: OverrideCacheKey }>;
    if (!custom.detail?.key || custom.detail.key === key) {
      callback();
    }
  };
  window.addEventListener(EVENT_NAME, handler);
  return () => window.removeEventListener(EVENT_NAME, handler);
}

export async function getLiveDiagnosticTopics(
  forceRefresh = false,
): Promise<DiagnosticTopicDoc[]> {
  if (!forceRefresh) {
    const cached = readCache<DiagnosticTopicDoc[]>('diagnostic_topics');
    if (cached) return cached;
  }
  const data = await fetchDiagnosticTopics(false);
  writeCache('diagnostic_topics', data);
  return data;
}

export function mergeDiagnosticTopics(overrides: DiagnosticTopicDoc[]): DiagnosticTopic[] {
  if (!overrides || overrides.length === 0) return DIAGNOSTIC_TOPICS;
  const map = new Map<string, DiagnosticTopic>();
  for (const base of DIAGNOSTIC_TOPICS) {
    map.set(base.id, base);
  }
  for (const ov of overrides) {
    if (!ov.published) continue;
    map.set(ov.id, {
      id: ov.id,
      title: ov.title,
      shortLabel: ov.shortLabel || ov.title,
      category: ov.category,
      severity: ov.severity,
      difficulty: ov.difficulty,
      estimatedTime: ov.estimatedTime,
      warningLight: ov.warningLight || undefined,
      component: ov.component || 'Engine',
      keywords: ov.keywords || [],
      description: ov.description,
      symptomsToLookFor: ov.symptomsToLookFor || [],
      possibleCauses: ov.possibleCauses || [],
      diagnosticSteps: ov.diagnosticSteps || [],
      possibleRepairs: ov.possibleRepairs || [],
      toolsRequired: ov.toolsRequired || [],
      safetyWarning: ov.safetyWarning || '',
      whenToSeePro: ov.whenToSeePro || '',
      sampleCodes: ov.sampleCodes || [],
    });
  }
  return Array.from(map.values());
}

export async function getLiveObdOverrides(
  forceRefresh = false,
): Promise<ObdOverrideDoc[]> {
  if (!forceRefresh) {
    const cached = readCache<ObdOverrideDoc[]>('obd_overrides');
    if (cached) return cached;
  }
  const data = await fetchObdOverrides();
  writeCache('obd_overrides', data);
  return data;
}

export function getCachedObdOverridesSync(): ObdOverrideDoc[] {
  return readCache<ObdOverrideDoc[]>('obd_overrides') || [];
}

export async function getLiveIntervalOverrides(
  forceRefresh = false,
): Promise<IntervalOverrideDoc[]> {
  if (!forceRefresh) {
    const cached = readCache<IntervalOverrideDoc[]>('interval_overrides');
    if (cached) return cached;
  }
  const data = await fetchIntervalOverrides();
  writeCache('interval_overrides', data);
  return data;
}

export async function getLiveSeoOverrides(
  forceRefresh = false,
): Promise<SeoOverride[]> {
  if (!forceRefresh) {
    const cached = readCache<SeoOverride[]>('seo_overrides');
    if (cached) return cached;
  }
  const data = await fetchSeoOverrides();
  writeCache('seo_overrides', data);
  return data;
}

export function getCachedSeoOverridesSync(): SeoOverride[] {
  return readCache<SeoOverride[]>('seo_overrides') || [];
}

export async function getLiveFaqGlossary(
  forceRefresh = false,
): Promise<FaqGlossaryItem[]> {
  if (!forceRefresh) {
    const cached = readCache<FaqGlossaryItem[]>('faq_glossary');
    if (cached) return cached;
  }
  const data = await fetchFaqGlossary(false);
  writeCache('faq_glossary', data);
  return data;
}
