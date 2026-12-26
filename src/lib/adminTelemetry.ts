export type AdminHealthAlertKind = 'quota' | 'upload_failure';

export interface AdminHealthAlert {
  id: string;
  kind: AdminHealthAlertKind;
  message: string;
  createdAt: string;
}

const STORAGE_KEY = 'wrenchit_admin_health_alerts_v1';
const EVENT_NAME = 'wrenchit-admin-health-alert';
const MAX_ALERTS = 15;

export function getAdminHealthAlerts(): AdminHealthAlert[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter(
          (item): item is AdminHealthAlert =>
            Boolean(item) &&
            typeof item === 'object' &&
            typeof (item as AdminHealthAlert).id === 'string' &&
            typeof (item as AdminHealthAlert).message === 'string',
        )
      : [];
  } catch {
    return [];
  }
}

export function recordAdminHealthAlert(kind: AdminHealthAlertKind, message: string): void {
  if (typeof window === 'undefined') return;
  const trimmed = message.trim().slice(0, 220);
  if (!trimmed) return;
  try {
    const current = getAdminHealthAlerts();
    const entry: AdminHealthAlert = {
      id: `${kind}_${Date.now().toString(36)}`,
      kind,
      message: trimmed,
      createdAt: new Date().toISOString(),
    };
    const next = [entry, ...current.filter((item) => item.message !== trimmed)].slice(0, MAX_ALERTS);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(EVENT_NAME));
  } catch {
    // Ignore localStorage quota issues
  }
}

export function clearAdminHealthAlerts(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(new CustomEvent(EVENT_NAME));
  } catch {
    // Ignore storage errors
  }
}

export function subscribeAdminHealthAlerts(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(EVENT_NAME, listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener(EVENT_NAME, listener);
    window.removeEventListener('storage', listener);
  };
}
