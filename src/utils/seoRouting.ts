import type { ActiveTab } from '../components/Header';
import type { LegalPageType } from '../components/LegalPageView';
import type { Problem, RepairGuide, Vehicle } from '../types/repair';
import { OBD_CODE_DICTIONARY } from '../types/repair';

export const SITE_ORIGIN = 'https://wrenchitguide.com';
export const DEFAULT_TITLE = 'WrenchItGuide — Vehicle Repair Guides & Common Problems';
export const DEFAULT_DESCRIPTION =
  'Look up common vehicle problems, OBD2 codes, and step-by-step photo repair guides. Manage your garage and track DIY savings on WrenchItGuide.';
export const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/src/assets/images/hero_garage_bay_1797358223020.webp`;

export interface ParsedAppRoute {
  tab: ActiveTab;
  legalPage: LegalPageType | null;
  vehicleId: string | null;
  guideId: string | null;
  obdCode: string | null;
  canonicalPath: string;
}

const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,120}$/;
const VALID_OBD_RE = /^[PBCU][0-9A-F]{3,4}$/;

export function normalizePathname(pathname: string): string {
  if (!pathname) return '/';
  const cleaned = pathname.replace(/\/+$/, '');
  return cleaned || '/';
}

export function parseAppPath(pathname: string): ParsedAppRoute {
  const path = normalizePathname(pathname);

  if (path === '/terms') {
    return { tab: 'lookup', legalPage: 'terms', vehicleId: null, guideId: null, obdCode: null, canonicalPath: '/terms' };
  }
  if (path === '/privacy') {
    return { tab: 'lookup', legalPage: 'privacy', vehicleId: null, guideId: null, obdCode: null, canonicalPath: '/privacy' };
  }
  if (path === '/guides') {
    return { tab: 'guides', legalPage: null, vehicleId: null, guideId: null, obdCode: null, canonicalPath: '/guides' };
  }
  if (path.startsWith('/guides/')) {
    const raw = decodeURIComponent(path.slice('/guides/'.length));
    if (VALID_ID_RE.test(raw)) {
      return {
        tab: 'guides',
        legalPage: null,
        vehicleId: null,
        guideId: raw,
        obdCode: null,
        canonicalPath: `/guides/${raw}`,
      };
    }
  }
  if (path.startsWith('/vehicles/')) {
    const raw = decodeURIComponent(path.slice('/vehicles/'.length));
    if (VALID_ID_RE.test(raw)) {
      return {
        tab: 'lookup',
        legalPage: null,
        vehicleId: raw,
        guideId: null,
        obdCode: null,
        canonicalPath: `/vehicles/${raw}`,
      };
    }
  }
  if (path === '/obd-codes') {
    return { tab: 'obd-codes', legalPage: null, vehicleId: null, guideId: null, obdCode: null, canonicalPath: '/obd-codes' };
  }
  if (path.startsWith('/obd-codes/')) {
    const raw = decodeURIComponent(path.slice('/obd-codes/'.length)).toUpperCase();
    if (VALID_OBD_RE.test(raw)) {
      return {
        tab: 'obd-codes',
        legalPage: null,
        vehicleId: null,
        guideId: null,
        obdCode: raw,
        canonicalPath: `/obd-codes/${raw}`,
      };
    }
  }
  if (path === '/needs-help') {
    return { tab: 'needs-help', legalPage: null, vehicleId: null, guideId: null, obdCode: null, canonicalPath: '/needs-help' };
  }
  if (path === '/leaderboard') {
    return { tab: 'leaderboard', legalPage: null, vehicleId: null, guideId: null, obdCode: null, canonicalPath: '/leaderboard' };
  }
  if (path === '/garage') {
    return { tab: 'garage', legalPage: null, vehicleId: null, guideId: null, obdCode: null, canonicalPath: '/garage' };
  }
  if (path === '/messages') {
    return { tab: 'messages', legalPage: null, vehicleId: null, guideId: null, obdCode: null, canonicalPath: '/messages' };
  }
  if (path === '/profile') {
    return { tab: 'profile', legalPage: null, vehicleId: null, guideId: null, obdCode: null, canonicalPath: '/profile' };
  }
  if (path === '/moderate') {
    return { tab: 'moderate', legalPage: null, vehicleId: null, guideId: null, obdCode: null, canonicalPath: '/moderate' };
  }
  if (path === '/admin') {
    return { tab: 'admin', legalPage: null, vehicleId: null, guideId: null, obdCode: null, canonicalPath: '/admin' };
  }

  return { tab: 'lookup', legalPage: null, vehicleId: null, guideId: null, obdCode: null, canonicalPath: '/' };
}

export function buildTabPath(tab: ActiveTab): string {
  switch (tab) {
    case 'obd-codes':
      return '/obd-codes';
    case 'guides':
      return '/guides';
    case 'needs-help':
      return '/needs-help';
    case 'leaderboard':
      return '/leaderboard';
    case 'garage':
      return '/garage';
    case 'messages':
      return '/messages';
    case 'profile':
      return '/profile';
    case 'moderate':
      return '/moderate';
    case 'admin':
      return '/admin';
    case 'lookup':
    default:
      return '/';
  }
}

export function buildVehiclePath(vehicleId: string): string {
  return `/vehicles/${encodeURIComponent(vehicleId)}`;
}

export function buildGuidePath(guideId: string): string {
  return `/guides/${encodeURIComponent(guideId)}`;
}

export function buildObdCodePath(code: string): string {
  return `/obd-codes/${encodeURIComponent(code.trim().toUpperCase())}`;
}

export function clampMetaDescription(text: string, maxLen = 158): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxLen) return cleaned;
  const sliced = cleaned.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > 80 ? sliced.slice(0, lastSpace) : sliced).trimEnd()}…`;
}

function setMetaTag(selector: string, attrName: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonicalHref(href: string) {
  let el = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function setRouteJsonLd(payload: Record<string, unknown> | null) {
  const id = 'wig-route-jsonld';
  const existing = document.getElementById(id);
  if (!payload) {
    existing?.remove();
    return;
  }
  let script = existing as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = id;
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(payload);
}

export interface RouteSeoState {
  tab: ActiveTab;
  legalPage: LegalPageType | null;
  activeGuide: RepairGuide | null;
  selectedVehicle: Vehicle | null;
  selectedVehicleFromUrl: boolean;
  problems: Problem[];
  activeObdCode: string | null;
}

export function syncDocumentSeo(state: RouteSeoState): void {
  const {
    tab,
    legalPage,
    activeGuide,
    selectedVehicle,
    selectedVehicleFromUrl,
    problems,
    activeObdCode,
  } = state;

  let title = DEFAULT_TITLE;
  let description = DEFAULT_DESCRIPTION;
  let canonicalPath = '/';
  let robots = 'index, follow';
  let ogImage = DEFAULT_OG_IMAGE;
  let jsonLd: Record<string, unknown> | null = null;

  if (legalPage === 'terms') {
    title = 'Terms of Service — WrenchItGuide';
    description = 'Review the WrenchItGuide terms of service, DIY repair safety disclaimer, and community contribution guidelines.';
    canonicalPath = '/terms';
  } else if (legalPage === 'privacy') {
    title = 'Privacy Policy — WrenchItGuide';
    description = 'Learn how WrenchItGuide handles your account data, private garage records, and public repair guide contributions.';
    canonicalPath = '/privacy';
  } else if (tab === 'guides' && activeGuide) {
    title = `${activeGuide.title} — WrenchItGuide`;
    description = clampMetaDescription(
      activeGuide.summary ||
        `Step-by-step ${activeGuide.difficulty.toLowerCase()} repair guide for ${activeGuide.vehicleLabel}: ${activeGuide.problemTitle}.`,
    );
    canonicalPath = buildGuidePath(activeGuide.id);
    const firstAbsolutePhoto = activeGuide.photos.find((p) => /^https?:\/\//i.test(p.url))?.url;
    if (firstAbsolutePhoto) ogImage = firstAbsolutePhoto;
    jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'HowTo',
      name: activeGuide.title,
      description,
      url: `${SITE_ORIGIN}${canonicalPath}`,
      ...(firstAbsolutePhoto ? { image: firstAbsolutePhoto } : {}),
      supply: activeGuide.parts.map((part) => ({
        '@type': 'HowToSupply',
        name: part,
      })),
      tool: activeGuide.tools.map((tool) => ({
        '@type': 'HowToTool',
        name: tool,
      })),
      step: activeGuide.steps.map((step, index) => ({
        '@type': 'HowToStep',
        position: index + 1,
        name: step.title || `Step ${index + 1}`,
        text: step.instruction,
      })),
    };
  } else if (tab === 'guides') {
    title = 'Repair Guides — WrenchItGuide';
    description = 'Browse community-verified step-by-step automotive photo repair guides with torque specs, tools, and parts lists.';
    canonicalPath = '/guides';
  } else if (tab === 'obd-codes' && activeObdCode) {
    const code = activeObdCode.toUpperCase();
    const def = OBD_CODE_DICTIONARY[code];
    title = def ? `${code}: ${def} — WrenchItGuide` : `${code} OBD-II Code — WrenchItGuide`;
    description = clampMetaDescription(
      def
        ? `Meaning, common causes, and vehicle repair guides for OBD-II trouble code ${code} (${def}) on WrenchItGuide.`
        : `Look up OBD-II diagnostic trouble code ${code} and linked vehicle repair guides on WrenchItGuide.`,
    );
    canonicalPath = buildObdCodePath(code);
  } else if (tab === 'obd-codes') {
    title = 'OBD-II Code Lookup — WrenchItGuide';
    description = 'Search common P, B, C, and U check engine light trouble codes and jump straight to verified vehicle repair guides.';
    canonicalPath = '/obd-codes';
  } else if (tab === 'needs-help') {
    title = 'Needs Help Q&A — WrenchItGuide';
    description = 'Ask automotive diagnostic questions and get troubleshooting help from the WrenchItGuide community.';
    canonicalPath = '/needs-help';
  } else if (tab === 'garage') {
    title = 'My Garage — WrenchItGuide';
    description = 'Manage your saved vehicles, mileage logs, and DIY service history.';
    canonicalPath = '/garage';
    robots = 'noindex, follow';
  } else if (tab === 'messages') {
    title = 'Messages — WrenchItGuide';
    description = 'Private member messages and message requests on WrenchItGuide.';
    canonicalPath = '/messages';
    robots = 'noindex, follow';
  } else if (tab === 'profile') {
    title = 'Mechanic Profile — WrenchItGuide';
    description = 'View published repair guides, reputation, and account settings on WrenchItGuide.';
    canonicalPath = '/profile';
    robots = 'noindex, follow';
  } else if (tab === 'moderate' || tab === 'admin') {
    title = 'WrenchItGuide Dashboard';
    description = DEFAULT_DESCRIPTION;
    canonicalPath = tab === 'admin' ? '/admin' : '/moderate';
    robots = 'noindex, follow';
  } else if (selectedVehicle && selectedVehicleFromUrl) {
    const vehTitle = `${selectedVehicle.year} ${selectedVehicle.make} ${selectedVehicle.model}`;
    const probCount = problems.filter((p) => p.vehicleId === selectedVehicle.id).length;
    title = `${vehTitle} Common Problems & Repair Guides — WrenchItGuide`;
    description = clampMetaDescription(
      `Explore ${probCount} common problems and ${selectedVehicle.guideCount} step-by-step repair guides for the ${vehTitle}${selectedVehicle.engine ? ` (${selectedVehicle.engine})` : ''}.`,
    );
    canonicalPath = buildVehiclePath(selectedVehicle.id);
    jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: `${vehTitle} Common Problems & Repair Guides`,
      description,
      url: `${SITE_ORIGIN}${canonicalPath}`,
    };
  }

  const canonicalUrl = `${SITE_ORIGIN}${canonicalPath}`;
  document.title = title;
  setMetaTag('meta[name="description"]', 'name', 'description', description);
  setMetaTag('meta[name="robots"]', 'name', 'robots', robots);
  setCanonicalHref(canonicalUrl);
  setMetaTag('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
  setMetaTag('meta[property="og:title"]', 'property', 'og:title', title);
  setMetaTag('meta[property="og:description"]', 'property', 'og:description', description);
  setMetaTag('meta[property="og:image"]', 'property', 'og:image', ogImage);
  setMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', title);
  setMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', description);
  setMetaTag('meta[name="twitter:image"]', 'name', 'twitter:image', ogImage);
  setRouteJsonLd(jsonLd);
}
