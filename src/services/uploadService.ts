import { deleteDoc, doc, getDoc } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { auth, db, getFirebaseStorage } from '../lib/firebase';
import { recordAdminHealthAlert } from '../lib/adminTelemetry';

const MAX_PHOTO_INPUT_BYTES = 10 * 1024 * 1024;
const MAX_COMPRESSED_PHOTO_BYTES = 2 * 1024 * 1024;
const TARGET_OPTIMIZED_BYTES = 350_000;
const DEFAULT_PHOTO_MAX_DIMENSION = 1280;
const DEFAULT_THUMB_MAX_DIMENSION = 480;
const DEFAULT_AVATAR_MAX_DIMENSION = 256;
const ALLOWED_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export function getThumbUrl(photo: { url: string; thumbnailUrl?: string }): string {
  return photo.thumbnailUrl && photo.thumbnailUrl.trim() ? photo.thumbnailUrl : photo.url;
}

const MEDIA_CACHE_NAME = 'torquebay-media-v1';
const MEDIA_PREFIX = 'media:';
const MEDIA_ID_REGEX = /^[a-zA-Z0-9_-]{4,128}$/;
const SAFE_RASTER_DATA_URL_REGEX = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/i;

const memoryCache = new Map<string, string>();
const inFlightRequests = new Map<string, Promise<string | null>>();

export function isSafeRasterDataUrl(url: string | undefined | null): boolean {
  if (!url) return false;
  return SAFE_RASTER_DATA_URL_REGEX.test(url.trim());
}

export function isSafeImageUrl(url: string | undefined | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (isMediaRef(trimmed)) return true;
  if (isSafeRasterDataUrl(trimmed)) return true;
  if (trimmed.startsWith('blob:')) return true;
  if (trimmed.startsWith('/uploads/') && isLegacyLocalUploadUrl(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isMediaRef(url: string | undefined | null): boolean {
  if (!url || !url.startsWith(MEDIA_PREFIX)) return false;
  const mediaId = url.slice(MEDIA_PREFIX.length);
  return MEDIA_ID_REGEX.test(mediaId);
}

export function extractMediaId(url: string): string | null {
  if (!isMediaRef(url)) return null;
  return url.slice(MEDIA_PREFIX.length);
}

export function isLegacyLocalUploadUrl(url: string | undefined | null): boolean {
  if (!url) return false;
  return /^\/uploads\/[a-zA-Z0-9._-]+$/.test(url.trim());
}

export function isCloudStorageUrl(url: string | undefined | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  const bucket = firebaseConfig.storageBucket;
  return (
    trimmed.startsWith(`https://firebasestorage.googleapis.com/v0/b/${bucket}/`) ||
    trimmed.startsWith(`https://storage.googleapis.com/${bucket}/`) ||
    trimmed.startsWith(`gs://${bucket}/`)
  );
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
    if (isSafeRasterDataUrl(text)) {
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

async function removeBrowserCache(mediaRef: string): Promise<void> {
  memoryCache.delete(mediaRef);
  if (typeof window === 'undefined' || !('caches' in window)) return;
  try {
    const cache = await window.caches.open(MEDIA_CACHE_NAME);
    await cache.delete(`https://torquebay.local/media/${encodeURIComponent(mediaRef)}`);
  } catch {
    // Ignore browser cache delete errors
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
      if (!isSafeRasterDataUrl(dataUrl)) return null;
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

function loadImageFromSrc(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onerror = () => reject(new Error('Could not decode image file.'));
    img.onload = () => resolve(img);
    img.src = src;
  });
}

async function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  const objectUrl = URL.createObjectURL(file);
  try {
    return await loadImageFromSrc(objectUrl);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function canvasToStrippedJpegBlob(
  img: HTMLImageElement,
  maxDimension: number,
  quality: number,
): Promise<Blob> {
  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;

  if (width <= 0 || height <= 0) {
    return Promise.reject(new Error('Invalid image dimensions.'));
  }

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
    return Promise.reject(new Error('Canvas context unavailable.'));
  }

  // Drawing onto a fresh canvas strips all EXIF, GPS location, and camera metadata.
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Failed to optimize photo.'));
          return;
        }
        resolve(blob);
      },
      'image/jpeg',
      quality,
    );
  });
}

async function optimizeAndStripImage(
  img: HTMLImageElement,
  maxDimension = DEFAULT_PHOTO_MAX_DIMENSION,
): Promise<Blob> {
  const clampedMaxDim = Math.max(128, Math.min(maxDimension, DEFAULT_PHOTO_MAX_DIMENSION));
  const attempts: Array<{ maxDim: number; quality: number }> = [
    { maxDim: clampedMaxDim, quality: 0.78 },
    { maxDim: Math.min(clampedMaxDim, 1120), quality: 0.70 },
    { maxDim: Math.min(clampedMaxDim, 960), quality: 0.64 },
    { maxDim: Math.min(clampedMaxDim, 800), quality: 0.56 },
  ];

  let smallestBlob: Blob | null = null;
  for (const attempt of attempts) {
    const blob = await canvasToStrippedJpegBlob(img, attempt.maxDim, attempt.quality);
    if (!smallestBlob || blob.size < smallestBlob.size) {
      smallestBlob = blob;
    }
    if (blob.size <= TARGET_OPTIMIZED_BYTES) {
      return blob;
    }
  }

  if (smallestBlob && smallestBlob.size <= MAX_COMPRESSED_PHOTO_BYTES) {
    return smallestBlob;
  }

  throw new Error('Compressed photo still exceeds the 2 MB storage limit. Please try a simpler image.');
}

function generateMediaId(): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 12);
  return `med_${Date.now().toString(36)}_${randomPart}`;
}

function formatStorageError(err: unknown, fallbackMessage: string): Error {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';

  if (code === 'storage/unauthorized') {
    return new Error(
      'Google Cloud Storage denied this upload. Verify Firebase Storage is enabled and Storage Rules are published for audi-dtc.',
    );
  }
  if (code === 'storage/bucket-not-found' || code === 'storage/project-not-found') {
    return new Error(
      'Google Cloud Storage bucket is not initialized yet. Enable Storage in the Firebase Console for audi-dtc.',
    );
  }
  if (code === 'storage/quota-exceeded') {
    return new Error('Google Cloud Storage quota exceeded for this project.');
  }
  if (code === 'storage/canceled') {
    return new Error('Upload canceled.');
  }
  return err instanceof Error ? err : new Error(fallbackMessage);
}

async function uploadImageBlobToCloud(
  blob: Blob,
  folder: 'photos' | 'avatars',
  fileNamePrefix = '',
): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in before uploading photos.');
  }
  if (!user.emailVerified) {
    throw new Error('Please verify your email address before uploading photos.');
  }
  if (blob.size === 0 || blob.size > MAX_COMPRESSED_PHOTO_BYTES) {
    throw new Error('Compressed photo must be 2 MB or smaller.');
  }

  const fileName = `${fileNamePrefix}${generateMediaId()}.jpg`;
  try {
    const [{ getDownloadURL, ref, uploadBytes }, storage] = await Promise.all([
      import('firebase/storage'),
      getFirebaseStorage(),
    ]);
    const storageRef = ref(storage, `uploads/${folder}/${user.uid}/${fileName}`);
    await uploadBytes(storageRef, blob, {
      contentType: 'image/jpeg',
      cacheControl: 'public,max-age=31536000',
    });
    return await getDownloadURL(storageRef);
  } catch (err) {
    const formatted = formatStorageError(err, 'Failed to upload photo to Google Cloud Storage.');
    recordAdminHealthAlert('upload_failure', `Photo upload failed (${folder}): ${formatted.message}`);
    throw formatted;
  }
}

export async function uploadRepairPhoto(
  file: File,
  options?: { folder?: 'photos' | 'avatars'; maxDimension?: number },
): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in before uploading photos.');
  }
  if (!user.emailVerified) {
    throw new Error('Please verify your email address before uploading photos.');
  }
  if (!ALLOWED_PHOTO_TYPES.includes(file.type)) {
    throw new Error('Unsupported photo format. Please upload a JPEG, PNG, or WebP image.');
  }
  if (file.size === 0 || file.size > MAX_PHOTO_INPUT_BYTES) {
    throw new Error('Photo must be 10 MB or smaller before compression.');
  }

  const folder = options?.folder ?? 'photos';
  const defaultDim =
    folder === 'avatars' ? DEFAULT_AVATAR_MAX_DIMENSION : DEFAULT_PHOTO_MAX_DIMENSION;
  const img = await loadImageFromFile(file);
  const optimizedBlob = await optimizeAndStripImage(img, options?.maxDimension ?? defaultDim);
  return uploadImageBlobToCloud(optimizedBlob, folder);
}

export async function uploadRepairPhotoWithThumb(
  file: File,
): Promise<{ url: string; thumbnailUrl: string }> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in before uploading photos.');
  }
  if (!user.emailVerified) {
    throw new Error('Please verify your email address before uploading photos.');
  }
  if (!ALLOWED_PHOTO_TYPES.includes(file.type)) {
    throw new Error('Unsupported photo format. Please upload a JPEG, PNG, or WebP image.');
  }
  if (file.size === 0 || file.size > MAX_PHOTO_INPUT_BYTES) {
    throw new Error('Photo must be 10 MB or smaller before compression.');
  }

  const img = await loadImageFromFile(file);
  const [fullBlob, thumbBlob] = await Promise.all([
    optimizeAndStripImage(img, DEFAULT_PHOTO_MAX_DIMENSION),
    canvasToStrippedJpegBlob(img, DEFAULT_THUMB_MAX_DIMENSION, 0.72),
  ]);

  const [url, thumbnailUrl] = await Promise.all([
    uploadImageBlobToCloud(fullBlob, 'photos'),
    uploadImageBlobToCloud(thumbBlob, 'photos', 'thumb_').catch(() => ''),
  ]);

  return { url, thumbnailUrl: thumbnailUrl || url };
}

export async function createAndUploadThumbnailFromUrl(sourceUrl: string): Promise<string> {
  if (!sourceUrl || (!sourceUrl.startsWith('https://') && !sourceUrl.startsWith('http://'))) {
    throw new Error('Only HTTP/HTTPS photo URLs can be resized into thumbnails.');
  }
  const resp = await fetch(sourceUrl, { mode: 'cors', credentials: 'omit' });
  if (!resp.ok) {
    throw new Error(`Could not download photo (HTTP ${resp.status}).`);
  }
  const blob = await resp.blob();
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await loadImageFromSrc(objectUrl);
    const thumbBlob = await canvasToStrippedJpegBlob(img, DEFAULT_THUMB_MAX_DIMENSION, 0.72);
    return await uploadImageBlobToCloud(thumbBlob, 'photos', 'thumb_');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function migrateFirestoreMediaToCloud(mediaRef: string): Promise<string> {
  if (!isMediaRef(mediaRef)) {
    return mediaRef;
  }
  const dataUrl = await resolveMediaUrl(mediaRef);
  if (!dataUrl) {
    throw new Error('Stored photo data was not found in Firestore.');
  }
  const img = await loadImageFromSrc(dataUrl);
  const optimizedBlob = await optimizeAndStripImage(img, DEFAULT_PHOTO_MAX_DIMENSION);
  const cloudUrl = await uploadImageBlobToCloud(optimizedBlob, 'photos');

  const mediaId = extractMediaId(mediaRef);
  if (mediaId) {
    try {
      await deleteDoc(doc(db, 'media', mediaId));
    } catch {
      // Ignore cleanup failures if media doc is owned by another user or already removed
    }
    await removeBrowserCache(mediaRef);
  }

  return cloudUrl;
}

export type MediaDeleteStatus = 'deleted' | 'not_found' | 'failed';

export async function deleteStoredMediaWithStatus(
  url: string | undefined | null,
): Promise<{ status: MediaDeleteStatus; reason?: string }> {
  if (!url) return { status: 'not_found' };

  if (isCloudStorageUrl(url)) {
    try {
      const [{ deleteObject, ref }, storage] = await Promise.all([
        import('firebase/storage'),
        getFirebaseStorage(),
      ]);
      await deleteObject(ref(storage, url));
      return { status: 'deleted' };
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'storage/object-not-found') {
        return { status: 'not_found' };
      }
      return {
        status: 'failed',
        reason:
          code === 'storage/unauthorized'
            ? 'Permission denied (requires admin to delete another member file)'
            : code || (err instanceof Error ? err.message : 'Storage delete failed'),
      };
    }
  }

  if (isMediaRef(url)) {
    const mediaId = extractMediaId(url);
    if (!mediaId) return { status: 'not_found' };
    try {
      await deleteDoc(doc(db, 'media', mediaId));
      await removeBrowserCache(url);
      return { status: 'deleted' };
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'not-found') {
        await removeBrowserCache(url);
        return { status: 'not_found' };
      }
      return {
        status: 'failed',
        reason:
          code === 'permission-denied'
            ? 'Permission denied (Firestore media doc owned by another member)'
            : code || (err instanceof Error ? err.message : 'Media delete failed'),
      };
    }
  }

  return { status: 'not_found' };
}

export async function deleteStoredMedia(url: string | undefined | null): Promise<void> {
  await deleteStoredMediaWithStatus(url);
}

export async function migrateLegacyUploadFromOrigin(
  publishedOrigin: string,
  uploadPath: string,
): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in before migrating photos.');
  }
  if (!user.emailVerified) {
    throw new Error('Please verify your email address before migrating photos.');
  }

  const token = await user.getIdToken();
  const response = await fetch('/api/fetch-legacy-upload', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ publishedOrigin, uploadPath }),
  });

  const payload = (await response.json()) as { dataUrl?: string; error?: string };
  if (!response.ok || !payload.dataUrl) {
    throw new Error(payload.error || 'Could not fetch photo from published site.');
  }

  const img = await loadImageFromSrc(payload.dataUrl);
  const optimizedBlob = await optimizeAndStripImage(img, DEFAULT_PHOTO_MAX_DIMENSION);
  return uploadImageBlobToCloud(optimizedBlob, 'photos');
}
