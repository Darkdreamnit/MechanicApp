import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import net from 'net';
import { createServer as createViteServer } from 'vite';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';
const ROOT_DIR = process.cwd();
const UPLOADS_DIR = path.resolve(ROOT_DIR, 'uploads');
const CONFIG_PATH = path.resolve(ROOT_DIR, 'firebase-applet-config.json');

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const BOOTSTRAP_ADMIN_EMAIL = 'pommellskevin@gmail.com';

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
  if (verified.email === BOOTSTRAP_ADMIN_EMAIL) return true;
  const cfg = getFirebaseConfig();
  if (!cfg.projectId || !cfg.firestoreDatabaseId) return false;
  try {
    const adminDocUrl =
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}` +
      `/databases/${encodeURIComponent(cfg.firestoreDatabaseId)}/documents/admins/${encodeURIComponent(verified.uid)}`;
    const resp = await fetch(adminDocUrl, {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    return resp.ok;
  } catch {
    return false;
  }
}

function parseSafePublicOrigin(rawOrigin: string): URL | null {
  try {
    const parsed = new URL(rawOrigin.trim());
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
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

const ALLOWED_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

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

      const targetUrl = `${originUrl.origin}${rawPath}`;
      const upstream = await fetch(targetUrl, {
        method: 'GET',
        redirect: 'manual',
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
          error: `Photo not found at ${targetUrl} (HTTP ${upstream.status}).`,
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

      const arrayBuf = await upstream.arrayBuffer();
      if (arrayBuf.byteLength === 0 || arrayBuf.byteLength > 5 * 1024 * 1024) {
        res.status(400).json({ error: 'Legacy image is empty or exceeds 5 MB.' });
        return;
      }

      const base64 = Buffer.from(arrayBuf).toString('base64');
      res.status(200).json({ dataUrl: `data:${contentType};base64,${base64}` });
    } catch {
      res.status(500).json({ error: 'Unable to fetch legacy photo from published site.' });
    }
  });

  const httpServer = http.createServer(app);

  if (isProduction) {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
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
