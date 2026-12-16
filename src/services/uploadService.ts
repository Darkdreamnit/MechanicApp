import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';

const MAX_DATA_URL_LENGTH = 650_000;
const MEDIA_CACHE_NAME = 'torquebay-media-v1';
const MEDIA_PREFIX = 'media:';
const MEDIA_ID_REGEX = /^[a-zA-Z0-9_-]{4,128}$/;

const memoryCache = new Map<string, string>();
const inFlightRequests = new Map<string, Promise<string | null>>();

export function isMediaRef(url: string | undefined | null): boolean {
  if (!url || !url.startsWith(MEDIA_PREFIX)) return false;
  const mediaId = url.slice(MEDIA_PREFIX.length);
  return MEDIA_ID_REGEX.test(mediaId);
}

export function extractMediaId(url: string): string | null {
  if (!isMediaRef(url)) return null;
  return url.slice(MEDIA_PREFIX.length);
}

export function getCachedMediaUrl(url: string | undefined | null): string | null {
  if (!url) return null;
  if (!isMediaRef(url)) return url;
  return memoryCache.get(url) ?? null;
}

async function readBrowserCache(mediaRef: string): Promise<string | null> {
  if (typeof window === 'undefined' || !('caches' in window)) return null;
  try {
    const cache = await window.caches.open(MEDIA_CACHE_NAME);
    const resp = await cache.match(`https://torquebay.local/media/${encodeURIComponent(mediaRef)}`);
    if (!resp) return null;
    const text = await resp.text();
    if (text.startsWith('data:image/')) {
      memoryCache.set(mediaRef, text);
      return text;
    }
  } catch {
    // Ignore browser cache read errors
  }
  return null;
}

async function writeBrowserCache(mediaRef: string, dataUrl: string): Promise<void> {
  memoryCache.set(mediaRef, dataUrl);
  if (typeof window === 'undefined' || !('caches' in window)) return;
  try {
    const cache = await window.caches.open(MEDIA_CACHE_NAME);
    await cache.put(
      `https://torquebay.local/media/${encodeURIComponent(mediaRef)}`,
      new Response(dataUrl, {
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      }),
    );
  } catch {
    // Ignore browser cache write errors (e.g. quota or private browsing)
  }
}

export async function resolveMediaUrl(url: string | undefined | null): Promise<string | null> {
  if (!url) return null;
  if (!isMediaRef(url)) return url;

  const fromMemory = memoryCache.get(url);
  if (fromMemory) return fromMemory;

  const existingPromise = inFlightRequests.get(url);
  if (existingPromise) return existingPromise;

  const mediaId = extractMediaId(url);
  if (!mediaId) return null;

  const task = (async (): Promise<string | null> => {
    const fromBrowserCache = await readBrowserCache(url);
    if (fromBrowserCache) return fromBrowserCache;

    try {
      const snap = await getDoc(doc(db, 'media', mediaId));
      if (!snap.exists()) return null;
      const data = snap.data() as { dataUrl?: unknown };
      const dataUrl = typeof data.dataUrl === 'string' ? data.dataUrl : '';
      if (!dataUrl.startsWith('data:image/')) return null;
      await writeBrowserCache(url, dataUrl);
      return dataUrl;
    } catch {
      return null;
    } finally {
      inFlightRequests.delete(url);
    }
  })();

  inFlightRequests.set(url, task);
  return task;
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => resolve(img);
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function renderScaledJpeg(img: HTMLImageElement, maxDimension: number, quality: number): string {
  let { width, height } = img;
  if (width > maxDimension || height > maxDimension) {
    if (width >= height) {
      height = Math.max(1, Math.round((height * maxDimension) / width));
      width = maxDimension;
    } else {
      width = Math.max(1, Math.round((width * maxDimension) / height));
      height = maxDimension;
    }
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas context unavailable.');
  }
  ctx.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL('image/jpeg', quality);
}

async function compressImageToDataUrl(file: File): Promise<string> {
  const img = await loadImageFromFile(file);
  const attempts: Array<{ maxDim: number; quality: number }> = [
    { maxDim: 1280, quality: 0.82 },
    { maxDim: 1280, quality: 0.68 },
    { maxDim: 960, quality: 0.62 },
    { maxDim: 720, quality: 0.55 },
    { maxDim: 560, quality: 0.48 },
  ];

  let lastResult = '';
  for (const attempt of attempts) {
    lastResult = renderScaledJpeg(img, attempt.maxDim, attempt.quality);
    if (lastResult.length <= MAX_DATA_URL_LENGTH) {
      return lastResult;
    }
  }

  if (lastResult.length <= 740_000) {
    return lastResult;
  }

  throw new Error('Image is too large even after compression. Please choose a smaller photo.');
}

function generateMediaId(): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 12);
  return `med_${Date.now().toString(36)}_${randomPart}`;
}

export async function uploadRepairPhoto(file: File): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in before uploading photos.');
  }
  if (!user.emailVerified) {
    throw new Error('Please verify your email address before uploading photos.');
  }

  const dataUrl = await compressImageToDataUrl(file);
  const mediaId = generateMediaId();
  const mediaRefString = `${MEDIA_PREFIX}${mediaId}`;
  const path = `media/${mediaId}`;

  try {
    await setDoc(doc(db, 'media', mediaId), {
      id: mediaId,
      ownerId: user.uid,
      mimeType: 'image/jpeg',
      dataUrl,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }

  await writeBrowserCache(mediaRefString, dataUrl);
  return mediaRefString;
}

const MAX_VIDEO_BYTES = 25 * 1024 * 1024;
const MAX_VIDEO_DURATION_SEC = 35;
const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];

async function readVideoDurationSec(file: File): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    const cleanup = () => {
      URL.revokeObjectURL(url);
    };
    video.onloadedmetadata = () => {
      const duration = Number.isFinite(video.duration) ? Math.round(video.duration) : 0;
      cleanup();
      resolve(duration);
    };
    video.onerror = () => {
      cleanup();
      resolve(0);
    };
    video.src = url;
  });
}

export async function uploadRepairVideo(
  file: File,
): Promise<{ url: string; durationSec: number }> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in before uploading video clips.');
  }
  if (!user.emailVerified) {
    throw new Error('Please verify your email address before uploading video clips.');
  }
  if (!ALLOWED_VIDEO_TYPES.includes(file.type)) {
    throw new Error('Unsupported format. Please choose an MP4, WebM, or MOV video clip.');
  }
  if (file.size === 0 || file.size > MAX_VIDEO_BYTES) {
    throw new Error('Video clip must be under 25 MB.');
  }

  const durationSec = await readVideoDurationSec(file);
  if (durationSec > MAX_VIDEO_DURATION_SEC) {
    throw new Error(
      `Clip is ${durationSec}s long. Keep diagnostic video clips quick (30 seconds or under).`,
    );
  }

  const token = await user.getIdToken();
  const response = await fetch('/api/upload-video', {
    method: 'POST',
    headers: {
      'Content-Type': file.type,
      Authorization: `Bearer ${token}`,
    },
    body: file,
  });

  const payload = (await response.json()) as { url?: string; error?: string };
  if (!response.ok || !payload.url) {
    throw new Error(payload.error || 'Video clip upload failed.');
  }

  return {
    url: payload.url,
    durationSec: durationSec || 15,
  };
}
