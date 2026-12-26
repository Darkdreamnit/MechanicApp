import express from 'express';
import { promises as dns } from 'dns';
import fs from 'fs';
import http from 'http';
import path from 'path';
import net from 'net';
import { createServer as createViteServer } from 'vite';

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

const OBD_CODE_DICTIONARY = loadObdCodeDictionary();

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
  collection: 'vehicles' | 'guides' | 'guide_summaries',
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

const SEO_VEHICLE_MASK = ['id', 'year', 'make', 'model', 'engine', 'guideCount', 'problemCount'];
const SEO_GUIDE_MASK = ['id', 'title', 'summary', 'vehicleLabel', 'difficulty', 'problemTitle', 'photos'];

let seoCatalogCache: {
  fetchedAt: number;
  vehicles: SeoVehicleSummary[];
  guides: SeoGuideSummary[];
} | null = null;

let seoCatalogInFlight: Promise<{ vehicles: SeoVehicleSummary[]; guides: SeoGuideSummary[] }> | null = null;

async function refreshSeoCatalog(): Promise<{ vehicles: SeoVehicleSummary[]; guides: SeoGuideSummary[] }> {
  if (seoCatalogInFlight) return seoCatalogInFlight;
  const now = Date.now();
  seoCatalogInFlight = (async () => {
    try {
      const [vehDocs, summaryDocs] = await Promise.all([
        fetchPublicCollectionDocs('vehicles', SEO_VEHICLE_MASK),
        fetchPublicCollectionDocs('guide_summaries', SEO_GUIDE_MASK),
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

      seoCatalogCache = { fetchedAt: now, vehicles, guides };
      return seoCatalogCache;
    } catch {
      return seoCatalogCache || { vehicles: [], guides: [] };
    } finally {
      seoCatalogInFlight = null;
    }
  })();
  return seoCatalogInFlight;
}

async function getSeoCatalog(): Promise<{ vehicles: SeoVehicleSummary[]; guides: SeoGuideSummary[] }> {
  const now = Date.now();
  if (seoCatalogCache) {
    if (now - seoCatalogCache.fetchedAt >= SEO_CACHE_TTL_MS) {
      void refreshSeoCatalog();
    }
    return seoCatalogCache;
  }
  return refreshSeoCatalog();
}

function buildRouteMetaTags(
  pathname: string,
  catalog: { vehicles: SeoVehicleSummary[]; guides: SeoGuideSummary[] },
): {
  title: string;
  description: string;
  canonicalUrl: string;
  robots: string;
  ogImage: string;
} {
  const pathClean = pathname.replace(/\/+$/, '') || '/';
  let title = DEFAULT_SEO_TITLE;
  let description = DEFAULT_SEO_DESCRIPTION;
  let canonicalPath = '/';
  let robots = 'index, follow';
  let ogImage = DEFAULT_OG_IMAGE;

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
      if (guide.photoUrl) ogImage = guide.photoUrl;
    } else if (VALID_ID_RE.test(id)) {
      canonicalPath = `/guides/${id}`;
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
    } else if (VALID_ID_RE.test(id)) {
      canonicalPath = `/vehicles/${id}`;
    }
  } else if (pathClean === '/obd-codes') {
    title = 'OBD-II Code Lookup — WrenchItGuide';
    description = 'Search common P, B, C, and U check engine light trouble codes and jump straight to verified vehicle repair guides.';
    canonicalPath = '/obd-codes';
  } else if (pathClean.startsWith('/obd-codes/')) {
    const code = decodeURIComponent(pathClean.slice('/obd-codes/'.length)).toUpperCase();
    if (VALID_OBD_RE.test(code)) {
      const def = OBD_CODE_DICTIONARY[code];
      title = def ? `${code}: ${def} — WrenchItGuide` : `${code} OBD-II Code — WrenchItGuide`;
      description = clampDescription(
        def
          ? `Meaning, common causes, and vehicle repair guides for OBD-II trouble code ${code} (${def}) on WrenchItGuide.`
          : `Look up OBD-II diagnostic trouble code ${code} and linked vehicle repair guides on WrenchItGuide.`,
      );
      canonicalPath = `/obd-codes/${code}`;
    }
  } else if (pathClean === '/needs-help') {
    title = 'Needs Help Q&A — WrenchItGuide';
    description = 'Ask automotive diagnostic questions and get troubleshooting help from the WrenchItGuide community.';
    canonicalPath = '/needs-help';
  } else if (pathClean === '/garage' || pathClean === '/profile' || pathClean === '/moderate' || pathClean === '/admin') {
    canonicalPath = pathClean;
    robots = 'noindex, follow';
  }

  return {
    title,
    description,
    canonicalUrl: `${SITE_ORIGIN}${canonicalPath}`,
    robots,
    ogImage,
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
  const safeImg = escapeHtml(meta.ogImage);

  return html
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
    );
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

  // Dynamic sitemap listing all public pages, OBD-II codes, vehicles, and repair guides
  app.get('/sitemap.xml', async (_req, res) => {
    const today = new Date().toISOString().slice(0, 10);
    const catalog = await getSeoCatalog();
    const urls: Array<{ loc: string; lastmod: string; changefreq: string; priority: string }> = [
      { loc: `${SITE_ORIGIN}/`, lastmod: today, changefreq: 'daily', priority: '1.0' },
      { loc: `${SITE_ORIGIN}/guides`, lastmod: today, changefreq: 'daily', priority: '0.9' },
      { loc: `${SITE_ORIGIN}/obd-codes`, lastmod: today, changefreq: 'weekly', priority: '0.8' },
      { loc: `${SITE_ORIGIN}/needs-help`, lastmod: today, changefreq: 'daily', priority: '0.7' },
      { loc: `${SITE_ORIGIN}/diagnostics`, lastmod: today, changefreq: 'weekly', priority: '0.9' },
      { loc: `${SITE_ORIGIN}/tips`, lastmod: today, changefreq: 'weekly', priority: '0.8' },
      { loc: `${SITE_ORIGIN}/parts-tools`, lastmod: today, changefreq: 'weekly', priority: '0.7' },
      { loc: `${SITE_ORIGIN}/community`, lastmod: today, changefreq: 'daily', priority: '0.7' },
      { loc: `${SITE_ORIGIN}/terms`, lastmod: today, changefreq: 'monthly', priority: '0.3' },
      { loc: `${SITE_ORIGIN}/privacy`, lastmod: today, changefreq: 'monthly', priority: '0.3' },
    ];

    for (const code of Object.keys(OBD_CODE_DICTIONARY)) {
      const upper = code.toUpperCase();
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

    const xml =
      `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
      urls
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
        req.path.startsWith('/guides/') || req.path.startsWith('/vehicles/');
      const catalog = needsDynamicSeo
        ? await getSeoCatalog()
        : seoCatalogCache || { vehicles: [], guides: [] };
      const meta = buildRouteMetaTags(req.path, catalog);
      const html = injectRouteMetaIntoHtml(cachedIndexHtml, meta);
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
