import type {
  BrandAccentPreset,
  GuideCollection,
  ScheduledFeatureSwitch,
  ScheduledSwitchFeature,
  SiteSettings,
} from '../types/repair';

export type ThemeMode = 'dark' | 'light';

export const THEME_MODE_STORAGE_KEY = 'torquebay_theme_v1';

export function readSavedThemeMode(): ThemeMode {
  if (typeof window === 'undefined') return 'dark';
  try {
    return window.localStorage.getItem(THEME_MODE_STORAGE_KEY) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function applyThemeAndAccent(mode: ThemeMode, accent: BrandAccentPreset = 'orange') {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-theme', mode);
  root.setAttribute('data-accent', accent);
  root.classList.toggle('dark', mode === 'dark');
  root.style.colorScheme = mode;
}

export function saveThemeMode(mode: ThemeMode) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(THEME_MODE_STORAGE_KEY, mode);
  } catch {
    // Ignore storage errors
  }
}

export function parseGuideCollections(raw?: string): GuideCollection[] {
  if (!raw || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item): GuideCollection | null => {
        if (!item || typeof item !== 'object') return null;
        const obj = item as Record<string, unknown>;
        const id = String(obj.id || '').trim();
        const title = String(obj.title || '').trim();
        if (!id || !title) return null;
        const guideIds = Array.isArray(obj.guideIds)
          ? Array.from(
              new Set(
                obj.guideIds
                  .map((gid) => String(gid || '').trim())
                  .filter(Boolean),
              ),
            ).slice(0, 12)
          : [];
        return {
          id: id.slice(0, 64),
          title: title.slice(0, 80),
          description: String(obj.description || '').trim().slice(0, 200),
          badge: String(obj.badge || '').trim().slice(0, 32),
          guideIds,
        };
      })
      .filter((c): c is GuideCollection => Boolean(c))
      .slice(0, 8);
  } catch {
    return [];
  }
}

const VALID_SWITCH_FEATURES = new Set<ScheduledSwitchFeature>([
  'read_only',
  'pause_guides',
  'pause_comments',
  'pause_questions',
  'maintenance_notice',
]);

export function parseScheduledSwitches(raw?: string): ScheduledFeatureSwitch[] {
  if (!raw || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item): ScheduledFeatureSwitch | null => {
        if (!item || typeof item !== 'object') return null;
        const obj = item as Record<string, unknown>;
        const id = String(obj.id || '').trim();
        const label = String(obj.label || '').trim();
        const feature = String(obj.feature || '') as ScheduledSwitchFeature;
        if (!id || !label || !VALID_SWITCH_FEATURES.has(feature)) return null;
        return {
          id: id.slice(0, 64),
          label: label.slice(0, 80),
          feature,
          startsAt: String(obj.startsAt || '').trim().slice(0, 40),
          endsAt: String(obj.endsAt || '').trim().slice(0, 40),
          enabled: obj.enabled !== false,
        };
      })
      .filter((s): s is ScheduledFeatureSwitch => Boolean(s))
      .slice(0, 20);
  } catch {
    return [];
  }
}

export function getSwitchStatus(
  sw: ScheduledFeatureSwitch,
  nowMs = Date.now(),
): 'disabled' | 'scheduled' | 'active' | 'expired' {
  if (!sw.enabled) return 'disabled';
  const startMs = sw.startsAt ? Date.parse(sw.startsAt) : NaN;
  const endMs = sw.endsAt ? Date.parse(sw.endsAt) : NaN;
  if (Number.isFinite(startMs) && nowMs < startMs) return 'scheduled';
  if (Number.isFinite(endMs) && nowMs >= endMs) return 'expired';
  return 'active';
}

export function computeEffectiveSiteSettings(
  settings: SiteSettings | null,
  nowMs = Date.now(),
): SiteSettings | null {
  if (!settings) return null;
  const switches = parseScheduledSwitches(settings.scheduledSwitchesJson);
  let readOnlyMode = Boolean(settings.readOnlyMode);
  let pauseNewGuides = Boolean(settings.pauseNewGuides);
  let pauseNewComments = Boolean(settings.pauseNewComments);
  let pauseNewQuestions = Boolean(settings.pauseNewQuestions);
  let maintenanceNotice = Boolean(settings.maintenanceNotice);

  for (const sw of switches) {
    if (getSwitchStatus(sw, nowMs) !== 'active') continue;
    if (sw.feature === 'read_only') readOnlyMode = true;
    if (sw.feature === 'pause_guides') pauseNewGuides = true;
    if (sw.feature === 'pause_comments') pauseNewComments = true;
    if (sw.feature === 'pause_questions') pauseNewQuestions = true;
    if (sw.feature === 'maintenance_notice') maintenanceNotice = true;
  }

  return {
    ...settings,
    readOnlyMode,
    pauseNewGuides,
    pauseNewComments,
    pauseNewQuestions,
    maintenanceNotice,
  };
}

export function csvEscape(value: string | number | boolean | null | undefined): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadCsvFile(filename: string, headers: string[], rows: Array<Array<string | number | boolean | null | undefined>>) {
  const lines = [
    headers.map(csvEscape).join(','),
    ...rows.map((r) => r.map(csvEscape).join(',')),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
