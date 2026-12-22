import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { clampStr, makeSafeId, toIsoString } from './firestoreService';
import type {
  AccountType,
  AppNotification,
  SignupEvent,
  SignupEventMethod,
  SignupEventStatus,
  SignupEventStep,
} from '../types/repair';

const STEP_LABELS: Record<SignupEventStep, string> = {
  opened_signup: 'Opened signup form',
  selected_role: 'Picked DIYer / Mechanic role',
  filled_username: 'Entered username',
  filled_email: 'Entered email address',
  google_popup: 'Opened Google sign-up popup',
  submitted: 'Submitted signup form',
  completed: 'Finished creating account',
};

export function formatSignupStepLabel(step: SignupEventStep): string {
  return STEP_LABELS[step] || step;
}

function mapSignupEvent(id: string, data: Record<string, unknown>): SignupEvent {
  const status: SignupEventStatus =
    String(data.status) === 'completed' ? 'completed' : 'abandoned';
  const rawMethod = String(data.method || 'unknown');
  const method: SignupEventMethod =
    rawMethod === 'email' || rawMethod === 'google' ? rawMethod : 'unknown';
  const accountType: AccountType =
    String(data.accountType) === 'Mechanic' ? 'Mechanic' : 'DIYer';
  const rawStep = String(data.stepReached || 'opened_signup');
  const stepReached: SignupEventStep =
    rawStep in STEP_LABELS ? (rawStep as SignupEventStep) : 'opened_signup';

  return {
    id: String(data.id || id),
    status,
    method,
    accountType,
    hasCertification: Boolean(data.hasCertification),
    stepReached,
    stopReason: String(data.stopReason || ''),
    displayName: String(data.displayName || ''),
    userId: String(data.userId || ''),
    isReadByAdmin: Boolean(data.isReadByAdmin),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

export async function recordSignupCompleted(input: {
  userId: string;
  displayName: string;
  method: SignupEventMethod;
  accountType: AccountType;
  hasCertification: boolean;
}): Promise<void> {
  const id = makeSafeId('sev');
  try {
    await setDoc(doc(db, 'signup_events', id), {
      id,
      status: 'completed',
      method: input.method,
      accountType: input.accountType,
      hasCertification: Boolean(input.hasCertification),
      stepReached: 'completed',
      stopReason: '',
      displayName: clampStr(input.displayName || 'New Member', 50),
      userId: input.userId,
      isReadByAdmin: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Could not record signup completion alert:', err);
  }
}

export async function recordSignupAbandoned(input: {
  displayName?: string;
  method: SignupEventMethod;
  accountType: AccountType;
  hasCertification: boolean;
  stepReached: SignupEventStep;
  stopReason: string;
}): Promise<void> {
  const id = makeSafeId('sev');
  try {
    await setDoc(doc(db, 'signup_events', id), {
      id,
      status: 'abandoned',
      method: input.method,
      accountType: input.accountType,
      hasCertification: Boolean(input.hasCertification),
      stepReached: input.stepReached,
      stopReason: clampStr(input.stopReason || 'Closed before finishing', 160),
      displayName: clampStr((input.displayName || '').trim(), 50),
      userId: '',
      isReadByAdmin: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Could not record abandoned signup alert:', err);
  }
}

export function subscribeToSignupEvents(
  onData: (events: SignupEvent[]) => void,
  onNewEvent?: (event: SignupEvent) => void,
): () => void {
  let active = true;
  let initialized = false;
  let retriedWithFreshToken = false;
  let currentUnsub: (() => void) | null = null;
  const seenIds = new Set<string>();
  const q = query(collection(db, 'signup_events'), limit(60));

  const attach = () => {
    const currentUser = auth.currentUser;
    if (!active || !currentUser || !currentUser.emailVerified) {
      return;
    }
    currentUnsub = onSnapshot(
      q,
      (snap) => {
        const items = snap.docs
          .map((d) => mapSignupEvent(d.id, d.data() as Record<string, unknown>))
          .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

        if (!initialized) {
          for (const item of items) seenIds.add(item.id);
          initialized = true;
        } else {
          for (const item of items) {
            if (!seenIds.has(item.id)) {
              seenIds.add(item.id);
              if (!item.isReadByAdmin && onNewEvent) {
                onNewEvent(item);
              }
            }
          }
        }
        onData(items);
      },
      (err) => {
        if (!active || !auth.currentUser) return;
        const code = (err as { code?: string })?.code || '';
        if (code === 'permission-denied' && !retriedWithFreshToken) {
          retriedWithFreshToken = true;
          if (currentUnsub) {
            currentUnsub();
            currentUnsub = null;
          }
          auth.currentUser
            .getIdToken(true)
            .then(() => {
              if (active && auth.currentUser?.emailVerified) {
                attach();
              }
            })
            .catch(() => {
              onData([]);
            });
          return;
        }
        if (code === 'permission-denied') {
          onData([]);
          return;
        }
        console.warn('Signup events listener stopped:', err.message || err);
      },
    );
  };

  attach();

  return () => {
    active = false;
    if (currentUnsub) {
      currentUnsub();
      currentUnsub = null;
    }
  };
}

export async function fetchSignupEvents(): Promise<SignupEvent[]> {
  try {
    const snap = await getDocs(query(collection(db, 'signup_events'), limit(150)));
    return snap.docs
      .map((d) => mapSignupEvent(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'signup_events');
  }
}

export async function markSignupEventRead(eventId: string): Promise<void> {
  const path = `signup_events/${eventId}`;
  try {
    await updateDoc(doc(db, 'signup_events', eventId), {
      isReadByAdmin: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markAllSignupEventsRead(events: SignupEvent[]): Promise<void> {
  const unread = events.filter((e) => !e.isReadByAdmin);
  if (unread.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const ev of unread.slice(0, 400)) {
      batch.update(doc(db, 'signup_events', ev.id), {
        isReadByAdmin: true,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'signup_events_mark_all');
  }
}

export async function deleteSignupEvent(eventId: string): Promise<void> {
  const path = `signup_events/${eventId}`;
  try {
    await deleteDoc(doc(db, 'signup_events', eventId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function signupEventToNotification(
  ev: SignupEvent,
  adminUid: string,
): AppNotification {
  const who = ev.displayName ? ev.displayName : 'A visitor';
  const via = ev.method === 'google' ? 'Google' : ev.method === 'email' ? 'Email' : 'Signup form';
  const isCompleted = ev.status === 'completed';

  return {
    id: ev.id,
    recipientId: adminUid,
    actorId: ev.userId || ev.id,
    actorName: who,
    type: isCompleted ? 'signup_completed' : 'signup_abandoned',
    title: isCompleted
      ? `New user signed up: ${who}`
      : `Signup stopped early: ${who}`,
    body: isCompleted
      ? `Joined via ${via} as ${ev.accountType}${ev.hasCertification ? ' (certified)' : ''}.`
      : `Stopped at "${formatSignupStepLabel(ev.stepReached)}" (${via}). Reason: ${ev.stopReason || 'Closed before finishing'}.`,
    targetType: 'signup_event',
    targetId: ev.id,
    vehicleLabel: '',
    isRead: ev.isReadByAdmin,
    createdAt: ev.createdAt,
    updatedAt: ev.updatedAt,
  };
}
