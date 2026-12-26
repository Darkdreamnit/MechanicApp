import { isMediaRef, resolveMediaUrl } from './uploadService';
import type { Problem, RepairGuide, Vehicle } from '../types/repair';

const OFFLINE_GUIDES_KEY = 'wrenchit_offline_guides_v1';
const CATALOG_SNAPSHOT_KEY = 'wrenchit_catalog_snapshot_v1';
const CLOUD_MEDIA_CACHE_NAME = 'wrenchit-cloud-media';
export const OFFLINE_GUIDES_EVENT = 'wrenchit-offline-guides-changed';

export interface SavedOfflineGuide {
  guide: RepairGuide;
  savedAt: string;
}

export interface CatalogOfflineSnapshot {
  vehicles: Vehicle[];
  problems: Problem[];
  guides: RepairGuide[];
  savedAt: string;
}

function emitOfflineGuidesChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(OFFLINE_GUIDES_EVENT));
  }
}

export function getSavedOfflineGuides(): SavedOfflineGuide[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(OFFLINE_GUIDES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedOfflineGuide =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as SavedOfflineGuide).savedAt === 'string' &&
        Boolean((item as SavedOfflineGuide).guide?.id),
    );
  } catch {
    return [];
  }
}

export function isGuideSavedOffline(guideId: string): boolean {
  return getSavedOfflineGuides().some((item) => item.guide.id === guideId);
}

function persistSavedOfflineGuides(list: SavedOfflineGuide[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(OFFLINE_GUIDES_KEY, JSON.stringify(list.slice(0, 40)));
    emitOfflineGuidesChanged();
  } catch {
    // Best-effort if storage is full; trim oldest entries and retry
    try {
      window.localStorage.setItem(OFFLINE_GUIDES_KEY, JSON.stringify(list.slice(0, 15)));
      emitOfflineGuidesChanged();
    } catch {
      // Ignore unrecoverable localStorage quota failure
    }
  }
}

async function cacheRemoteImageUrl(url: string): Promise<boolean> {
  if (!url || typeof window === 'undefined' || !('caches' in window)) return false;
  if (!url.startsWith('http://') && !url.startsWith('https://')) return false;
  try {
    const cache = await window.caches.open(CLOUD_MEDIA_CACHE_NAME);
    const existing = await cache.match(url);
    if (existing) return true;

    try {
      const resp = await fetch(url, { mode: 'cors', credentials: 'omit' });
      if (resp.ok) {
        await cache.put(url, resp.clone());
        return true;
      }
    } catch {
      // Fallback to opaque no-cors response if CORS headers are not set on external URL
    }

    const opaqueResp = await fetch(url, { mode: 'no-cors', credentials: 'omit' });
    if (opaqueResp.type === 'opaque' || opaqueResp.ok) {
      await cache.put(url, opaqueResp.clone());
      return true;
    }
  } catch {
    // Ignore offline/network failures while caching remote images
  }
  return false;
}

export async function saveGuideOffline(guide: RepairGuide): Promise<{ cachedPhotos: number }> {
  const existing = getSavedOfflineGuides().filter((item) => item.guide.id !== guide.id);
  const next: SavedOfflineGuide[] = [
    { guide, savedAt: new Date().toISOString() },
    ...existing,
  ];
  persistSavedOfflineGuides(next);

  let cachedPhotos = 0;
  for (const photo of guide.photos) {
    if (!photo.url) continue;
    if (isMediaRef(photo.url)) {
      const dataUrl = await resolveMediaUrl(photo.url);
      if (dataUrl) cachedPhotos += 1;
    } else {
      const ok = await cacheRemoteImageUrl(photo.url);
      if (ok) cachedPhotos += 1;
    }
  }

  return { cachedPhotos };
}

export function removeGuideOffline(guideId: string): void {
  const next = getSavedOfflineGuides().filter((item) => item.guide.id !== guideId);
  persistSavedOfflineGuides(next);
}

export function syncSavedOfflineGuideIfPresent(guide: RepairGuide): void {
  if (guide.isSummaryOnly) return;
  const list = getSavedOfflineGuides();
  const idx = list.findIndex((item) => item.guide.id === guide.id);
  if (idx === -1) return;
  const copy = [...list];
  copy[idx] = { guide, savedAt: copy[idx].savedAt };
  persistSavedOfflineGuides(copy);
}

function toSlimCatalogGuide(guide: RepairGuide): RepairGuide {
  return {
    ...guide,
    tools: [],
    steps: [],
    photos: guide.photos.slice(0, 3),
    stepCount: guide.stepCount ?? guide.steps.length,
    photoCount: guide.photoCount ?? guide.photos.length,
    isSummaryOnly: true,
  };
}

export function saveCatalogOfflineSnapshot(snapshot: {
  vehicles: Vehicle[];
  problems: Problem[];
  guides: RepairGuide[];
}): void {
  if (typeof window === 'undefined') return;
  const slimGuides = snapshot.guides.slice(0, 200).map(toSlimCatalogGuide);
  const payload: CatalogOfflineSnapshot = {
    vehicles: snapshot.vehicles.slice(0, 150),
    problems: snapshot.problems.slice(0, 300),
    guides: slimGuides,
    savedAt: new Date().toISOString(),
  };
  try {
    window.localStorage.setItem(CATALOG_SNAPSHOT_KEY, JSON.stringify(payload));
  } catch {
    // Fallback to compact snapshot if localStorage is tight
    try {
      const compact: CatalogOfflineSnapshot = {
        vehicles: snapshot.vehicles.slice(0, 60),
        problems: snapshot.problems.slice(0, 120),
        guides: slimGuides.slice(0, 60),
        savedAt: payload.savedAt,
      };
      window.localStorage.setItem(CATALOG_SNAPSHOT_KEY, JSON.stringify(compact));
    } catch {
      // Ignore unrecoverable localStorage quota failure
    }
  }
}

export function loadCatalogOfflineSnapshot(): CatalogOfflineSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CATALOG_SNAPSHOT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CatalogOfflineSnapshot>;
    if (
      !Array.isArray(parsed.vehicles) ||
      !Array.isArray(parsed.problems) ||
      !Array.isArray(parsed.guides)
    ) {
      return null;
    }
    return {
      vehicles: parsed.vehicles,
      problems: parsed.problems,
      guides: parsed.guides,
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}
