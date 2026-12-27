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
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  DEFAULT_PAGE_LAYOUTS,
  DEFAULT_THEME_CONFIG,
  type SavedThemePresetDoc,
  type SiteThemeConfig,
  type ThemePageLayoutConfig,
  type ThemePageLayoutId,
  type ThemeVersionSnapshotDoc,
} from '../types/themeManager';
import { deepMergeThemeConfig, validateCustomCss } from '../utils/themeEngine';
import { clampStr, makeSafeId, toIsoString } from './firestoreService';

const PUBLISHED_THEME_CACHE_KEY = 'wig_published_theme_v1';
const PAGE_LAYOUTS_CACHE_KEY = 'wig_page_layouts_v1';
const THEME_CACHE_TTL_MS = 5 * 60 * 1000;

interface CachedEntry<T> {
  ts: number;
  data: T;
}

function readCache<T>(key: string, ignoreTtl = false): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedEntry<T>;
    if (!parsed || !parsed.data) return null;
    if (!ignoreTtl && Date.now() - parsed.ts > THEME_CACHE_TTL_MS) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

function writeCache<T>(key: string, data: T): void {
  if (typeof window === 'undefined') return;
  try {
    const entry: CachedEntry<T> = { ts: Date.now(), data };
    window.localStorage.setItem(key, JSON.stringify(entry));
  } catch {
    // ignore storage quota errors
  }
}

export function getCachedPublishedTheme(): SiteThemeConfig | null {
  const cached = readCache<SiteThemeConfig>(PUBLISHED_THEME_CACHE_KEY, true);
  return cached ? deepMergeThemeConfig(cached) : null;
}

export function getCachedPageLayouts(): ThemePageLayoutConfig[] {
  const cached = readCache<ThemePageLayoutConfig[]>(PAGE_LAYOUTS_CACHE_KEY, true);
  return Array.isArray(cached) && cached.length > 0 ? cached : DEFAULT_PAGE_LAYOUTS;
}

export function clearThemeCaches(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(PUBLISHED_THEME_CACHE_KEY);
    window.localStorage.removeItem(PAGE_LAYOUTS_CACHE_KEY);
  } catch {
    // ignore
  }
}

/**
 * Fetches the single published public theme document (plus published custom CSS if enabled).
 * Returns null if no custom theme has been published yet.
 */
export async function fetchPublishedTheme(forceRefresh = false): Promise<SiteThemeConfig | null> {
  if (!forceRefresh) {
    const cached = readCache<SiteThemeConfig>(PUBLISHED_THEME_CACHE_KEY, false);
    if (cached) return deepMergeThemeConfig(cached);
  }

  const path = 'theme_config/published';
  try {
    const snap = await getDoc(doc(db, 'theme_config', 'published'));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    const rawJson = typeof data.configJson === 'string' ? data.configJson : '';
    if (!rawJson.trim()) return null;
    const parsed = JSON.parse(rawJson) as Partial<SiteThemeConfig>;
    let merged = deepMergeThemeConfig(parsed);

    if (data.hasCustomCss === true) {
      const cssSnap = await getDoc(doc(db, 'theme_config', 'custom_css')).catch(() => null);
      if (cssSnap && cssSnap.exists()) {
        const cssData = cssSnap.data() as Record<string, unknown>;
        const rawCss = typeof cssData.css === 'string' ? cssData.css : '';
        const scope = cssData.scope === 'global' ? 'global' : 'public';
        const enabled = cssData.enabled === true;
        merged = {
          ...merged,
          customCss: { enabled, scope, css: rawCss },
        };
      }
    }

    merged.updatedAt = toIsoString(data.updatedAt);
    merged.updatedBy = String(data.updatedBy || '');
    writeCache(PUBLISHED_THEME_CACHE_KEY, merged);
    return merged;
  } catch (err) {
    // Public visitors fall back gracefully to default theme if offline or rules deny
    const cached = getCachedPublishedTheme();
    if (cached) return cached;
    if (import.meta.env.DEV) {
      console.warn(`[ThemeManager] Could not load ${path}:`, err);
    }
    return null;
  }
}

export async function fetchDraftTheme(): Promise<SiteThemeConfig | null> {
  const path = 'theme_config/draft';
  try {
    const snap = await getDoc(doc(db, 'theme_config', 'draft'));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    const rawJson = typeof data.configJson === 'string' ? data.configJson : '';
    if (!rawJson.trim()) return null;
    const parsed = JSON.parse(rawJson) as Partial<SiteThemeConfig>;
    const merged = deepMergeThemeConfig(parsed);
    merged.updatedAt = toIsoString(data.updatedAt);
    merged.updatedBy = String(data.updatedBy || '');
    return merged;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveDraftTheme(
  config: SiteThemeConfig,
  adminUid: string,
): Promise<SiteThemeConfig> {
  const path = 'theme_config/draft';
  try {
    const clean = deepMergeThemeConfig(config);
    const json = JSON.stringify(clean);
    if (json.length > 240000) {
      throw new Error('Theme configuration is too large to save (limit: 240 KB).');
    }
    const hasCustomCss = Boolean(clean.customCss.enabled && clean.customCss.css.trim());
    await setDoc(doc(db, 'theme_config', 'draft'), {
      id: 'draft',
      configJson: json,
      hasCustomCss,
      label: clampStr(clean.name || 'Draft Theme', 80),
      updatedBy: clampStr(adminUid, 128),
      updatedAt: serverTimestamp(),
    });
    return { ...clean, updatedAt: new Date().toISOString(), updatedBy: adminUid };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function publishThemeConfig(
  config: SiteThemeConfig,
  adminUid: string,
  adminName: string,
  summaryText: string,
): Promise<{ published: SiteThemeConfig; version: ThemeVersionSnapshotDoc }> {
  const path = 'theme_config/published';
  try {
    const clean = deepMergeThemeConfig(config);

    // Validate custom CSS strictly before publishing
    if (clean.customCss.enabled && clean.customCss.css.trim()) {
      const check = validateCustomCss(clean.customCss.css);
      if (!check.valid) {
        throw new Error(`Custom CSS validation failed: ${check.errors[0]}`);
      }
    }

    const configWithoutCss: SiteThemeConfig = {
      ...clean,
      customCss: { ...clean.customCss, css: '' },
    };
    const json = JSON.stringify(configWithoutCss);
    if (json.length > 240000) {
      throw new Error('Theme configuration exceeds the 240 KB Firestore size limit.');
    }

    const hasCustomCss = Boolean(clean.customCss.enabled && clean.customCss.css.trim());

    // 1. Archive immutable version snapshot (preserving previous published theme for rollback)
    const versionId = makeSafeId('tver');
    const fullJson = JSON.stringify(clean);
    await setDoc(doc(db, 'theme_versions', versionId), {
      id: versionId,
      label: clampStr(clean.name || 'Published Theme', 80),
      summary: clampStr(summaryText || 'Published theme update', 400),
      configJson: fullJson.slice(0, 240000),
      publishedBy: clampStr(adminUid, 128),
      publishedByName: clampStr(adminName || 'Admin', 60),
      createdAt: serverTimestamp(),
    });

    // 2. Write custom CSS separately from main theme config
    await setDoc(doc(db, 'theme_config', 'custom_css'), {
      id: 'custom_css',
      enabled: Boolean(clean.customCss.enabled),
      scope: clean.customCss.scope === 'global' ? 'global' : 'public',
      css: clampStr(clean.customCss.css || '', 20000),
      updatedBy: clampStr(adminUid, 128),
      updatedAt: serverTimestamp(),
    });

    // 3. Publish main theme config (publicly readable)
    await setDoc(doc(db, 'theme_config', 'published'), {
      id: 'published',
      configJson: json,
      hasCustomCss,
      label: clampStr(clean.name || 'Published Theme', 80),
      updatedBy: clampStr(adminUid, 128),
      updatedAt: serverTimestamp(),
    });

    // 4. Sync draft document so admin sees published state as clean
    await setDoc(doc(db, 'theme_config', 'draft'), {
      id: 'draft',
      configJson: fullJson.slice(0, 240000),
      hasCustomCss,
      label: clampStr(clean.name || 'Published Theme', 80),
      updatedBy: clampStr(adminUid, 128),
      updatedAt: serverTimestamp(),
    });

    const published: SiteThemeConfig = {
      ...clean,
      updatedAt: new Date().toISOString(),
      updatedBy: adminUid,
    };
    writeCache(PUBLISHED_THEME_CACHE_KEY, published);

    const version: ThemeVersionSnapshotDoc = {
      id: versionId,
      label: clampStr(clean.name || 'Published Theme', 80),
      summary: clampStr(summaryText || 'Published theme update', 400),
      configJson: fullJson,
      publishedBy: adminUid,
      publishedByName: adminName || 'Admin',
      createdAt: new Date().toISOString(),
    };
    return { published, version };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchThemeVersionHistory(): Promise<ThemeVersionSnapshotDoc[]> {
  const path = 'theme_versions';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(25));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        label: String(data.label || 'Theme Snapshot'),
        summary: String(data.summary || ''),
        configJson: String(data.configJson || '{}'),
        publishedBy: String(data.publishedBy || ''),
        publishedByName: String(data.publishedByName || 'Admin'),
        createdAt: toIsoString(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteThemeVersion(versionId: string): Promise<void> {
  const path = `theme_versions/${versionId}`;
  try {
    await deleteDoc(doc(db, 'theme_versions', versionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchSavedThemePresets(): Promise<SavedThemePresetDoc[]> {
  const path = 'theme_presets';
  try {
    const q = query(collection(db, path), orderBy('updatedAt', 'desc'), limit(40));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        name: String(data.name || 'Custom Theme'),
        description: String(data.description || ''),
        kind: data.kind === 'palette' ? 'palette' : 'theme',
        configJson: String(data.configJson || '{}'),
        createdBy: String(data.createdBy || ''),
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCustomThemePreset(params: {
  id?: string;
  name: string;
  description: string;
  kind: 'theme' | 'palette';
  payload: Partial<SiteThemeConfig>;
  adminUid: string;
}): Promise<SavedThemePresetDoc> {
  const presetId = params.id ? makeSafeId(params.id) : makeSafeId('tpre');
  const path = `theme_presets/${presetId}`;
  try {
    const cleanName = clampStr(params.name.trim(), 80);
    if (cleanName.length < 2) throw new Error('Theme preset name must be at least 2 characters.');
    const configJson = JSON.stringify(params.payload);
    if (configJson.length > 240000) {
      throw new Error('Preset data exceeds size limit.');
    }
    const nowIso = new Date().toISOString();
    await setDoc(doc(db, 'theme_presets', presetId), {
      id: presetId,
      name: cleanName,
      description: clampStr(params.description || '', 240),
      kind: params.kind,
      configJson,
      createdBy: clampStr(params.adminUid, 128),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id: presetId,
      name: cleanName,
      description: clampStr(params.description || '', 240),
      kind: params.kind,
      configJson,
      createdBy: params.adminUid,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCustomThemePreset(presetId: string): Promise<void> {
  const path = `theme_presets/${presetId}`;
  try {
    await deleteDoc(doc(db, 'theme_presets', presetId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAllPageLayouts(forceRefresh = false): Promise<ThemePageLayoutConfig[]> {
  if (!forceRefresh) {
    const cached = readCache<ThemePageLayoutConfig[]>(PAGE_LAYOUTS_CACHE_KEY, false);
    if (cached && cached.length > 0) return cached;
  }

  const path = 'theme_page_layouts';
  try {
    const snap = await getDocs(query(collection(db, path), limit(30)));
    const map = new Map<ThemePageLayoutId, ThemePageLayoutConfig>();
    for (const def of DEFAULT_PAGE_LAYOUTS) {
      map.set(def.id, { ...def, sections: def.sections.map((s) => ({ ...s })) });
    }
    for (const d of snap.docs) {
      const data = d.data() as Record<string, unknown>;
      const rawJson = typeof data.layoutJson === 'string' ? data.layoutJson : '';
      if (!rawJson) continue;
      try {
        const parsed = JSON.parse(rawJson) as ThemePageLayoutConfig;
        if (parsed && parsed.id && map.has(parsed.id)) {
          const def = map.get(parsed.id)!;
          map.set(parsed.id, { ...def, ...parsed });
        }
      } catch {
        // skip corrupt entry
      }
    }
    const merged = Array.from(map.values());
    writeCache(PAGE_LAYOUTS_CACHE_KEY, merged);
    return merged;
  } catch {
    return getCachedPageLayouts();
  }
}

export async function savePageLayoutConfig(
  layout: ThemePageLayoutConfig,
  adminUid: string,
): Promise<ThemePageLayoutConfig> {
  const path = `theme_page_layouts/${layout.id}`;
  try {
    const layoutJson = JSON.stringify(layout);
    if (layoutJson.length > 40000) {
      throw new Error('Page layout configuration exceeds size limit.');
    }
    await setDoc(doc(db, 'theme_page_layouts', layout.id), {
      id: layout.id,
      label: clampStr(layout.label, 80),
      layoutJson,
      updatedBy: clampStr(adminUid, 128),
      updatedAt: serverTimestamp(),
    });
    const cached = getCachedPageLayouts();
    const next = cached.map((item) => (item.id === layout.id ? layout : item));
    writeCache(PAGE_LAYOUTS_CACHE_KEY, next);
    return layout;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function getDefaultThemeSnapshot(): SiteThemeConfig {
  return structuredClone(DEFAULT_THEME_CONFIG);
}
