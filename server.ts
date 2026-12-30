import express from 'express';
import { promises as dns } from 'dns';
import fs from 'fs';
import http from 'http';
import path from 'path';
import net from 'net';
import { createServer as createViteServer } from 'vite';
import { registerGuideWriterRoutes } from './serverGuideWriter.ts';
import { registerPhotoAssistantRoutes } from './serverPhotoAssistant.ts';
import { registerSeoSuiteRoutes } from './serverSeoSuite.ts';
import { registerTipsCreatorRoutes } from './serverTipsCreator.ts';
import { AUTOMOTIVE_TIPS_LIBRARY } from './src/data/automotiveTipsLibrary.ts';

const MAX_LEGACY_UPLOAD_BYTES = 5 * 1024 * 1024;
const UPSTREAM_TIMEOUT_MS = 8000;
const SEO_CACHE_TTL_MS = 5 * 60 * 1000;
const SITE_ORIGIN = 'https://wrenchitguide.com';
const DEFAULT_SEO_TITLE = 'WrenchItGuide — Vehicle Repair Guides & Common Problems';
const DEFAULT_SEO_DESCRIPTION =
  'Look up common vehicle problems, OBD2 codes, and step-by-step photo repair guides. Manage your garage and track DIY savings on WrenchItGuide.';
const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/src/assets/images/hero_workshop_redesign_1798324309227.jpg`;
const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,120}$/;
const VALID_OBD_RE = /^[PBCU][0-9A-F]{3,4}$/;

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';
const ROOT_DIR = process.cwd();
const UPLOADS_DIR = path.resolve(ROOT_DIR, 'uploads');
const CONFIG_PATH = path.resolve(ROOT_DIR, 'firebase-applet-config.json');
const OBD_CODES_PATH = path.resolve(ROOT_DIR, 'src/data/obdCodes.json');
const OBD_GUIDES_PART1_PATH = path.resolve(ROOT_DIR, 'src/data/obdCodeGuidesPart1.json');
const OBD_GUIDES_PART2_PATH = path.resolve(ROOT_DIR, 'src/data/obdCodeGuidesPart2.json');
const DIAGNOSTIC_TOPICS_PATH = path.resolve(ROOT_DIR, 'src/data/diagnosticTopics.json');

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const BOOTSTRAP_ADMIN_EMAILS = new Set([
  'pommellskevin@gmail.com',
  'wrenchitguide@gmail.com',
]);

interface FirebaseAppletConfig {
  apiKey?: string;
  projectId?: string;
  firestoreDatabaseId?: string;
}

function getFirebaseConfig(): FirebaseAppletConfig {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8')) as FirebaseAppletConfig;
    }
  } catch {
    // Ignore config read failures
  }
  return {};
}

interface FirestoreRestDoc {
  name?: string;
  fields?: Record<string, Record<string, unknown>>;
  updateTime?: string;
}

interface SeoVehicleSummary {
  id: string;
  year: number;
  make: string;
  model: string;
  engine: string;
  guideCount: number;
  problemCount: number;
  lastmod: string;
}

interface SeoGuideSummary {
  id: string;
  title: string;
  summary: string;
  vehicleLabel: string;
  difficulty: string;
  problemTitle: string;
  photoUrl: string;
  lastmod: string;
}

interface SeoDiagnosticTopic {
  id: string;
  title: string;
  shortLabel?: string;
  category?: string;
  severity?: string;
  difficulty?: string;
  estimatedTime?: string;
  component?: string;
  keywords?: string[];
  description: string;
  symptomsToLookFor?: string[];
  possibleCauses?: string[];
  diagnosticSteps?: string[];
  toolsRequired?: string[];
  safetyWarning?: string;
  whenToSeePro?: string;
  sampleCodes?: string[];
  published?: boolean;
  lastmod?: string;
}

interface SeoArticleSummary {
  id: string;
  slug: string;
  title: string;
  category: string;
  summary: string;
  imageUrl: string;
  imageAlt?: string;
  authorName: string;
  seoTitle?: string;
  metaDescription?: string;
  primaryKeyword?: string;
  secondaryKeywords?: string[];
  tags?: string[];
  faqsJson?: string;
  lastmod: string;
}

function loadObdCodeDictionary(): Record<string, string> {
  try {
    if (fs.existsSync(OBD_CODES_PATH)) {
      return JSON.parse(fs.readFileSync(OBD_CODES_PATH, 'utf-8')) as Record<string, string>;
    }
  } catch {
    // Ignore read errors
  }
  return {};
}

function loadBundledDiagnosticTopics(): SeoDiagnosticTopic[] {
  try {
    if (fs.existsSync(DIAGNOSTIC_TOPICS_PATH)) {
      return JSON.parse(fs.readFileSync(DIAGNOSTIC_TOPICS_PATH, 'utf-8')) as SeoDiagnosticTopic[];
    }
  } catch {
    // Ignore read errors
  }
  return [];
}

interface ServerObdGuide {
  code: string;
  title: string;
  system: string;
  severity: string;
  canDrive: string;
  summary: string;
  symptoms: string[];
  causes: string[];
  nextSteps: string[];
  tools: string[];
  safetyNote?: string;
  relatedCodes: string[];
  relatedTopics: string[];
  relatedTips: string[];
  faqs: Array<{ question: string; answer: string }>;
}

function loadObdCodeGuides(): Record<string, ServerObdGuide> {
  const out: Record<string, ServerObdGuide> = {};
  for (const filePath of [OBD_GUIDES_PART1_PATH, OBD_GUIDES_PART2_PATH]) {
    try {
      if (fs.existsSync(filePath)) {
        Object.assign(out, JSON.parse(fs.readFileSync(filePath, 'utf-8')) as Record<string, ServerObdGuide>);
      }
    } catch {
      // Ignore read errors
    }
  }
  return out;
}

const OBD_CODE_DICTIONARY = loadObdCodeDictionary();
const OBD_CODE_GUIDES = loadObdCodeGuides();
const BUNDLED_DIAGNOSTIC_TOPICS = loadBundledDiagnosticTopics();

function buildObdStaticBodyHtml(code: string, guide: ServerObdGuide): string {
  const li = (items: string[]) => items.map((s) => `<li>${escapeHtml(s)}</li>`).join('');
  const topicTitles = new Map(BUNDLED_DIAGNOSTIC_TOPICS.map((t) => [t.id, t.title]));
  const tipTitles = new Map(AUTOMOTIVE_TIPS_LIBRARY.filter((a) => a.slug).map((a) => [a.slug!, a.title]));

  const relatedCodesHtml = guide.relatedCodes.length
    ? `<section><h2>Related Trouble Codes</h2><ul>${guide.relatedCodes
        .map((rc) => `<li><a href="/obd-codes/${escapeHtml(rc)}">${escapeHtml(rc)}: ${escapeHtml(OBD_CODE_DICTIONARY[rc] || '')}</a></li>`)
        .join('')}</ul></section>`
    : '';
  const relatedTopicsHtml = guide.relatedTopics.length
    ? `<section><h2>Related Diagnostic Guides</h2><ul>${guide.relatedTopics
        .map((tid) => `<li><a href="/diagnostics/${escapeHtml(tid)}">${escapeHtml(topicTitles.get(tid) || tid)}</a></li>`)
        .join('')}</ul></section>`
    : '';
  const relatedTipsHtml = guide.relatedTips.length
    ? `<section><h2>Helpful Reading</h2><ul>${guide.relatedTips
        .map((slug) => `<li><a href="/tips/${escapeHtml(slug)}">${escapeHtml(tipTitles.get(slug) || slug)}</a></li>`)
        .join('')}</ul></section>`
    : '';
  const faqsHtml = guide.faqs.length
    ? `<section><h2>Common Questions About ${escapeHtml(code)}</h2>${guide.faqs
        .map((f) => `<h3>${escapeHtml(f.question)}</h3><p>${escapeHtml(f.answer)}</p>`)
        .join('')}</section>`
    : '';

  return `<main style="max-width:960px;margin:0 auto;padding:24px;color:#f1f5f9;font-family:sans-serif">
<nav><a href="/">Home</a> / <a href="/obd-codes">OBD-II Codes</a> / <span>${escapeHtml(code)}</span></nav>
<article>
<h1>${escapeHtml(code)}: ${escapeHtml(guide.title)}</h1>
<p><strong>System:</strong> ${escapeHtml(guide.system)} · <strong>Severity:</strong> ${escapeHtml(guide.severity)}</p>
<section><h2>Can I Keep Driving With ${escapeHtml(code)}?</h2><p>${escapeHtml(guide.canDrive)}</p></section>
<section><h2>What ${escapeHtml(code)} Actually Means</h2><p>${escapeHtml(guide.summary)}</p></section>
<section><h2>Symptoms to Look For</h2><ul>${li(guide.symptoms)}</ul></section>
<section><h2>Most Likely Causes</h2><ul>${li(guide.causes)}</ul></section>
<section><h2>How to Check It Before Buying Parts</h2><ol>${li(guide.nextSteps)}</ol></section>
<section><h2>Tools Needed</h2><ul>${li(guide.tools)}</ul></section>
${guide.safetyNote ? `<section><h2>Safety Warning</h2><p>${escapeHtml(guide.safetyNote)}</p></section>` : ''}
${relatedCodesHtml}
${relatedTopicsHtml}
${relatedTipsHtml}
${faqsHtml}
</article>
</main>`;
}

function buildObdDirectoryStaticBodyHtml(): string {
  const entries = Object.keys(OBD_CODE_DICTIONARY)
    .sort()
    .map(
      (code) =>
        `<li><a href="/obd-codes/${escapeHtml(code)}"><strong>${escapeHtml(code)}</strong> — ${escapeHtml(OBD_CODE_DICTIONARY[code])}</a></li>`,
    )
    .join('');
  return `<main style="max-width:960px;margin:0 auto;padding:24px;color:#f1f5f9;font-family:sans-serif">
<nav><a href="/">Home</a> / <span>OBD-II Codes</span></nav>
<h1>OBD-II Diagnostic Trouble Code Lookup</h1>
<p>Plain-English diagnostic guides for P, B, C, and U trouble codes—covering real symptoms, most likely causes, and what to check before buying parts.</p>
<ul>${entries}</ul>
</main>`;
}

function mergeServerDiagnosticTopics(overrides: SeoDiagnosticTopic[]): SeoDiagnosticTopic[] {
  const map = new Map<string, SeoDiagnosticTopic>();
  for (const base of BUNDLED_DIAGNOSTIC_TOPICS) {
    if (base.id) map.set(base.id.toLowerCase(), base);
  }
  for (const ov of overrides) {
    if (ov.published === false || !ov.id) continue;
    map.set(ov.id.toLowerCase(), ov);
  }
  return Array.from(map.values());
}

function readFsStringArray(fields: Record<string, Record<string, unknown>> | undefined, key: string): string[] {
  const arr = fields?.[key]?.arrayValue as { values?: Array<Record<string, unknown>> } | undefined;
  if (!Array.isArray(arr?.values)) return [];
  return arr.values
    .map((v) => (typeof v?.stringValue === 'string' ? v.stringValue : ''))
    .filter(Boolean);
}

function estimatedTimeToIsoServer(est?: string): string | undefined {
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

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function clampDescription(text: string, maxLen = 158): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxLen) return cleaned;
  const sliced = cleaned.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > 80 ? sliced.slice(0, lastSpace) : sliced).trimEnd()}…`;
}

function extractDocId(docName?: string): string {
  if (!docName) return '';
  const idx = docName.lastIndexOf('/');
  return idx >= 0 ? docName.slice(idx + 1) : docName;
}

function readFsString(fields: Record<string, Record<string, unknown>> | undefined, key: string): string {
  const val = fields?.[key]?.stringValue;
  return typeof val === 'string' ? val : '';
}

function readFsInt(fields: Record<string, Record<string, unknown>> | undefined, key: string): number {
  const raw = fields?.[key];
  if (!raw) return 0;
  if (typeof raw.integerValue === 'string' || typeof raw.integerValue === 'number') {
    const n = Number(raw.integerValue);
    return Number.isFinite(n) ? n : 0;
  }
  if (typeof raw.doubleValue === 'number' && Number.isFinite(raw.doubleValue)) {
    return Math.round(raw.doubleValue);
  }
  return 0;
}

function readFsFirstPhotoUrl(fields: Record<string, Record<string, unknown>> | undefined): string {
  const arrayVal = fields?.photos?.arrayValue as { values?: Array<Record<string, unknown>> } | undefined;
  const values = arrayVal?.values;
  if (!Array.isArray(values)) return '';
  for (const item of values) {
    const mapFields = (item?.mapValue as { fields?: Record<string, Record<string, unknown>> } | undefined)?.fields;
    const url = readFsString(mapFields, 'url');
    if (/^https?:\/\//i.test(url)) return url;
  }
  return '';
}

function normalizeIsoDate(raw?: string): string {
  if (!raw) return new Date().toISOString().slice(0, 10);
  const parsed = Date.parse(raw);
  if (Number.isNaN(parsed)) return new Date().toISOString().slice(0, 10);
  return new Date(parsed).toISOString().slice(0, 10);
}

async function fetchPublicCollectionDocs(
  collection:
    | 'vehicles'
    | 'guides'
    | 'guide_summaries'
    | 'diagnostic_topics'
    | 'articles'
    | 'seo_overrides'
    | 'url_redirects'
    | 'seo_schema_configs',
  fieldMask?: string[],
): Promise<FirestoreRestDoc[]> {
  const cfg = getFirebaseConfig();
  if (!cfg.projectId || !cfg.firestoreDatabaseId) return [];
  const collected: FirestoreRestDoc[] = [];
  let pageToken = '';
  for (let page = 0; page < 4; page += 1) {
    const params = new URLSearchParams({ pageSize: '300' });
    if (pageToken) params.set('pageToken', pageToken);
    if (fieldMask && fieldMask.length > 0) {
      for (const fieldPath of fieldMask) {
        params.append('mask.fieldPaths', fieldPath);
      }
    }
    const url =
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}` +
      `/databases/${encodeURIComponent(cfg.firestoreDatabaseId)}/documents/${collection}?${params.toString()}`;
    const resp = await fetch(url, { signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS) });
    if (!resp.ok) break;
    const data = (await resp.json()) as {
      documents?: FirestoreRestDoc[];
      nextPageToken?: string;
    };
    if (Array.isArray(data.documents)) {
      collected.push(...data.documents);
    }
    if (!data.nextPageToken) break;
    pageToken = data.nextPageToken;
  }
  return collected;
}

async function fetchPublicSingleDoc(collection: string, docId: string): Promise<FirestoreRestDoc | null> {
  const cfg = getFirebaseConfig();
  if (!cfg.projectId || !cfg.firestoreDatabaseId) return null;
  try {
    const url =
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}` +
      `/databases/${encodeURIComponent(cfg.firestoreDatabaseId)}/documents/${encodeURIComponent(collection)}/${encodeURIComponent(docId)}`;
    const resp = await fetch(url, { signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS) });
    if (!resp.ok) return null;
    return (await resp.json()) as FirestoreRestDoc;
  } catch {
    return null;
  }
}

interface ServerSeoRuntimeRules {
  fetchedAt: number;
  redirects: Array<{ fromPath: string; toPath: string; statusCode: 301 | 302 }>;
  noindexPaths: Set<string>;
  overrides: Array<{
    pathKey: string;
    metaTitle: string;
    metaDescription: string;
    canonicalUrl: string;
    ogImageUrl: string;
    noindex: boolean;
  }>;
  schemas: Array<{ pathKey: string; jsonLdString: string }>;
  sitemapExcludedPaths: string[];
  robotsTxt: string;
}

let seoRuntimeRulesCache: ServerSeoRuntimeRules | null = null;

function buildDefaultRobotsTxt(excludedPaths: string[], extraRules = ''): string {
  const lines = [
    'User-agent: *',
    'Allow: /',
    ...Array.from(new Set(['/admin', '/moderate', '/garage', '/messages', '/profile', '/maintenance', ...excludedPaths])).map(
      (p) => `Disallow: ${p.startsWith('/') ? p : `/${p}`}`,
    ),
  ];
  if (extraRules.trim()) lines.push(extraRules.trim());
  lines.push('', `Sitemap: ${SITE_ORIGIN}/sitemap.xml`);
  return lines.join('\n') + '\n';
}

async function getSeoRuntimeRules(force = false): Promise<ServerSeoRuntimeRules> {
  if (!force && seoRuntimeRulesCache && Date.now() - seoRuntimeRulesCache.fetchedAt < 60_000) {
    return seoRuntimeRulesCache;
  }
  const [redirDocs, ovDocs, schemaDocs, robotsDoc, platformDoc] = await Promise.all([
    fetchPublicCollectionDocs('url_redirects').catch(() => []),
    fetchPublicCollectionDocs('seo_overrides').catch(() => []),
    fetchPublicCollectionDocs('seo_schema_configs').catch(() => []),
    fetchPublicSingleDoc('seo_robots_versions', 'active').catch(() => null),
    fetchPublicSingleDoc('platform_config', 'global').catch(() => null),
  ]);

  const redirects: ServerSeoRuntimeRules['redirects'] = [];
  for (const d of redirDocs) {
    if (d.fields?.enabled?.booleanValue === false) continue;
    const fromPath = readFsString(d.fields, 'fromPath').trim();
    const toPath = readFsString(d.fields, 'toPath').trim();
    if (!fromPath || !toPath) continue;
    const code = readFsInt(d.fields, 'statusCode') === 302 ? 302 : 301;
    redirects.push({ fromPath, toPath, statusCode: code });
  }

  const noindexPaths = new Set<string>();
  const overrides: ServerSeoRuntimeRules['overrides'] = [];
  for (const d of ovDocs) {
    const pathKey = readFsString(d.fields, 'pathKey').trim();
    if (!pathKey) continue;
    const noindex = d.fields?.noindex?.booleanValue === true;
    if (noindex) noindexPaths.add(pathKey.toLowerCase());
    overrides.push({
      pathKey,
      metaTitle: readFsString(d.fields, 'metaTitle').trim(),
      metaDescription: readFsString(d.fields, 'metaDescription').trim(),
      canonicalUrl: readFsString(d.fields, 'canonicalUrl').trim(),
      ogImageUrl: readFsString(d.fields, 'ogImageUrl').trim(),
      noindex,
    });
  }

  const schemas: ServerSeoRuntimeRules['schemas'] = [];
  for (const d of schemaDocs) {
    if (d.fields?.enabled?.booleanValue === false) continue;
    const pathKey = readFsString(d.fields, 'pathKey').trim();
    const jsonLdString = readFsString(d.fields, 'jsonLdString').trim();
    if (pathKey && jsonLdString) schemas.push({ pathKey, jsonLdString });
  }

  let sitemapExcludedPaths: string[] = ['/admin', '/moderate'];
  let extraRobots = '';
  const sitemapJson = readFsString(platformDoc?.fields, 'sitemapConfigJson');
  if (sitemapJson) {
    try {
      const parsed = JSON.parse(sitemapJson) as { excludedPaths?: string[]; robotsExtraRules?: string };
      if (Array.isArray(parsed.excludedPaths)) sitemapExcludedPaths = parsed.excludedPaths.map(String);
      if (typeof parsed.robotsExtraRules === 'string') extraRobots = parsed.robotsExtraRules;
    } catch {
      // ignore malformed
    }
  }

  const activeRobotsContent = readFsString(robotsDoc?.fields, 'content').trim();
  const robotsTxt = activeRobotsContent
    ? `${activeRobotsContent.replace(/\s+$/, '')}\n`
    : buildDefaultRobotsTxt(sitemapExcludedPaths, extraRobots);

  seoRuntimeRulesCache = {
    fetchedAt: Date.now(),
    redirects,
    noindexPaths,
    overrides,
    schemas,
    sitemapExcludedPaths,
    robotsTxt,
  };
  return seoRuntimeRulesCache;
}

const SEO_VEHICLE_MASK = ['id', 'year', 'make', 'model', 'engine', 'guideCount', 'problemCount'];
const SEO_GUIDE_MASK = ['id', 'title', 'summary', 'vehicleLabel', 'difficulty', 'problemTitle', 'photos'];
const SEO_DIAG_MASK = [
  'id',
  'title',
  'shortLabel',
  'category',
  'severity',
  'difficulty',
  'estimatedTime',
  'component',
  'keywords',
  'description',
  'symptomsToLookFor',
  'possibleCauses',
  'diagnosticSteps',
  'toolsRequired',
  'safetyWarning',
  'whenToSeePro',
  'sampleCodes',
  'published',
];
const SEO_ARTICLE_MASK = [
  'id',
  'slug',
  'title',
  'category',
  'summary',
  'imageUrl',
  'imageAlt',
  'authorName',
  'published',
  'status',
  'publicationStatus',
  'seoTitle',
  'metaDescription',
  'primaryKeyword',
  'secondaryKeywords',
  'tags',
  'faqsJson',
];

interface SeoCatalog {
  vehicles: SeoVehicleSummary[];
  guides: SeoGuideSummary[];
  diagnosticTopics: SeoDiagnosticTopic[];
  articles: SeoArticleSummary[];
}

let seoCatalogCache: (SeoCatalog & { fetchedAt: number }) | null = null;
let seoCatalogInFlight: Promise<SeoCatalog> | null = null;

async function refreshSeoCatalog(): Promise<SeoCatalog> {
  if (seoCatalogInFlight) return seoCatalogInFlight;
  const now = Date.now();
  seoCatalogInFlight = (async () => {
    try {
      const [vehDocs, summaryDocs, diagDocs, articleDocs] = await Promise.all([
        fetchPublicCollectionDocs('vehicles', SEO_VEHICLE_MASK),
        fetchPublicCollectionDocs('guide_summaries', SEO_GUIDE_MASK),
        fetchPublicCollectionDocs('diagnostic_topics', SEO_DIAG_MASK).catch(() => []),
        fetchPublicCollectionDocs('articles', SEO_ARTICLE_MASK).catch(() => []),
      ]);
      const guideDocs =
        summaryDocs.length > 0
          ? summaryDocs
          : await fetchPublicCollectionDocs('guides', SEO_GUIDE_MASK);
      const vehicles: SeoVehicleSummary[] = vehDocs
        .map((doc) => {
          const id = readFsString(doc.fields, 'id') || extractDocId(doc.name);
          if (!VALID_ID_RE.test(id)) return null;
          return {
            id,
            year: readFsInt(doc.fields, 'year'),
            make: readFsString(doc.fields, 'make'),
            model: readFsString(doc.fields, 'model'),
            engine: readFsString(doc.fields, 'engine'),
            guideCount: readFsInt(doc.fields, 'guideCount'),
            problemCount: readFsInt(doc.fields, 'problemCount'),
            lastmod: normalizeIsoDate(doc.updateTime),
          };
        })
        .filter((v): v is SeoVehicleSummary => Boolean(v && v.make && v.model));

      const guides: SeoGuideSummary[] = guideDocs
        .map((doc) => {
          const id = readFsString(doc.fields, 'id') || extractDocId(doc.name);
          const title = readFsString(doc.fields, 'title');
          if (!VALID_ID_RE.test(id) || !title) return null;
          return {
            id,
            title,
            summary: readFsString(doc.fields, 'summary'),
            vehicleLabel: readFsString(doc.fields, 'vehicleLabel'),
            difficulty: readFsString(doc.fields, 'difficulty'),
            problemTitle: readFsString(doc.fields, 'problemTitle'),
            photoUrl: readFsFirstPhotoUrl(doc.fields),
            lastmod: normalizeIsoDate(doc.updateTime),
          };
        })
        .filter((g): g is SeoGuideSummary => Boolean(g));

      const diagOverrides: SeoDiagnosticTopic[] = diagDocs
        .map((doc): SeoDiagnosticTopic | null => {
          const id = readFsString(doc.fields, 'id') || extractDocId(doc.name);
          const title = readFsString(doc.fields, 'title');
          if (!VALID_ID_RE.test(id) || !title) return null;
          const publishedField = doc.fields?.published?.booleanValue;
          return {
            id,
            title,
            shortLabel: readFsString(doc.fields, 'shortLabel') || title,
            category: readFsString(doc.fields, 'category') || 'Engine',
            severity: readFsString(doc.fields, 'severity') || 'Medium',
            difficulty: readFsString(doc.fields, 'difficulty') || 'Beginner',
            estimatedTime: readFsString(doc.fields, 'estimatedTime') || '30-60 mins',
            component: readFsString(doc.fields, 'component') || 'Engine',
            keywords: readFsStringArray(doc.fields, 'keywords'),
            description: readFsString(doc.fields, 'description'),
            symptomsToLookFor: readFsStringArray(doc.fields, 'symptomsToLookFor'),
            possibleCauses: readFsStringArray(doc.fields, 'possibleCauses'),
            diagnosticSteps: readFsStringArray(doc.fields, 'diagnosticSteps'),
            toolsRequired: readFsStringArray(doc.fields, 'toolsRequired'),
            safetyWarning: readFsString(doc.fields, 'safetyWarning'),
            whenToSeePro: readFsString(doc.fields, 'whenToSeePro'),
            sampleCodes: readFsStringArray(doc.fields, 'sampleCodes'),
            published: publishedField !== false,
            lastmod: normalizeIsoDate(doc.updateTime),
          };
        })
        .filter((d): d is SeoDiagnosticTopic => d !== null);

      const remoteArticlesById = new Map<string, SeoArticleSummary>();
      const remoteSlugs = new Set<string>();
      const hiddenIds = new Set<string>();
      const hiddenSlugs = new Set<string>();

      for (const doc of articleDocs) {
        const id = readFsString(doc.fields, 'id') || extractDocId(doc.name);
        const slug = readFsString(doc.fields, 'slug') || id;
        const title = readFsString(doc.fields, 'title');
        const status = readFsString(doc.fields, 'status');
        const pubStatus = readFsString(doc.fields, 'publicationStatus');
        const publishedBool = doc.fields?.published?.booleanValue;
        const isUnpublished =
          publishedBool === false ||
          (status && status !== 'published') ||
          (pubStatus && pubStatus !== 'published');

        if (isUnpublished) {
          if (id) hiddenIds.add(id);
          if (slug) hiddenSlugs.add(slug.toLowerCase());
          continue;
        }
        if (!VALID_ID_RE.test(slug) || !title) continue;
        const img = readFsString(doc.fields, 'imageUrl');
        const summary: SeoArticleSummary = {
          id,
          slug,
          title,
          category: readFsString(doc.fields, 'category') || 'General Car Tips',
          summary: readFsString(doc.fields, 'summary'),
          imageUrl: /^https?:\/\//i.test(img) ? img : '',
          imageAlt: readFsString(doc.fields, 'imageAlt') || title,
          authorName: readFsString(doc.fields, 'authorName') || 'Admin',
          seoTitle: readFsString(doc.fields, 'seoTitle'),
          metaDescription: readFsString(doc.fields, 'metaDescription'),
          primaryKeyword: readFsString(doc.fields, 'primaryKeyword'),
          secondaryKeywords: readFsStringArray(doc.fields, 'secondaryKeywords'),
          tags: readFsStringArray(doc.fields, 'tags'),
          faqsJson: readFsString(doc.fields, 'faqsJson'),
          lastmod: normalizeIsoDate(doc.updateTime),
        };
        remoteArticlesById.set(id, summary);
        remoteSlugs.add(slug.toLowerCase());
      }

      const articles: SeoArticleSummary[] = Array.from(remoteArticlesById.values());
      for (const lib of AUTOMOTIVE_TIPS_LIBRARY) {
        const slugLower = lib.slug.toLowerCase();
        if (
          remoteArticlesById.has(lib.id) ||
          remoteSlugs.has(slugLower) ||
          hiddenIds.has(lib.id) ||
          hiddenSlugs.has(slugLower)
        ) {
          continue;
        }
        articles.push({
          id: lib.id,
          slug: lib.slug,
          title: lib.title,
          category: lib.category,
          summary: lib.summary,
          imageUrl: lib.imageUrl.startsWith('/') ? `${SITE_ORIGIN}${lib.imageUrl}` : lib.imageUrl,
          imageAlt: lib.imageAlt || lib.title,
          authorName: lib.authorName || 'Admin',
          seoTitle: lib.seoTitle,
          metaDescription: lib.metaDescription,
          primaryKeyword: lib.primaryKeyword,
          secondaryKeywords: lib.secondaryKeywords,
          tags: lib.tags,
          faqsJson: lib.faqsJson,
          lastmod: normalizeIsoDate(lib.updatedAt),
        });
      }

      seoCatalogCache = {
        fetchedAt: now,
        vehicles,
        guides,
        diagnosticTopics: mergeServerDiagnosticTopics(diagOverrides),
        articles,
      };
      return seoCatalogCache;
    } catch {
      return (
        seoCatalogCache || {
          vehicles: [],
          guides: [],
          diagnosticTopics: BUNDLED_DIAGNOSTIC_TOPICS,
          articles: AUTOMOTIVE_TIPS_LIBRARY.map((lib) => ({
            id: lib.id,
            slug: lib.slug,
            title: lib.title,
            category: lib.category,
            summary: lib.summary,
            imageUrl: lib.imageUrl.startsWith('/') ? `${SITE_ORIGIN}${lib.imageUrl}` : lib.imageUrl,
            imageAlt: lib.imageAlt || lib.title,
            authorName: lib.authorName || 'Admin',
            seoTitle: lib.seoTitle,
            metaDescription: lib.metaDescription,
            primaryKeyword: lib.primaryKeyword,
            secondaryKeywords: lib.secondaryKeywords,
            tags: lib.tags,
            faqsJson: lib.faqsJson,
            lastmod: normalizeIsoDate(lib.updatedAt),
          })),
        }
      );
    } finally {
      seoCatalogInFlight = null;
    }
  })();
  return seoCatalogInFlight;
}

async function getSeoCatalog(): Promise<SeoCatalog> {
  const now = Date.now();
  if (seoCatalogCache) {
    if (now - seoCatalogCache.fetchedAt >= SEO_CACHE_TTL_MS) {
      void refreshSeoCatalog();
    }
    return seoCatalogCache;
  }
  return refreshSeoCatalog();
}

function buildServerBreadcrumb(items: Array<{ name: string; path: string }>): Record<string, unknown> {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: `${SITE_ORIGIN}${item.path}`,
    })),
  };
}

function buildRouteMetaTags(
  pathname: string,
  catalog: SeoCatalog,
): {
  title: string;
  description: string;
  canonicalUrl: string;
  robots: string;
  ogType: string;
  ogImage: string;
  ogImageAlt: string;
  keywords: string;
  jsonLd: Record<string, unknown> | null;
  staticHtml: string;
} {
  const pathClean = pathname.replace(/\/+$/, '') || '/';
  let title = DEFAULT_SEO_TITLE;
  let description = DEFAULT_SEO_DESCRIPTION;
  let canonicalPath = '/';
  let robots = 'index, follow, max-image-preview:large';
  let ogType = 'website';
  let ogImage = DEFAULT_OG_IMAGE;
  let ogImageAlt = 'WrenchItGuide automotive diagnostics and repair guides';
  let keywords = '';
  let jsonLd: Record<string, unknown> | null = null;
  let staticHtml = '';

  if (pathClean === '/terms') {
    title = 'Terms of Service — WrenchItGuide';
    description = 'Review the WrenchItGuide terms of service, DIY repair safety disclaimer, and community contribution guidelines.';
    canonicalPath = '/terms';
  } else if (pathClean === '/privacy') {
    title = 'Privacy Policy — WrenchItGuide';
    description = 'Learn how WrenchItGuide handles your account data, private garage records, and public repair guide contributions.';
    canonicalPath = '/privacy';
  } else if (pathClean === '/guides') {
    title = 'Repair Guides — WrenchItGuide';
    description = 'Browse community-verified step-by-step automotive photo repair guides with torque specs, tools, and parts lists.';
    canonicalPath = '/guides';
    jsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        buildServerBreadcrumb([
          { name: 'Home', path: '/' },
          { name: 'Repair Guides', path: '/guides' },
        ]),
        {
          '@type': 'CollectionPage',
          name: 'Repair Guides — WrenchItGuide',
          description,
          url: `${SITE_ORIGIN}/guides`,
        },
      ],
    };
  } else if (pathClean.startsWith('/guides/')) {
    const id = decodeURIComponent(pathClean.slice('/guides/'.length));
    const guide = VALID_ID_RE.test(id) ? catalog.guides.find((g) => g.id === id) : undefined;
    if (guide) {
      title = `${guide.title} — WrenchItGuide`;
      description = clampDescription(
        guide.summary ||
          `Step-by-step ${guide.difficulty.toLowerCase() || 'DIY'} repair guide for ${guide.vehicleLabel}: ${guide.problemTitle}.`,
      );
      canonicalPath = `/guides/${guide.id}`;
      ogType = 'article';
      ogImageAlt = guide.title;
      if (guide.photoUrl) ogImage = guide.photoUrl;
      jsonLd = {
        '@context': 'https://schema.org',
        '@graph': [
          buildServerBreadcrumb([
            { name: 'Home', path: '/' },
            { name: 'Repair Guides', path: '/guides' },
            { name: guide.title, path: canonicalPath },
          ]),
          {
            '@type': 'HowTo',
            name: guide.title,
            description,
            url: `${SITE_ORIGIN}${canonicalPath}`,
            image: ogImage,
          },
        ],
      };
    } else if (VALID_ID_RE.test(id)) {
      canonicalPath = `/guides/${id}`;
    }
  } else if (pathClean === '/diagnostics') {
    title = 'Diagnostic Center — WrenchItGuide';
    description = 'Troubleshoot automotive symptoms, dashboard warning lights, and OBD-II codes with safety precautions and step-by-step checks.';
    canonicalPath = '/diagnostics';
    keywords = 'car diagnostics, vehicle troubleshooting, warning lights, OBD-II codes, engine misfire, overheating, brake noises';
    const topics = catalog.diagnosticTopics.length > 0 ? catalog.diagnosticTopics : BUNDLED_DIAGNOSTIC_TOPICS;
    jsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        buildServerBreadcrumb([
          { name: 'Home', path: '/' },
          { name: 'Diagnostic Center', path: '/diagnostics' },
        ]),
        {
          '@type': 'CollectionPage',
          name: 'Automotive Diagnostic Center — WrenchItGuide',
          description,
          url: `${SITE_ORIGIN}/diagnostics`,
        },
        {
          '@type': 'ItemList',
          name: 'Common Vehicle Problem Diagnostics',
          itemListElement: topics.map((t, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: t.title,
            url: `${SITE_ORIGIN}/diagnostics/${encodeURIComponent(t.id.toLowerCase())}`,
          })),
        },
      ],
    };
  } else if (pathClean.startsWith('/diagnostics/')) {
    const slug = decodeURIComponent(pathClean.slice('/diagnostics/'.length)).toLowerCase();
    const topics = catalog.diagnosticTopics.length > 0 ? catalog.diagnosticTopics : BUNDLED_DIAGNOSTIC_TOPICS;
    const topic = VALID_ID_RE.test(slug) ? topics.find((t) => t.id.toLowerCase() === slug) : undefined;
    if (topic) {
      canonicalPath = `/diagnostics/${encodeURIComponent(topic.id.toLowerCase())}`;
      const steps = topic.diagnosticSteps || [];
      title = `${topic.title}: Causes & Checks — WrenchItGuide`;
      description = clampDescription(
        `${topic.description} Review warning signs, possible causes, ${steps.length} diagnostic steps, and related repair guides.`,
      );
      ogType = 'article';
      ogImageAlt = `${topic.title} diagnostic guide on WrenchItGuide`;
      keywords = [
        topic.title,
        topic.component || '',
        topic.category || '',
        ...(topic.keywords || []),
        ...(topic.sampleCodes || []),
      ]
        .filter(Boolean)
        .join(', ');
      const fullUrl = `${SITE_ORIGIN}${canonicalPath}`;
      const totalTime = estimatedTimeToIsoServer(topic.estimatedTime);
      const faqs: Array<{ question: string; answer: string }> = [];
      if (topic.possibleCauses?.length) {
        faqs.push({
          question: `What are the most common causes of ${topic.title.toLowerCase()}?`,
          answer: `${topic.possibleCauses.join('; ')}. Always confirm the root cause with inspection or testing before replacing parts.`,
        });
      }
      if (topic.symptomsToLookFor?.length) {
        faqs.push({
          question: `What symptoms point to ${topic.title.toLowerCase()}?`,
          answer: `${topic.symptomsToLookFor.join('; ')}.`,
        });
      }
      if (steps.length) {
        faqs.push({
          question: `How do I diagnose ${topic.title.toLowerCase()} safely?`,
          answer: `${topic.safetyWarning || ''} Recommended checks: ${steps.join(' ')}`.trim(),
        });
      }
      if (topic.whenToSeePro) {
        faqs.push({
          question: `When should I see a professional mechanic for ${topic.title.toLowerCase()}?`,
          answer: topic.whenToSeePro,
        });
      }
      if (topic.sampleCodes?.length) {
        faqs.push({
          question: `Which OBD-II trouble codes are commonly linked to ${topic.title.toLowerCase()}?`,
          answer: `Common related codes include ${topic.sampleCodes.join(', ')}. Look up any code in the WrenchItGuide OBD-II Decoder for vehicle-specific repair guides.`,
        });
      }
      jsonLd = {
        '@context': 'https://schema.org',
        '@graph': [
          buildServerBreadcrumb([
            { name: 'Home', path: '/' },
            { name: 'Diagnostic Center', path: '/diagnostics' },
            { name: topic.title, path: canonicalPath },
          ]),
          {
            '@type': 'TechArticle',
            headline: `${topic.title}: Symptoms, Causes & Diagnostic Steps`,
            description,
            url: fullUrl,
            image: ogImage,
            keywords,
            proficiencyLevel: topic.difficulty || 'Beginner',
            publisher: { '@type': 'Organization', name: 'WrenchItGuide', url: `${SITE_ORIGIN}/` },
          },
          {
            '@type': 'HowTo',
            name: `How to Diagnose ${topic.title}`,
            description,
            url: fullUrl,
            image: ogImage,
            ...(totalTime ? { totalTime } : {}),
            tool: (topic.toolsRequired || []).map((tool) => ({ '@type': 'HowToTool', name: tool })),
            step: steps.map((step, i) => ({
              '@type': 'HowToStep',
              position: i + 1,
              name: `Diagnostic Step ${i + 1}`,
              text: step,
              url: `${fullUrl}#step-${i + 1}`,
            })),
          },
          ...(faqs.length > 0
            ? [
                {
                  '@type': 'FAQPage',
                  mainEntity: faqs.map((f) => ({
                    '@type': 'Question',
                    name: f.question,
                    acceptedAnswer: { '@type': 'Answer', text: f.answer },
                  })),
                },
              ]
            : []),
        ],
      };
    } else if (VALID_ID_RE.test(slug)) {
      canonicalPath = `/diagnostics/${slug}`;
    }
  } else if (pathClean.startsWith('/vehicles/')) {
    const id = decodeURIComponent(pathClean.slice('/vehicles/'.length));
    const veh = VALID_ID_RE.test(id) ? catalog.vehicles.find((v) => v.id === id) : undefined;
    if (veh) {
      const vehTitle = `${veh.year} ${veh.make} ${veh.model}`.trim();
      title = `${vehTitle} Common Problems & Repair Guides — WrenchItGuide`;
      description = clampDescription(
        `Explore ${veh.problemCount} common problems and ${veh.guideCount} step-by-step repair guides for the ${vehTitle}${veh.engine ? ` (${veh.engine})` : ''}.`,
      );
      canonicalPath = `/vehicles/${veh.id}`;
      ogImageAlt = `${vehTitle} repair guides and common problems`;
      jsonLd = {
        '@context': 'https://schema.org',
        '@graph': [
          buildServerBreadcrumb([
            { name: 'Home', path: '/' },
            { name: vehTitle, path: canonicalPath },
          ]),
          {
            '@type': 'CollectionPage',
            name: `${vehTitle} Common Problems & Repair Guides`,
            description,
            url: `${SITE_ORIGIN}${canonicalPath}`,
          },
        ],
      };
    } else if (VALID_ID_RE.test(id)) {
      canonicalPath = `/vehicles/${id}`;
    }
  } else if (pathClean === '/obd-codes') {
    title = 'OBD-II Code Lookup — WrenchItGuide';
    description = 'Search P, B, C, and U check engine light trouble codes with plain-English symptoms, causes, and diagnostic checks.';
    canonicalPath = '/obd-codes';
    staticHtml = buildObdDirectoryStaticBodyHtml();
  } else if (pathClean.startsWith('/obd-codes/')) {
    const code = decodeURIComponent(pathClean.slice('/obd-codes/'.length)).toUpperCase();
    if (VALID_OBD_RE.test(code)) {
      const guide = OBD_CODE_GUIDES[code];
      const def = guide?.title || OBD_CODE_DICTIONARY[code];
      title = def ? `${code}: ${def} — WrenchItGuide` : `${code} OBD-II Code — WrenchItGuide`;
      description = clampDescription(
        guide?.summary ||
          (def
            ? `Meaning, common causes, and vehicle repair guides for OBD-II trouble code ${code} (${def}) on WrenchItGuide.`
            : `Look up OBD-II diagnostic trouble code ${code} and linked vehicle repair guides on WrenchItGuide.`),
      );
      canonicalPath = `/obd-codes/${code}`;
      ogType = 'article';
      ogImageAlt = `${code} OBD-II trouble code guide`;
      keywords = [code, 'OBD-II code', 'check engine light', def || '', guide?.system || ''].filter(Boolean).join(', ');
      if (guide) {
        staticHtml = buildObdStaticBodyHtml(code, guide);
      }
      const graph: Array<Record<string, unknown>> = [
        buildServerBreadcrumb([
          { name: 'Home', path: '/' },
          { name: 'OBD-II Codes', path: '/obd-codes' },
          { name: code, path: canonicalPath },
        ]),
        {
          '@type': 'TechArticle',
          headline: def ? `${code}: ${def}` : `OBD-II Code ${code}`,
          description,
          url: `${SITE_ORIGIN}${canonicalPath}`,
        },
      ];
      if (guide?.faqs?.length) {
        graph.push({
          '@type': 'FAQPage',
          mainEntity: guide.faqs.map((f) => ({
            '@type': 'Question',
            name: f.question,
            acceptedAnswer: {
              '@type': 'Answer',
              text: f.answer,
            },
          })),
        });
      }
      jsonLd = {
        '@context': 'https://schema.org',
        '@graph': graph,
      };
    }
  } else if (pathClean === '/tips') {
    title = 'Automotive Tips, FAQ & Glossary — WrenchItGuide';
    description = 'Plain-English automotive education covering beginner mechanic tips, maintenance, diagnostics, FAQ answers, and glossary terms.';
    canonicalPath = '/tips';
  } else if (pathClean.startsWith('/tips/')) {
    const slug = decodeURIComponent(pathClean.slice('/tips/'.length));
    const art = VALID_ID_RE.test(slug)
      ? catalog.articles.find((a) => a.slug === slug || a.id === slug)
      : undefined;
    if (art) {
      title = `${art.seoTitle || art.title} — WrenchItGuide`;
      description = clampDescription(art.metaDescription || art.summary);
      canonicalPath = `/tips/${encodeURIComponent(art.slug || art.id)}`;
      ogType = 'article';
      ogImageAlt = art.imageAlt || art.title;
      const articleKeywords = [
        art.primaryKeyword || '',
        ...(art.secondaryKeywords || []),
        ...(art.tags || []),
        art.category || '',
      ]
        .filter(Boolean)
        .join(', ');
      keywords = articleKeywords;
      if (art.imageUrl) {
        ogImage = /^https?:\/\//i.test(art.imageUrl)
          ? art.imageUrl
          : `${SITE_ORIGIN}${art.imageUrl.startsWith('/') ? '' : '/'}${art.imageUrl}`;
      }
      let parsedFaqs: Array<{ question: string; answer: string }> = [];
      if (art.faqsJson) {
        try {
          const raw = JSON.parse(art.faqsJson);
          if (Array.isArray(raw)) {
            parsedFaqs = raw.filter(
              (f): f is { question: string; answer: string } =>
                Boolean(f && typeof f.question === 'string' && typeof f.answer === 'string'),
            );
          }
        } catch {
          parsedFaqs = [];
        }
      }
      const graph: Array<Record<string, unknown>> = [
        buildServerBreadcrumb([
          { name: 'Home', path: '/' },
          { name: 'Automotive Tips', path: '/tips' },
          { name: art.title, path: canonicalPath },
        ]),
        {
          '@type': 'Article',
          headline: art.title,
          description,
          articleSection: art.category || 'Automotive Tips',
          keywords: [
            art.primaryKeyword || '',
            ...(art.secondaryKeywords || []),
            ...(art.tags || []),
            art.category || '',
          ]
            .filter(Boolean)
            .join(', '),
          url: `${SITE_ORIGIN}${canonicalPath}`,
          image: ogImage,
          author: { '@type': 'Person', name: art.authorName || 'Admin' },
          publisher: { '@type': 'Organization', name: 'WrenchItGuide', url: `${SITE_ORIGIN}/` },
          dateModified: art.lastmod,
        },
      ];
      if (parsedFaqs.length > 0) {
        graph.push({
          '@type': 'FAQPage',
          mainEntity: parsedFaqs.map((f) => ({
            '@type': 'Question',
            name: f.question,
            acceptedAnswer: {
              '@type': 'Answer',
              text: f.answer,
            },
          })),
        });
      }
      jsonLd = {
        '@context': 'https://schema.org',
        '@graph': graph,
      };
    } else if (VALID_ID_RE.test(slug)) {
      canonicalPath = `/tips/${encodeURIComponent(slug)}`;
    }
  } else if (pathClean === '/parts-tools') {
    title = 'Parts & Tools Center — WrenchItGuide';
    description = 'Curated diagnostic scanners, automotive hand tools, safety equipment, and maintenance supplies with clear disclosures.';
    canonicalPath = '/parts-tools';
  } else if (pathClean === '/needs-help' || pathClean === '/community') {
    title = 'Community Q&A — WrenchItGuide';
    description = 'Ask automotive diagnostic questions and get troubleshooting help from the WrenchItGuide community.';
    canonicalPath = '/needs-help';
  } else if (
    pathClean === '/garage' ||
    pathClean === '/profile' ||
    pathClean === '/messages' ||
    pathClean === '/maintenance' ||
    pathClean === '/moderate' ||
    pathClean === '/admin'
  ) {
    canonicalPath = pathClean;
    robots = 'noindex, follow';
  }

  return {
    title,
    description,
    canonicalUrl: `${SITE_ORIGIN}${canonicalPath}`,
    robots,
    ogType,
    ogImage,
    ogImageAlt,
    keywords,
    jsonLd,
    staticHtml,
  };
}

function injectRouteMetaIntoHtml(
  html: string,
  meta: ReturnType<typeof buildRouteMetaTags>,
): string {
  const safeTitle = escapeHtml(meta.title);
  const safeDesc = escapeHtml(meta.description);
  const safeUrl = escapeHtml(meta.canonicalUrl);
  const safeRobots = escapeHtml(meta.robots);
  const safeType = escapeHtml(meta.ogType);
  const safeImg = escapeHtml(meta.ogImage);
  const safeImgAlt = escapeHtml(meta.ogImageAlt);

  let out = html
    .replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${safeTitle}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
      () => `<meta name="description" content="${safeDesc}" />`,
    )
    .replace(
      /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
      () => `<meta name="robots" content="${safeRobots}" />`,
    )
    .replace(
      /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
      () => `<link rel="canonical" href="${safeUrl}" />`,
    )
    .replace(
      /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i,
      () => `<meta property="og:type" content="${safeType}" />`,
    )
    .replace(
      /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
      () => `<meta property="og:url" content="${safeUrl}" />`,
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
      () => `<meta property="og:title" content="${safeTitle}" />`,
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
      () => `<meta property="og:description" content="${safeDesc}" />`,
    )
    .replace(
      /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i,
      () => `<meta property="og:image" content="${safeImg}" />`,
    )
    .replace(
      /<meta\s+property="og:image:alt"\s+content="[^"]*"\s*\/?>/i,
      () => `<meta property="og:image:alt" content="${safeImgAlt}" />`,
    )
    .replace(
      /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
      () => `<meta name="twitter:title" content="${safeTitle}" />`,
    )
    .replace(
      /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
      () => `<meta name="twitter:description" content="${safeDesc}" />`,
    )
    .replace(
      /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i,
      () => `<meta name="twitter:image" content="${safeImg}" />`,
    )
    .replace(
      /<meta\s+name="twitter:image:alt"\s+content="[^"]*"\s*\/?>/i,
      () => `<meta name="twitter:image:alt" content="${safeImgAlt}" />`,
    );

  const extraTags: string[] = [];
  if (meta.keywords) {
    extraTags.push(`<meta name="keywords" content="${escapeHtml(meta.keywords)}" />`);
  }
  if (meta.jsonLd) {
    const safeJson = JSON.stringify(meta.jsonLd).replace(/<\/script/gi, '<\\/script');
    extraTags.push(`<script id="wig-route-jsonld" type="application/ld+json">${safeJson}</script>`);
  }
  if (extraTags.length > 0) {
    out = out.replace(/<\/head>/i, () => `    ${extraTags.join('\n    ')}\n  </head>`);
  }
  if (meta.staticHtml) {
    out = out.replace(/<div id="root"><\/div>/i, () => `<div id="root">${meta.staticHtml}</div>`);
  }
  return out;
}

async function verifyFirebaseToken(
  idToken: string,
): Promise<{ uid: string; email: string; emailVerified: boolean } | null> {
  const apiKey = getFirebaseConfig().apiKey || '';
  if (!apiKey || !idToken) return null;
  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      },
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user?.localId) return null;
    return {
      uid: user.localId,
      email: String(user.email || '').toLowerCase(),
      emailVerified: Boolean(user.emailVerified),
    };
  } catch {
    return null;
  }
}

async function isFirebaseAdmin(
  idToken: string,
  verified: { uid: string; email: string; emailVerified: boolean },
): Promise<boolean> {
  if (!verified.emailVerified) return false;
  if (BOOTSTRAP_ADMIN_EMAILS.has(verified.email)) return true;
  const cfg = getFirebaseConfig();
  if (!cfg.projectId || !cfg.firestoreDatabaseId) return false;
  try {
    const adminDocUrl =
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}` +
      `/databases/${encodeURIComponent(cfg.firestoreDatabaseId)}/documents/admins/${encodeURIComponent(verified.uid)}`;
    const resp = await fetch(adminDocUrl, {
      headers: { Authorization: `Bearer ${idToken}` },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
    return resp.ok;
  } catch {
    return false;
  }
}

function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split('.').map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 0 && parts[2] === 0) return true;
  if (a === 192 && b === 168) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a >= 224) return true;
  return false;
}

function isPrivateOrReservedIp(rawIp: string): boolean {
  const ip = rawIp.toLowerCase();
  const ipType = net.isIP(ip);
  if (ipType === 4) return isPrivateOrReservedIpv4(ip);
  if (ipType === 6) {
    if (ip === '::' || ip === '::1') return true;
    if (ip.startsWith('fc') || ip.startsWith('fd')) return true;
    if (/^fe[89ab]/.test(ip)) return true;
    if (ip.startsWith('ff')) return true;
    const mappedPrefix = '::ffff:';
    if (ip.startsWith(mappedPrefix)) {
      const rest = ip.slice(mappedPrefix.length);
      if (net.isIP(rest) === 4) return isPrivateOrReservedIpv4(rest);
      return true;
    }
    return false;
  }
  return true;
}

function parseSafePublicOrigin(rawOrigin: string): URL | null {
  try {
    const parsed = new URL(rawOrigin.trim());
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    if (parsed.port && parsed.port !== '443') return null;
    const host = parsed.hostname.toLowerCase();
    if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
      return null;
    }
    if (net.isIP(host) !== 0) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function resolvesOnlyToPublicIps(hostname: string): Promise<boolean> {
  try {
    const records = await dns.lookup(hostname, { all: true, verbatim: true });
    if (records.length === 0) return false;
    return records.every((rec) => !isPrivateOrReservedIp(rec.address));
  } catch {
    return false;
  }
}

async function readResponseBytesWithLimit(response: Response, maxBytes: number): Promise<Buffer | null> {
  const contentLengthHeader = response.headers.get('content-length');
  if (contentLengthHeader) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > maxBytes) {
      return null;
    }
  }
  if (!response.body) {
    const buf = Buffer.from(await response.arrayBuffer());
    return buf.byteLength > 0 && buf.byteLength <= maxBytes ? buf : null;
  }
  const reader = response.body.getReader();
  const chunks: Buffer[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(Buffer.from(value));
  }
  if (total === 0) return null;
  return Buffer.concat(chunks, total);
}

const ALLOWED_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });
  // Restrict AI Repair Guide Writer endpoints to verified administrators before the global 64kb JSON parser.
  const requireAdmin: express.RequestHandler = async (req, res, next) => {
    try {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const verified = await verifyFirebaseToken(token);
      if (!verified) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }
      const admin = await isFirebaseAdmin(token, verified);
      if (!admin) {
        res.status(403).json({ error: 'Verified administrator access required.' });
        return;
      }
      next();
    } catch {
      res.status(500).json({ error: 'Unable to verify administrator access.' });
    }
  };
  registerGuideWriterRoutes(app, requireAdmin);
  registerPhotoAssistantRoutes(app, verifyFirebaseToken);
  registerTipsCreatorRoutes(app, requireAdmin);
  registerSeoSuiteRoutes(app, requireAdmin, {
    port: PORT,
    siteOrigin: SITE_ORIGIN,
    getSeoCatalog,
    getActiveRobotsTxt: async () => (await getSeoRuntimeRules(true)).robotsTxt,
  });

  app.use(express.json({ limit: '64kb' }));

  // Serve legacy uploaded repair guide images safely
  app.use(
    '/uploads',
    express.static(UPLOADS_DIR, {
      maxAge: '7d',
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
      },
    }),
  );
  app.use('/uploads', (_req, res) => {
    res.status(404).json({ error: 'Uploaded file not found.' });
  });

  // Admin-only helper to import legacy /uploads/* photos from an older published URL into Firestore
  app.post('/api/fetch-legacy-upload', async (req, res) => {
    try {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const verified = await verifyFirebaseToken(token);
      if (!verified) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }
      const admin = await isFirebaseAdmin(token, verified);
      if (!admin) {
        res.status(403).json({ error: 'Verified administrator access required.' });
        return;
      }

      const body = req.body as { publishedOrigin?: string; uploadPath?: string };
      const originUrl = parseSafePublicOrigin(
        typeof body?.publishedOrigin === 'string' ? body.publishedOrigin : '',
      );
      if (!originUrl) {
        res.status(400).json({
          error: 'Please enter a valid public https:// URL for your published website.',
        });
        return;
      }

      const rawPath = typeof body?.uploadPath === 'string' ? body.uploadPath.trim() : '';
      if (!/^\/uploads\/[a-zA-Z0-9._-]+$/.test(rawPath) || rawPath.includes('..')) {
        res.status(400).json({ error: 'Invalid legacy upload path.' });
        return;
      }

      if (!(await resolvesOnlyToPublicIps(originUrl.hostname))) {
        res.status(400).json({
          error: 'That hostname cannot be used. Enter your public published https:// website address.',
        });
        return;
      }

      const targetUrl = `${originUrl.origin}${rawPath}`;
      const upstream = await fetch(targetUrl, {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      });

      if (upstream.status >= 300 && upstream.status < 400) {
        res.status(502).json({
          error:
            'That URL redirected (it may require Google login). Use your public published .run.app URL or re-upload the photo directly in preview.',
        });
        return;
      }
      if (!upstream.ok) {
        res.status(404).json({
          error: `Photo not found at the published URL (HTTP ${upstream.status}).`,
        });
        return;
      }

      const contentType = String(upstream.headers.get('content-type') || '')
        .split(';')[0]
        .trim()
        .toLowerCase();
      if (!ALLOWED_MIME[contentType]) {
        res.status(400).json({
          error: `Published URL returned ${contentType || 'non-image content'} instead of an image.`,
        });
        return;
      }

      const buffer = await readResponseBytesWithLimit(upstream, MAX_LEGACY_UPLOAD_BYTES);
      if (!buffer) {
        res.status(400).json({ error: 'Legacy image is empty or exceeds 5 MB.' });
        return;
      }

      const base64 = buffer.toString('base64');
      res.status(200).json({ dataUrl: `data:${contentType};base64,${base64}` });
    } catch {
      res.status(500).json({ error: 'Unable to fetch legacy photo from published site.' });
    }
  });

  // Lightweight health endpoint for uptime monitoring / keeping warm instances alive
  app.get('/api/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ ok: true });
  });

  // Dynamic robots.txt honoring SEO Command Center Robots Editor
  app.get('/robots.txt', async (_req, res) => {
    const rules = await getSeoRuntimeRules();
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=120');
    res.status(200).send(rules.robotsTxt);
  });

  // Sitemap Index endpoint for enterprise crawl discovery
  app.get('/sitemap-index.xml', (_req, res) => {
    const today = new Date().toISOString().slice(0, 10);
    const xml =
      `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
      `  <sitemap>\n` +
      `    <loc>${escapeXml(`${SITE_ORIGIN}/sitemap.xml`)}</loc>\n` +
      `    <lastmod>${today}</lastmod>\n` +
      `  </sitemap>\n` +
      `</sitemapindex>\n`;
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.status(200).send(xml);
  });

  // Dynamic sitemap listing all public pages, OBD-II codes, vehicles, and repair guides (excluding noindex & redirected URLs)
  app.get('/sitemap.xml', async (_req, res) => {
    const today = new Date().toISOString().slice(0, 10);
    const [catalog, runtimeRules] = await Promise.all([getSeoCatalog(), getSeoRuntimeRules()]);
    const redirectedFrom = new Set(
      runtimeRules.redirects.map((r) => (r.fromPath.startsWith('/') ? r.fromPath : `/${r.fromPath}`).replace(/\/+$/, '').toLowerCase()),
    );
    const excludedPrefixes = runtimeRules.sitemapExcludedPaths.map((p) =>
      (p.startsWith('/') ? p : `/${p}`).replace(/\/+$/, '').toLowerCase(),
    );

    const isEligiblePath = (fullUrl: string) => {
      try {
        const pathname = new URL(fullUrl).pathname.replace(/\/+$/, '').toLowerCase() || '/';
        if (runtimeRules.noindexPaths.has(pathname)) return false;
        if (redirectedFrom.has(pathname)) return false;
        if (excludedPrefixes.some((ex) => ex && ex !== '/' && (pathname === ex || pathname.startsWith(`${ex}/`)))) {
          return false;
        }
        return true;
      } catch {
        return true;
      }
    };

    const urls: Array<{ loc: string; lastmod: string; changefreq: string; priority: string }> = [
      { loc: `${SITE_ORIGIN}/`, lastmod: today, changefreq: 'daily', priority: '1.0' },
      { loc: `${SITE_ORIGIN}/guides`, lastmod: today, changefreq: 'daily', priority: '0.9' },
      { loc: `${SITE_ORIGIN}/diagnostics`, lastmod: today, changefreq: 'weekly', priority: '0.9' },
      { loc: `${SITE_ORIGIN}/obd-codes`, lastmod: today, changefreq: 'weekly', priority: '0.8' },
      { loc: `${SITE_ORIGIN}/tips`, lastmod: today, changefreq: 'weekly', priority: '0.8' },
      { loc: `${SITE_ORIGIN}/parts-tools`, lastmod: today, changefreq: 'weekly', priority: '0.7' },
      { loc: `${SITE_ORIGIN}/needs-help`, lastmod: today, changefreq: 'daily', priority: '0.7' },
      { loc: `${SITE_ORIGIN}/terms`, lastmod: today, changefreq: 'monthly', priority: '0.3' },
      { loc: `${SITE_ORIGIN}/privacy`, lastmod: today, changefreq: 'monthly', priority: '0.3' },
    ];

    const topics = catalog.diagnosticTopics.length > 0 ? catalog.diagnosticTopics : BUNDLED_DIAGNOSTIC_TOPICS;
    for (const topic of topics) {
      urls.push({
        loc: `${SITE_ORIGIN}/diagnostics/${encodeURIComponent(topic.id.toLowerCase())}`,
        lastmod: topic.lastmod || today,
        changefreq: 'weekly',
        priority: '0.9',
      });
    }

    for (const art of catalog.articles) {
      urls.push({
        loc: `${SITE_ORIGIN}/tips/${encodeURIComponent(art.slug || art.id)}`,
        lastmod: art.lastmod || today,
        changefreq: 'weekly',
        priority: '0.8',
      });
    }

    const codeSet = new Set<string>([
      ...Object.keys(OBD_CODE_DICTIONARY).map((c) => c.toUpperCase()),
      ...Object.keys(OBD_CODE_GUIDES).map((c) => c.toUpperCase()),
    ]);
    for (const topic of topics) {
      for (const c of topic.sampleCodes || []) codeSet.add(c.toUpperCase());
    }
    for (const upper of Array.from(codeSet).sort()) {
      if (VALID_OBD_RE.test(upper)) {
        urls.push({
          loc: `${SITE_ORIGIN}/obd-codes/${upper}`,
          lastmod: today,
          changefreq: 'monthly',
          priority: '0.7',
        });
      }
    }

    for (const veh of catalog.vehicles) {
      urls.push({
        loc: `${SITE_ORIGIN}/vehicles/${encodeURIComponent(veh.id)}`,
        lastmod: veh.lastmod,
        changefreq: 'weekly',
        priority: '0.8',
      });
    }

    for (const guide of catalog.guides) {
      urls.push({
        loc: `${SITE_ORIGIN}/guides/${encodeURIComponent(guide.id)}`,
        lastmod: guide.lastmod,
        changefreq: 'weekly',
        priority: '0.9',
      });
    }

    const filteredUrls = urls.filter((u) => isEligiblePath(u.loc));

    const xml =
      `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
      filteredUrls
        .map(
          (u) =>
            `  <url>\n` +
            `    <loc>${escapeXml(u.loc)}</loc>\n` +
            `    <lastmod>${escapeXml(u.lastmod)}</lastmod>\n` +
            `    <changefreq>${u.changefreq}</changefreq>\n` +
            `    <priority>${u.priority}</priority>\n` +
            `  </url>`,
        )
        .join('\n') +
      `\n</urlset>\n`;

    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.status(200).send(xml);
  });

  // Enforce active 301/302 redirects safely on GET HTML navigation routes
  app.use(async (req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api/') || req.path.startsWith('/assets/') || req.path.startsWith('/uploads/')) {
      next();
      return;
    }
    try {
      const rules = await getSeoRuntimeRules();
      const normReq = req.path.replace(/\/+$/, '') || '/';
      const match = rules.redirects.find((r) => {
        const fromNorm = (r.fromPath.startsWith('/') ? r.fromPath : `/${r.fromPath}`).replace(/\/+$/, '') || '/';
        return fromNorm.toLowerCase() === normReq.toLowerCase();
      });
      if (match) {
        const target = match.toPath.trim();
        const isSafeTarget =
          (target.startsWith('/') && !target.startsWith('//')) ||
          target.startsWith(SITE_ORIGIN);
        if (isSafeTarget && target !== normReq) {
          res.redirect(match.statusCode, target);
          return;
        }
      }
    } catch {
      // Never block normal requests on redirect lookup failure
    }
    next();
  });

  const httpServer = http.createServer(app);

  if (isProduction) {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    const indexHtmlPath = path.join(distDir, 'index.html');
    let cachedIndexHtml = '';
    try {
      cachedIndexHtml = fs.readFileSync(indexHtmlPath, 'utf-8');
    } catch {
      cachedIndexHtml = '';
    }
    app.use(
      express.static(distDir, {
        index: false,
        setHeaders: (res, filePath) => {
          if (filePath.includes(`${path.sep}assets${path.sep}`) && /\.[a-f0-9_-]{8}\.(js|css)$/i.test(filePath)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else if (/\.(webp|png|svg|ico|woff2?)$/i.test(filePath)) {
            res.setHeader('Cache-Control', 'public, max-age=86400');
          }
        },
      }),
    );
    app.get('*', async (req, res) => {
      if (!cachedIndexHtml) {
        res.sendFile(indexHtmlPath);
        return;
      }
      const needsDynamicSeo =
        req.path.startsWith('/guides/') ||
        req.path.startsWith('/vehicles/') ||
        req.path.startsWith('/diagnostics') ||
        req.path.startsWith('/tips/');
      const [catalog, runtimeRules] = await Promise.all([
        needsDynamicSeo
          ? getSeoCatalog()
          : Promise.resolve(
              seoCatalogCache || {
                vehicles: [],
                guides: [],
                diagnosticTopics: BUNDLED_DIAGNOSTIC_TOPICS,
                articles: [],
              },
            ),
        getSeoRuntimeRules(),
      ]);
      const meta = buildRouteMetaTags(req.path, catalog);
      const pathNorm = (req.path.replace(/\/+$/, '') || '/').toLowerCase();
      const matchedOv = runtimeRules.overrides.find((o) => {
        const k = o.pathKey.trim().toLowerCase();
        return k === pathNorm || (pathNorm === '/' && k === 'home');
      });
      if (matchedOv) {
        if (matchedOv.metaTitle) meta.title = matchedOv.metaTitle;
        if (matchedOv.metaDescription) meta.description = clampDescription(matchedOv.metaDescription);
        if (matchedOv.canonicalUrl && /^https?:\/\//i.test(matchedOv.canonicalUrl)) meta.canonicalUrl = matchedOv.canonicalUrl;
        if (matchedOv.ogImageUrl && /^https?:\/\//i.test(matchedOv.ogImageUrl)) meta.ogImage = matchedOv.ogImageUrl;
        if (matchedOv.noindex) meta.robots = 'noindex, nofollow';
      }
      const customSchemas = runtimeRules.schemas.filter((s) => {
        const k = s.pathKey.trim().toLowerCase();
        return k === '*' || k === pathNorm || (pathNorm === '/' && k === 'home');
      });
      let html = injectRouteMetaIntoHtml(cachedIndexHtml, meta);
      if (customSchemas.length > 0) {
        const scripts = customSchemas
          .map((s, idx) => {
            const safe = s.jsonLdString.replace(/<\/script/gi, '<\\/script');
            return `<script id="wig-custom-jsonld-${idx}" type="application/ld+json">${safe}</script>`;
          })
          .join('\n    ');
        html = html.replace(/<\/head>/i, () => `    ${scripts}\n  </head>`);
      }
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
      res.status(200).send(html);
    });
  } else {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`WrenchItGuide server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
