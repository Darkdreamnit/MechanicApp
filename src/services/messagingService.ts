import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  type DmContextType,
  type DmMessage,
  type DmThread,
  type DmThreadStatus,
  type ReportReason,
  type UserBlock,
  type UserPublicProfile,
  VALIDATION_LIMITS,
} from '../types/repair';
import { submitContentReport } from './firestoreService';

const NEW_ACCOUNT_DAYS = 7;
const NEW_ACCOUNT_DAILY_THREAD_CAP = 5;

function toIso(value: unknown): string {
  if (!value) return new Date().toISOString();
  if (typeof value === 'string') return value;
  if (
    typeof value === 'object' &&
    value !== null &&
    'toDate' in value &&
    typeof (value as { toDate: () => Date }).toDate === 'function'
  ) {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

function clamp(text: string, maxLen: number): string {
  return text.trim().slice(0, maxLen);
}

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function makeDmThreadId(uidA: string, uidB: string): string {
  const [first, second] = [uidA.trim(), uidB.trim()].sort();
  return `${first}_${second}`;
}

export function sortParticipantIds(uidA: string, uidB: string): [string, string] {
  const [first, second] = [uidA.trim(), uidB.trim()].sort();
  return [first, second];
}

export function getOtherParticipantId(thread: DmThread, myUid: string): string {
  return thread.participantIds.find((id) => id !== myUid) || thread.recipientId;
}

export function canUserSendDmTo(
  sender: UserPublicProfile | null,
  recipient: UserPublicProfile,
  isStaff: boolean,
): { allowed: boolean; reason?: string } {
  if (!sender) {
    return { allowed: false, reason: 'Please sign in to send direct messages.' };
  }
  if (sender.uid === recipient.uid) {
    return { allowed: false, reason: 'You cannot message yourself.' };
  }
  if (sender.isSuspended) {
    return { allowed: false, reason: 'Your account is currently suspended from sending messages.' };
  }
  if (sender.isMuted) {
    return { allowed: false, reason: 'Your account is temporarily muted from sending messages.' };
  }
  if (isStaff) return { allowed: true };

  const privacy = recipient.dmPrivacy || 'everyone';
  if (privacy === 'off') {
    return {
      allowed: false,
      reason: `${recipient.username} has turned off new direct messages. Try replying publicly in Q&A instead.`,
    };
  }
  if (privacy === 'verified_only' && !sender.isVerifiedMechanic) {
    return {
      allowed: false,
      reason: `${recipient.username} only accepts new direct messages from Verified Mechanics and staff.`,
    };
  }
  return { allowed: true };
}

function mapDmThread(id: string, data: Record<string, unknown>): DmThread {
  const rawNames =
    data.participantNames && typeof data.participantNames === 'object'
      ? (data.participantNames as Record<string, unknown>)
      : {};
  const rawPhotos =
    data.participantPhotos && typeof data.participantPhotos === 'object'
      ? (data.participantPhotos as Record<string, unknown>)
      : {};
  const participantNames: Record<string, string> = {};
  const participantPhotos: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawNames)) {
    participantNames[k] = String(v || 'Member');
  }
  for (const [k, v] of Object.entries(rawPhotos)) {
    participantPhotos[k] = String(v || '');
  }

  const statusRaw = data.status;
  const status: DmThreadStatus =
    statusRaw === 'accepted' || statusRaw === 'declined' ? statusRaw : 'pending';
  const contextRaw = data.contextType;
  const contextType: DmContextType =
    contextRaw === 'guide' || contextRaw === 'help_question' ? contextRaw : 'profile';

  return {
    id: String(data.id || id),
    participantIds: Array.isArray(data.participantIds)
      ? data.participantIds.map((p) => String(p))
      : [],
    initiatorId: String(data.initiatorId || ''),
    recipientId: String(data.recipientId || ''),
    participantNames,
    participantPhotos,
    status,
    contextType,
    contextId: String(data.contextId || ''),
    contextLabel: String(data.contextLabel || ''),
    lastMessageText: String(data.lastMessageText || ''),
    lastMessageSenderId: String(data.lastMessageSenderId || ''),
    lastMessageAt: toIso(data.lastMessageAt),
    unreadBy: Array.isArray(data.unreadBy) ? data.unreadBy.map((u) => String(u)) : [],
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

function mapDmMessage(id: string, data: Record<string, unknown>): DmMessage {
  return {
    id: String(data.id || id),
    threadId: String(data.threadId || ''),
    senderId: String(data.senderId || ''),
    senderName: String(data.senderName || 'Member'),
    body: String(data.body || ''),
    createdAt: toIso(data.createdAt),
  };
}

function mapUserBlock(id: string, data: Record<string, unknown>): UserBlock {
  return {
    id: String(data.id || id),
    blockerId: String(data.blockerId || ''),
    blockedId: String(data.blockedId || ''),
    blockedName: String(data.blockedName || 'Member'),
    createdAt: toIso(data.createdAt),
  };
}

function getDailyThreadRateKey(uid: string): string {
  const day = new Date().toISOString().slice(0, 10);
  return `wig_dm_threads_${uid}_${day}`;
}

function assertNewAccountDmRateLimit(sender: UserPublicProfile, isStaff: boolean): void {
  if (isStaff || sender.isVerifiedMechanic) return;
  const joinedMs = new Date(sender.joinedAt).getTime();
  if (!Number.isFinite(joinedMs)) return;
  const ageDays = (Date.now() - joinedMs) / (1000 * 60 * 60 * 24);
  if (ageDays > NEW_ACCOUNT_DAYS) return;
  try {
    const raw = window.localStorage.getItem(getDailyThreadRateKey(sender.uid));
    const used = raw ? Number(raw) : 0;
    if (used >= NEW_ACCOUNT_DAILY_THREAD_CAP) {
      throw new Error(
        `New accounts can start up to ${NEW_ACCOUNT_DAILY_THREAD_CAP} new message requests per day. Try again tomorrow or ask publicly in Q&A.`,
      );
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('new message requests per day')) {
      throw err;
    }
  }
}

function recordNewThreadStarted(senderUid: string): void {
  try {
    const key = getDailyThreadRateKey(senderUid);
    const used = Number(window.localStorage.getItem(key) || '0') || 0;
    window.localStorage.setItem(key, String(used + 1));
  } catch {
    // Ignore storage quota issues
  }
}

async function sendDmNotification(params: {
  recipientId: string;
  sender: UserPublicProfile;
  threadId: string;
  body: string;
  isRequest: boolean;
  contextLabel?: string;
}): Promise<void> {
  if (!params.recipientId || params.recipientId === params.sender.uid) return;
  try {
    const notifId = makeId('ntf');
    const cleanActor = clamp(params.sender.username, 50) || 'Member';
    const preview = clamp(params.body, 220) || 'Sent a message';
    await setDoc(doc(db, 'notifications', notifId), {
      id: notifId,
      recipientId: params.recipientId,
      actorId: params.sender.uid,
      actorName: cleanActor,
      type: 'dm_message',
      title: params.isRequest
        ? `${cleanActor} sent you a message request`
        : `New message from ${cleanActor}`,
      body: preview,
      targetType: 'dm_thread',
      targetId: params.threadId,
      vehicleLabel: clamp(params.contextLabel || '', 120),
      isRead: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Best-effort notification; message itself is already stored
  }
}

export function subscribeToMyDmThreads(
  uid: string,
  onUpdate: (threads: DmThread[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'dm_threads'),
    where('participantIds', 'array-contains', uid),
    limit(50),
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapDmThread(d.id, d.data() as Record<string, unknown>))
        .sort(
          (a, b) =>
            new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime(),
        );
      onUpdate(list);
    },
    (err) => {
      if (onError) onError(err);
    },
  );
}

export function subscribeToThreadMessages(
  threadId: string,
  onUpdate: (messages: DmMessage[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'dm_threads', threadId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(60),
  );
  return onSnapshot(
    q,
    (snap) => {
      onUpdate(
        snap.docs.map((d) => mapDmMessage(d.id, d.data() as Record<string, unknown>)),
      );
    },
    (err) => {
      if (onError) onError(err);
    },
  );
}

export async function fetchMyBlocks(uid: string): Promise<UserBlock[]> {
  try {
    const q = query(
      collection(db, 'user_blocks'),
      where('blockerId', '==', uid),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapUserBlock(d.id, d.data() as Record<string, unknown>))
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'user_blocks');
  }
}

export async function blockUser(
  blockerUid: string,
  blockedUid: string,
  blockedName: string,
): Promise<UserBlock> {
  const blockId = `${blockerUid}_${blockedUid}`;
  const path = `user_blocks/${blockId}`;
  const cleanName = clamp(blockedName, 50) || 'Member';
  try {
    await setDoc(doc(db, 'user_blocks', blockId), {
      id: blockId,
      blockerId: blockerUid,
      blockedId: blockedUid,
      blockedName: cleanName,
      createdAt: serverTimestamp(),
    });
    return {
      id: blockId,
      blockerId: blockerUid,
      blockedId: blockedUid,
      blockedName: cleanName,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function unblockUser(blockerUid: string, blockedUid: string): Promise<void> {
  const blockId = `${blockerUid}_${blockedUid}`;
  const path = `user_blocks/${blockId}`;
  try {
    await deleteDoc(doc(db, 'user_blocks', blockId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function startOrSendDmThread(params: {
  sender: UserPublicProfile;
  recipient: UserPublicProfile;
  body: string;
  contextType: DmContextType;
  contextId?: string;
  contextLabel?: string;
  isStaff: boolean;
}): Promise<DmThread> {
  const cleanBody = clamp(params.body, VALIDATION_LIMITS.dmBodyMax);
  if (!cleanBody) {
    throw new Error('Please write a short message first.');
  }

  const permission = canUserSendDmTo(params.sender, params.recipient, params.isStaff);
  if (!permission.allowed) {
    throw new Error(permission.reason || 'Messaging is unavailable for this member.');
  }

  const [p0, p1] = sortParticipantIds(params.sender.uid, params.recipient.uid);
  const threadId = `${p0}_${p1}`;
  const threadRef = doc(db, 'dm_threads', threadId);
  const path = `dm_threads/${threadId}`;

  try {
    const existingSnap = await getDoc(threadRef);
    const preview = clamp(cleanBody, VALIDATION_LIMITS.dmPreviewMax);
    const msgId = makeId('msg');
    const msgRef = doc(db, 'dm_threads', threadId, 'messages', msgId);
    const cleanSenderName = clamp(params.sender.username, 50) || 'Member';
    const cleanRecipientName = clamp(params.recipient.username, 50) || 'Member';
    const cleanSenderPhoto = clamp(params.sender.photoUrl, VALIDATION_LIMITS.photoUrlMax);
    const cleanRecipientPhoto = clamp(params.recipient.photoUrl, VALIDATION_LIMITS.photoUrlMax);

    if (existingSnap.exists()) {
      const existing = mapDmThread(
        existingSnap.id,
        existingSnap.data() as Record<string, unknown>,
      );
      if (existing.status === 'declined') {
        throw new Error('This message request was declined by the recipient.');
      }
      if (existing.status === 'pending') {
        throw new Error(
          existing.initiatorId === params.sender.uid
            ? 'Your message request is still pending. You can send more messages once they accept.'
            : 'Please accept the message request in your Messages inbox before replying.',
        );
      }

      const batch = writeBatch(db);
      batch.set(msgRef, {
        id: msgId,
        threadId,
        senderId: params.sender.uid,
        senderName: cleanSenderName,
        body: cleanBody,
        createdAt: serverTimestamp(),
      });
      batch.update(threadRef, {
        lastMessageText: preview,
        lastMessageSenderId: params.sender.uid,
        lastMessageAt: serverTimestamp(),
        unreadBy: [params.recipient.uid],
        updatedAt: serverTimestamp(),
      });
      await batch.commit();

      void sendDmNotification({
        recipientId: params.recipient.uid,
        sender: params.sender,
        threadId,
        body: preview,
        isRequest: false,
        contextLabel: existing.contextLabel,
      });

      return {
        ...existing,
        lastMessageText: preview,
        lastMessageSenderId: params.sender.uid,
        lastMessageAt: new Date().toISOString(),
        unreadBy: [params.recipient.uid],
        updatedAt: new Date().toISOString(),
      };
    }

    // Enforce new-account daily new-thread cap before creating a new request
    assertNewAccountDmRateLimit(params.sender, params.isStaff);

    const cleanContextId = clamp(params.contextId || '', VALIDATION_LIMITS.idMax);
    const cleanContextLabel = clamp(
      params.contextLabel || '',
      VALIDATION_LIMITS.dmContextLabelMax,
    );
    const participantNames: Record<string, string> = {
      [params.sender.uid]: cleanSenderName,
      [params.recipient.uid]: cleanRecipientName,
    };
    const participantPhotos: Record<string, string> = {
      [params.sender.uid]: cleanSenderPhoto,
      [params.recipient.uid]: cleanRecipientPhoto,
    };

    const batch = writeBatch(db);
    batch.set(threadRef, {
      id: threadId,
      participantIds: [p0, p1],
      initiatorId: params.sender.uid,
      recipientId: params.recipient.uid,
      participantNames,
      participantPhotos,
      status: 'pending',
      contextType: params.contextType,
      contextId: cleanContextId,
      contextLabel: cleanContextLabel,
      lastMessageText: preview,
      lastMessageSenderId: params.sender.uid,
      lastMessageAt: serverTimestamp(),
      unreadBy: [params.recipient.uid],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(msgRef, {
      id: msgId,
      threadId,
      senderId: params.sender.uid,
      senderName: cleanSenderName,
      body: cleanBody,
      createdAt: serverTimestamp(),
    });
    await batch.commit();

    recordNewThreadStarted(params.sender.uid);

    void sendDmNotification({
      recipientId: params.recipient.uid,
      sender: params.sender,
      threadId,
      body: preview,
      isRequest: true,
      contextLabel: cleanContextLabel,
    });

    const nowIso = new Date().toISOString();
    return {
      id: threadId,
      participantIds: [p0, p1],
      initiatorId: params.sender.uid,
      recipientId: params.recipient.uid,
      participantNames,
      participantPhotos,
      status: 'pending',
      contextType: params.contextType,
      contextId: cleanContextId,
      contextLabel: cleanContextLabel,
      lastMessageText: preview,
      lastMessageSenderId: params.sender.uid,
      lastMessageAt: nowIso,
      unreadBy: [params.recipient.uid],
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('declined') ||
        error.message.includes('still pending') ||
        error.message.includes('Please accept') ||
        error.message.includes('new message requests per day'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function sendDmReply(
  thread: DmThread,
  sender: UserPublicProfile,
  body: string,
): Promise<DmMessage> {
  const cleanBody = clamp(body, VALIDATION_LIMITS.dmBodyMax);
  if (!cleanBody) {
    throw new Error('Write a message before sending.');
  }
  if (thread.status !== 'accepted') {
    throw new Error('This conversation must be accepted before replying.');
  }

  const recipientId = getOtherParticipantId(thread, sender.uid);
  const preview = clamp(cleanBody, VALIDATION_LIMITS.dmPreviewMax);
  const msgId = makeId('msg');
  const cleanSenderName = clamp(sender.username, 50) || 'Member';
  const path = `dm_threads/${thread.id}/messages/${msgId}`;

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'dm_threads', thread.id, 'messages', msgId), {
      id: msgId,
      threadId: thread.id,
      senderId: sender.uid,
      senderName: cleanSenderName,
      body: cleanBody,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'dm_threads', thread.id), {
      lastMessageText: preview,
      lastMessageSenderId: sender.uid,
      lastMessageAt: serverTimestamp(),
      unreadBy: [recipientId],
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    void sendDmNotification({
      recipientId,
      sender,
      threadId: thread.id,
      body: preview,
      isRequest: false,
      contextLabel: thread.contextLabel,
    });

    return {
      id: msgId,
      threadId: thread.id,
      senderId: sender.uid,
      senderName: cleanSenderName,
      body: cleanBody,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function respondToDmRequest(
  threadId: string,
  recipientUid: string,
  decision: 'accepted' | 'declined',
): Promise<void> {
  const path = `dm_threads/${threadId}`;
  try {
    await updateDoc(doc(db, 'dm_threads', threadId), {
      status: decision,
      unreadBy: decision === 'accepted' ? [] : [recipientUid],
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markDmThreadRead(thread: DmThread, uid: string): Promise<void> {
  if (!thread.unreadBy.includes(uid)) return;
  try {
    await updateDoc(doc(db, 'dm_threads', thread.id), {
      unreadBy: thread.unreadBy.filter((id) => id !== uid),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal read receipt update
  }
}

export async function reportDmMessage(params: {
  threadId: string;
  message: DmMessage;
  reporter: UserPublicProfile;
  reason: ReportReason;
  details: string;
}): Promise<void> {
  await submitContentReport({
    targetType: 'dm_message',
    targetId: params.message.id,
    guideId: params.threadId,
    targetTitle: `${params.message.senderName}: ${params.message.body.slice(0, 110)}`,
    reporter: params.reporter,
    reason: params.reason,
    details: params.details,
  });
}

// ---------------------------------------------------------------------------
// @Mention Extraction & Notification Helper
// ---------------------------------------------------------------------------
export interface MentionCandidate {
  uid: string;
  username: string;
}

export function extractMentionedUsers(
  body: string,
  candidates: MentionCandidate[],
  excludeUid: string,
): MentionCandidate[] {
  if (!body.includes('@') || candidates.length === 0) return [];
  const lowerBody = body.toLowerCase();
  const seen = new Set<string>();
  const matched: MentionCandidate[] = [];

  for (const cand of candidates) {
    if (!cand.uid || cand.uid === excludeUid || seen.has(cand.uid)) continue;
    const handle = cand.username.trim().toLowerCase();
    if (handle.length < 2) continue;
    const token = `@${handle}`;
    const idx = lowerBody.indexOf(token);
    if (idx === -1) continue;
    const prev = idx > 0 ? lowerBody[idx - 1] : ' ';
    const next = lowerBody[idx + token.length] || ' ';
    const prevOk = /[\s([{"'.,;:]/.test(prev);
    const nextOk = /[\s)\]}"'.,;:!?]/.test(next);
    if (prevOk && nextOk) {
      seen.add(cand.uid);
      matched.push(cand);
    }
    if (matched.length >= 4) break;
  }
  return matched;
}

export async function sendMentionNotifications(params: {
  mentioned: MentionCandidate[];
  actor: UserPublicProfile;
  targetType: 'guide' | 'help_question';
  targetId: string;
  targetTitle: string;
  vehicleLabel: string;
  body: string;
}): Promise<void> {
  if (params.mentioned.length === 0) return;
  const cleanActor = clamp(params.actor.username, 50) || 'Member';
  const snippet = clamp(params.body, 180);
  await Promise.all(
    params.mentioned.map(async (recipient) => {
      try {
        const notifId = makeId('ntf');
        await setDoc(doc(db, 'notifications', notifId), {
          id: notifId,
          recipientId: recipient.uid,
          actorId: params.actor.uid,
          actorName: cleanActor,
          type: 'mention',
          title: `${cleanActor} mentioned you`,
          body: `"${snippet}" on ${clamp(params.targetTitle, 80)}`,
          targetType: params.targetType,
          targetId: params.targetId,
          vehicleLabel: clamp(params.vehicleLabel, 120),
          isRead: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Best-effort mention alert
      }
    }),
  );
}
