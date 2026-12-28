import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  DEFAULT_PHOTO_ASSISTANT_CONFIG,
  type PhotoAnalysisRecord,
  type PhotoAssistantConfig,
  type PhotoIdentificationResult,
} from '../types/expansion';
import { uploadRepairPhoto } from './uploadService';
import { trackAnalyticsEvent } from './platformService';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

function toIso(value: unknown): string {
  if (!value) return new Date().toISOString();
  if (typeof value === 'string') return value;
  if (typeof (value as { toDate?: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function validatePhotoFile(file: File, maxSizeMb: number): string | null {
  const mime = (file.type || '').toLowerCase();
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  const validExt = ['jpg', 'jpeg', 'png', 'webp'].includes(ext);
  if (!ALLOWED_TYPES.has(mime) && !validExt) {
    return 'Unsupported file format. Please choose a JPG, JPEG, PNG, or WEBP image.';
  }
  const maxBytes = Math.max(1, Math.min(10, maxSizeMb)) * 1024 * 1024;
  if (file.size > maxBytes) {
    return `File is too large (${(file.size / 1024 / 1024).toFixed(1)} MB). Maximum allowed is ${maxSizeMb} MB.`;
  }
  if (file.size === 0) {
    return 'The selected image file is empty.';
  }
  return null;
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read the image file.'));
    reader.readAsDataURL(file);
  });
}

export function compressImageForAnalysis(file: File, maxDimension = 1400): Promise<{ dataUrl: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Unable to read image.'));
    reader.onload = () => {
      const srcUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => reject(new Error('The selected file could not be decoded as an image.'));
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height, 1));
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ dataUrl: srcUrl, mimeType: file.type || 'image/jpeg' });
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const preferredMime = file.type === 'image/png' ? 'image/png' : file.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
        const dataUrl = canvas.toDataURL(preferredMime, 0.86);
        resolve({ dataUrl, mimeType: preferredMime });
      };
      img.src = srcUrl;
    };
    reader.readAsDataURL(file);
  });
}

export async function analyzeVehiclePartPhoto(input: {
  imageBase64: string;
  mimeType: string;
  vehicleLabel?: string;
  vehicleDetails?: {
    year?: number | string;
    make?: string;
    model?: string;
    engine?: string;
    trim?: string;
  };
  notes?: string;
  isSignedIn?: boolean;
}): Promise<PhotoIdentificationResult> {
  trackAnalyticsEvent('photo_analysis_start', input.vehicleLabel || 'general', 'Photo Analysis Started', {
    vehicleMake: input.vehicleDetails?.make,
    vehicleModel: input.vehicleDetails?.model,
    userType: input.isSignedIn ? 'registered' : 'guest',
  });

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const currentUser = auth.currentUser;
  if (currentUser) {
    try {
      const token = await currentUser.getIdToken();
      if (token) headers.Authorization = `Bearer ${token}`;
    } catch {
      // Proceed without token
    }
  }

  let response: Response;
  try {
    response = await fetch('/api/photo-assistant/analyze', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        imageBase64: input.imageBase64,
        mimeType: input.mimeType,
        vehicleLabel: input.vehicleLabel || '',
        vehicleDetails: input.vehicleDetails,
        notes: input.notes || '',
      }),
    });
  } catch {
    trackAnalyticsEvent('photo_analysis_fail', 'network', 'Photo Analysis Network Error', {
      userType: input.isSignedIn ? 'registered' : 'guest',
    });
    throw new Error('Could not reach the analysis service. Please check your connection and try again.');
  }

  const data = (await response.json().catch(() => ({}))) as {
    result?: PhotoIdentificationResult;
    error?: string;
  };

  if (!response.ok || !data.result) {
    trackAnalyticsEvent('photo_analysis_fail', String(response.status), data.error || 'Photo Analysis Failed', {
      userType: input.isSignedIn ? 'registered' : 'guest',
    });
    throw new Error(data.error || 'Unable to analyze this image right now. Please try again.');
  }

  trackAnalyticsEvent(
    'photo_analysis_ok',
    data.result.identifiedComponent.slice(0, 80) || 'part',
    data.result.identifiedComponent.slice(0, 120) || 'Identified Part',
    {
      vehicleMake: input.vehicleDetails?.make,
      vehicleModel: input.vehicleDetails?.model,
      repairCategory: data.result.automotiveSystem,
      userType: input.isSignedIn ? 'registered' : 'guest',
    },
  );

  return data.result;
}

export async function savePhotoAnalysisToHistory(params: {
  userId: string;
  file: File;
  vehicleId: string;
  vehicleLabel: string;
  userNotes: string;
  result: PhotoIdentificationResult;
}): Promise<PhotoAnalysisRecord> {
  const id = makeId('pa');
  let imageUrl = '';
  try {
    const uploaded = await uploadRepairPhoto(params.file, { folder: 'photos', maxDimension: 1200 });
    imageUrl = uploaded;
  } catch {
    imageUrl = '';
  }

  const mimeType =
    params.file.type === 'image/png' || params.file.type === 'image/webp'
      ? params.file.type
      : 'image/jpeg';

  try {
    await setDoc(doc(db, 'photo_analyses', id), {
      id,
      userId: params.userId,
      vehicleId: (params.vehicleId || '').slice(0, 120),
      vehicleLabel: (params.vehicleLabel || '').slice(0, 160),
      userNotes: (params.userNotes || '').slice(0, 1000),
      imageUrl: imageUrl.slice(0, 2000),
      imageMimeType: mimeType,
      resultJson: JSON.stringify(params.result).slice(0, 40000),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `photo_analyses/${id}`);
    throw err;
  }

  return {
    id,
    userId: params.userId,
    vehicleId: params.vehicleId,
    vehicleLabel: params.vehicleLabel,
    userNotes: params.userNotes,
    imageUrl,
    imageMimeType: mimeType,
    result: params.result,
    createdAt: new Date().toISOString(),
  };
}

export async function fetchUserPhotoAnalyses(userId: string, maxItems = 40): Promise<PhotoAnalysisRecord[]> {
  try {
    const snap = await getDocs(
      query(
        collection(db, 'photo_analyses'),
        where('userId', '==', userId),
        orderBy('createdAt', 'desc'),
        limit(maxItems),
      ),
    );
    return snap.docs.map((d) => {
      const data = d.data();
      let parsed: PhotoIdentificationResult | null = null;
      try {
        parsed = JSON.parse(String(data.resultJson || '{}')) as PhotoIdentificationResult;
      } catch {
        parsed = null;
      }
      return {
        id: d.id,
        userId: String(data.userId || ''),
        vehicleId: String(data.vehicleId || ''),
        vehicleLabel: String(data.vehicleLabel || ''),
        userNotes: String(data.userNotes || ''),
        imageUrl: String(data.imageUrl || ''),
        imageMimeType: String(data.imageMimeType || 'image/jpeg'),
        result: parsed as PhotoIdentificationResult,
        createdAt: toIso(data.createdAt),
      };
    }).filter((r) => Boolean(r.result && r.result.identifiedComponent));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'photo_analyses');
    return [];
  }
}

export async function deletePhotoAnalysis(analysisId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'photo_analyses', analysisId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `photo_analyses/${analysisId}`);
    throw err;
  }
}

export async function fetchPhotoAssistantConfig(): Promise<PhotoAssistantConfig> {
  try {
    const snap = await getDoc(doc(db, 'photo_assistant_config', 'global'));
    if (!snap.exists()) return DEFAULT_PHOTO_ASSISTANT_CONFIG;
    const d = snap.data();
    return {
      enabled: d.enabled !== false,
      maxImageSizeMb: typeof d.maxImageSizeMb === 'number' ? d.maxImageSizeMb : 5,
      dailyLimitGuest: typeof d.dailyLimitGuest === 'number' ? d.dailyLimitGuest : 5,
      dailyLimitFreeUser: typeof d.dailyLimitFreeUser === 'number' ? d.dailyLimitFreeUser : 20,
      dailyLimitPremiumUser: typeof d.dailyLimitPremiumUser === 'number' ? d.dailyLimitPremiumUser : 60,
      accessMode:
        d.accessMode === 'registered' || d.accessMode === 'premium' ? d.accessMode : 'all',
      requireVehicle: Boolean(d.requireVehicle),
      updatedBy: typeof d.updatedBy === 'string' ? d.updatedBy : undefined,
      updatedAt: toIso(d.updatedAt),
    };
  } catch {
    return DEFAULT_PHOTO_ASSISTANT_CONFIG;
  }
}

export async function savePhotoAssistantConfig(
  config: PhotoAssistantConfig,
  adminUid: string,
): Promise<void> {
  try {
    await setDoc(doc(db, 'photo_assistant_config', 'global'), {
      enabled: Boolean(config.enabled),
      maxImageSizeMb: Math.max(1, Math.min(10, Number(config.maxImageSizeMb) || 5)),
      dailyLimitGuest: Math.max(0, Math.min(200, Math.round(Number(config.dailyLimitGuest) || 0))),
      dailyLimitFreeUser: Math.max(0, Math.min(500, Math.round(Number(config.dailyLimitFreeUser) || 0))),
      dailyLimitPremiumUser: Math.max(0, Math.min(2000, Math.round(Number(config.dailyLimitPremiumUser) || 0))),
      accessMode: config.accessMode,
      requireVehicle: Boolean(config.requireVehicle),
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'photo_assistant_config/global');
    throw err;
  }
}

export async function adminFetchPhotoAnalysisCounts(): Promise<{ total: number }> {
  try {
    const snap = await getDocs(query(collection(db, 'photo_analyses'), limit(1000)));
    return { total: snap.size };
  } catch {
    return { total: 0 };
  }
}
