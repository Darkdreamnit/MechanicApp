import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  getMetadata,
  listAll,
  ref,
  type StorageReference,
} from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';
import { db, handleFirestoreError, OperationType, storage } from '../lib/firebase';
import {
  mapComment,
  mapGuide,
  mapHelpAnswer,
  mapHelpQuestion,
  mapProblem,
  mapReport,
  mapUserPrivate,
  mapUserPublic,
  mapVehicle,
} from './firestoreService';
import { isLegacyLocalUploadUrl } from './uploadService';
import type {
  AuditLogEntry,
  ContentReport,
  GuideComment,
  HelpAnswer,
  HelpQuestion,
  MediaCleanupItem,
  Problem,
  RepairGuide,
  UserPrivateInfo,
  UserPublicProfile,
  Vehicle,
} from '../types/repair';

// ---------------------------------------------------------------------------
// 1. Full Counter Sync
// ---------------------------------------------------------------------------
export type CounterEntityType = 'vehicle' | 'problem' | 'guide' | 'help_question' | 'user';

export interface CounterDriftItem {
  id: string;
  entityType: CounterEntityType;
  label: string;
  field: 'problemCount' | 'guideCount' | 'fixCount' | 'commentCount' | 'answerCount' | 'guidesCount';
  currentValue: number;
  actualValue: number;
}

export interface CounterAuditReport {
  scannedAt: string;
  drifts: CounterDriftItem[];
  totals: {
    vehicles: number;
    problems: number;
    guides: number;
    comments: number;
    helpQuestions: number;
    helpAnswers: number;
    users: number;
  };
  truncatedCollections: string[];
}

const SYNC_LIMIT_HIGH = 1000;
const SYNC_LIMIT_LOW = 500;

async function commitBatchedOps(
  ops: Array<(batch: ReturnType<typeof writeBatch>) => void>,
): Promise<void> {
  for (let i = 0; i < ops.length; i += 400) {
    const batch = writeBatch(db);
    for (const op of ops.slice(i, i + 400)) {
      op(batch);
    }
    await batch.commit();
  }
}

export async function adminScanCounterDrifts(): Promise<CounterAuditReport> {
  try {
    const [vSnap, pSnap, gSnap, cSnap, hqSnap, haSnap, uSnap] = await Promise.all([
      getDocs(query(collection(db, 'vehicles'), limit(SYNC_LIMIT_LOW))),
      getDocs(query(collection(db, 'problems'), limit(SYNC_LIMIT_HIGH))),
      getDocs(query(collection(db, 'guides'), limit(SYNC_LIMIT_HIGH))),
      getDocs(query(collection(db, 'guide_comments'), limit(SYNC_LIMIT_HIGH))),
      getDocs(query(collection(db, 'help_questions'), limit(SYNC_LIMIT_LOW))),
      getDocs(query(collection(db, 'help_answers'), limit(SYNC_LIMIT_HIGH))),
      getDocs(query(collection(db, 'users'), limit(SYNC_LIMIT_LOW))),
    ]);

    const truncatedCollections: string[] = [];
    if (vSnap.size >= SYNC_LIMIT_LOW) truncatedCollections.push('vehicles');
    if (pSnap.size >= SYNC_LIMIT_HIGH) truncatedCollections.push('problems');
    if (gSnap.size >= SYNC_LIMIT_HIGH) truncatedCollections.push('guides');
    if (cSnap.size >= SYNC_LIMIT_HIGH) truncatedCollections.push('guide_comments');
    if (hqSnap.size >= SYNC_LIMIT_LOW) truncatedCollections.push('help_questions');
    if (haSnap.size >= SYNC_LIMIT_HIGH) truncatedCollections.push('help_answers');
    if (uSnap.size >= SYNC_LIMIT_LOW) truncatedCollections.push('users');

    const vehicles = vSnap.docs.map((d) => mapVehicle(d.id, d.data() as Record<string, unknown>));
    const problems = pSnap.docs.map((d) => mapProblem(d.id, d.data() as Record<string, unknown>));
    const guides = gSnap.docs.map((d) => mapGuide(d.id, d.data() as Record<string, unknown>));
    const comments = cSnap.docs.map((d) => mapComment(d.id, d.data() as Record<string, unknown>));
    const helpQuestions = hqSnap.docs.map((d) =>
      mapHelpQuestion(d.id, d.data() as Record<string, unknown>),
    );
    const helpAnswers = haSnap.docs.map((d) =>
      mapHelpAnswer(d.id, d.data() as Record<string, unknown>),
    );
    const users = uSnap.docs.map((d) => mapUserPublic(d.id, d.data() as Record<string, unknown>));

    const problemsByVehicle = new Map<string, number>();
    for (const p of problems) {
      problemsByVehicle.set(p.vehicleId, (problemsByVehicle.get(p.vehicleId) || 0) + 1);
    }

    const guidesByVehicle = new Map<string, number>();
    const guidesByProblem = new Map<string, number>();
    const guidesByAuthor = new Map<string, number>();
    for (const g of guides) {
      guidesByVehicle.set(g.vehicleId, (guidesByVehicle.get(g.vehicleId) || 0) + 1);
      guidesByProblem.set(g.problemId, (guidesByProblem.get(g.problemId) || 0) + 1);
      guidesByAuthor.set(g.authorId, (guidesByAuthor.get(g.authorId) || 0) + 1);
    }

    const commentsByGuide = new Map<string, number>();
    for (const c of comments) {
      commentsByGuide.set(c.guideId, (commentsByGuide.get(c.guideId) || 0) + 1);
    }

    const answersByQuestion = new Map<string, number>();
    for (const a of helpAnswers) {
      answersByQuestion.set(a.questionId, (answersByQuestion.get(a.questionId) || 0) + 1);
    }

    const drifts: CounterDriftItem[] = [];

    for (const v of vehicles) {
      const label = `${v.year} ${v.make} ${v.model}${v.engine ? ` · ${v.engine}` : ''}`;
      const actualProblems = problemsByVehicle.get(v.id) || 0;
      if (v.problemCount !== actualProblems) {
        drifts.push({
          id: v.id,
          entityType: 'vehicle',
          label,
          field: 'problemCount',
          currentValue: v.problemCount,
          actualValue: actualProblems,
        });
      }
      const actualGuides = guidesByVehicle.get(v.id) || 0;
      if (v.guideCount !== actualGuides) {
        drifts.push({
          id: v.id,
          entityType: 'vehicle',
          label,
          field: 'guideCount',
          currentValue: v.guideCount,
          actualValue: actualGuides,
        });
      }
    }

    for (const p of problems) {
      const actualFixes = guidesByProblem.get(p.id) || 0;
      if (p.fixCount !== actualFixes) {
        drifts.push({
          id: p.id,
          entityType: 'problem',
          label: p.title,
          field: 'fixCount',
          currentValue: p.fixCount,
          actualValue: actualFixes,
        });
      }
    }

    for (const g of guides) {
      const actualComments = commentsByGuide.get(g.id) || 0;
      if (g.commentCount !== actualComments) {
        drifts.push({
          id: g.id,
          entityType: 'guide',
          label: g.title,
          field: 'commentCount',
          currentValue: g.commentCount,
          actualValue: actualComments,
        });
      }
    }

    for (const hq of helpQuestions) {
      const actualAnswers = answersByQuestion.get(hq.id) || 0;
      if (hq.answerCount !== actualAnswers) {
        drifts.push({
          id: hq.id,
          entityType: 'help_question',
          label: hq.title,
          field: 'answerCount',
          currentValue: hq.answerCount,
          actualValue: actualAnswers,
        });
      }
    }

    for (const u of users) {
      const actualGuides = guidesByAuthor.get(u.uid) || 0;
      if (u.guidesCount !== actualGuides) {
        drifts.push({
          id: u.uid,
          entityType: 'user',
          label: u.username,
          field: 'guidesCount',
          currentValue: u.guidesCount,
          actualValue: actualGuides,
        });
      }
    }

    return {
      scannedAt: new Date().toISOString(),
      drifts,
      totals: {
        vehicles: vehicles.length,
        problems: problems.length,
        guides: guides.length,
        comments: comments.length,
        helpQuestions: helpQuestions.length,
        helpAnswers: helpAnswers.length,
        users: users.length,
      },
      truncatedCollections,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admin_counter_sync');
  }
}

export async function adminApplyCounterFixes(drifts: CounterDriftItem[]): Promise<number> {
  if (drifts.length === 0) return 0;
  try {
    // Group multiple drifted fields on the same document into one update op
    const grouped = new Map<
      string,
      { collectionName: string; docId: string; payload: Record<string, unknown> }
    >();

    for (const item of drifts) {
      const collectionName =
        item.entityType === 'vehicle'
          ? 'vehicles'
          : item.entityType === 'problem'
            ? 'problems'
            : item.entityType === 'guide'
              ? 'guides'
              : item.entityType === 'help_question'
                ? 'help_questions'
                : 'users';
      const key = `${collectionName}/${item.id}`;
      const existing = grouped.get(key) || {
        collectionName,
        docId: item.id,
        payload: { updatedAt: serverTimestamp() },
      };
      existing.payload[item.field] = item.actualValue;
      grouped.set(key, existing);
    }

    const ops = Array.from(grouped.values()).map((entry) => (b: ReturnType<typeof writeBatch>) => {
      b.update(doc(db, entry.collectionName, entry.docId), entry.payload);
    });
    await commitBatchedOps(ops);
    return grouped.size;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'admin_counter_sync_apply');
  }
}

// ---------------------------------------------------------------------------
// 2. Orphan Storage File Scanner
// ---------------------------------------------------------------------------
export interface OrphanStorageFile {
  fullPath: string;
  folder: 'photos' | 'avatars' | 'videos';
  ownerUid: string;
  sizeBytes: number;
  updatedAt: string;
  downloadUrl: string;
  contentType: string;
}

export interface BrokenGuidePhotoRef {
  guideId: string;
  guideTitle: string;
  url: string;
  reason: string;
}

export interface OrphanScanResult {
  scannedAt: string;
  totalStorageFiles: number;
  totalBytes: number;
  referencedCount: number;
  orphans: OrphanStorageFile[];
  orphanBytes: number;
  brokenGuideRefs: BrokenGuidePhotoRef[];
  warnings: string[];
  scanMode: 'full_bucket_prefixes' | 'known_users_fallback';
}

function extractStoragePathFromUrl(url: string): string | null {
  const trimmed = String(url || '').trim();
  if (!trimmed) return null;
  const bucket = firebaseConfig.storageBucket;

  // Format: https://firebasestorage.googleapis.com/v0/b/<bucket>/o/<encodedPath>?...
  const fbPrefix = `https://firebasestorage.googleapis.com/v0/b/${bucket}/o/`;
  if (trimmed.startsWith(fbPrefix)) {
    const rest = trimmed.slice(fbPrefix.length);
    const encodedPath = rest.split('?')[0];
    try {
      return decodeURIComponent(encodedPath);
    } catch {
      return null;
    }
  }

  // Format: https://storage.googleapis.com/<bucket>/<path>
  const gcsPrefix = `https://storage.googleapis.com/${bucket}/`;
  if (trimmed.startsWith(gcsPrefix)) {
    return trimmed.slice(gcsPrefix.length).split('?')[0] || null;
  }

  // Format: gs://<bucket>/<path>
  const gsPrefix = `gs://${bucket}/`;
  if (trimmed.startsWith(gsPrefix)) {
    return trimmed.slice(gsPrefix.length) || null;
  }

  return null;
}

async function listFolderRecursively(
  folderRef: StorageReference,
  maxDepth = 3,
): Promise<StorageReference[]> {
  const collected: StorageReference[] = [];
  if (maxDepth < 0) return collected;
  const res = await listAll(folderRef);
  collected.push(...res.items);
  for (const prefixRef of res.prefixes) {
    const nested = await listFolderRecursively(prefixRef, maxDepth - 1);
    collected.push(...nested);
  }
  return collected;
}

export async function adminScanOrphanFiles(options: {
  guides: RepairGuide[];
  users: UserPublicProfile[];
  mediaCleanupQueue: MediaCleanupItem[];
}): Promise<OrphanScanResult> {
  const { guides, users, mediaCleanupQueue } = options;
  const warnings: string[] = [];

  // Collect all referenced Cloud Storage paths across guides, user avatars, and queued cleanup items
  const referencedPaths = new Set<string>();
  const brokenGuideRefs: BrokenGuidePhotoRef[] = [];

  for (const g of guides) {
    for (const p of g.photos) {
      const url = String(p.url || '').trim();
      if (!url) {
        brokenGuideRefs.push({
          guideId: g.id,
          guideTitle: g.title,
          url: '(empty)',
          reason: 'Empty photo URL',
        });
        continue;
      }
      if (isLegacyLocalUploadUrl(url)) {
        brokenGuideRefs.push({
          guideId: g.id,
          guideTitle: g.title,
          url,
          reason: 'Legacy local /uploads/ path',
        });
        continue;
      }
      const path = extractStoragePathFromUrl(url);
      if (path) referencedPaths.add(path);
    }
  }

  for (const u of users) {
    const path = extractStoragePathFromUrl(u.photoUrl);
    if (path) referencedPaths.add(path);
  }

  for (const q of mediaCleanupQueue) {
    const path = extractStoragePathFromUrl(q.mediaUrl);
    if (path) referencedPaths.add(path);
  }

  const folders: Array<'photos' | 'avatars' | 'videos'> = ['photos', 'avatars', 'videos'];
  const allRefs: Array<{ ref: StorageReference; folder: 'photos' | 'avatars' | 'videos' }> = [];
  const seenPaths = new Set<string>();
  let scanMode: OrphanScanResult['scanMode'] = 'full_bucket_prefixes';

  for (const folder of folders) {
    try {
      const items = await listFolderRecursively(ref(storage, `uploads/${folder}`), 2);
      for (const item of items) {
        if (!seenPaths.has(item.fullPath)) {
          seenPaths.add(item.fullPath);
          allRefs.push({ ref: item, folder });
        }
      }
    } catch {
      scanMode = 'known_users_fallback';
      // Fallback: list per known user UID (works when individual folder reads are allowed)
      const uids = users.map((u) => u.uid);
      await Promise.all(
        uids.map(async (uid) => {
          try {
            const res = await listAll(ref(storage, `uploads/${folder}/${uid}`));
            for (const item of res.items) {
              if (!seenPaths.has(item.fullPath)) {
                seenPaths.add(item.fullPath);
                allRefs.push({ ref: item, folder });
              }
            }
          } catch {
            // Folder may not exist or access denied for this UID
          }
        }),
      );
    }
  }

  if (scanMode === 'known_users_fallback') {
    warnings.push(
      'Parent-folder listing was blocked by Storage rules, so the scanner checked known user folders instead. Publish the updated storage.rules to also catch files from deleted accounts.',
    );
  }

  let totalBytes = 0;
  let orphanBytes = 0;
  let referencedCount = 0;
  const orphans: OrphanStorageFile[] = [];

  const CHUNK_SIZE = 10;
  for (let i = 0; i < allRefs.length; i += CHUNK_SIZE) {
    const slice = allRefs.slice(i, i + CHUNK_SIZE);
    await Promise.all(
      slice.map(async ({ ref: itemRef, folder }) => {
        let sizeBytes = 0;
        let updatedAt = '';
        let contentType = '';
        try {
          const meta = await getMetadata(itemRef);
          sizeBytes = Number(meta.size || 0);
          updatedAt = String(meta.updated || meta.timeCreated || '');
          contentType = String(meta.contentType || '');
        } catch {
          // Proceed with size 0 if metadata fails
        }
        totalBytes += sizeBytes;

        if (referencedPaths.has(itemRef.fullPath)) {
          referencedCount += 1;
          return;
        }

        let downloadUrl = '';
        try {
          downloadUrl = await getDownloadURL(itemRef);
        } catch {
          downloadUrl = '';
        }
        const segments = itemRef.fullPath.split('/');
        const ownerUid = segments.length >= 3 ? segments[2] : '';

        orphanBytes += sizeBytes;
        orphans.push({
          fullPath: itemRef.fullPath,
          folder,
          ownerUid,
          sizeBytes,
          updatedAt,
          downloadUrl,
          contentType,
        });
      }),
    );
  }

  orphans.sort((a, b) => b.sizeBytes - a.sizeBytes);

  return {
    scannedAt: new Date().toISOString(),
    totalStorageFiles: allRefs.length,
    totalBytes,
    referencedCount,
    orphans,
    orphanBytes,
    brokenGuideRefs,
    warnings,
    scanMode,
  };
}

export async function adminDeleteOrphanStorageFile(fullPath: string): Promise<void> {
  if (!fullPath.startsWith('uploads/')) {
    throw new Error('Only files inside uploads/ may be deleted here.');
  }
  await deleteObject(ref(storage, fullPath));
}

// ---------------------------------------------------------------------------
// 3. One-Click Backups & Exports (JSON / CSV with formula neutralization)
// ---------------------------------------------------------------------------
export type ExportCollectionKey =
  | 'vehicles'
  | 'problems'
  | 'guides'
  | 'users'
  | 'reports'
  | 'help_questions'
  | 'help_answers'
  | 'audit_logs';

export interface ExportDataset {
  vehicles?: Vehicle[];
  problems?: Problem[];
  guides?: RepairGuide[];
  users?: Array<UserPublicProfile & { privateEmail?: string; emailVerified?: boolean }>;
  reports?: ContentReport[];
  help_questions?: HelpQuestion[];
  help_answers?: HelpAnswer[];
  audit_logs?: AuditLogEntry[];
}

export async function adminFetchExportCollections(
  keys: ExportCollectionKey[],
  options: { includePrivateEmails: boolean },
): Promise<ExportDataset> {
  const dataset: ExportDataset = {};
  const tasks: Promise<void>[] = [];

  if (keys.includes('vehicles')) {
    tasks.push(
      getDocs(query(collection(db, 'vehicles'), limit(1000))).then((snap) => {
        dataset.vehicles = snap.docs.map((d) =>
          mapVehicle(d.id, d.data() as Record<string, unknown>),
        );
      }),
    );
  }

  if (keys.includes('problems')) {
    tasks.push(
      getDocs(query(collection(db, 'problems'), limit(1000))).then((snap) => {
        dataset.problems = snap.docs.map((d) =>
          mapProblem(d.id, d.data() as Record<string, unknown>),
        );
      }),
    );
  }

  if (keys.includes('guides')) {
    tasks.push(
      getDocs(query(collection(db, 'guides'), limit(1000))).then((snap) => {
        dataset.guides = snap.docs.map((d) =>
          mapGuide(d.id, d.data() as Record<string, unknown>),
        );
      }),
    );
  }

  if (keys.includes('users')) {
    tasks.push(
      (async () => {
        const uSnap = await getDocs(query(collection(db, 'users'), limit(1000)));
        const privMap = new Map<string, UserPrivateInfo>();
        if (options.includePrivateEmails) {
          const pSnap = await getDocs(query(collection(db, 'users_private'), limit(1000)));
          for (const d of pSnap.docs) {
            privMap.set(d.id, mapUserPrivate(d.id, d.data() as Record<string, unknown>));
          }
        }
        dataset.users = uSnap.docs.map((d) => {
          const pub = mapUserPublic(d.id, d.data() as Record<string, unknown>);
          const priv = privMap.get(pub.uid);
          if (priv) {
            return { ...pub, privateEmail: priv.email, emailVerified: priv.emailVerified };
          }
          return pub;
        });
      })(),
    );
  }

  if (keys.includes('reports')) {
    tasks.push(
      getDocs(query(collection(db, 'reports'), limit(1000))).then((snap) => {
        dataset.reports = snap.docs.map((d) =>
          mapReport(d.id, d.data() as Record<string, unknown>),
        );
      }),
    );
  }

  if (keys.includes('help_questions')) {
    tasks.push(
      getDocs(query(collection(db, 'help_questions'), limit(1000))).then((snap) => {
        dataset.help_questions = snap.docs.map((d) =>
          mapHelpQuestion(d.id, d.data() as Record<string, unknown>),
        );
      }),
    );
  }

  if (keys.includes('help_answers')) {
    tasks.push(
      getDocs(query(collection(db, 'help_answers'), limit(1000))).then((snap) => {
        dataset.help_answers = snap.docs.map((d) =>
          mapHelpAnswer(d.id, d.data() as Record<string, unknown>),
        );
      }),
    );
  }

  if (keys.includes('audit_logs')) {
    tasks.push(
      getDocs(query(collection(db, 'audit_logs'), limit(1000))).then((snap) => {
        dataset.audit_logs = snap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: String(data.id || d.id),
            actorId: String(data.actorId || ''),
            actorName: String(data.actorName || ''),
            actorRole: String(data.actorRole) === 'moderator' ? 'moderator' : 'admin',
            action: String(data.action || ''),
            targetType: String(data.targetType || ''),
            targetId: String(data.targetId || ''),
            targetLabel: String(data.targetLabel || ''),
            details: String(data.details || ''),
            createdAt:
              data.createdAt && typeof (data.createdAt as { toDate?: unknown }).toDate === 'function'
                ? (data.createdAt as { toDate: () => Date }).toDate().toISOString()
                : String(data.createdAt || ''),
          };
        });
      }),
    );
  }

  try {
    await Promise.all(tasks);
    return dataset;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admin_backup_export');
  }
}

function escapeCsvCell(value: unknown): string {
  let str = '';
  if (value === null || value === undefined) {
    str = '';
  } else if (typeof value === 'object') {
    str = JSON.stringify(value);
  } else {
    str = String(value);
  }
  // Neutralize Excel/Sheets formula injection characters
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function rowsToCsv(rows: Array<Record<string, unknown>>): string {
  if (rows.length === 0) return '';
  const headersSet = new Set<string>();
  for (const row of rows) {
    for (const key of Object.keys(row)) headersSet.add(key);
  }
  const headers = Array.from(headersSet);
  const lines: string[] = [headers.map((h) => escapeCsvCell(h)).join(',')];
  for (const row of rows) {
    lines.push(headers.map((h) => escapeCsvCell(row[h])).join(','));
  }
  return lines.join('\r\n');
}

export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function formatBytesCompact(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(2)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}
