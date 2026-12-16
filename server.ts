import express from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { createServer as createViteServer } from 'vite';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';
const ROOT_DIR = process.cwd();
const UPLOADS_DIR = path.resolve(ROOT_DIR, 'uploads');
const CONFIG_PATH = path.resolve(ROOT_DIR, 'firebase-applet-config.json');

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function getFirebaseApiKey(): string {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8')) as { apiKey?: string };
      return parsed.apiKey || '';
    }
  } catch {
    // Ignore config read failures
  }
  return '';
}

async function verifyFirebaseToken(idToken: string): Promise<{ uid: string; emailVerified: boolean } | null> {
  const apiKey = getFirebaseApiKey();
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
      users?: Array<{ localId?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user?.localId) return null;
    return {
      uid: user.localId,
      emailVerified: Boolean(user.emailVerified),
    };
  } catch {
    return null;
  }
}

const ALLOWED_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const ALLOWED_VIDEO_MIME: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  // Serve uploaded repair guide images and short video clips safely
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

  // Authenticated photo upload endpoint for step-by-step repair guides
  app.post('/api/uploads', async (req, res) => {
    try {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const verified = await verifyFirebaseToken(token);
      if (!verified) {
        res.status(401).json({ error: 'Authentication required to upload photos.' });
        return;
      }
      if (!verified.emailVerified) {
        res.status(403).json({ error: 'Please verify your email address before uploading photos.' });
        return;
      }

      const body = req.body as { dataUrl?: string };
      const dataUrl = typeof body?.dataUrl === 'string' ? body.dataUrl : '';
      const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
      if (!match) {
        res.status(400).json({ error: 'Invalid image format. Only JPEG, PNG, and WebP are supported.' });
        return;
      }

      const mime = match[1];
      const ext = ALLOWED_MIME[mime];
      const buffer = Buffer.from(match[2], 'base64');

      // 3 MB decoded limit
      if (buffer.byteLength === 0 || buffer.byteLength > 3 * 1024 * 1024) {
        res.status(400).json({ error: 'Photo size must be under 3 MB.' });
        return;
      }

      const fileName = `${crypto.randomUUID()}.${ext}`;
      const targetPath = path.join(UPLOADS_DIR, fileName);
      fs.writeFileSync(targetPath, buffer);

      res.status(201).json({ url: `/uploads/${fileName}` });
    } catch {
      res.status(500).json({ error: 'Failed to store uploaded photo.' });
    }
  });

  // Authenticated short diagnostic video clip upload (15-30s MP4/WebM/MOV up to 25 MB)
  app.post(
    '/api/upload-video',
    express.raw({
      type: ['video/mp4', 'video/webm', 'video/quicktime'],
      limit: '25mb',
    }),
    async (req, res) => {
      try {
        const authHeader = req.headers.authorization || '';
        const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
        const verified = await verifyFirebaseToken(token);
        if (!verified) {
          res.status(401).json({ error: 'Authentication required to upload video clips.' });
          return;
        }
        if (!verified.emailVerified) {
          res.status(403).json({ error: 'Please verify your email address before uploading video clips.' });
          return;
        }

        const rawContentType = String(req.headers['content-type'] || '')
          .split(';')[0]
          .trim()
          .toLowerCase();
        const ext = ALLOWED_VIDEO_MIME[rawContentType];
        if (!ext) {
          res.status(400).json({
            error: 'Unsupported video format. Please upload MP4, WebM, or MOV clips.',
          });
          return;
        }

        const buffer = req.body as Buffer;
        if (!Buffer.isBuffer(buffer) || buffer.byteLength === 0 || buffer.byteLength > 25 * 1024 * 1024) {
          res.status(400).json({ error: 'Video clip must be between 1 KB and 25 MB.' });
          return;
        }

        const fileName = `clip-${crypto.randomUUID()}.${ext}`;
        const targetPath = path.join(UPLOADS_DIR, fileName);
        fs.writeFileSync(targetPath, buffer);

        res.status(201).json({ url: `/uploads/${fileName}` });
      } catch {
        res.status(500).json({ error: 'Failed to store uploaded video clip.' });
      }
    },
  );

  if (isProduction) {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TorqueBay server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
