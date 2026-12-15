import { auth } from '../lib/firebase';

const MAX_DIMENSION = 1400;
const JPEG_QUALITY = 0.82;

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
          if (width >= height) {
            height = Math.round((height * MAX_DIMENSION) / width);
            width = MAX_DIMENSION;
          } else {
            width = Math.round((width * MAX_DIMENSION) / height);
            height = MAX_DIMENSION;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', JPEG_QUALITY));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export async function uploadRepairPhoto(file: File): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in before uploading photos.');
  }
  if (!user.emailVerified) {
    throw new Error('Please verify your email address before uploading photos.');
  }
  const token = await user.getIdToken();
  const dataUrl = await compressImageToDataUrl(file);

  const response = await fetch('/api/uploads', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ dataUrl }),
  });

  const payload = (await response.json()) as { url?: string; error?: string };
  if (!response.ok || !payload.url) {
    throw new Error(payload.error || 'Photo upload failed.');
  }
  return payload.url;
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
