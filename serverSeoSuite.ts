import express, { type Express, type Request, type Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import { promises as dns } from 'dns';
import fs from 'fs';
import net from 'net';
import path from 'path';

const MODEL_NAME = 'gemini-helium';
const UPSTREAM_TIMEOUT_MS = 10000;
const MAX_CRAWL_HTML_BYTES = 750 * 1024;
const CACHE_TTL_MS = 10 * 60 * 1000;

export interface SeoSuiteCatalogSnapshot {
  vehicles: Array<{ id: string; year: number; make: string; model: string; engine: string; lastmod: string }>;
  guides: Array<{ id: string; title: string; summary: string; vehicleLabel: string; problemTitle: string; photoUrl: string; lastmod: string }>;
  diagnosticTopics: Array<{ id: string; title: string; description: string; sampleCodes?: string[] }>;
  articles: Array<{ id: string; slug: string; title: string; category: string; summary: string; imageUrl: string; imageAlt?: string; seoTitle?: string; metaDescription?: string; primaryKeyword?: string }>;
}

export interface SeoSuiteDeps {
  port: number;
  siteOrigin: string;
  getSeoCatalog: () => Promise<SeoSuiteCatalogSnapshot>;
  getActiveRobotsTxt: () => Promise<string>;
}

let sharedAiClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw Object.assign(
      new Error('AI service is currently unavailable. Configure GEMINI_API_KEY in server secrets.'),
      { statusCode: 503 },
    );
  }
  if (!sharedAiClient) {
    sharedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return sharedAiClient;
}

const apiUsageStats = {
  startedAt: new Date().toISOString(),
  aiCalls: 0,
  crawlRequests: 0,
  gscCalls: 0,
  ga4Calls: 0,
  cacheHits: 0,
  cacheMisses: 0,
  rateLimitedCount: 0,
};

const responseCache = new Map<string, { expiresAt: number; payload: unknown }>();
const rateLimiterBuckets = new Map<string, number[]>();

function checkRateLimit(bucketKey: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const prev = (rateLimiterBuckets.get(bucketKey) || []).filter((ts) => now - ts < windowMs);
  if (prev.length >= maxRequests) {
    apiUsageStats.rateLimitedCount += 1;
    rateLimiterBuckets.set(bucketKey, prev);
    return false;
  }
  prev.push(now);
  rateLimiterBuckets.set(bucketKey, prev);
  return true;
}

function readCache<T>(key: string): T | null {
  const entry = responseCache.get(key);
  if (!entry) {
    apiUsageStats.cacheMisses += 1;
    return null;
  }
  if (Date.now() > entry.expiresAt) {
    responseCache.delete(key);
    apiUsageStats.cacheMisses += 1;
    return null;
  }
  apiUsageStats.cacheHits += 1;
  return entry.payload as T;
}

function writeCache(key: string, payload: unknown, ttlMs = CACHE_TTL_MS): void {
  if (responseCache.size > 400) {
    const firstKey = responseCache.keys().next().value;
    if (firstKey) responseCache.delete(firstKey);
  }
  responseCache.set(key, { expiresAt: Date.now() + ttlMs, payload });
}

function clampStr(val: unknown, maxLen: number): string {
  return String(val ?? '').trim().slice(0, maxLen);
}

function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split('.').map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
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
    if (ip.startsWith('::ffff:')) {
      const rest = ip.slice(7);
      if (net.isIP(rest) === 4) return isPrivateOrReservedIpv4(rest);
      return true;
    }
    return false;
  }
  return true;
}

async function parseAndVerifyPublicHttpsUrl(rawUrl: string): Promise<URL | null> {
  try {
    const cleaned = rawUrl.trim();
    const withProto = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
    const parsed = new URL(withProto);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (parsed.username || parsed.password) return null;
    const host = parsed.hostname.toLowerCase();
    if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
      return null;
    }
    if (net.isIP(host) !== 0) return null;
    const records = await dns.lookup(host, { all: true, verbatim: true });
    if (records.length === 0) return null;
    if (!records.every((r) => !isPrivateOrReservedIp(r.address))) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function readTextWithLimit(resp: globalThis.Response, maxBytes: number): Promise<string | null> {
  const lenHeader = resp.headers.get('content-length');
  if (lenHeader && Number(lenHeader) > maxBytes) return null;
  if (!resp.body) {
    const txt = await resp.text();
    return Buffer.byteLength(txt, 'utf-8') <= maxBytes ? txt : txt.slice(0, maxBytes);
  }
  const reader = resp.body.getReader();
  const chunks: Buffer[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      break;
    }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks, Math.min(total, maxBytes)).toString('utf-8');
}

function decodeHtmlEntities(s: string): string {
  return s
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripHtmlTags(s: string): string {
  return decodeHtmlEntities(s.replace(/<[^>]+>/g, ' '));
}

function extractAttr(tag: string, attrName: string): string {
  const re = new RegExp(`\\b${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i');
  const m = tag.match(re);
  return decodeHtmlEntities(m?.[1] ?? m?.[2] ?? m?.[3] ?? '');
}

interface ParsedHtmlAudit {
  title: string;
  metaDescription: string;
  robotsMeta: string;
  canonical: string;
  h1s: string[];
  h2s: string[];
  h3s: string[];
  wordCount: number;
  imagesTotal: number;
  imagesMissingAlt: number;
  imagesDuplicateAlt: number;
  internalLinks: Array<{ href: string; anchor: string }>;
  externalLinks: Array<{ href: string; anchor: string }>;
  jsonLdTypes: string[];
  hasViewportMeta: boolean;
}

function parseHtmlForSeo(html: string, baseOrigin: string): ParsedHtmlAudit {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? stripHtmlTags(titleMatch[1]) : '';

  let metaDescription = '';
  let robotsMeta = '';
  let hasViewportMeta = false;
  const metaTags = html.match(/<meta\b[^>]*>/gi) || [];
  for (const tag of metaTags) {
    const name = extractAttr(tag, 'name').toLowerCase();
    const content = extractAttr(tag, 'content');
    if (name === 'description' && !metaDescription) metaDescription = content;
    if (name === 'robots' && !robotsMeta) robotsMeta = content;
    if (name === 'viewport') hasViewportMeta = true;
  }

  let canonical = '';
  const linkTags = html.match(/<link\b[^>]*>/gi) || [];
  for (const tag of linkTags) {
    const rel = extractAttr(tag, 'rel').toLowerCase();
    if (rel.split(/\s+/).includes('canonical')) {
      canonical = extractAttr(tag, 'href');
      break;
    }
  }

  const h1s = Array.from(html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)).map((m) => stripHtmlTags(m[1])).filter(Boolean);
  const h2s = Array.from(html.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/gi)).map((m) => stripHtmlTags(m[1])).filter(Boolean);
  const h3s = Array.from(html.matchAll(/<h3\b[^>]*>([\s\S]*?)<\/h3>/gi)).map((m) => stripHtmlTags(m[1])).filter(Boolean);

  const bodyOnly = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ');
  const plainText = stripHtmlTags(bodyOnly);
  const wordCount = plainText ? plainText.split(/\s+/).filter(Boolean).length : 0;

  const imgTags = html.match(/<img\b[^>]*>/gi) || [];
  let imagesMissingAlt = 0;
  const altCounts = new Map<string, number>();
  for (const tag of imgTags) {
    const alt = extractAttr(tag, 'alt').trim();
    if (!alt) {
      imagesMissingAlt += 1;
    } else {
      const low = alt.toLowerCase();
      altCounts.set(low, (altCounts.get(low) || 0) + 1);
    }
  }
  let imagesDuplicateAlt = 0;
  for (const count of altCounts.values()) {
    if (count > 1) imagesDuplicateAlt += count - 1;
  }

  const internalLinks: Array<{ href: string; anchor: string }> = [];
  const externalLinks: Array<{ href: string; anchor: string }> = [];
  const originHost = (() => {
    try {
      return new URL(baseOrigin).hostname.toLowerCase();
    } catch {
      return 'wrenchitguide.com';
    }
  })();

  const anchorMatches = html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi);
  for (const match of anchorMatches) {
    const attrs = match[1] || '';
    const href = extractAttr(`<a ${attrs}>`, 'href');
    if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:') || href.startsWith('javascript:')) {
      continue;
    }
    const anchor = stripHtmlTags(match[2] || '').slice(0, 120);
    if (href.startsWith('/')) {
      internalLinks.push({ href, anchor });
    } else if (/^https?:\/\//i.test(href)) {
      try {
        const u = new URL(href);
        if (u.hostname.toLowerCase() === originHost) {
          internalLinks.push({ href: u.pathname + u.search, anchor });
        } else {
          externalLinks.push({ href, anchor });
        }
      } catch {
        // skip malformed
      }
    }
  }

  const jsonLdTypes: string[] = [];
  const ldMatches = html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
  for (const m of ldMatches) {
    try {
      const parsed = JSON.parse(m[1]) as Record<string, unknown>;
      if (typeof parsed['@type'] === 'string') jsonLdTypes.push(parsed['@type']);
      if (Array.isArray(parsed['@graph'])) {
        for (const node of parsed['@graph']) {
          if (node && typeof (node as Record<string, unknown>)['@type'] === 'string') {
            jsonLdTypes.push(String((node as Record<string, unknown>)['@type']));
          }
        }
      }
    } catch {
      // ignore invalid JSON-LD
    }
  }

  return {
    title,
    metaDescription,
    robotsMeta,
    canonical,
    h1s,
    h2s,
    h3s,
    wordCount,
    imagesTotal: imgTags.length,
    imagesMissingAlt,
    imagesDuplicateAlt,
    internalLinks: internalLinks.slice(0, 150),
    externalLinks: externalLinks.slice(0, 100),
    jsonLdTypes: Array.from(new Set(jsonLdTypes)),
    hasViewportMeta,
  };
}

async function callStructuredJson<T>(
  systemInstruction: string,
  prompt: string,
  schema: Record<string, unknown>,
  thinkingLevel: 'minimal' | 'low' | 'medium' = 'low',
): Promise<T> {
  const ai = getAiClient();
  apiUsageStats.aiCalls += 1;
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        system_instruction: systemInstruction,
        input: prompt,
        store: false,
        generation_config: { thinking_level: thinkingLevel },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema,
        },
      });
      const raw = interaction.output_text?.trim();
      if (!raw) throw new Error('AI returned an empty response.');
      return JSON.parse(raw) as T;
    } catch (err) {
      lastError = err;
      await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
    }
  }
  throw lastError;
}

function getOAuthClientId(): string {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as { oAuthClientId?: string };
      if (parsed.oAuthClientId) return parsed.oAuthClientId;
    }
  } catch {
    // ignore
  }
  return process.env.GOOGLE_OAUTH_CLIENT_ID || '';
}

export function registerSeoSuiteRoutes(
  app: Express,
  requireAdmin: express.RequestHandler,
  deps: SeoSuiteDeps,
): void {
  const router = express.Router();
  router.use(express.json({ limit: '512kb' }));
  router.use(requireAdmin);

  // 1. Integration configuration status & rate-limit telemetry (never exposes secrets)
  router.get('/integrations/status', (_req: Request, res: Response) => {
    res.json({
      integrations: {
        gemini: {
          configured: Boolean(process.env.GEMINI_API_KEY),
          label: 'Gemini AI SEO & Content Engine',
          envVar: 'GEMINI_API_KEY',
        },
        googleOAuth: {
          configured: Boolean(getOAuthClientId()),
          clientId: getOAuthClientId(),
          label: 'Google OAuth (Search Console & GA4)',
          scopes: [
            'https://www.googleapis.com/auth/webmasters.readonly',
            'https://www.googleapis.com/auth/analytics.readonly',
          ],
        },
      },
      usage: apiUsageStats,
    });
  });

  // 2. Test connection endpoint
  router.post('/integrations/test', async (req: Request, res: Response) => {
    const provider = clampStr(req.body?.provider, 40);
    const start = Date.now();
    try {
      if (provider === 'gemini') {
        if (!process.env.GEMINI_API_KEY) {
          res.json({ ok: false, latencyMs: 0, message: 'GEMINI_API_KEY is not configured in server environment.' });
          return;
        }
        res.json({ ok: true, latencyMs: Date.now() - start, message: 'Gemini AI credentials detected on server.' });
        return;
      }
      if (provider === 'gsc' || provider === 'ga4') {
        const token = clampStr(req.headers['x-google-oauth-token'], 2048);
        if (!token) {
          res.json({ ok: false, latencyMs: 0, message: 'Connect Google Search Console / GA4 OAuth session in this browser first.' });
          return;
        }
        const testUrl =
          provider === 'gsc'
            ? 'https://www.googleapis.com/webmasters/v3/sites'
            : 'https://analyticsadmin.googleapis.com/v1beta/accountSummaries';
        const r = await fetch(testUrl, {
          headers: { Authorization: `Bearer ${token}` },
          signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
        });
        res.json({
          ok: r.ok,
          status: r.status,
          latencyMs: Date.now() - start,
          message: r.ok ? `${provider.toUpperCase()} OAuth token active and authorized.` : `Google API returned HTTP ${r.status}. Ensure the required readonly scope and property access are granted.`,
        });
        return;
      }
      res.json({ ok: false, latencyMs: 0, message: 'Server environment key not set for this optional provider.' });
    } catch (err) {
      res.status(500).json({ ok: false, latencyMs: Date.now() - start, message: err instanceof Error ? err.message : 'Test failed.' });
    }
  });

  // 3. Site Crawler & Technical HTTP Audit (runs against local Express server for internal routes + safe public URLs)
  router.post('/audit/crawl', async (req: Request, res: Response) => {
    if (!checkRateLimit('audit_crawl', 12, 60_000)) {
      res.status(429).json({ error: 'Crawl rate limit reached. Please wait a minute before running another crawl.' });
      return;
    }
    apiUsageStats.crawlRequests += 1;
    try {
      const mode = clampStr(req.body?.mode || 'quick', 20) as 'quick' | 'full' | 'single';
      const customTarget = clampStr(req.body?.targetUrl, 300);
      const requestedPaths = Array.isArray(req.body?.paths)
        ? req.body.paths.map((p: unknown) => clampStr(p, 240)).filter(Boolean).slice(0, 120)
        : [];

      const catalog = await deps.getSeoCatalog();
      const robotsTxt = await deps.getActiveRobotsTxt();
      const disallowedByRobots = robotsTxt
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => /^Disallow:/i.test(l))
        .map((l) => l.replace(/^Disallow:\s*/i, '').trim())
        .filter(Boolean);

      let targetPaths: string[] = [];
      let isExternalSingle = false;

      if (mode === 'single' && customTarget) {
        if (/^https?:\/\//i.test(customTarget) && !customTarget.startsWith(deps.siteOrigin)) {
          isExternalSingle = true;
          targetPaths = [customTarget];
        } else {
          const normalized = customTarget.startsWith(deps.siteOrigin)
            ? customTarget.slice(deps.siteOrigin.length) || '/'
            : customTarget.startsWith('/')
              ? customTarget
              : `/${customTarget}`;
          targetPaths = [normalized];
        }
      } else if (requestedPaths.length > 0) {
        targetPaths = requestedPaths;
      } else {
        const base = ['/', '/guides', '/diagnostics', '/obd-codes', '/tips', '/parts-tools', '/needs-help'];
        const tipPaths = catalog.articles.slice(0, mode === 'full' ? 40 : 12).map((a) => `/tips/${encodeURIComponent(a.slug || a.id)}`);
        const guidePaths = catalog.guides.slice(0, mode === 'full' ? 40 : 12).map((g) => `/guides/${encodeURIComponent(g.id)}`);
        const diagPaths = catalog.diagnosticTopics.slice(0, mode === 'full' ? 20 : 6).map((t) => `/diagnostics/${encodeURIComponent(t.id.toLowerCase())}`);
        targetPaths = Array.from(new Set([...base, ...tipPaths, ...guidePaths, ...diagPaths]));
      }

      const pages: Array<Record<string, unknown>> = [];
      const selfBase = `http://127.0.0.1:${deps.port}`;

      // Crawl sequentially in small batches of 4 to avoid overwhelming the runtime server
      for (let i = 0; i < targetPaths.length; i += 4) {
        const batch = targetPaths.slice(i, i + 4);
        const results = await Promise.all(
          batch.map(async (itemPath) => {
            const started = Date.now();
            let fetchUrl = `${selfBase}${itemPath.startsWith('/') ? '' : '/'}${itemPath}`;
            let displayUrl = itemPath.startsWith('/') ? `${deps.siteOrigin}${itemPath}` : itemPath;

            if (isExternalSingle) {
              const verified = await parseAndVerifyPublicHttpsUrl(itemPath);
              if (!verified) {
                return {
                  url: itemPath,
                  path: itemPath,
                  statusCode: 0,
                  error: 'Invalid or restricted external URL (SSRF blocked).',
                  latencyMs: 0,
                };
              }
              fetchUrl = verified.toString();
              displayUrl = fetchUrl;
            }

            try {
              const resp = await fetch(fetchUrl, {
                method: 'GET',
                redirect: 'manual',
                signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
              });
              const statusCode = resp.status;
              const redirectLocation = resp.headers.get('location') || '';
              const contentType = resp.headers.get('content-type') || '';
              let parsed: ParsedHtmlAudit | null = null;
              if (contentType.includes('text/html') && statusCode >= 200 && statusCode < 300) {
                const html = (await readTextWithLimit(resp, MAX_CRAWL_HTML_BYTES)) || '';
                parsed = parseHtmlForSeo(html, deps.siteOrigin);
              }
              const blockedByRobots = !isExternalSingle && disallowedByRobots.some((rule) => rule !== '' && itemPath.startsWith(rule));
              return {
                url: displayUrl,
                path: itemPath,
                statusCode,
                redirectLocation,
                latencyMs: Date.now() - started,
                blockedByRobots,
                ...(parsed || {
                  title: '',
                  metaDescription: '',
                  robotsMeta: '',
                  canonical: '',
                  h1s: [],
                  h2s: [],
                  h3s: [],
                  wordCount: 0,
                  imagesTotal: 0,
                  imagesMissingAlt: 0,
                  imagesDuplicateAlt: 0,
                  internalLinks: [],
                  externalLinks: [],
                  jsonLdTypes: [],
                  hasViewportMeta: true,
                }),
              };
            } catch (err) {
              return {
                url: displayUrl,
                path: itemPath,
                statusCode: 0,
                error: err instanceof Error ? err.message : 'Request failed',
                latencyMs: Date.now() - started,
              };
            }
          }),
        );
        pages.push(...results);
      }

      res.json({
        crawledAt: new Date().toISOString(),
        mode,
        pagesCount: pages.length,
        pages,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Crawl failed.' });
    }
  });

  // 4. Safe Pre-Save Redirect Tester
  router.post('/redirects/test', async (req: Request, res: Response) => {
    try {
      const fromPath = clampStr(req.body?.fromPath, 240);
      const toPath = clampStr(req.body?.toPath, 300);
      const existingRules = Array.isArray(req.body?.existingRules) ? req.body.existingRules : [];

      if (!fromPath || !toPath) {
        res.status(400).json({ error: 'Both fromPath and toPath are required.' });
        return;
      }

      const norm = (p: string) => {
        const clean = p.trim();
        if (/^https?:\/\//i.test(clean)) return clean;
        return (clean.startsWith('/') ? clean : `/${clean}`).replace(/\/+$/, '') || '/';
      };

      const start = norm(fromPath);
      const dest = norm(toPath);
      const issues: string[] = [];

      if (start === dest) {
        issues.push('Self-redirect loop detected: source and destination are identical.');
      }

      // Check existing redirect graph for loops & chains
      const ruleMap = new Map<string, string>();
      for (const r of existingRules) {
        if (r && r.enabled !== false && r.fromPath && r.toPath) {
          ruleMap.set(norm(String(r.fromPath)), norm(String(r.toPath)));
        }
      }
      ruleMap.set(start, dest);

      const visited = [start];
      let cursor = dest;
      let chainDepth = 1;
      let hasLoop = false;
      while (ruleMap.has(cursor) && chainDepth < 10) {
        if (visited.includes(cursor)) {
          hasLoop = true;
          issues.push(`Redirect loop detected: ${[...visited, cursor].join(' -> ')}`);
          break;
        }
        visited.push(cursor);
        cursor = ruleMap.get(cursor)!;
        chainDepth += 1;
      }
      if (!hasLoop && chainDepth > 1) {
        issues.push(`Redirect chain (${chainDepth} hops): ${[...visited, cursor].join(' -> ')}. Point directly to the final destination.`);
      }

      // Verify target HTTP response safely
      let targetStatus = 0;
      if (cursor.startsWith('/')) {
        const r = await fetch(`http://127.0.0.1:${deps.port}${cursor}`, {
          method: 'GET',
          redirect: 'manual',
          signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
        }).catch(() => null);
        targetStatus = r?.status ?? 0;
      } else {
        const safeUrl = await parseAndVerifyPublicHttpsUrl(cursor);
        if (!safeUrl) {
          issues.push('Destination URL is blocked or invalid.');
        } else {
          const r = await fetch(safeUrl.toString(), {
            method: 'GET',
            redirect: 'manual',
            signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
          }).catch(() => null);
          targetStatus = r?.status ?? 0;
        }
      }

      if (targetStatus === 404) {
        issues.push('Target URL currently returns HTTP 404.');
      }

      res.json({
        ok: issues.length === 0,
        chain: [...visited, cursor],
        chainDepth,
        targetStatus,
        issues,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Redirect test failed.' });
    }
  });

  // 5. Competitor Public Analysis + AI Gap Comparison (never fabricates traffic/rankings/backlinks)
  router.post('/competitor/analyze', async (req: Request, res: Response) => {
    if (!checkRateLimit('competitor_analyze', 6, 60_000)) {
      res.status(429).json({ error: 'Rate limit exceeded. Please wait before analyzing another competitor.' });
      return;
    }
    try {
      const domainInput = clampStr(req.body?.domainUrl, 240);
      const parsedOrigin = await parseAndVerifyPublicHttpsUrl(domainInput);
      if (!parsedOrigin) {
        res.status(400).json({ error: 'Please enter a valid public https:// competitor website domain or URL.' });
        return;
      }
      const origin = parsedOrigin.origin;
      const cacheKey = `comp:${origin}`;
      const cached = readCache<Record<string, unknown>>(cacheKey);
      if (cached) {
        res.json(cached);
        return;
      }

      // Fetch homepage & robots & sitemap
      const homeResp = await fetch(parsedOrigin.toString(), {
        method: 'GET',
        redirect: 'follow',
        headers: { 'User-Agent': 'WrenchItGuide-SEO-Analyzer/1.0' },
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      }).catch(() => null);

      const homeHtml = homeResp && homeResp.ok ? (await readTextWithLimit(homeResp, MAX_CRAWL_HTML_BYTES)) || '' : '';
      const homeAudit = homeHtml ? parseHtmlForSeo(homeHtml, origin) : null;

      const sitemapResp = await fetch(`${origin}/sitemap.xml`, {
        method: 'GET',
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      }).catch(() => null);
      const sitemapXml = sitemapResp && sitemapResp.ok ? (await readTextWithLimit(sitemapResp, 250 * 1024)) || '' : '';
      const sitemapUrls = Array.from(sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/gi))
        .map((m) => m[1].trim())
        .filter((u) => u.startsWith(origin))
        .slice(0, 40);

      // Sample up to 4 internal pages from homepage links or sitemap
      const candidateUrls = Array.from(
        new Set([
          ...sitemapUrls.slice(0, 4),
          ...(homeAudit?.internalLinks.slice(0, 6).map((l) => `${origin}${l.href.startsWith('/') ? '' : '/'}${l.href}`) || []),
        ]),
      ).slice(0, 4);

      const sampledPages: Array<{ url: string; title: string; metaDescription: string; h1: string; h2s: string[]; wordCount: number }> = [];
      for (const pageUrl of candidateUrls) {
        const verifiedPage = await parseAndVerifyPublicHttpsUrl(pageUrl);
        if (!verifiedPage || verifiedPage.origin !== origin) continue;
        const r = await fetch(verifiedPage.toString(), {
          method: 'GET',
          signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
        }).catch(() => null);
        if (!r || !r.ok) continue;
        const html = (await readTextWithLimit(r, MAX_CRAWL_HTML_BYTES)) || '';
        const a = parseHtmlForSeo(html, origin);
        sampledPages.push({
          url: verifiedPage.toString(),
          title: a.title,
          metaDescription: a.metaDescription,
          h1: a.h1s[0] || '',
          h2s: a.h2s.slice(0, 8),
          wordCount: a.wordCount,
        });
      }

      const catalog = await deps.getSeoCatalog();
      const ourTopics = [
        ...catalog.articles.map((a) => `${a.title} [${a.category}]`),
        ...catalog.diagnosticTopics.map((t) => t.title),
      ].slice(0, 60);

      const aiComparison = await callStructuredJson<{
        observedPositioning: string;
        competitorCategories: string[];
        topicGapsForWrenchItGuide: Array<{
          topic: string;
          whyItMatters: string;
          suggestedArticleTitle: string;
          suggestedCategory: string;
          priority: 'high' | 'medium' | 'low';
        }>;
        structuralTakeaways: string[];
      }>(
        'You are an automotive SEO strategist. Compare ONLY real public HTML observations provided. NEVER invent or estimate traffic numbers, search volumes, Domain Authority, ranking positions, or backlink counts.',
        JSON.stringify({
          competitorOrigin: origin,
          competitorHomepage: homeAudit
            ? { title: homeAudit.title, metaDescription: homeAudit.metaDescription, h1s: homeAudit.h1s, h2s: homeAudit.h2s.slice(0, 12), schemaTypes: homeAudit.jsonLdTypes }
            : null,
          sitemapSampleCount: sitemapUrls.length,
          sampledCompetitorPages: sampledPages,
          wrenchItGuideExistingTopics: ourTopics,
        }),
        {
          type: 'object',
          properties: {
            observedPositioning: { type: 'string' },
            competitorCategories: { type: 'array', items: { type: 'string' } },
            topicGapsForWrenchItGuide: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  topic: { type: 'string' },
                  whyItMatters: { type: 'string' },
                  suggestedArticleTitle: { type: 'string' },
                  suggestedCategory: { type: 'string' },
                  priority: { type: 'string', enum: ['high', 'medium', 'low'] },
                },
                required: ['topic', 'whyItMatters', 'suggestedArticleTitle', 'suggestedCategory', 'priority'],
              },
            },
            structuralTakeaways: { type: 'array', items: { type: 'string' } },
          },
          required: ['observedPositioning', 'competitorCategories', 'topicGapsForWrenchItGuide', 'structuralTakeaways'],
        },
      );

      const result = {
        analyzedAt: new Date().toISOString(),
        competitorOrigin: origin,
        homepageStatus: homeResp?.status || 0,
        sitemapUrlsDetected: sitemapUrls.length,
        homepageAudit: homeAudit,
        sampledPages,
        aiComparison,
        disclaimer: 'Based strictly on real fetched public HTML/sitemap plus AI topic comparison. No traffic, ranking, or backlink numbers are fabricated.',
      };
      writeCache(cacheKey, result, 15 * 60_000);
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Competitor analysis failed.' });
    }
  });

  // 6. AI SEO Optimization Assistant & Content Auditor
  router.post('/ai/optimize', async (req: Request, res: Response) => {
    try {
      const action = clampStr(req.body?.action || 'optimize_page', 50);
      const page = req.body?.page as Record<string, unknown> | undefined;
      if (!page || !page.title) {
        res.status(400).json({ error: 'Selected page or article payload is required.' });
        return;
      }

      const catalog = await deps.getSeoCatalog();
      const verifiedUrlPool = [
        ...catalog.articles.slice(0, 40).map((a) => ({ url: `/tips/${a.slug || a.id}`, title: a.title })),
        ...catalog.diagnosticTopics.slice(0, 20).map((t) => ({ url: `/diagnostics/${t.id.toLowerCase()}`, title: t.title })),
        ...catalog.guides.slice(0, 25).map((g) => ({ url: `/guides/${g.id}`, title: g.title })),
        { url: '/obd-codes', title: 'OBD-II Code Lookup' },
        { url: '/photo-assistant', title: 'AI Photo Assistant' },
        { url: '/parts-tools', title: 'Parts & Tools Center' },
      ];

      const result = await callStructuredJson<Record<string, unknown>>(
        `You are a senior technical & automotive SEO editor for WrenchItGuide.
RULES:
- NEVER invent keyword volumes, rankings, or URLs.
- For suggestedInternalLinks, you MUST pick URLs strictly verbatim from verifiedUrlPool.
- Focus on clarity, search intent satisfaction, helpful depth, clear diagnostic/safety structure, and natural writing — do NOT push arbitrary word counts or keyword density targets.
- For repair guides, check safety precautions, tool/part specificity, diagnostic clarity, step sequence logic, and FAQs.`,
        JSON.stringify({
          requestedAction: action,
          page,
          verifiedUrlPool,
        }),
        {
          type: 'object',
          properties: {
            summaryAssessment: { type: 'string' },
            searchIntent: { type: 'string', enum: ['informational', 'commercial', 'transactional', 'navigational', 'mixed'] },
            intentAlignmentNote: { type: 'string' },
            proposedSeoTitle: { type: 'string' },
            proposedMetaDescription: { type: 'string' },
            proposedSummary: { type: 'string' },
            primaryKeyword: { type: 'string' },
            secondaryKeywords: { type: 'array', items: { type: 'string' } },
            recommendedHeadings: { type: 'array', items: { type: 'string' } },
            structuralFixes: { type: 'array', items: { type: 'string' } },
            readabilityImprovements: { type: 'array', items: { type: 'string' } },
            missingTopicsAndSubtopics: { type: 'array', items: { type: 'string' } },
            automotiveSpecificChecks: { type: 'array', items: { type: 'string' } },
            generatedFaqs: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  question: { type: 'string' },
                  answer: { type: 'string' },
                },
                required: ['question', 'answer'],
              },
            },
            suggestedInternalLinks: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  targetUrl: { type: 'string' },
                  anchorText: { type: 'string' },
                  placementHint: { type: 'string' },
                },
                required: ['targetUrl', 'anchorText', 'placementHint'],
              },
            },
          },
          required: [
            'summaryAssessment',
            'searchIntent',
            'intentAlignmentNote',
            'proposedSeoTitle',
            'proposedMetaDescription',
            'proposedSummary',
            'primaryKeyword',
            'secondaryKeywords',
            'recommendedHeadings',
            'structuralFixes',
            'readabilityImprovements',
            'missingTopicsAndSubtopics',
            'automotiveSpecificChecks',
            'generatedFaqs',
            'suggestedInternalLinks',
          ],
        },
        'medium',
      );

      const allowedSet = new Set(verifiedUrlPool.map((u) => u.url));
      if (Array.isArray(result.suggestedInternalLinks)) {
        result.suggestedInternalLinks = result.suggestedInternalLinks.filter(
          (l: { targetUrl?: string }) => l && typeof l.targetUrl === 'string' && allowedSet.has(l.targetUrl),
        );
      }

      res.json({ action, generatedAt: new Date().toISOString(), result });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'AI SEO optimization failed.' });
    }
  });

  // 7. Keyword Research (Gemini AI Ideation with zero fake metrics)
  router.post('/keywords/research', async (req: Request, res: Response) => {
    try {
      const seed = clampStr(req.body?.seed, 120);
      const mode = clampStr(req.body?.mode || 'all', 30);
      if (!seed) {
        res.status(400).json({ error: 'Enter a seed keyword or automotive topic.' });
        return;
      }

      const aiData = await callStructuredJson<{
        ideas: Array<{
          keyword: string;
          intent: 'informational' | 'commercial' | 'transactional' | 'navigational' | 'question';
          angle: string;
          clusterTopic: string;
          isLongTail: boolean;
        }>;
      }>(
        `You generate practical automotive search keyword ideas for WrenchItGuide.
IMPORTANT: You are generating semantic keyword & topic suggestions ONLY. Do NOT mention or fabricate search volumes, keyword difficulty scores, or CPC estimates.`,
        JSON.stringify({ seedKeyword: seed, filterMode: mode }),
        {
          type: 'object',
          properties: {
            ideas: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  keyword: { type: 'string' },
                  intent: { type: 'string', enum: ['informational', 'commercial', 'transactional', 'navigational', 'question'] },
                  angle: { type: 'string' },
                  clusterTopic: { type: 'string' },
                  isLongTail: { type: 'boolean' },
                },
                required: ['keyword', 'intent', 'angle', 'clusterTopic', 'isLongTail'],
              },
            },
          },
          required: ['ideas'],
        },
      );

      res.json({
        configured: true,
        source: 'ai_ideation',
        generatedAt: new Date().toISOString(),
        disclaimer: 'AI semantic keyword suggestions — no search volumes or difficulty metrics are fabricated.',
        items: aiData.ideas.slice(0, 30).map((item) => ({
          keyword: item.keyword,
          intent: item.intent,
          clusterTopic: item.clusterTopic,
          notes: item.angle,
          isLongTail: item.isLongTail,
          source: 'ai_ideation',
          searchVolume: null,
          keywordDifficulty: null,
          cpc: null,
        })),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Keyword research failed.' });
    }
  });

  // 8. Keyword Clustering & Topic Discovery
  router.post('/ai/cluster', async (req: Request, res: Response) => {
    try {
      const keywords = Array.isArray(req.body?.keywords)
        ? req.body.keywords.map((k: unknown) => clampStr(k, 140)).filter(Boolean).slice(0, 150)
        : [];
      if (keywords.length < 2) {
        res.status(400).json({ error: 'Provide at least 2 keywords to cluster.' });
        return;
      }

      const catalog = await deps.getSeoCatalog();
      const existingContent = [
        ...catalog.articles.map((a) => ({ title: a.title, url: `/tips/${a.slug || a.id}` })),
        ...catalog.diagnosticTopics.map((t) => ({ title: t.title, url: `/diagnostics/${t.id.toLowerCase()}` })),
        ...catalog.guides.slice(0, 50).map((g) => ({ title: g.title, url: `/guides/${g.id}` })),
      ];

      const clusters = await callStructuredJson<{
        clusters: Array<{
          primaryTopic: string;
          primaryKeyword: string;
          secondaryKeywords: string[];
          intent: 'informational' | 'commercial' | 'transactional' | 'navigational' | 'question';
          suggestedTitle: string;
          suggestedH2s: string[];
          matchedExistingUrl: string;
          cannibalizationNote: string;
          actionRecommendation: 'create_new_article' | 'update_existing_page' | 'merge_with_pillar';
        }>;
      }>(
        `You are an SEO information architect for WrenchItGuide.
Group related keywords into single-page clusters to eliminate keyword cannibalization.
If a cluster matches an existing page in existingContent, copy its exact URL into matchedExistingUrl and explain whether to update that existing page or create a new supporting post. NEVER invent URLs.`,
        JSON.stringify({ keywords, existingContent }),
        {
          type: 'object',
          properties: {
            clusters: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  primaryTopic: { type: 'string' },
                  primaryKeyword: { type: 'string' },
                  secondaryKeywords: { type: 'array', items: { type: 'string' } },
                  intent: { type: 'string', enum: ['informational', 'commercial', 'transactional', 'navigational', 'question'] },
                  suggestedTitle: { type: 'string' },
                  suggestedH2s: { type: 'array', items: { type: 'string' } },
                  matchedExistingUrl: { type: 'string' },
                  cannibalizationNote: { type: 'string' },
                  actionRecommendation: { type: 'string', enum: ['create_new_article', 'update_existing_page', 'merge_with_pillar'] },
                },
                required: [
                  'primaryTopic',
                  'primaryKeyword',
                  'secondaryKeywords',
                  'intent',
                  'suggestedTitle',
                  'suggestedH2s',
                  'matchedExistingUrl',
                  'cannibalizationNote',
                  'actionRecommendation',
                ],
              },
            },
          },
          required: ['clusters'],
        },
        'medium',
      );

      res.json({ generatedAt: new Date().toISOString(), ...clusters });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Keyword clustering failed.' });
    }
  });

  // 9. Content Gap Analysis
  router.post('/ai/content-gap', async (req: Request, res: Response) => {
    try {
      const focusTopic = clampStr(req.body?.focusTopic, 140);
      const catalog = await deps.getSeoCatalog();
      const siteInventory = {
        articles: catalog.articles.map((a) => ({ title: a.title, category: a.category, url: `/tips/${a.slug || a.id}`, primaryKeyword: a.primaryKeyword || '' })),
        diagnosticTopics: catalog.diagnosticTopics.map((t) => ({ title: t.title, url: `/diagnostics/${t.id.toLowerCase()}` })),
        sampleGuides: catalog.guides.slice(0, 40).map((g) => ({ title: g.title, vehicle: g.vehicleLabel, url: `/guides/${g.id}` })),
      };

      const analysis = await callStructuredJson<{
        gaps: Array<{
          gapType: 'uncovered_topic' | 'missing_subtopic' | 'incomplete_cluster' | 'unanswered_faq' | 'cannibalization_risk' | 'expansion_candidate' | 'internal_linking_gap';
          topic: string;
          reason: string;
          suggestedArticleTitle: string;
          suggestedCategory: string;
          primaryKeyword: string;
          secondaryKeywords: string[];
          suggestedOutline: string[];
          existingRelatedUrl: string;
          priority: 'high' | 'medium' | 'low';
        }>;
      }>(
        `Analyze WrenchItGuide's live articles, repair guides, and diagnostic topics to identify concrete content gaps, thin topic clusters, unanswered car-owner FAQs, cannibalization risks, and internal linking gaps.
Only reference URLs from siteInventory in existingRelatedUrl (or empty string if none).`,
        JSON.stringify({ focusTopic, siteInventory }),
        {
          type: 'object',
          properties: {
            gaps: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  gapType: {
                    type: 'string',
                    enum: ['uncovered_topic', 'missing_subtopic', 'incomplete_cluster', 'unanswered_faq', 'cannibalization_risk', 'expansion_candidate', 'internal_linking_gap'],
                  },
                  topic: { type: 'string' },
                  reason: { type: 'string' },
                  suggestedArticleTitle: { type: 'string' },
                  suggestedCategory: { type: 'string' },
                  primaryKeyword: { type: 'string' },
                  secondaryKeywords: { type: 'array', items: { type: 'string' } },
                  suggestedOutline: { type: 'array', items: { type: 'string' } },
                  existingRelatedUrl: { type: 'string' },
                  priority: { type: 'string', enum: ['high', 'medium', 'low'] },
                },
                required: [
                  'gapType',
                  'topic',
                  'reason',
                  'suggestedArticleTitle',
                  'suggestedCategory',
                  'primaryKeyword',
                  'secondaryKeywords',
                  'suggestedOutline',
                  'existingRelatedUrl',
                  'priority',
                ],
              },
            },
          },
          required: ['gaps'],
        },
        'medium',
      );

      res.json({ generatedAt: new Date().toISOString(), ...analysis });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Content gap analysis failed.' });
    }
  });

  // 10. AI Image Alt Text Generator
  router.post('/ai/alt-text', async (req: Request, res: Response) => {
    try {
      const items = Array.isArray(req.body?.items) ? req.body.items.slice(0, 20) : [];
      if (items.length === 0) {
        res.status(400).json({ error: 'Provide at least one image item.' });
        return;
      }

      const generated = await callStructuredJson<{
        suggestions: Array<{
          itemId: string;
          recommendedAltText: string;
          recommendedFilename: string;
        }>;
      }>(
        'Write concise, factual, accessible image alt text (6-14 words, no keyword stuffing, no "image of" filler) and clean kebab-case filenames.',
        JSON.stringify({ items }),
        {
          type: 'object',
          properties: {
            suggestions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  itemId: { type: 'string' },
                  recommendedAltText: { type: 'string' },
                  recommendedFilename: { type: 'string' },
                },
                required: ['itemId', 'recommendedAltText', 'recommendedFilename'],
              },
            },
          },
          required: ['suggestions'],
        },
      );

      res.json({ generatedAt: new Date().toISOString(), ...generated });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Alt text generation failed.' });
    }
  });

  // 11. Google Search Console Proxy (requires client-side OAuth token passed via header)
  router.post('/gsc/query', async (req: Request, res: Response) => {
    const token = clampStr(req.headers['x-google-oauth-token'], 2048);
    const siteUrl = clampStr(req.body?.siteUrl || deps.siteOrigin, 200);
    const startDate = clampStr(req.body?.startDate, 20);
    const endDate = clampStr(req.body?.endDate, 20);

    if (!token) {
      res.json({
        connected: false,
        message: 'Connect Google Search Console via OAuth to view real clicks, impressions, CTR, queries, and page indexing performance.',
      });
      return;
    }

    try {
      apiUsageStats.gscCalls += 1;
      const base = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(siteUrl)}/searchAnalytics/query`;
      const callGsc = async (dimensions: string[], rowLimit = 50) => {
        const r = await fetch(base, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ startDate, endDate, dimensions, rowLimit }),
          signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
        });
        if (!r.ok) {
          const text = await r.text().catch(() => '');
          throw Object.assign(new Error(`GSC HTTP ${r.status}: ${text.slice(0, 180)}`), { statusCode: r.status });
        }
        return (await r.json()) as {
          rows?: Array<{ keys: string[]; clicks: number; impressions: number; ctr: number; position: number }>;
        };
      };

      const [byDate, byQuery, byPage, byDevice, byCountry] = await Promise.all([
        callGsc(['date'], 90),
        callGsc(['query'], 100),
        callGsc(['page'], 100),
        callGsc(['device'], 10),
        callGsc(['country'], 30),
      ]);

      res.json({
        connected: true,
        fetchedAt: new Date().toISOString(),
        siteUrl,
        dateSeries: byDate.rows || [],
        queries: byQuery.rows || [],
        pages: byPage.rows || [],
        devices: byDevice.rows || [],
        countries: byCountry.rows || [],
      });
    } catch (err) {
      const code = (err as { statusCode?: number }).statusCode || 502;
      res.status(code).json({
        connected: false,
        error: err instanceof Error ? err.message : 'Google Search Console request failed.',
      });
    }
  });

  // 13. Google Analytics 4 Data API Proxy (requires client-side OAuth token passed via header)
  router.post('/ga4/query', async (req: Request, res: Response) => {
    const token = clampStr(req.headers['x-google-oauth-token'], 2048);
    const propertyId = clampStr(req.body?.propertyId, 60).replace(/^properties\//, '');
    const startDate = clampStr(req.body?.startDate || '28daysAgo', 20);
    const endDate = clampStr(req.body?.endDate || 'today', 20);

    if (!token || !propertyId) {
      res.json({
        connected: false,
        message: !token
          ? 'Connect Google OAuth with Analytics readonly scope to view real GA4 sessions and landing page engagement.'
          : 'Enter your GA4 Numeric Property ID in Integrations & Settings to load GA4 reports.',
      });
      return;
    }

    try {
      apiUsageStats.ga4Calls += 1;
      const url = `https://analyticsdata.googleapis.com/v1beta/properties/${encodeURIComponent(propertyId)}:runReport`;
      const runReport = async (dimensions: Array<{ name: string }>, limit = 50) => {
        const r = await fetch(url, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            dateRanges: [{ startDate, endDate }],
            dimensions,
            metrics: [
              { name: 'sessions' },
              { name: 'totalUsers' },
              { name: 'engagedSessions' },
              { name: 'engagementRate' },
              { name: 'averageSessionDuration' },
              { name: 'conversions' },
            ],
            limit,
          }),
          signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
        });
        if (!r.ok) {
          const text = await r.text().catch(() => '');
          throw Object.assign(new Error(`GA4 HTTP ${r.status}: ${text.slice(0, 180)}`), { statusCode: r.status });
        }
        return (await r.json()) as {
          rows?: Array<{ dimensionValues: Array<{ value: string }>; metricValues: Array<{ value: string }> }>;
        };
      };

      const [byDate, byLandingPage, bySource] = await Promise.all([
        runReport([{ name: 'date' }], 90),
        runReport([{ name: 'landingPagePlusQueryString' }], 50),
        runReport([{ name: 'sessionDefaultChannelGroup' }], 20),
      ]);

      res.json({
        connected: true,
        fetchedAt: new Date().toISOString(),
        propertyId,
        dateRows: byDate.rows || [],
        landingPages: byLandingPage.rows || [],
        channels: bySource.rows || [],
      });
    } catch (err) {
      const code = (err as { statusCode?: number }).statusCode || 502;
      res.status(code).json({
        connected: false,
        error: err instanceof Error ? err.message : 'GA4 Data API request failed.',
      });
    }
  });

  app.use('/api/seo', router);
}
