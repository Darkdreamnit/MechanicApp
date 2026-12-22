import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { clampStr, makeSafeId, toIsoString } from './firestoreService';
import {
  type AdminTrashItem,
  type ApprovalItemType,
  type ApprovalQueueItem,
  type GuideComment,
  type HelpAnswer,
  type HelpQuestion,
  type ModerationTemplate,
  type ModerationTemplateCategory,
  type RepairGuide,
  type TrashItemType,
  VALIDATION_LIMITS,
} from '../types/repair';

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_JSON_SIZE = 195000;

function safeJsonStringify(value: unknown): string {
  const raw = JSON.stringify(value);
  if (raw.length <= MAX_JSON_SIZE) return raw;
  throw new Error('Item snapshot is too large to archive.');
}

function toTimestampIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

function mapTrashItem(id: string, data: Record<string, unknown>): AdminTrashItem {
  const rawType = String(data.itemType || 'guide');
  const itemType: TrashItemType =
    rawType === 'comment' || rawType === 'help_question' || rawType === 'help_answer'
      ? rawType
      : 'guide';
  return {
    id: String(data.id || id),
    itemType,
    itemId: String(data.itemId || ''),
    itemTitle: String(data.itemTitle || 'Deleted item'),
    parentId: String(data.parentId || ''),
    snapshotJson: String(data.snapshotJson || '{}'),
    deletedBy: String(data.deletedBy || ''),
    deletedByName: String(data.deletedByName || 'Staff'),
    reason: String(data.reason || ''),
    expiresAt: toTimestampIso(data.expiresAt),
    createdAt: toIsoString(data.createdAt),
  };
}

function mapApprovalItem(id: string, data: Record<string, unknown>): ApprovalQueueItem {
  const rawType = String(data.itemType || 'guide');
  const itemType: ApprovalItemType =
    rawType === 'comment' || rawType === 'help_question' ? rawType : 'guide';
  const rawStatus = String(data.status || 'pending');
  const status: 'pending' | 'approved' | 'rejected' =
    rawStatus === 'approved' || rawStatus === 'rejected' ? rawStatus : 'pending';
  return {
    id: String(data.id || id),
    itemType,
    title: String(data.title || ''),
    summary: String(data.summary || ''),
    vehicleId: String(data.vehicleId || ''),
    vehicleLabel: String(data.vehicleLabel || ''),
    authorId: String(data.authorId || ''),
    authorName: String(data.authorName || 'Member'),
    reason: String(data.reason || 'Flagged for review'),
    payloadJson: String(data.payloadJson || '{}'),
    status,
    reviewedBy: String(data.reviewedBy || ''),
    reviewedByName: String(data.reviewedByName || ''),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function mapTemplate(id: string, data: Record<string, unknown>): ModerationTemplate {
  const rawCat = String(data.category || 'general');
  const category: ModerationTemplateCategory =
    rawCat === 'warning' || rawCat === 'report_reject' || rawCat === 'unsafe_removal'
      ? rawCat
      : 'general';
  return {
    id: String(data.id || id),
    category,
    label: String(data.label || 'Template'),
    title: String(data.title || ''),
    body: String(data.body || ''),
    createdBy: String(data.createdBy || ''),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

// ---------------------------------------------------------------------------
// 30-Day Recoverable Trash Bin
// ---------------------------------------------------------------------------
export async function archiveToTrash(input: {
  itemType: TrashItemType;
  itemId: string;
  itemTitle: string;
  parentId?: string;
  snapshot: unknown;
  deletedBy: string;
  deletedByName: string;
  reason?: string;
}): Promise<AdminTrashItem | null> {
  if (!input.deletedBy || !VALIDATION_LIMITS.idPattern.test(input.itemId)) {
    return null;
  }
  const id = makeSafeId('trash');
  const expiresMs = Date.now() + THIRTY_DAYS_MS;
  const payload = {
    id,
    itemType: input.itemType,
    itemId: clampStr(input.itemId, VALIDATION_LIMITS.idMax),
    itemTitle: clampStr(input.itemTitle || 'Deleted item', 160),
    parentId: clampStr(input.parentId || '', VALIDATION_LIMITS.idMax),
    snapshotJson: safeJsonStringify(input.snapshot),
    deletedBy: input.deletedBy,
    deletedByName: clampStr(input.deletedByName || 'Staff', 50),
    reason: clampStr(input.reason || 'Deleted via Admin Console', 200),
    expiresAt: Timestamp.fromMillis(expiresMs),
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'admin_trash', id), payload);
    return {
      ...payload,
      expiresAt: new Date(expiresMs).toISOString(),
      createdAt: new Date().toISOString(),
    };
  } catch (err) {
    console.warn('Trash archive skipped:', err);
    return null;
  }
}

export async function fetchTrashItems(): Promise<AdminTrashItem[]> {
  try {
    const snap = await getDocs(query(collection(db, 'admin_trash'), limit(200)));
    return snap.docs
      .map((d) => mapTrashItem(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admin_trash');
  }
}

export async function restoreTrashItem(item: AdminTrashItem): Promise<void> {
  const path = `admin_trash/${item.id}`;
  try {
    const snap = JSON.parse(item.snapshotJson) as Record<string, unknown>;
    if (item.itemType === 'guide') {
      const g = snap as unknown as RepairGuide;
      const vehSnap = await getDoc(doc(db, 'vehicles', g.vehicleId));
      const probSnap = await getDoc(doc(db, 'problems', g.problemId));
      if (!vehSnap.exists() || !probSnap.exists()) {
        throw new Error(
          'Cannot restore guide because its parent vehicle or problem no longer exists.',
        );
      }
      const batch = writeBatch(db);
      batch.set(doc(db, 'guides', g.id), {
        id: g.id,
        vehicleId: g.vehicleId,
        problemId: g.problemId,
        vehicleLabel: clampStr(g.vehicleLabel || '', 120),
        problemTitle: clampStr(g.problemTitle || '', VALIDATION_LIMITS.problemTitleMax),
        category: g.category || 'Engine',
        authorId: g.authorId,
        authorName: clampStr(g.authorName || 'Member', 50),
        authorPhotoUrl: clampStr(g.authorPhotoUrl || '', VALIDATION_LIMITS.photoUrlMax),
        authorReputation: Math.max(0, Number(g.authorReputation || 0)),
        authorVerified: Boolean(g.authorVerified),
        title: clampStr(g.title || 'Restored Guide', VALIDATION_LIMITS.guideTitleMax),
        summary: clampStr(g.summary || '', VALIDATION_LIMITS.summaryMax),
        difficulty: g.difficulty || 'Beginner',
        estimatedTime: g.estimatedTime || '30-60 mins',
        tools: Array.isArray(g.tools) ? g.tools.slice(0, VALIDATION_LIMITS.toolsMax) : [],
        parts: Array.isArray(g.parts) ? g.parts.slice(0, VALIDATION_LIMITS.partsMax) : [],
        steps: Array.isArray(g.steps) ? g.steps.slice(0, VALIDATION_LIMITS.stepsMax) : [],
        photos: Array.isArray(g.photos) ? g.photos.slice(0, VALIDATION_LIMITS.photosMax) : [],
        ratingSum: Math.max(0, Number(g.ratingSum || 0)),
        ratingCount: Math.max(0, Number(g.ratingCount || 0)),
        averageRating: Math.max(0, Number(g.averageRating || 0)),
        helpfulCount: Math.max(0, Number(g.helpfulCount || 0)),
        commentCount: Math.max(0, Number(g.commentCount || 0)),
        isVerifiedGuide: Boolean(g.isVerifiedGuide),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'vehicles', g.vehicleId), {
        guideCount: Number((vehSnap.data() as Record<string, unknown>).guideCount || 0) + 1,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'problems', g.problemId), {
        fixCount: Number((probSnap.data() as Record<string, unknown>).fixCount || 0) + 1,
        updatedAt: serverTimestamp(),
      });
      batch.delete(doc(db, 'admin_trash', item.id));
      await batch.commit();
      return;
    }

    if (item.itemType === 'comment') {
      const c = snap as unknown as GuideComment;
      const gSnap = await getDoc(doc(db, 'guides', c.guideId));
      if (!gSnap.exists()) {
        throw new Error('Cannot restore comment because its parent guide no longer exists.');
      }
      const batch = writeBatch(db);
      const commentPayload: Record<string, unknown> = {
        id: c.id,
        guideId: c.guideId,
        authorId: c.authorId,
        authorName: clampStr(c.authorName || 'Member', 50),
        authorVerified: Boolean(c.authorVerified),
        body: clampStr(c.body || 'Restored comment', VALIDATION_LIMITS.commentMax),
        isQuestion: Boolean(c.isQuestion),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (c.parentCommentId) commentPayload.parentCommentId = c.parentCommentId;
      if (c.replyToAuthorId) commentPayload.replyToAuthorId = c.replyToAuthorId;
      if (c.replyToAuthorName) commentPayload.replyToAuthorName = c.replyToAuthorName;
      batch.set(doc(db, 'guide_comments', c.id), commentPayload);
      batch.update(doc(db, 'guides', c.guideId), {
        commentCount: Number((gSnap.data() as Record<string, unknown>).commentCount || 0) + 1,
        updatedAt: serverTimestamp(),
      });
      batch.delete(doc(db, 'admin_trash', item.id));
      await batch.commit();
      return;
    }

    if (item.itemType === 'help_question') {
      const q = snap as unknown as HelpQuestion;
      const batch = writeBatch(db);
      batch.set(doc(db, 'help_questions', q.id), {
        id: q.id,
        vehicleId: q.vehicleId || 'custom',
        vehicleLabel: clampStr(q.vehicleLabel || 'General', 120),
        category: q.category || 'Engine',
        dtcCode: clampStr(q.dtcCode || '', 12),
        symptomTag: q.symptomTag || '',
        title: clampStr(q.title || 'Restored question', VALIDATION_LIMITS.questionTitleMax),
        details: clampStr(q.details || '', VALIDATION_LIMITS.questionDetailsMax),
        authorId: q.authorId,
        authorName: clampStr(q.authorName || 'Member', 50),
        authorVerified: Boolean(q.authorVerified),
        status: q.status === 'solved' ? 'solved' : 'open',
        answerCount: Math.max(0, Number(q.answerCount || 0)),
        acceptedAnswerId: q.acceptedAnswerId || '',
        acceptedSolverId: q.acceptedSolverId || '',
        acceptedSolverName: q.acceptedSolverName || '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.delete(doc(db, 'admin_trash', item.id));
      await batch.commit();
      return;
    }

    if (item.itemType === 'help_answer') {
      const a = snap as unknown as HelpAnswer;
      const qSnap = await getDoc(doc(db, 'help_questions', a.questionId));
      if (!qSnap.exists()) {
        throw new Error('Cannot restore answer because its parent thread no longer exists.');
      }
      const batch = writeBatch(db);
      batch.set(doc(db, 'help_answers', a.id), {
        id: a.id,
        questionId: a.questionId,
        authorId: a.authorId,
        authorName: clampStr(a.authorName || 'Member', 50),
        authorVerified: Boolean(a.authorVerified),
        authorCertification: clampStr(a.authorCertification || '', VALIDATION_LIMITS.certificationMax),
        body: clampStr(a.body || 'Restored answer', VALIDATION_LIMITS.answerMax),
        isAccepted: Boolean(a.isAccepted),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'help_questions', a.questionId), {
        answerCount: Number((qSnap.data() as Record<string, unknown>).answerCount || 0) + 1,
        updatedAt: serverTimestamp(),
      });
      batch.delete(doc(db, 'admin_trash', item.id));
      await batch.commit();
      return;
    }
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('Cannot restore ')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function purgeTrashItem(trashId: string): Promise<void> {
  const path = `admin_trash/${trashId}`;
  try {
    await deleteDoc(doc(db, 'admin_trash', trashId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function purgeExpiredTrash(items: AdminTrashItem[]): Promise<number> {
  const now = Date.now();
  const expired = items.filter((i) => Date.parse(i.expiresAt) <= now);
  if (expired.length === 0) return 0;
  try {
    for (let i = 0; i < expired.length; i += 400) {
      const batch = writeBatch(db);
      for (const item of expired.slice(i, i + 400)) {
        batch.delete(doc(db, 'admin_trash', item.id));
      }
      await batch.commit();
    }
    return expired.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'admin_trash_purge_expired');
  }
}

// ---------------------------------------------------------------------------
// Pre-Publish Approval Queue
// ---------------------------------------------------------------------------
export async function submitToApprovalQueue(input: {
  itemType: ApprovalItemType;
  title: string;
  summary: string;
  vehicleId: string;
  vehicleLabel: string;
  authorId: string;
  authorName: string;
  reason: string;
  payload: unknown;
}): Promise<ApprovalQueueItem> {
  const id = makeSafeId('apq');
  const payload = {
    id,
    itemType: input.itemType,
    title: clampStr(input.title, 160),
    summary: clampStr(input.summary, 500),
    vehicleId: clampStr(input.vehicleId || '', VALIDATION_LIMITS.idMax),
    vehicleLabel: clampStr(input.vehicleLabel || '', 140),
    authorId: input.authorId,
    authorName: clampStr(input.authorName || 'Member', 50),
    reason: clampStr(input.reason || 'Flagged for pre-publish review', 200),
    payloadJson: safeJsonStringify(input.payload),
    status: 'pending' as const,
    reviewedBy: '',
    reviewedByName: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'approval_queue', id), payload);
    const nowIso = new Date().toISOString();
    return {
      ...payload,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `approval_queue/${id}`);
  }
}

export async function fetchApprovalQueue(): Promise<ApprovalQueueItem[]> {
  try {
    const snap = await getDocs(query(collection(db, 'approval_queue'), limit(200)));
    return snap.docs
      .map((d) => mapApprovalItem(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'approval_queue');
  }
}

export async function reviewApprovalItem(
  item: ApprovalQueueItem,
  status: 'approved' | 'rejected',
  reviewerUid: string,
  reviewerName: string,
): Promise<void> {
  const path = `approval_queue/${item.id}`;
  try {
    if (status === 'approved') {
      const payload = JSON.parse(item.payloadJson) as Record<string, unknown>;
      if (item.itemType === 'help_question') {
        const qId = makeSafeId('hq');
        await setDoc(doc(db, 'help_questions', qId), {
          id: qId,
          vehicleId: String(payload.vehicleId || item.vehicleId || 'custom'),
          vehicleLabel: clampStr(String(payload.vehicleLabel || item.vehicleLabel || 'General'), 120),
          category: payload.category || 'Engine',
          dtcCode: clampStr(String(payload.dtcCode || ''), 12),
          symptomTag: String(payload.symptomTag || ''),
          title: clampStr(String(payload.title || item.title), VALIDATION_LIMITS.questionTitleMax),
          details: clampStr(String(payload.details || item.summary), VALIDATION_LIMITS.questionDetailsMax),
          authorId: item.authorId,
          authorName: clampStr(item.authorName || 'Member', 50),
          authorVerified: Boolean(payload.authorVerified),
          status: 'open',
          answerCount: 0,
          acceptedAnswerId: '',
          acceptedSolverId: '',
          acceptedSolverName: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else if (item.itemType === 'guide') {
        const gId = makeSafeId('guide');
        const vehicleId = String(payload.vehicleId || item.vehicleId);
        const problemId = String(payload.problemId || '');
        const [vehSnap, probSnap] = await Promise.all([
          getDoc(doc(db, 'vehicles', vehicleId)),
          getDoc(doc(db, 'problems', problemId)),
        ]);
        if (!vehSnap.exists() || !probSnap.exists()) {
          throw new Error('Parent vehicle or problem no longer exists for this guide.');
        }
        const batch = writeBatch(db);
        batch.set(doc(db, 'guides', gId), {
          id: gId,
          vehicleId,
          problemId,
          vehicleLabel: clampStr(String(payload.vehicleLabel || item.vehicleLabel), 120),
          problemTitle: clampStr(String(payload.problemTitle || ''), VALIDATION_LIMITS.problemTitleMax),
          category: payload.category || 'Engine',
          authorId: item.authorId,
          authorName: clampStr(item.authorName || 'Member', 50),
          authorPhotoUrl: clampStr(String(payload.authorPhotoUrl || ''), VALIDATION_LIMITS.photoUrlMax),
          authorReputation: Math.max(0, Number(payload.authorReputation || 0)),
          authorVerified: Boolean(payload.authorVerified),
          title: clampStr(String(payload.title || item.title), VALIDATION_LIMITS.guideTitleMax),
          summary: clampStr(String(payload.summary || item.summary), VALIDATION_LIMITS.summaryMax),
          difficulty: payload.difficulty || 'Beginner',
          estimatedTime: payload.estimatedTime || '30-60 mins',
          tools: Array.isArray(payload.tools) ? payload.tools.slice(0, VALIDATION_LIMITS.toolsMax) : [],
          parts: Array.isArray(payload.parts) ? payload.parts.slice(0, VALIDATION_LIMITS.partsMax) : [],
          steps: Array.isArray(payload.steps) ? payload.steps.slice(0, VALIDATION_LIMITS.stepsMax) : [],
          photos: Array.isArray(payload.photos) ? payload.photos.slice(0, VALIDATION_LIMITS.photosMax) : [],
          ratingSum: 0,
          ratingCount: 0,
          averageRating: 0,
          helpfulCount: 0,
          commentCount: 0,
          isVerifiedGuide: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.update(doc(db, 'vehicles', vehicleId), {
          guideCount: Number((vehSnap.data() as Record<string, unknown>).guideCount || 0) + 1,
          updatedAt: serverTimestamp(),
        });
        batch.update(doc(db, 'problems', problemId), {
          fixCount: Number((probSnap.data() as Record<string, unknown>).fixCount || 0) + 1,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
      } else if (item.itemType === 'comment') {
        const cId = makeSafeId('cmt');
        const guideId = String(payload.guideId || '');
        const gSnap = await getDoc(doc(db, 'guides', guideId));
        if (!gSnap.exists()) {
          throw new Error('Parent guide no longer exists for this comment.');
        }
        const batch = writeBatch(db);
        batch.set(doc(db, 'guide_comments', cId), {
          id: cId,
          guideId,
          authorId: item.authorId,
          authorName: clampStr(item.authorName || 'Member', 50),
          authorVerified: Boolean(payload.authorVerified),
          body: clampStr(String(payload.body || item.summary), VALIDATION_LIMITS.commentMax),
          isQuestion: Boolean(payload.isQuestion),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.update(doc(db, 'guides', guideId), {
          commentCount: Number((gSnap.data() as Record<string, unknown>).commentCount || 0) + 1,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
      }
    }

    await updateDoc(doc(db, 'approval_queue', item.id), {
      status,
      reviewedBy: reviewerUid,
      reviewedByName: clampStr(reviewerName || 'Staff', 50),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('no longer exists')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteApprovalItem(queueId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'approval_queue', queueId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `approval_queue/${queueId}`);
  }
}

// ---------------------------------------------------------------------------
// Canned Warning & Removal Templates
// ---------------------------------------------------------------------------
export async function fetchModerationTemplates(): Promise<ModerationTemplate[]> {
  try {
    const snap = await getDocs(query(collection(db, 'moderation_templates'), limit(100)));
    return snap.docs
      .map((d) => mapTemplate(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => a.label.localeCompare(b.label));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'moderation_templates');
  }
}

export async function saveModerationTemplate(input: {
  id?: string;
  category: ModerationTemplateCategory;
  label: string;
  title: string;
  body: string;
  actorUid: string;
}): Promise<ModerationTemplate> {
  const cleanLabel = clampStr(input.label, VALIDATION_LIMITS.templateLabelMax);
  const cleanTitle = clampStr(input.title, VALIDATION_LIMITS.templateTitleMax);
  const cleanBody = clampStr(input.body, VALIDATION_LIMITS.templateBodyMax);
  if (cleanLabel.length < 2) throw new Error('Template label must be at least 2 characters.');
  if (cleanTitle.length < 2) throw new Error('Template title must be at least 2 characters.');
  if (cleanBody.length < 3) throw new Error('Template body must be at least 3 characters.');

  const isUpdate = Boolean(input.id && VALIDATION_LIMITS.idPattern.test(input.id));
  const id = isUpdate && input.id ? input.id : makeSafeId('tpl');
  const path = `moderation_templates/${id}`;

  try {
    if (isUpdate) {
      await updateDoc(doc(db, 'moderation_templates', id), {
        category: input.category,
        label: cleanLabel,
        title: cleanTitle,
        body: cleanBody,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'moderation_templates', id), {
        id,
        category: input.category,
        label: cleanLabel,
        title: cleanTitle,
        body: cleanBody,
        createdBy: input.actorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    const nowIso = new Date().toISOString();
    return {
      id,
      category: input.category,
      label: cleanLabel,
      title: cleanTitle,
      body: cleanBody,
      createdBy: input.actorUid,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteModerationTemplate(templateId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'moderation_templates', templateId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `moderation_templates/${templateId}`);
  }
}
