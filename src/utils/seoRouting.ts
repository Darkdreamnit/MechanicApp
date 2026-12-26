import type { ActiveTab } from '../components/Header';
import type { LegalPageType } from '../components/LegalPageView';
import type {
  BrandingConfig,
  ObdOverrideDoc,
  SeoOverride,
} from '../types/adminControls';
import type { Article, EstimatedTime, Problem, RepairGuide, Vehicle } from '../types/repair';
import { OBD_CODE_DICTIONARY } from '../types/repair';

export const SITE_ORIGIN = 'https://wrenchitguide.com';
export const DEFAULT_TITLE = 'WrenchItGuide — Vehicle Repair Guides & Common Problems';
export const DEFAULT_DESCRIPTION =
  'Look up common vehicle problems, OBD2 codes, and step-by-step photo repair guides. Manage your garage and track DIY savings on WrenchItGuide.';
export const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/src/assets/images/hero_workshop_redesign_1798324309227.jpg`;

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
  if (path === '/diagnostics') {
    return { tab: 'diagnostics', legalPage: null, vehicleId: null, guideId: null, obdCode: null, canonicalPath: '/diagnostics' };
  }
  if (path === '/maintenance') {
    return { tab: 'maintenance', legalPage: null, vehicleId: null, guideId: null, obdCode: null, canonicalPath: '/maintenance' };
  }
  if (path === '/tips' || path.startsWith('/tips/')) {
    return { tab: 'tips', legalPage: null, vehicleId: null, guideId: null, obdCode: null, canonicalPath: path };
  }
  if (path === '/parts-tools') {
    return { tab: 'parts-tools', legalPage: null, vehicleId: null, guideId: null, obdCode: null, canonicalPath: '/parts-tools' };
  }
  if (path === '/community') {
    return { tab: 'needs-help', legalPage: null, vehicleId: null, guideId: null, obdCode: null, canonicalPath: '/needs-help' };
  }

  return { tab: 'lookup', legalPage: null, vehicleId: null, guideId: null, obdCode: null, canonicalPath: '/' };
}

export function buildTabPath(tab: ActiveTab): string {
  switch (tab) {
    case 'diagnostics':
      return '/diagnostics';
    case 'maintenance':
      return '/maintenance';
    case 'tips':
      return '/tips';
    case 'parts-tools':
      return '/parts-tools';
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

function estimatedTimeToIso(est?: EstimatedTime): string | undefined {
  switch (est) {
    case '15-30 mins':
      return 'PT30M';
    case '30-60 mins':
      return 'PT1H';
    case '1-2 hours':
      return 'PT2H';
    case '2-4 hours':
      return 'PT4H';
    case 'Half day+':
      return 'PT6H';
    default:
      return undefined;
  }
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
  activeArticle?: Article | null;
  seoOverrides?: SeoOverride[];
  obdOverrides?: ObdOverrideDoc[];
  branding?: BrandingConfig;
}

function findSeoOverride(
  overrides: SeoOverride[] | undefined,
  canonicalPath: string,
  tab: ActiveTab,
): SeoOverride | undefined {
  if (!overrides || overrides.length === 0) return undefined;
  const normPath = normalizePathname(canonicalPath).toLowerCase();
  const tabKey = tab === 'lookup' ? 'home' : tab.toLowerCase();
  return overrides.find((o) => {
    const k = o.pathKey.trim().toLowerCase();
    return k === normPath || k === tabKey || (normPath === '/' && (k === 'home' || k === '/'));
  });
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
    activeArticle = null,
    seoOverrides,
    obdOverrides,
    branding,
  } = state;

  const siteName = branding?.siteName?.trim() || 'WrenchItGuide';
  const baseOgImage =
    branding?.defaultOgImageUrl?.trim() && /^https?:\/\//i.test(branding.defaultOgImageUrl.trim())
      ? branding.defaultOgImageUrl.trim()
      : DEFAULT_OG_IMAGE;

  let title = DEFAULT_TITLE;
  let description = DEFAULT_DESCRIPTION;
  let canonicalPath = '/';
  let robots = 'index, follow';
  let ogType = 'website';
  let ogImage = baseOgImage;
  let jsonLd: Record<string, unknown> | null = null;

  if (legalPage === 'terms') {
    title = `Terms of Service — ${siteName}`;
    description = `Review the ${siteName} terms of service, DIY repair safety disclaimer, and community contribution guidelines.`;
    canonicalPath = '/terms';
  } else if (legalPage === 'privacy') {
    title = `Privacy Policy — ${siteName}`;
    description = `Learn how ${siteName} handles your account data, private garage records, and public repair guide contributions.`;
    canonicalPath = '/privacy';
  } else if (tab === 'guides' && activeGuide) {
    title = `${activeGuide.title} — ${siteName}`;
    description = clampMetaDescription(
      activeGuide.summary ||
        `Step-by-step ${activeGuide.difficulty.toLowerCase()} repair guide for ${activeGuide.vehicleLabel}: ${activeGuide.problemTitle}.`,
    );
    canonicalPath = buildGuidePath(activeGuide.id);
    ogType = 'article';
    const firstAbsolutePhoto = activeGuide.photos.find((p) => /^https?:\/\//i.test(p.url))?.url;
    if (firstAbsolutePhoto) ogImage = firstAbsolutePhoto;
    const totalTime = estimatedTimeToIso(activeGuide.estimatedTime);
    const hasCost =
      typeof activeGuide.estimatedCostMin === 'number' ||
      typeof activeGuide.estimatedCostMax === 'number';
    const avgCost =
      typeof activeGuide.estimatedCostMin === 'number' && typeof activeGuide.estimatedCostMax === 'number'
        ? Math.round((activeGuide.estimatedCostMin + activeGuide.estimatedCostMax) / 2)
        : activeGuide.estimatedCostMin ?? activeGuide.estimatedCostMax;

    const howToSchema: Record<string, unknown> = {
      '@type': 'HowTo',
      name: activeGuide.title,
      description,
      url: `${SITE_ORIGIN}${canonicalPath}`,
      ...(firstAbsolutePhoto ? { image: firstAbsolutePhoto } : {}),
      ...(totalTime ? { totalTime } : {}),
      ...(hasCost && typeof avgCost === 'number'
        ? {
            estimatedCost: {
              '@type': 'MonetaryAmount',
              currency: 'USD',
              value: avgCost,
            },
          }
        : {}),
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

    const graph: Array<Record<string, unknown>> = [howToSchema];
    if (activeGuide.faqs && activeGuide.faqs.length > 0) {
      graph.push({
        '@type': 'FAQPage',
        mainEntity: activeGuide.faqs.map((faq) => ({
          '@type': 'Question',
          name: faq.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: faq.answer,
          },
        })),
      });
    }
    jsonLd = graph.length === 1
      ? { '@context': 'https://schema.org', ...howToSchema }
      : { '@context': 'https://schema.org', '@graph': graph };
  } else if (tab === 'guides') {
    title = `Repair Guides — ${siteName}`;
    description = 'Browse community-verified step-by-step automotive photo repair guides with torque specs, tools, and parts lists.';
    canonicalPath = '/guides';
  } else if (tab === 'diagnostics') {
    title = `Diagnostic Center — ${siteName}`;
    description = 'Troubleshoot automotive symptoms, dashboard warning lights, and OBD-II codes with safety precautions and step-by-step checks.';
    canonicalPath = '/diagnostics';
    jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: `Diagnostic Center — ${siteName}`,
      description,
      url: `${SITE_ORIGIN}/diagnostics`,
    };
  } else if (tab === 'maintenance') {
    title = `Vehicle Maintenance Center — ${siteName}`;
    description = 'Track oil changes, brakes, filters, fluids, tires, and reminders clearly labeled as general guidelines or manufacturer specs.';
    canonicalPath = '/maintenance';
    robots = 'noindex, follow';
  } else if (tab === 'tips' && activeArticle) {
    title = `${activeArticle.title} — ${siteName}`;
    description = clampMetaDescription(activeArticle.summary);
    canonicalPath = `/tips/${encodeURIComponent(activeArticle.slug || activeArticle.id)}`;
    ogType = 'article';
    if (activeArticle.imageUrl && /^https?:\/\//i.test(activeArticle.imageUrl)) {
      ogImage = activeArticle.imageUrl;
    }
    jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: activeArticle.title,
      description,
      url: `${SITE_ORIGIN}${canonicalPath}`,
      ...(ogImage ? { image: ogImage } : {}),
    };
  } else if (tab === 'tips') {
    title = `Automotive Tips, FAQ & Glossary — ${siteName}`;
    description = 'Plain-English automotive education covering beginner mechanic tips, maintenance, diagnostics, FAQ answers, and glossary terms.';
    canonicalPath = '/tips';
  } else if (tab === 'parts-tools') {
    title = `Parts & Tools Center — ${siteName}`;
    description = 'Curated diagnostic scanners, automotive hand tools, safety equipment, and maintenance supplies with clear disclosures.';
    canonicalPath = '/parts-tools';
  } else if (tab === 'obd-codes' && activeObdCode) {
    const code = activeObdCode.toUpperCase();
    const override = obdOverrides?.find((o) => o.code.toUpperCase() === code);
    const def = override?.title || OBD_CODE_DICTIONARY[code];
    const summaryText =
      override?.summary ||
      (def
        ? `Meaning, common causes, and vehicle repair guides for OBD-II trouble code ${code} (${def}) on ${siteName}.`
        : `Look up OBD-II diagnostic trouble code ${code} and linked vehicle repair guides on ${siteName}.`);
    title = def ? `${code}: ${def} — ${siteName}` : `${code} OBD-II Code — ${siteName}`;
    description = clampMetaDescription(summaryText);
    canonicalPath = buildObdCodePath(code);
    ogType = 'article';

    const causesText = override?.causes?.length
      ? override.causes.join('; ')
      : 'Common causes vary by vehicle; check related repair guides and inspect wiring, sensors, and mechanical components.';
    const stepsText = override?.nextSteps?.length
      ? override.nextSteps.join(' ')
      : 'Scan for companion codes, inspect visible hoses and connectors, and consult vehicle-specific repair guides before replacing parts.';

    jsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'TechArticle',
          headline: def ? `${code}: ${def}` : `OBD-II Code ${code}`,
          description,
          url: `${SITE_ORIGIN}${canonicalPath}`,
        },
        {
          '@type': 'FAQPage',
          mainEntity: [
            {
              '@type': 'Question',
              name: `What does OBD-II code ${code} mean?`,
              acceptedAnswer: {
                '@type': 'Answer',
                text: override?.summary || def || `${code} is a diagnostic trouble code reported by the vehicle ECU.`,
              },
            },
            {
              '@type': 'Question',
              name: `What are common causes of ${code}?`,
              acceptedAnswer: {
                '@type': 'Answer',
                text: causesText,
              },
            },
            {
              '@type': 'Question',
              name: `How should I diagnose ${code}?`,
              acceptedAnswer: {
                '@type': 'Answer',
                text: stepsText,
              },
            },
          ],
        },
      ],
    };
  } else if (tab === 'obd-codes') {
    title = `OBD-II Code Lookup — ${siteName}`;
    description = 'Search common P, B, C, and U check engine light trouble codes and jump straight to verified vehicle repair guides.';
    canonicalPath = '/obd-codes';
  } else if (tab === 'needs-help') {
    title = `Community Q&A — ${siteName}`;
    description = `Ask automotive diagnostic questions and get troubleshooting help from the ${siteName} community.`;
    canonicalPath = '/needs-help';
  } else if (tab === 'garage') {
    title = `My Garage — ${siteName}`;
    description = 'Manage your saved vehicles, mileage logs, and DIY service history.';
    canonicalPath = '/garage';
    robots = 'noindex, follow';
  } else if (tab === 'messages') {
    title = `Messages — ${siteName}`;
    description = `Private member messages and message requests on ${siteName}.`;
    canonicalPath = '/messages';
    robots = 'noindex, follow';
  } else if (tab === 'profile') {
    title = `Mechanic Profile — ${siteName}`;
    description = `View published repair guides, reputation, and account settings on ${siteName}.`;
    canonicalPath = '/profile';
    robots = 'noindex, follow';
  } else if (tab === 'moderate' || tab === 'admin') {
    title = `${siteName} Dashboard`;
    description = DEFAULT_DESCRIPTION;
    canonicalPath = tab === 'admin' ? '/admin' : '/moderate';
    robots = 'noindex, follow';
  } else if (selectedVehicle && selectedVehicleFromUrl) {
    const vehTitle = `${selectedVehicle.year} ${selectedVehicle.make} ${selectedVehicle.model}`;
    const probCount = problems.filter((p) => p.vehicleId === selectedVehicle.id).length;
    title = `${vehTitle} Common Problems & Repair Guides — ${siteName}`;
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

  // Apply live Admin SEO override when configured for this route
  const override = findSeoOverride(seoOverrides, canonicalPath, tab);
  if (override) {
    if (override.metaTitle?.trim()) title = override.metaTitle.trim();
    if (override.metaDescription?.trim()) description = clampMetaDescription(override.metaDescription.trim());
    if (override.ogImageUrl?.trim() && /^https?:\/\//i.test(override.ogImageUrl.trim())) {
      ogImage = override.ogImageUrl.trim();
    }
    if (override.noindex) robots = 'noindex, nofollow';
  }

  const canonicalUrl =
    override?.canonicalUrl?.trim() && /^https?:\/\//i.test(override.canonicalUrl.trim())
      ? override.canonicalUrl.trim()
      : `${SITE_ORIGIN}${canonicalPath}`;

  document.title = title;
  setMetaTag('meta[name="description"]', 'name', 'description', description);
  setMetaTag('meta[name="robots"]', 'name', 'robots', robots);
  setCanonicalHref(canonicalUrl);
  setMetaTag('meta[property="og:site_name"]', 'property', 'og:site_name', siteName);
  setMetaTag('meta[property="og:type"]', 'property', 'og:type', ogType);
  setMetaTag('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
  setMetaTag('meta[property="og:title"]', 'property', 'og:title', title);
  setMetaTag('meta[property="og:description"]', 'property', 'og:description', description);
  setMetaTag('meta[property="og:image"]', 'property', 'og:image', ogImage);
  setMetaTag('meta[name="twitter:card"]', 'name', 'twitter:card', 'summary_large_image');
  setMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', title);
  setMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', description);
  setMetaTag('meta[name="twitter:image"]', 'name', 'twitter:image', ogImage);
  setRouteJsonLd(jsonLd);
}
