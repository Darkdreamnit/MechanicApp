import type { User } from 'firebase/auth';
import {
  collection,
  count,
  deleteDoc,
  doc,
  getAggregateFromServer,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  sum,
  Timestamp,
  type Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ADMIN_AUTHOR_PROFILE,
  ADMIN_DIYER_BIO,
  ADMIN_DIYER_CERT,
  EVERYDAY_STARTER_SENTINEL_VEHICLE_ID,
  LEGACY_SEED_AUTHOR_ID,
  MAIN_VEHICLE_ID,
  PRIMARY_STARTER_HELP_QUESTION_ID,
  REMOVED_STARTER_GUIDE_IDS,
  REMOVED_STARTER_HELP_QUESTION_IDS,
  REMOVED_STARTER_PROBLEM_IDS,
  REMOVED_STARTER_VEHICLE_IDS,
} from '../data/catalogConstants';

let seedCatalogPromise: Promise<typeof import('../data/seedCatalog')> | null = null;
function loadSeedCatalog() {
  if (!seedCatalogPromise) {
    seedCatalogPromise = import('../data/seedCatalog');
  }
  return seedCatalogPromise;
}
import { db, handleFirestoreError, isBootstrapAdminEmail, OperationType } from '../lib/firebase';
import { deleteStoredMedia, deleteStoredMediaWithStatus, isMediaRef } from './uploadService';
import {
  type AccountType,
  type AnnouncementTone,
  type AppNotification,
  type ContentReport,
  DEFAULT_MODERATOR_PERMISSIONS,
  type EstimatedTime,
  type GarageCar,
  type GuideComment,
  type GuideDifficulty,
  type GuidePhoto,
  type GuideStep,
  type GuideVote,
  type HelpAnswer,
  type HelpQuestion,
  type MediaCleanupType,
  type ModeratorPermissions,
  type NotificationTargetType,
  type NotificationType,
  type Problem,
  type ProblemCategory,
  type ProblemSeverity,
  type RepairGuide,
  type ReportReason,
  type ReportStatus,
  type ReportTargetType,
  type ServiceLog,
  type ServiceType,
  type SiteSettings,
  type SymptomTag,
  type UserPrivateInfo,
  type UserPublicProfile,
  VALIDATION_LIMITS,
  type Vehicle,
  type VehicleFollow,
  type WalletSaving,
  type WalletSavingsSummary,
} from '../types/repair';
import {
  cleanVehicleField,
  findMatchingCatalogVehicles,
  formatVehicleTitle,
  normalizeVehicleToken,
} from '../utils/vehicleMatching';

export function toIsoString(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

export function clampStr(str: string, max: number): string {
  return str.trim().slice(0, max);
}

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, VALIDATION_LIMITS.idMax);
}

export function mapVehicle(id: string, data: Record<string, unknown>): Vehicle {
  return {
    id,
    year: Number(data.year || 2020),
    make: String(data.make || ''),
    model: String(data.model || ''),
    engine: String(data.engine || ''),
    trim: String(data.trim || ''),
    bodyStyle: String(data.bodyStyle || 'Sedan'),
    problemCount: Number(data.problemCount || 0),
    guideCount: Number(data.guideCount || 0),
    createdBy: String(data.createdBy || ''),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

export function mapProblem(id: string, data: Record<string, unknown>): Problem {
  return {
    id,
    vehicleId: String(data.vehicleId || ''),
    category: (data.category as ProblemCategory) || 'Engine',
    title: String(data.title || ''),
    symptoms: String(data.symptoms || ''),
    ...(Array.isArray(data.symptomTags)
      ? { symptomTags: data.symptomTags.map(String) as SymptomTag[] }
      : {}),
    dtcCodes: Array.isArray(data.dtcCodes) ? data.dtcCodes.map(String) : [],
    severity: (data.severity as ProblemSeverity) || 'Medium',
    fixCount: Number(data.fixCount || 0),
    createdBy: String(data.createdBy || ''),
    createdByName: String(data.createdByName || 'Community'),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

const LEGACY_SAMPLE_PHOTO_PREFIX = '/src/assets/images/repair_';

function isLegacySamplePhotoUrl(url: string): boolean {
  return url.startsWith(LEGACY_SAMPLE_PHOTO_PREFIX);
}

export function mapGuide(id: string, data: Record<string, unknown>): RepairGuide {
  const steps = Array.isArray(data.steps)
    ? data.steps.map((s: Record<string, unknown>, idx) => ({
        stepNumber: Number(s.stepNumber || idx + 1),
        title: String(s.title || `Step ${idx + 1}`),
        instruction: String(s.instruction || ''),
        torqueSpec: s.torqueSpec ? String(s.torqueSpec) : '',
      }))
    : [];
  const photos = Array.isArray(data.photos)
    ? data.photos
        .map((p: Record<string, unknown>) => {
          const url = String(p.url || '');
          const caption = String(p.caption || '');
          const thumbnailUrl =
            typeof p.thumbnailUrl === 'string' && p.thumbnailUrl.trim() && !isLegacySamplePhotoUrl(p.thumbnailUrl)
              ? p.thumbnailUrl.trim()
              : '';
          return thumbnailUrl ? { url, caption, thumbnailUrl } : { url, caption };
        })
        .filter((p) => Boolean(p.url) && !isLegacySamplePhotoUrl(p.url))
    : [];

  return {
    id,
    vehicleId: String(data.vehicleId || ''),
    problemId: String(data.problemId || ''),
    vehicleLabel: String(data.vehicleLabel || ''),
    problemTitle: String(data.problemTitle || ''),
    category: (data.category as ProblemCategory) || 'Engine',
    authorId: String(data.authorId || ''),
    authorName: String(data.authorName || 'Mechanic'),
    authorPhotoUrl: String(data.authorPhotoUrl || ''),
    authorReputation: Number(data.authorReputation || 0),
    authorVerified: Boolean(data.authorVerified),
    title: String(data.title || ''),
    summary: String(data.summary || ''),
    difficulty: (data.difficulty as GuideDifficulty) || 'Beginner',
    estimatedTime: (data.estimatedTime as EstimatedTime) || '30-60 mins',
    tools: Array.isArray(data.tools) ? data.tools.map(String) : [],
    parts: Array.isArray(data.parts) ? data.parts.map(String) : [],
    steps,
    photos,
    stepCount: typeof data.stepCount === 'number' ? data.stepCount : steps.length,
    photoCount: typeof data.photoCount === 'number' ? data.photoCount : photos.length,
    isSummaryOnly: false,
    ratingSum: Number(data.ratingSum || 0),
    ratingCount: Number(data.ratingCount || 0),
    averageRating: Number(data.averageRating || 0),
    helpfulCount: Number(data.helpfulCount || 0),
    commentCount: Number(data.commentCount || 0),
    isVerifiedGuide: Boolean(data.isVerifiedGuide),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

export function mapGuideSummary(id: string, data: Record<string, unknown>): RepairGuide {
  const photos = Array.isArray(data.photos)
    ? data.photos
        .slice(0, 3)
        .map((p: Record<string, unknown>) => {
          const url = String(p.url || '');
          const caption = String(p.caption || '');
          const thumbnailUrl =
            typeof p.thumbnailUrl === 'string' && p.thumbnailUrl.trim() && !isLegacySamplePhotoUrl(p.thumbnailUrl)
              ? p.thumbnailUrl.trim()
              : '';
          return thumbnailUrl ? { url, caption, thumbnailUrl } : { url, caption };
        })
        .filter((p) => Boolean(p.url) && !isLegacySamplePhotoUrl(p.url))
    : [];

  return {
    id,
    vehicleId: String(data.vehicleId || ''),
    problemId: String(data.problemId || ''),
    vehicleLabel: String(data.vehicleLabel || ''),
    problemTitle: String(data.problemTitle || ''),
    category: (data.category as ProblemCategory) || 'Engine',
    authorId: String(data.authorId || ''),
    authorName: String(data.authorName || 'Mechanic'),
    authorPhotoUrl: String(data.authorPhotoUrl || ''),
    authorReputation: Number(data.authorReputation || 0),
    authorVerified: Boolean(data.authorVerified),
    title: String(data.title || ''),
    summary: String(data.summary || ''),
    difficulty: (data.difficulty as GuideDifficulty) || 'Beginner',
    estimatedTime: (data.estimatedTime as EstimatedTime) || '30-60 mins',
    tools: [],
    parts: Array.isArray(data.parts) ? data.parts.map(String) : [],
    steps: [],
    photos,
    stepCount: Number(data.stepCount || 0),
    photoCount: typeof data.photoCount === 'number' ? data.photoCount : photos.length,
    isSummaryOnly: true,
    ratingSum: Number(data.ratingSum || 0),
    ratingCount: Number(data.ratingCount || 0),
    averageRating: Number(data.averageRating || 0),
    helpfulCount: Number(data.helpfulCount || 0),
    commentCount: Number(data.commentCount || 0),
    isVerifiedGuide: Boolean(data.isVerifiedGuide),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function buildSummaryPhotos(photos: GuidePhoto[]): GuidePhoto[] {
  return photos.slice(0, 3).map((p) => {
    const cleanUrl = clampStr(p.url, VALIDATION_LIMITS.photoUrlMax);
    const cleanCaption = clampStr(p.caption, 200);
    const cleanThumb = p.thumbnailUrl
      ? clampStr(p.thumbnailUrl, VALIDATION_LIMITS.photoUrlMax)
      : '';
    return cleanThumb && !cleanThumb.startsWith('data:')
      ? { url: cleanUrl, caption: cleanCaption, thumbnailUrl: cleanThumb }
      : { url: cleanUrl, caption: cleanCaption };
  });
}

function buildGuideSummaryPayload(
  guide: Pick<
    RepairGuide,
    | 'id'
    | 'vehicleId'
    | 'problemId'
    | 'vehicleLabel'
    | 'problemTitle'
    | 'category'
    | 'authorId'
    | 'authorName'
    | 'authorPhotoUrl'
    | 'authorReputation'
    | 'authorVerified'
    | 'title'
    | 'summary'
    | 'difficulty'
    | 'estimatedTime'
    | 'parts'
    | 'photos'
    | 'ratingSum'
    | 'ratingCount'
    | 'averageRating'
    | 'helpfulCount'
    | 'commentCount'
    | 'isVerifiedGuide'
  > & { stepCount: number; photoCount: number },
  timestamps: { createdAt: ReturnType<typeof serverTimestamp>; updatedAt: ReturnType<typeof serverTimestamp> },
): Record<string, unknown> {
  return {
    id: guide.id,
    vehicleId: guide.vehicleId,
    problemId: guide.problemId,
    vehicleLabel: clampStr(guide.vehicleLabel, 120),
    problemTitle: clampStr(guide.problemTitle, VALIDATION_LIMITS.problemTitleMax) || 'Vehicle Issue',
    category: guide.category,
    authorId: guide.authorId,
    authorName: clampStr(guide.authorName || 'Mechanic', 50) || 'Mechanic',
    authorPhotoUrl: clampStr(guide.authorPhotoUrl, VALIDATION_LIMITS.photoUrlMax),
    authorReputation: Math.max(0, Math.round(guide.authorReputation)),
    authorVerified: Boolean(guide.authorVerified),
    title: clampStr(guide.title, VALIDATION_LIMITS.guideTitleMax),
    summary: clampStr(guide.summary, VALIDATION_LIMITS.summaryMax),
    difficulty: guide.difficulty,
    estimatedTime: guide.estimatedTime,
    parts: guide.parts.slice(0, VALIDATION_LIMITS.partsMax),
    photos: buildSummaryPhotos(guide.photos),
    stepCount: Math.max(0, Math.min(VALIDATION_LIMITS.stepsMax, Math.round(guide.stepCount))),
    photoCount: Math.max(0, Math.min(VALIDATION_LIMITS.photosMax, Math.round(guide.photoCount))),
    ratingSum: Math.max(0, Math.round(guide.ratingSum)),
    ratingCount: Math.max(0, Math.round(guide.ratingCount)),
    averageRating: Math.max(0, Math.min(5, guide.averageRating)),
    helpfulCount: Math.max(0, Math.round(guide.helpfulCount)),
    commentCount: Math.max(0, Math.round(guide.commentCount)),
    isVerifiedGuide: Boolean(guide.isVerifiedGuide),
    createdAt: timestamps.createdAt,
    updatedAt: timestamps.updatedAt,
  };
}

export async function syncGuideSummaryFields(
  guideId: string,
  patch: Record<string, unknown>,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'guide_summaries', guideId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Summary doc may not exist yet for legacy guides before backfill
  }
}

export async function backfillGuideSummaries(): Promise<{ indexed: number }> {
  const snap = await getDocs(query(collection(db, 'guides'), limit(500)));
  let indexed = 0;
  let batch = writeBatch(db);
  let batchOps = 0;

  for (const d of snap.docs) {
    const guide = mapGuide(d.id, d.data() as Record<string, unknown>);
    const payload = buildGuideSummaryPayload(
      {
        ...guide,
        stepCount: guide.steps.length,
        photoCount: guide.photos.length,
      },
      { createdAt: serverTimestamp(), updatedAt: serverTimestamp() },
    );
    batch.set(doc(db, 'guide_summaries', guide.id), payload);
    batchOps += 1;
    indexed += 1;
    if (batchOps >= 400) {
      await batch.commit();
      batch = writeBatch(db);
      batchOps = 0;
    }
  }

  if (batchOps > 0) {
    await batch.commit();
  }
  return { indexed };
}

export function mapUserPublic(id: string, data: Record<string, unknown>): UserPublicProfile {
  const rawLinks =
    data.contactLinks && typeof data.contactLinks === 'object'
      ? (data.contactLinks as Record<string, unknown>)
      : {};
  const dmPrivacyRaw = data.dmPrivacy;
  const dmPrivacy =
    dmPrivacyRaw === 'verified_only' || dmPrivacyRaw === 'off' ? dmPrivacyRaw : 'everyone';

  return {
    uid: String(data.uid || id),
    username: String(data.username || 'Mechanic'),
    photoUrl: String(data.photoUrl || ''),
    bio: String(data.bio || ''),
    accountType: data.accountType === 'Mechanic' ? 'Mechanic' : 'DIYer',
    certification: String(data.certification || ''),
    reputationScore: Number(data.reputationScore || 0),
    guidesCount: Number(data.guidesCount || 0),
    isVerifiedMechanic: Boolean(data.isVerifiedMechanic),
    isSuspended: Boolean(data.isSuspended),
    isMuted: Boolean(data.isMuted),
    suspendedUntil: typeof data.suspendedUntil === 'string' ? data.suspendedUntil : '',
    suspensionReason: typeof data.suspensionReason === 'string' ? data.suspensionReason : '',
    dmPrivacy,
    contactLinks: {
      youtube: typeof rawLinks.youtube === 'string' ? rawLinks.youtube : '',
      instagram: typeof rawLinks.instagram === 'string' ? rawLinks.instagram : '',
      website: typeof rawLinks.website === 'string' ? rawLinks.website : '',
      forumHandle: typeof rawLinks.forumHandle === 'string' ? rawLinks.forumHandle : '',
    },
    localHelpEnabled: Boolean(data.localHelpEnabled),
    localRegion: typeof data.localRegion === 'string' ? data.localRegion : '',
    joinedAt: toIsoString(data.joinedAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

export function mapUserPrivate(id: string, data: Record<string, unknown>): UserPrivateInfo {
  return {
    uid: String(data.uid || id),
    email: String(data.email || ''),
    emailVerified: Boolean(data.emailVerified),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function mapGarageCar(id: string, data: Record<string, unknown>): GarageCar {
  return {
    id,
    ownerId: String(data.ownerId || ''),
    vehicleId: String(data.vehicleId || 'custom'),
    year: Number(data.year || 2020),
    make: String(data.make || ''),
    model: String(data.model || ''),
    engine: String(data.engine || ''),
    trim: typeof data.trim === 'string' ? data.trim : undefined,
    transmission: typeof data.transmission === 'string' ? data.transmission : undefined,
    imageUrl: typeof data.imageUrl === 'string' ? data.imageUrl : undefined,
    nickname: String(data.nickname || ''),
    mileage: Number(data.mileage || 0),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

const VALID_SERVICE_TYPES = new Set<ServiceType>([
  'oil_change',
  'oil_filter',
  'air_filter',
  'cabin_filter',
  'spark_plugs',
  'brake_pads',
  'brake_fluid',
  'coolant',
  'dsg_service',
  'tires',
  'battery',
  'belts_hoses',
  'timing_service',
  'other',
]);

function mapServiceLog(id: string, data: Record<string, unknown>): ServiceLog {
  const rawType = String(data.serviceType || 'other') as ServiceType;
  return {
    id,
    ownerId: String(data.ownerId || ''),
    garageCarId: String(data.garageCarId || ''),
    vehicleId: String(data.vehicleId || 'custom'),
    serviceType: VALID_SERVICE_TYPES.has(rawType) ? rawType : 'other',
    title: String(data.title || 'Maintenance Service'),
    mileage: Number(data.mileage || 0),
    intervalMiles: Number(data.intervalMiles || 0),
    intervalMonths: Number(data.intervalMonths || 0),
    intervalSource:
      data.intervalSource === 'manufacturer' || data.intervalSource === 'general_guideline'
        ? data.intervalSource
        : undefined,
    serviceDate: String(data.serviceDate || new Date().toISOString().slice(0, 10)),
    costDollars: Number(data.costDollars || 0),
    notes: String(data.notes || ''),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

export function mapComment(id: string, data: Record<string, unknown>): GuideComment {
  return {
    id,
    guideId: String(data.guideId || ''),
    authorId: String(data.authorId || ''),
    authorName: String(data.authorName || 'Member'),
    authorVerified: Boolean(data.authorVerified),
    body: String(data.body || ''),
    isQuestion: Boolean(data.isQuestion),
    ...(typeof data.parentCommentId === 'string' && data.parentCommentId
      ? { parentCommentId: data.parentCommentId }
      : {}),
    ...(typeof data.replyToAuthorId === 'string' && data.replyToAuthorId
      ? { replyToAuthorId: data.replyToAuthorId }
      : {}),
    ...(typeof data.replyToAuthorName === 'string' && data.replyToAuthorName
      ? { replyToAuthorName: data.replyToAuthorName }
      : {}),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function mapVehicleFollow(id: string, data: Record<string, unknown>): VehicleFollow {
  return {
    id,
    vehicleId: String(data.vehicleId || ''),
    followerId: String(data.followerId || ''),
    vehicleLabel: String(data.vehicleLabel || ''),
    createdAt: toIsoString(data.createdAt),
  };
}

function mapAppNotification(id: string, data: Record<string, unknown>): AppNotification {
  return {
    id,
    recipientId: String(data.recipientId || ''),
    actorId: String(data.actorId || ''),
    actorName: String(data.actorName || 'Member'),
    type: (data.type as NotificationType) || 'new_guide',
    title: String(data.title || ''),
    body: String(data.body || ''),
    targetType: (data.targetType as NotificationTargetType) || 'guide',
    targetId: String(data.targetId || ''),
    vehicleLabel: String(data.vehicleLabel || ''),
    isRead: Boolean(data.isRead),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

export function mapReport(id: string, data: Record<string, unknown>): ContentReport {
  return {
    id,
    targetType:
      data.targetType === 'comment'
        ? 'comment'
        : data.targetType === 'dm_message'
          ? 'dm_message'
          : 'guide',
    targetId: String(data.targetId || ''),
    guideId: String(data.guideId || ''),
    targetTitle: String(data.targetTitle || ''),
    reporterId: String(data.reporterId || ''),
    reporterName: String(data.reporterName || 'Member'),
    reason: (data.reason as ReportReason) || 'Spam or self-promotion',
    details: String(data.details || ''),
    status: (data.status as ReportStatus) || 'open',
    reviewedBy: String(data.reviewedBy || ''),
    reviewedByName: String(data.reviewedByName || ''),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

export function mapWalletSaving(id: string, data: Record<string, unknown>): WalletSaving {
  return {
    id,
    guideId: String(data.guideId || ''),
    userId: String(data.userId || ''),
    vehicleLabel: String(data.vehicleLabel || ''),
    guideTitle: String(data.guideTitle || ''),
    amountSaved: Number(data.amountSaved || 0),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

export function mapHelpQuestion(id: string, data: Record<string, unknown>): HelpQuestion {
  return {
    id,
    vehicleId: String(data.vehicleId || ''),
    vehicleLabel: String(data.vehicleLabel || ''),
    category: (data.category as ProblemCategory) || 'Engine',
    dtcCode: String(data.dtcCode || ''),
    symptomTag: (data.symptomTag as SymptomTag | '') || '',
    title: String(data.title || ''),
    details: String(data.details || ''),
    authorId: String(data.authorId || ''),
    authorName: String(data.authorName || 'Member'),
    authorVerified: Boolean(data.authorVerified),
    status: data.status === 'solved' ? 'solved' : 'open',
    answerCount: Number(data.answerCount || 0),
    acceptedAnswerId: String(data.acceptedAnswerId || ''),
    acceptedSolverId: String(data.acceptedSolverId || ''),
    acceptedSolverName: String(data.acceptedSolverName || ''),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

export function mapHelpAnswer(id: string, data: Record<string, unknown>): HelpAnswer {
  return {
    id,
    questionId: String(data.questionId || ''),
    authorId: String(data.authorId || ''),
    authorName: String(data.authorName || 'Member'),
    authorVerified: Boolean(data.authorVerified),
    authorCertification: String(data.authorCertification || ''),
    body: String(data.body || ''),
    isAccepted: Boolean(data.isAccepted),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

// ---------------------------------------------------------------------------
// Auth, Profile & Admin Role Helpers
// ---------------------------------------------------------------------------
export async function checkIsAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (isBootstrapAdminEmail(user.email)) {
    return true;
  }
  const path = `admins/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function mergeModeratorPermissions(raw: unknown): ModeratorPermissions {
  const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    editVerifyGuides: src.editVerifyGuides !== false,
    deleteGuides: src.deleteGuides !== false,
    deleteComments: src.deleteComments !== false,
    editProblems: src.editProblems !== false,
    manageUsers: src.manageUsers !== false,
    resolveReports: src.resolveReports !== false,
  };
}

export async function checkIsModerator(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  const path = `moderators/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'moderators', user.uid));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchMyModeratorPermissions(uid: string): Promise<ModeratorPermissions> {
  const path = `moderators/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'moderators', uid));
    if (!snap.exists()) return { ...DEFAULT_MODERATOR_PERMISSIONS };
    const data = snap.data() as Record<string, unknown>;
    return mergeModeratorPermissions(data.permissions);
  } catch {
    return { ...DEFAULT_MODERATOR_PERMISSIONS };
  }
}

export async function ensureUserProfile(
  user: User,
  signupPrefs?: {
    username?: string;
    accountType?: AccountType;
    certification?: string;
  },
): Promise<{ publicProfile: UserPublicProfile; privateInfo: UserPrivateInfo; isNewUser: boolean }> {
  const pubRef = doc(db, 'users', user.uid);
  const privRef = doc(db, 'users_private', user.uid);
  const pubPath = `users/${user.uid}`;
  const privPath = `users_private/${user.uid}`;

  let publicProfile: UserPublicProfile;
  let isNewUser = false;
  try {
    const pubSnap = await getDoc(pubRef);
    if (!pubSnap.exists()) {
      isNewUser = true;
      const rawName =
        signupPrefs?.username ||
        user.displayName ||
        (user.email ? user.email.split('@')[0] : 'GarageMember');
      const username = clampStr(rawName, VALIDATION_LIMITS.usernameMax) || 'GarageMember';
      const safeUsername =
        username.length < VALIDATION_LIMITS.usernameMin ? `${username}_bay` : username;
      const photoUrl = clampStr(user.photoURL || '', VALIDATION_LIMITS.photoUrlMax);
      const isBootstrapAdmin = isBootstrapAdminEmail(user.email) && user.emailVerified;
      const accountType: AccountType =
        signupPrefs?.accountType === 'Mechanic' ? 'Mechanic' : 'DIYer';
      const certification = clampStr(
        signupPrefs?.certification || (isBootstrapAdmin ? ADMIN_DIYER_CERT : ''),
        VALIDATION_LIMITS.certificationMax,
      );

      await setDoc(pubRef, {
        uid: user.uid,
        username: safeUsername,
        photoUrl,
        bio: isBootstrapAdmin
          ? ADMIN_DIYER_BIO
          : accountType === 'Mechanic'
            ? 'Professional automotive technician & community contributor'
            : 'DIYer & community garage contributor',
        accountType,
        certification,
        reputationScore: 0,
        guidesCount: 0,
        isVerifiedMechanic: false,
        isSuspended: false,
        joinedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const created = await getDoc(pubRef);
      publicProfile = mapUserPublic(user.uid, (created.data() || {}) as Record<string, unknown>);
    } else {
      publicProfile = mapUserPublic(user.uid, pubSnap.data() as Record<string, unknown>);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, pubPath);
  }

  let privateInfo: UserPrivateInfo;
  try {
    const privSnap = await getDoc(privRef);
    const email = clampStr(user.email || '', 160);
    if (!privSnap.exists()) {
      await setDoc(privRef, {
        uid: user.uid,
        email,
        emailVerified: user.emailVerified,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const createdPriv = await getDoc(privRef);
      privateInfo = mapUserPrivate(user.uid, (createdPriv.data() || {}) as Record<string, unknown>);
    } else {
      const existingData = privSnap.data() as Record<string, unknown>;
      if (existingData.emailVerified !== user.emailVerified || existingData.email !== email) {
        await updateDoc(privRef, {
          email,
          emailVerified: user.emailVerified,
          updatedAt: serverTimestamp(),
        });
      }
      privateInfo = {
        uid: user.uid,
        email,
        emailVerified: user.emailVerified,
        createdAt: toIsoString(existingData.createdAt),
        updatedAt: new Date().toISOString(),
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, privPath);
  }

  return { publicProfile, privateInfo, isNewUser };
}

export async function getUserPublicProfile(uid: string): Promise<UserPublicProfile | null> {
  if (uid === LEGACY_SEED_AUTHOR_ID || uid === ADMIN_AUTHOR_PROFILE.uid) {
    try {
      const snap = await getDoc(doc(db, 'users', uid));
      if (snap.exists()) return mapUserPublic(uid, snap.data() as Record<string, unknown>);
      return ADMIN_AUTHOR_PROFILE;
    } catch {
      return ADMIN_AUTHOR_PROFILE;
    }
  }

  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return mapUserPublic(uid, snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

function sanitizeContactUrl(raw: string | undefined): string {
  const trimmed = (raw || '').trim().slice(0, VALIDATION_LIMITS.contactUrlMax);
  if (!trimmed) return '';
  if (/^https?:\/\/[^\s]+$/i.test(trimmed)) return trimmed;
  if (/^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}(\/[^\s]*)?$/i.test(trimmed)) {
    return `https://${trimmed}`.slice(0, VALIDATION_LIMITS.contactUrlMax);
  }
  throw new Error('Contact links must start with https:// or be a valid domain URL.');
}

export async function updateOwnUserProfile(
  uid: string,
  updates: {
    username: string;
    photoUrl: string;
    bio: string;
    accountType: AccountType;
    certification: string;
    dmPrivacy?: 'everyone' | 'verified_only' | 'off';
    contactLinks?: {
      youtube?: string;
      instagram?: string;
      website?: string;
      forumHandle?: string;
    };
    localHelpEnabled?: boolean;
    localRegion?: string;
  },
): Promise<UserPublicProfile> {
  const path = `users/${uid}`;
  const cleanUsername = clampStr(updates.username, VALIDATION_LIMITS.usernameMax);
  const cleanPhotoUrl = clampStr(updates.photoUrl, VALIDATION_LIMITS.photoUrlMax);
  if (cleanUsername.length < VALIDATION_LIMITS.usernameMin) {
    throw new Error('Username must be at least 2 characters.');
  }
  try {
    const existingSnap = await getDoc(doc(db, 'users', uid));
    const prevPhotoUrl = existingSnap.exists()
      ? String((existingSnap.data() as Record<string, unknown>).photoUrl || '')
      : '';

    const payload: Record<string, unknown> = {
      username: cleanUsername,
      photoUrl: cleanPhotoUrl,
      bio: clampStr(updates.bio, VALIDATION_LIMITS.bioMax),
      accountType: updates.accountType === 'Mechanic' ? 'Mechanic' : 'DIYer',
      certification: clampStr(updates.certification, VALIDATION_LIMITS.certificationMax),
      updatedAt: serverTimestamp(),
    };

    if (updates.dmPrivacy) {
      payload.dmPrivacy = updates.dmPrivacy;
    }
    if (updates.contactLinks) {
      payload.contactLinks = {
        youtube: sanitizeContactUrl(updates.contactLinks.youtube),
        instagram: sanitizeContactUrl(updates.contactLinks.instagram),
        website: sanitizeContactUrl(updates.contactLinks.website),
        forumHandle: clampStr(updates.contactLinks.forumHandle || '', VALIDATION_LIMITS.forumHandleMax),
      };
    }
    if (typeof updates.localHelpEnabled === 'boolean') {
      payload.localHelpEnabled = updates.localHelpEnabled;
    }
    if (typeof updates.localRegion === 'string') {
      payload.localRegion = clampStr(updates.localRegion, VALIDATION_LIMITS.localRegionMax);
    }

    await updateDoc(doc(db, 'users', uid), payload);
    const snap = await getDoc(doc(db, 'users', uid));
    const updatedProfile = mapUserPublic(uid, (snap.data() || {}) as Record<string, unknown>);

    if (prevPhotoUrl && prevPhotoUrl !== cleanPhotoUrl) {
      void deleteStoredMedia(prevPhotoUrl);
    }

    // Keep author name/photo in sync across guides authored by this user
    try {
      const authoredSnap = await getDocs(
        query(collection(db, 'guides'), where('authorId', '==', uid), limit(50)),
      );
      if (!authoredSnap.empty) {
        const batch = writeBatch(db);
        let changes = 0;
        authoredSnap.docs.forEach((d) => {
          const gd = d.data() as Record<string, unknown>;
          // Preserve guides explicitly attributed to "Admin" when the user updates their personal profile name
          if (String(gd.authorName || '').trim() === 'Admin') {
            return;
          }
          if (gd.authorName !== cleanUsername || gd.authorPhotoUrl !== cleanPhotoUrl) {
            batch.update(doc(db, 'guides', d.id), {
              authorName: cleanUsername,
              authorPhotoUrl: cleanPhotoUrl,
              updatedAt: serverTimestamp(),
            });
            changes += 1;
          }
        });
        if (changes > 0) {
          await batch.commit();
        }
      }
    } catch {
      // Non-fatal if author guide sync encounters transient issues
    }

    return updatedProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

const AUDI_ONLY_RESET_FLAG = 'torquebay_audi_only_reset_v2';
const ADMIN_DIYER_AUTHOR_MIGRATION_FLAG = 'torquebay_admin_diyer_author_v1';

const REMOVED_VEHICLE_ID_SET = new Set<string>(REMOVED_STARTER_VEHICLE_IDS);
const REMOVED_PROBLEM_ID_SET = new Set<string>(REMOVED_STARTER_PROBLEM_IDS);
const REMOVED_GUIDE_ID_SET = new Set<string>(REMOVED_STARTER_GUIDE_IDS);
const REMOVED_HELP_QUESTION_ID_SET = new Set<string>(REMOVED_STARTER_HELP_QUESTION_IDS);

async function cleanupRemovedStarterDataAndResetStats(): Promise<boolean> {
  // Never automatically delete or reset any posted or starter guides, problems,
  // vehicles, photos, ratings, or community data without explicit admin approval.
  return false;
}

async function migrateStarterAuthorToAdmin(adminUid: string): Promise<boolean> {
  const [adminSnap, legacyUserSnap, guidesSnap, problemsSnap, vehiclesSnap] = await Promise.all([
    getDoc(doc(db, 'users', adminUid)),
    getDoc(doc(db, 'users', LEGACY_SEED_AUTHOR_ID)),
    getDocs(query(collection(db, 'guides'), limit(200))),
    getDocs(query(collection(db, 'problems'), limit(300))),
    getDocs(query(collection(db, 'vehicles'), limit(150))),
  ]);

  const adminData = (adminSnap.exists() ? adminSnap.data() : {}) as Record<string, unknown>;
  const adminUsername = clampStr(
    String(adminData.username || ADMIN_AUTHOR_PROFILE.username),
    VALIDATION_LIMITS.usernameMax,
  );
  const adminPhotoUrl = clampStr(
    String(adminData.photoUrl || ''),
    VALIDATION_LIMITS.photoUrlMax,
  );

  const batch = writeBatch(db);
  let opCount = 0;

  let targetVerified = Boolean(adminData.isVerifiedMechanic);
  if (adminSnap.exists()) {
    const existingBio = String(adminData.bio || '');
    const shouldUpdateProfile =
      !existingBio ||
      existingBio === 'Platform Administrator & Lead Shop Steward' ||
      existingBio === 'DIYer & community garage contributor' ||
      adminData.accountType === 'Mechanic' ||
      Boolean(adminData.isVerifiedMechanic);

    if (shouldUpdateProfile) {
      targetVerified = false;
      batch.update(doc(db, 'users', adminUid), {
        accountType: 'DIYer',
        isVerifiedMechanic: false,
        bio: ADMIN_DIYER_BIO,
        certification: clampStr(
          String(adminData.certification || ADMIN_DIYER_CERT),
          VALIDATION_LIMITS.certificationMax,
        ),
        updatedAt: serverTimestamp(),
      });
      opCount += 1;
    }
  }

  let adminGuideCount = 0;
  for (const d of guidesSnap.docs) {
    const data = d.data() as Record<string, unknown>;
    const authorId = String(data.authorId || '');
    const authorName = String(data.authorName || '');
    const isLegacyAuthor =
      authorId === LEGACY_SEED_AUTHOR_ID ||
      authorId === ADMIN_AUTHOR_PROFILE.uid ||
      authorName === 'Arthur_ASE_Master' ||
      authorName === 'Kevin';

    if (isLegacyAuthor) {
      const nextAuthorName = authorName === 'Kevin' ? 'Admin' : adminUsername;
      const nextAuthorPhoto = nextAuthorName === 'Admin' ? '' : adminPhotoUrl;
      batch.update(doc(db, 'guides', d.id), {
        authorId: adminUid,
        authorName: nextAuthorName,
        authorPhotoUrl: nextAuthorPhoto,
        authorVerified: targetVerified,
        updatedAt: serverTimestamp(),
      });
      opCount += 1;
      adminGuideCount += 1;
    } else if (authorId === adminUid) {
      if (authorName.trim() !== 'Admin') {
        if (
          data.authorName !== adminUsername ||
          data.authorPhotoUrl !== adminPhotoUrl ||
          Boolean(data.authorVerified) !== targetVerified
        ) {
          batch.update(doc(db, 'guides', d.id), {
            authorName: adminUsername,
            authorPhotoUrl: adminPhotoUrl,
            authorVerified: targetVerified,
            updatedAt: serverTimestamp(),
          });
          opCount += 1;
        }
      }
      adminGuideCount += 1;
    }
  }

  if (adminSnap.exists() && Number(adminData.guidesCount || 0) !== adminGuideCount) {
    batch.update(doc(db, 'users', adminUid), {
      guidesCount: adminGuideCount,
      updatedAt: serverTimestamp(),
    });
    opCount += 1;
  }

  for (const d of problemsSnap.docs) {
    const data = d.data() as Record<string, unknown>;
    const createdBy = String(data.createdBy || '');
    const createdByName = String(data.createdByName || '');
    if (
      createdBy === LEGACY_SEED_AUTHOR_ID ||
      createdBy === ADMIN_AUTHOR_PROFILE.uid ||
      createdByName === 'Arthur_ASE_Master'
    ) {
      batch.update(doc(db, 'problems', d.id), {
        createdBy: adminUid,
        createdByName: adminUsername,
        updatedAt: serverTimestamp(),
      });
      opCount += 1;
    }
  }

  for (const d of vehiclesSnap.docs) {
    const data = d.data() as Record<string, unknown>;
    const createdBy = String(data.createdBy || '');
    if (createdBy === LEGACY_SEED_AUTHOR_ID || createdBy === ADMIN_AUTHOR_PROFILE.uid) {
      batch.update(doc(db, 'vehicles', d.id), {
        createdBy: adminUid,
        updatedAt: serverTimestamp(),
      });
      opCount += 1;
    }
  }

  if (opCount > 0) {
    await batch.commit();
  }

  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(ADMIN_DIYER_AUTHOR_MIGRATION_FLAG, '1');
    }
  } catch {
    // Ignore storage errors
  }

  return opCount > 0;
}

// ---------------------------------------------------------------------------
// Seed Starter Catalog (idempotent, guarded by meta/seed sentinel)
// ---------------------------------------------------------------------------
export async function restoreMissingCoilMisfireGuide(
  adminUid: string,
): Promise<'restored' | 'indexed' | 'already_present'> {
  const COIL_PROBLEM_ID = 'prob_audi_a4_coil_misfire';
  const COIL_GUIDE_ID = 'guide_audi_a4_coils_1';
  const { STARTER_VEHICLES, STARTER_PROBLEMS, STARTER_GUIDES } = await loadSeedCatalog();
  const mainVeh = STARTER_VEHICLES.find((v) => v.id === MAIN_VEHICLE_ID);
  const coilProb = STARTER_PROBLEMS.find((p) => p.id === COIL_PROBLEM_ID);
  const coilGuide = STARTER_GUIDES.find((g) => g.id === COIL_GUIDE_ID);
  if (!mainVeh || !coilProb || !coilGuide) {
    throw new Error('Coil misfire starter guide definition not found.');
  }

  const [vehSnap, probSnap, guideSnap, summarySnap] = await Promise.all([
    getDoc(doc(db, 'vehicles', mainVeh.id)),
    getDoc(doc(db, 'problems', coilProb.id)),
    getDoc(doc(db, 'guides', coilGuide.id)),
    getDoc(doc(db, 'guide_summaries', coilGuide.id)).catch(() => null),
  ]);

  if (!vehSnap.exists()) {
    await setDoc(doc(db, 'vehicles', mainVeh.id), {
      id: mainVeh.id,
      year: mainVeh.year,
      make: mainVeh.make,
      model: mainVeh.model,
      engine: mainVeh.engine,
      trim: mainVeh.trim,
      bodyStyle: mainVeh.bodyStyle,
      problemCount: mainVeh.problemCount,
      guideCount: mainVeh.guideCount,
      createdBy: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  if (!probSnap.exists()) {
    await setDoc(doc(db, 'problems', coilProb.id), {
      id: coilProb.id,
      vehicleId: coilProb.vehicleId,
      category: coilProb.category,
      title: coilProb.title,
      symptoms: coilProb.symptoms,
      ...(coilProb.symptomTags ? { symptomTags: coilProb.symptomTags } : {}),
      dtcCodes: coilProb.dtcCodes,
      severity: coilProb.severity,
      fixCount: Math.max(1, coilProb.fixCount),
      createdBy: adminUid,
      createdByName: 'Admin',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  if (!guideSnap.exists()) {
    const batch = writeBatch(db);
    batch.set(doc(db, 'guides', coilGuide.id), {
      id: coilGuide.id,
      vehicleId: coilGuide.vehicleId,
      problemId: coilGuide.problemId,
      vehicleLabel: coilGuide.vehicleLabel,
      problemTitle: coilGuide.problemTitle,
      category: coilGuide.category,
      authorId: adminUid,
      authorName: 'Admin',
      authorPhotoUrl: '',
      authorReputation: 0,
      authorVerified: false,
      title: coilGuide.title,
      summary: coilGuide.summary,
      difficulty: coilGuide.difficulty,
      estimatedTime: coilGuide.estimatedTime,
      tools: coilGuide.tools,
      parts: coilGuide.parts,
      steps: coilGuide.steps,
      photos: coilGuide.photos,
      ratingSum: 0,
      ratingCount: 0,
      averageRating: 0,
      helpfulCount: 0,
      commentCount: 0,
      isVerifiedGuide: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(
      doc(db, 'guide_summaries', coilGuide.id),
      buildGuideSummaryPayload(
        {
          ...coilGuide,
          authorId: adminUid,
          authorName: 'Admin',
          authorPhotoUrl: '',
          authorReputation: 0,
          authorVerified: false,
          stepCount: coilGuide.steps.length,
          photoCount: coilGuide.photos.length,
        },
        { createdAt: serverTimestamp(), updatedAt: serverTimestamp() },
      ),
    );
    await batch.commit();
    return 'restored';
  }

  // Guide already exists in Firestore: NEVER overwrite its content. Only ensure its summary index exists.
  if (!summarySnap || !summarySnap.exists()) {
    const existing = mapGuide(guideSnap.id, guideSnap.data() as Record<string, unknown>);
    await setDoc(
      doc(db, 'guide_summaries', coilGuide.id),
      buildGuideSummaryPayload(
        {
          ...existing,
          stepCount: existing.steps.length,
          photoCount: existing.photos.length,
        },
        { createdAt: serverTimestamp(), updatedAt: serverTimestamp() },
      ),
    );
    return 'indexed';
  }

  return 'already_present';
}

export async function seedStarterCatalogIfNeeded(adminUid: string, force = false): Promise<boolean> {
  let currentPath = 'meta/seed';
  try {
    const [metaSnap, mainVehSnap, everydayVehSnap, p556Snap, hqSnap] = await Promise.all([
      getDoc(doc(db, 'meta', 'seed')),
      getDoc(doc(db, 'vehicles', MAIN_VEHICLE_ID)),
      getDoc(doc(db, 'vehicles', EVERYDAY_STARTER_SENTINEL_VEHICLE_ID)),
      getDoc(doc(db, 'problems', 'prob_audi_a4_p0556')),
      getDoc(doc(db, 'help_questions', PRIMARY_STARTER_HELP_QUESTION_ID)),
    ]);

    if (
      metaSnap.exists() &&
      mainVehSnap.exists() &&
      everydayVehSnap.exists() &&
      p556Snap.exists() &&
      hqSnap.exists() &&
      !force
    ) {
      let authorMigrated = false;
      try {
        authorMigrated =
          typeof window !== 'undefined' &&
          window.localStorage.getItem(ADMIN_DIYER_AUTHOR_MIGRATION_FLAG) === '1';
      } catch {
        authorMigrated = false;
      }

      currentPath = 'guides';
      let changed = false;
      const coilStatus = await restoreMissingCoilMisfireGuide(adminUid);
      if (coilStatus !== 'already_present') {
        changed = true;
      }
      if (!authorMigrated) {
        changed = (await migrateStarterAuthorToAdmin(adminUid)) || changed;
      }
      return changed;
    }

    const {
      STARTER_VEHICLES,
      STARTER_PROBLEMS,
      STARTER_GUIDES,
      STARTER_HELP_QUESTIONS,
    } = await loadSeedCatalog();

    const [adminUserSnap, vehicleSnaps, problemSnaps, guideSnaps, summarySnaps, helpQuestionSnaps] =
      await Promise.all([
        getDoc(doc(db, 'users', adminUid)),
        Promise.all(STARTER_VEHICLES.map((v) => getDoc(doc(db, 'vehicles', v.id)))),
        Promise.all(STARTER_PROBLEMS.map((p) => getDoc(doc(db, 'problems', p.id)))),
        Promise.all(STARTER_GUIDES.map((g) => getDoc(doc(db, 'guides', g.id)))),
        Promise.all(STARTER_GUIDES.map((g) => getDoc(doc(db, 'guide_summaries', g.id)).catch(() => null))),
        Promise.all(STARTER_HELP_QUESTIONS.map((q) => getDoc(doc(db, 'help_questions', q.id)))),
      ]);

    const adminUserData = (adminUserSnap.exists() ? adminUserSnap.data() : {}) as Record<
      string,
      unknown
    >;
    const adminName = clampStr(
      String(adminUserData.username || ADMIN_AUTHOR_PROFILE.username),
      VALIDATION_LIMITS.usernameMax,
    );
    const adminPhoto = clampStr(
      String(adminUserData.photoUrl || ''),
      VALIDATION_LIMITS.photoUrlMax,
    );

    let wroteAny = false;

    // Batch 1: Add missing starter vehicles only (never delete or overwrite existing records)
    currentPath = 'vehicles';
    const batchVehicles = writeBatch(db);
    let batchVehiclesCount = 0;

    STARTER_VEHICLES.forEach((v, idx) => {
      const snap = vehicleSnaps[idx];
      const ref = doc(db, 'vehicles', v.id);
      if (!snap.exists()) {
        batchVehicles.set(ref, {
          id: v.id,
          year: v.year,
          make: v.make,
          model: v.model,
          engine: v.engine,
          trim: v.trim,
          bodyStyle: v.bodyStyle,
          problemCount: v.problemCount,
          guideCount: v.guideCount,
          createdBy: adminUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batchVehiclesCount += 1;
      }
    });

    if (batchVehiclesCount > 0) {
      await batchVehicles.commit();
      wroteAny = true;
    }

    // Batch 2: Starter problems (vehicles now exist for exists() rule)
    currentPath = 'problems';
    const batchProblems = writeBatch(db);
    let batchProblemsCount = 0;

    STARTER_PROBLEMS.forEach((p, idx) => {
      const snap = problemSnaps[idx];
      const ref = doc(db, 'problems', p.id);
      if (!snap.exists()) {
        batchProblems.set(ref, {
          id: p.id,
          vehicleId: p.vehicleId,
          category: p.category,
          title: p.title,
          symptoms: p.symptoms,
          ...(p.symptomTags ? { symptomTags: p.symptomTags } : {}),
          dtcCodes: p.dtcCodes,
          severity: p.severity,
          fixCount: p.fixCount,
          createdBy: adminUid,
          createdByName: adminName,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batchProblemsCount += 1;
      }
    });

    if (batchProblemsCount > 0) {
      await batchProblems.commit();
      wroteAny = true;
    }

    // Batch 3: Starter repair guides + starter help questions + seed sentinel
    currentPath = 'guides';
    const batchGuides = writeBatch(db);
    let batchGuidesCount = 0;

    STARTER_GUIDES.forEach((g, idx) => {
      const snap = guideSnaps[idx];
      const summarySnap = summarySnaps[idx];
      const ref = doc(db, 'guides', g.id);
      if (!snap.exists()) {
        const useAdminLabel = g.authorName === 'Admin';
        const resolvedAuthorName = useAdminLabel ? 'Admin' : adminName;
        const resolvedAuthorPhoto = useAdminLabel ? '' : adminPhoto;
        batchGuides.set(ref, {
          id: g.id,
          vehicleId: g.vehicleId,
          problemId: g.problemId,
          vehicleLabel: g.vehicleLabel,
          problemTitle: g.problemTitle,
          category: g.category,
          authorId: adminUid,
          authorName: resolvedAuthorName,
          authorPhotoUrl: resolvedAuthorPhoto,
          authorReputation: g.authorReputation,
          authorVerified: false,
          title: g.title,
          summary: g.summary,
          difficulty: g.difficulty,
          estimatedTime: g.estimatedTime,
          tools: g.tools,
          parts: g.parts,
          steps: g.steps,
          photos: g.photos,
          ratingSum: g.ratingSum,
          ratingCount: g.ratingCount,
          averageRating: g.averageRating,
          helpfulCount: g.helpfulCount,
          commentCount: g.commentCount,
          isVerifiedGuide: g.isVerifiedGuide,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batchGuides.set(
          doc(db, 'guide_summaries', g.id),
          buildGuideSummaryPayload(
            {
              ...g,
              authorId: adminUid,
              authorName: resolvedAuthorName,
              authorPhotoUrl: resolvedAuthorPhoto,
              authorVerified: false,
              stepCount: g.steps.length,
              photoCount: g.photos.length,
            },
            { createdAt: serverTimestamp(), updatedAt: serverTimestamp() },
          ),
        );
        batchGuidesCount += 2;
      } else if (!summarySnap || !summarySnap.exists()) {
        // Existing guide is preserved untouched; only create its missing card summary.
        const existing = mapGuide(snap.id, snap.data() as Record<string, unknown>);
        batchGuides.set(
          doc(db, 'guide_summaries', g.id),
          buildGuideSummaryPayload(
            {
              ...existing,
              stepCount: existing.steps.length,
              photoCount: existing.photos.length,
            },
            { createdAt: serverTimestamp(), updatedAt: serverTimestamp() },
          ),
        );
        batchGuidesCount += 1;
      }
    });

    STARTER_HELP_QUESTIONS.forEach((q, idx) => {
      const snap = helpQuestionSnaps[idx];
      if (!snap.exists()) {
        batchGuides.set(doc(db, 'help_questions', q.id), {
          id: q.id,
          vehicleId: q.vehicleId,
          vehicleLabel: q.vehicleLabel,
          category: q.category,
          dtcCode: q.dtcCode,
          symptomTag: q.symptomTag,
          title: q.title,
          details: q.details,
          authorId: q.authorId,
          authorName: q.authorName,
          authorVerified: q.authorVerified,
          status: q.status,
          answerCount: q.answerCount,
          acceptedAnswerId: q.acceptedAnswerId,
          acceptedSolverId: q.acceptedSolverId,
          acceptedSolverName: q.acceptedSolverName,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batchGuidesCount += 1;
      }
    });

    currentPath = 'meta/seed';
    if (!metaSnap.exists()) {
      batchGuides.set(doc(db, 'meta', 'seed'), {
        seeded: true,
        seededBy: adminUid,
        seededAt: serverTimestamp(),
      });
      batchGuidesCount += 1;
    } else if (force) {
      batchGuides.update(doc(db, 'meta', 'seed'), {
        seeded: true,
        seededBy: adminUid,
        seededAt: serverTimestamp(),
      });
      batchGuidesCount += 1;
    }

    if (batchGuidesCount > 0) {
      await batchGuides.commit();
      wroteAny = true;
    }

    const cleaned = await cleanupRemovedStarterDataAndResetStats();
    if (cleaned) {
      wroteAny = true;
    }

    const migrated = await migrateStarterAuthorToAdmin(adminUid);
    if (migrated) {
      wroteAny = true;
    }

    return wroteAny;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, currentPath);
  }
}

/**
 * Ensures a starter vehicle/problem exists in Firestore if a non-admin member
 * posts a problem or fix before an admin has run the one-time full catalog sync.
 */
async function ensureVehicleInFirestore(vehicle: Vehicle, actingUid: string): Promise<void> {
  const path = `vehicles/${vehicle.id}`;
  try {
    const snap = await getDoc(doc(db, 'vehicles', vehicle.id));
    if (!snap.exists()) {
      await setDoc(doc(db, 'vehicles', vehicle.id), {
        id: vehicle.id,
        year: vehicle.year,
        make: clampStr(vehicle.make, VALIDATION_LIMITS.makeMax),
        model: clampStr(vehicle.model, VALIDATION_LIMITS.modelMax),
        engine: clampStr(vehicle.engine, VALIDATION_LIMITS.engineMax),
        trim: clampStr(vehicle.trim, VALIDATION_LIMITS.trimMax),
        bodyStyle: clampStr(vehicle.bodyStyle, 40),
        problemCount: 0,
        guideCount: 0,
        createdBy: actingUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

async function ensureProblemInFirestore(
  problem: Problem,
  vehicle: Vehicle,
  actingUid: string,
  actingName: string,
): Promise<void> {
  await ensureVehicleInFirestore(vehicle, actingUid);
  const path = `problems/${problem.id}`;
  try {
    const snap = await getDoc(doc(db, 'problems', problem.id));
    if (!snap.exists()) {
      await setDoc(doc(db, 'problems', problem.id), {
        id: problem.id,
        vehicleId: problem.vehicleId,
        category: problem.category,
        title: clampStr(problem.title, VALIDATION_LIMITS.problemTitleMax),
        symptoms: clampStr(problem.symptoms, VALIDATION_LIMITS.symptomsMax),
        dtcCodes: problem.dtcCodes.slice(0, VALIDATION_LIMITS.dtcCodesMax),
        severity: problem.severity,
        fixCount: 0,
        createdBy: actingUid,
        createdByName: clampStr(actingName, 50),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------------------------------------------------------------------------
// Catalog Queries (Vehicles, Problems, Guides, Settings)
// ---------------------------------------------------------------------------
let cachedBlockedTerms: string[] = [];

export interface CachedSiteControls {
  readOnlyMode: boolean;
  pauseNewGuides: boolean;
  pauseNewComments: boolean;
  pauseNewQuestions: boolean;
  requireApprovalNewUsers: boolean;
  newUserApprovalDays: number;
  approvalFlaggedKeywords: string[];
  newMemberDailyGuideCap: number;
  newMemberCapDays: number;
  blockedEmailDomains: string[];
  flagExternalLinks: boolean;
  preventDuplicatePosts: boolean;
}

let cachedSiteControls: CachedSiteControls = {
  readOnlyMode: false,
  pauseNewGuides: false,
  pauseNewComments: false,
  pauseNewQuestions: false,
  requireApprovalNewUsers: false,
  newUserApprovalDays: 7,
  approvalFlaggedKeywords: [],
  newMemberDailyGuideCap: 0,
  newMemberCapDays: 7,
  blockedEmailDomains: [],
  flagExternalLinks: false,
  preventDuplicatePosts: true,
};

export function normalizeDomainList(domains: string[]): string[] {
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const raw of domains) {
    const d = String(raw || '')
      .trim()
      .toLowerCase()
      .replace(/^@+/, '')
      .slice(0, VALIDATION_LIMITS.blockedTermMax);
    if (d.length < 3 || !d.includes('.') || seen.has(d)) continue;
    seen.add(d);
    clean.push(d);
    if (clean.length >= VALIDATION_LIMITS.blockedTermsMax) break;
  }
  return clean;
}

export function setCachedSiteControls(next: Partial<CachedSiteControls>): void {
  cachedSiteControls = {
    readOnlyMode: Boolean(next.readOnlyMode),
    pauseNewGuides: Boolean(next.pauseNewGuides),
    pauseNewComments: Boolean(next.pauseNewComments),
    pauseNewQuestions: Boolean(next.pauseNewQuestions),
    requireApprovalNewUsers: Boolean(next.requireApprovalNewUsers),
    newUserApprovalDays: Math.min(365, Math.max(0, Math.round(Number(next.newUserApprovalDays ?? 7)))),
    approvalFlaggedKeywords: normalizeBlockedTerms(next.approvalFlaggedKeywords || []),
    newMemberDailyGuideCap: Math.min(100, Math.max(0, Math.round(Number(next.newMemberDailyGuideCap ?? 0)))),
    newMemberCapDays: Math.min(365, Math.max(0, Math.round(Number(next.newMemberCapDays ?? 7)))),
    blockedEmailDomains: normalizeDomainList(next.blockedEmailDomains || []),
    flagExternalLinks: Boolean(next.flagExternalLinks),
    preventDuplicatePosts: next.preventDuplicatePosts !== false,
  };
}

export function getCachedSiteControls(): CachedSiteControls {
  return cachedSiteControls;
}

export function isEmailDomainBlocked(email: string | null | undefined): boolean {
  if (!email || !cachedSiteControls.blockedEmailDomains.length) return false;
  const parts = email.trim().toLowerCase().split('@');
  if (parts.length !== 2) return false;
  const domain = parts[1];
  return cachedSiteControls.blockedEmailDomains.some(
    (blocked) => domain === blocked || domain.endsWith(`.${blocked}`),
  );
}

export function evaluateSubmissionGuardrails(input: {
  author?: UserPublicProfile;
  text: string;
  isStaff?: boolean;
}): { requiresApproval: boolean; reasons: string[] } {
  if (input.isStaff) return { requiresApproval: false, reasons: [] };
  const reasons: string[] = [];

  if (cachedSiteControls.requireApprovalNewUsers && input.author?.joinedAt) {
    const joinedMs = Date.parse(input.author.joinedAt);
    const windowMs = cachedSiteControls.newUserApprovalDays * 24 * 60 * 60 * 1000;
    if (Number.isFinite(joinedMs) && windowMs > 0 && Date.now() - joinedMs < windowMs) {
      reasons.push(`New member (${cachedSiteControls.newUserApprovalDays}-day review window)`);
    }
  }

  const flaggedKeyword = findBlockedTermMatch(input.text, cachedSiteControls.approvalFlaggedKeywords);
  if (flaggedKeyword) {
    reasons.push(`Contains flagged keyword: "${flaggedKeyword}"`);
  }

  if (cachedSiteControls.flagExternalLinks && /https?:\/\/|www\./i.test(input.text)) {
    reasons.push('Contains external link');
  }

  return {
    requiresApproval: reasons.length > 0,
    reasons,
  };
}

export function isSafeAnnouncementLink(raw: string | undefined): boolean {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return false;
  if (trimmed.length > VALIDATION_LIMITS.announcementLinkMax) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function normalizeBlockedTerms(terms: string[]): string[] {
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const raw of terms) {
    const t = String(raw || '')
      .trim()
      .toLowerCase()
      .slice(0, VALIDATION_LIMITS.blockedTermMax);
    if (t.length < 2 || seen.has(t)) continue;
    seen.add(t);
    clean.push(t);
    if (clean.length >= VALIDATION_LIMITS.blockedTermsMax) break;
  }
  return clean;
}

export function setCachedBlockedTerms(terms: string[]): void {
  cachedBlockedTerms = normalizeBlockedTerms(terms);
}

export function findBlockedTermMatch(text: string, terms: string[] = cachedBlockedTerms): string | null {
  if (!terms.length || !text) return null;
  const hay = text.toLowerCase();
  for (const term of terms) {
    if (term && hay.includes(term)) {
      return term;
    }
  }
  return null;
}

function assertSubmissionAllowed(
  author: UserPublicProfile | undefined,
  text: string,
  kind: 'guide' | 'comment' | 'question' | 'answer',
): void {
  if (cachedSiteControls.readOnlyMode) {
    throw new Error('The site is currently in read-only mode. Posting is temporarily paused.');
  }
  if (kind === 'guide' && cachedSiteControls.pauseNewGuides) {
    throw new Error('New repair guide submissions are temporarily paused by an administrator.');
  }
  if (kind === 'comment' && cachedSiteControls.pauseNewComments) {
    throw new Error('New comments are temporarily paused by an administrator.');
  }
  if ((kind === 'question' || kind === 'answer') && cachedSiteControls.pauseNewQuestions) {
    throw new Error('Needs Help Q&A posting is temporarily paused by an administrator.');
  }
  if (author?.isMuted) {
    throw new Error('Your posting privileges are temporarily restricted.');
  }
  const match = findBlockedTermMatch(text);
  if (match) {
    throw new Error(
      'Your submission contains a blocked word or spam link and could not be posted.',
    );
  }
}

const SCHEDULE_ISO_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})?$/;

export function normalizeScheduleIso(raw: string | undefined | null): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed || trimmed.length > VALIDATION_LIMITS.announcementScheduleMax) return '';
  if (!SCHEDULE_ISO_REGEX.test(trimmed)) return '';
  const ts = Date.parse(trimmed);
  if (!Number.isFinite(ts)) return '';
  return new Date(ts).toISOString();
}

export function isAnnouncementActiveNow(
  settings: Pick<SiteSettings, 'announcement' | 'announcementStartsAt' | 'announcementEndsAt'> | null | undefined,
  nowMs: number = Date.now(),
): boolean {
  if (!settings || !settings.announcement.trim()) return false;
  if (settings.announcementStartsAt) {
    const startTs = Date.parse(settings.announcementStartsAt);
    if (Number.isFinite(startTs) && nowMs < startTs) return false;
  }
  if (settings.announcementEndsAt) {
    const endTs = Date.parse(settings.announcementEndsAt);
    if (Number.isFinite(endTs) && nowMs >= endTs) return false;
  }
  return true;
}

export async function fetchSiteSettings(): Promise<SiteSettings | null> {
  const path = 'settings/site';
  try {
    const snap = await getDoc(doc(db, 'settings', 'site'));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    const rawBlocked = Array.isArray(data.blockedTerms)
      ? (data.blockedTerms as unknown[]).map((t) => String(t || ''))
      : [];
    const blockedTerms = normalizeBlockedTerms(rawBlocked);
    cachedBlockedTerms = blockedTerms;

    const approvalFlaggedKeywords = normalizeBlockedTerms(
      Array.isArray(data.approvalFlaggedKeywords)
        ? (data.approvalFlaggedKeywords as unknown[]).map((t) => String(t || ''))
        : [],
    );
    const blockedEmailDomains = normalizeDomainList(
      Array.isArray(data.blockedEmailDomains)
        ? (data.blockedEmailDomains as unknown[]).map((t) => String(t || ''))
        : [],
    );

    const rawTone = String(data.announcementTone || 'info');
    const announcementTone: AnnouncementTone =
      rawTone === 'warning' || rawTone === 'urgent' ? rawTone : 'info';
    const rawLink = String(data.announcementLink || '').trim();
    const announcementStartsAt = normalizeScheduleIso(String(data.announcementStartsAt || ''));
    const announcementEndsAt = normalizeScheduleIso(String(data.announcementEndsAt || ''));
    const rawFeatured = Array.isArray(data.featuredGuideIds)
      ? (data.featuredGuideIds as unknown[])
          .map((id) => String(id || '').trim())
          .filter((id) => id.length > 0 && VALIDATION_LIMITS.idPattern.test(id))
          .slice(0, VALIDATION_LIMITS.featuredGuidesMax)
      : [];

    const readOnlyMode = Boolean(data.readOnlyMode);
    const pauseNewGuides = Boolean(data.pauseNewGuides);
    const pauseNewComments = Boolean(data.pauseNewComments);
    const pauseNewQuestions = Boolean(data.pauseNewQuestions);
    const requireApprovalNewUsers = Boolean(data.requireApprovalNewUsers);
    const newUserApprovalDays = Math.min(
      365,
      Math.max(0, Math.round(Number(data.newUserApprovalDays ?? 7))),
    );
    const newMemberDailyGuideCap = Math.min(
      100,
      Math.max(0, Math.round(Number(data.newMemberDailyGuideCap ?? 0))),
    );
    const newMemberCapDays = Math.min(
      365,
      Math.max(0, Math.round(Number(data.newMemberCapDays ?? 7))),
    );
    const flagExternalLinks = Boolean(data.flagExternalLinks);
    const preventDuplicatePosts = data.preventDuplicatePosts !== false;

    setCachedSiteControls({
      readOnlyMode,
      pauseNewGuides,
      pauseNewComments,
      pauseNewQuestions,
      requireApprovalNewUsers,
      newUserApprovalDays,
      approvalFlaggedKeywords,
      newMemberDailyGuideCap,
      newMemberCapDays,
      blockedEmailDomains,
      flagExternalLinks,
      preventDuplicatePosts,
    });

    return {
      announcement: String(data.announcement || ''),
      announcementTone,
      announcementLink: isSafeAnnouncementLink(rawLink) ? rawLink : '',
      announcementStartsAt,
      announcementEndsAt,
      allowCommunityVehicles: data.allowCommunityVehicles !== false,
      maintenanceNotice: Boolean(data.maintenanceNotice),
      readOnlyMode,
      pauseNewGuides,
      pauseNewComments,
      pauseNewQuestions,
      featuredGuideIds: rawFeatured,
      contactEmail: String(data.contactEmail || ''),
      safetyNotice: String(data.safetyNotice || ''),
      blockedTerms,
      requireApprovalNewUsers,
      newUserApprovalDays,
      approvalFlaggedKeywords,
      newMemberDailyGuideCap,
      newMemberCapDays,
      blockedEmailDomains,
      flagExternalLinks,
      preventDuplicatePosts,
      heroHeadline: String(data.heroHeadline || ''),
      heroSubtitle: String(data.heroSubtitle || ''),
      showLeaderboardSection: data.showLeaderboardSection !== false,
      showWalletSavings: data.showWalletSavings !== false,
      termsOverride: String(data.termsOverride || ''),
      privacyOverride: String(data.privacyOverride || ''),
      leaderboardExcludedUids: Array.isArray(data.leaderboardExcludedUids)
        ? (data.leaderboardExcludedUids as unknown[])
            .map((id) => String(id || '').trim())
            .filter((id) => id.length > 0 && VALIDATION_LIMITS.idPattern.test(id))
            .slice(0, 100)
        : [],
      brandAccentPreset:
        data.brandAccentPreset === 'red' ||
        data.brandAccentPreset === 'cobalt' ||
        data.brandAccentPreset === 'amber'
          ? data.brandAccentPreset
          : 'orange',
      heroImageUrl: String(data.heroImageUrl || ''),
      footerTagline: String(data.footerTagline || ''),
      guideCollectionsJson: String(data.guideCollectionsJson || ''),
      scheduledSwitchesJson: String(data.scheduledSwitchesJson || ''),
      updatedBy: String(data.updatedBy || ''),
      updatedAt: toIsoString(data.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

let cachedAdminOwnerUid: string | null = null;

function isLegacyOrPlaceholderAuthorId(uid: string): boolean {
  const clean = String(uid || '').trim();
  return !clean || clean === LEGACY_SEED_AUTHOR_ID || clean === ADMIN_AUTHOR_PROFILE.uid;
}

export function isAdminOrTrailRiderAuthor(
  authorId: string,
  authorName: string,
  adminOwnerUid: string | null,
  resolvedUsername?: string,
): boolean {
  const cleanId = String(authorId || '').trim();
  const cleanName = String(authorName || '').trim().toLowerCase();
  const cleanResolved = String(resolvedUsername || '').trim().toLowerCase();
  return Boolean(
    (adminOwnerUid && cleanId === adminOwnerUid) ||
      cleanId === LEGACY_SEED_AUTHOR_ID ||
      cleanId === ADMIN_AUTHOR_PROFILE.uid ||
      cleanName === 'admin' ||
      cleanName === 'trail rider' ||
      cleanName === 'kevin' ||
      cleanName === 'arthur_ase_master' ||
      cleanResolved === 'trail rider' ||
      cleanResolved === 'admin',
  );
}

async function enrichGuidesWithSharedAuthorRep(
  guides: RepairGuide[],
  seedOwnerUid?: string | null,
): Promise<RepairGuide[]> {
  if (guides.length === 0) return guides;

  let resolvedAdminUid =
    seedOwnerUid && !isLegacyOrPlaceholderAuthorId(seedOwnerUid)
      ? seedOwnerUid.trim()
      : cachedAdminOwnerUid;

  if (!resolvedAdminUid) {
    const inferred = guides.find(
      (g) =>
        !isLegacyOrPlaceholderAuthorId(g.authorId) &&
        ['admin', 'trail rider', 'kevin', 'arthur_ase_master'].includes(
          String(g.authorName || '').trim().toLowerCase(),
        ),
    );
    if (inferred) {
      resolvedAdminUid = inferred.authorId.trim();
    }
  }

  if (resolvedAdminUid) {
    cachedAdminOwnerUid = resolvedAdminUid;
  }

  const authorIdsToFetch = new Set<string>();
  if (resolvedAdminUid) authorIdsToFetch.add(resolvedAdminUid);
  for (const g of guides) {
    if (!isLegacyOrPlaceholderAuthorId(g.authorId)) {
      authorIdsToFetch.add(g.authorId.trim());
    }
    if (authorIdsToFetch.size >= 25) break;
  }

  const profileMap = new Map<string, { username: string; reputationScore: number }>();
  await Promise.all(
    Array.from(authorIdsToFetch).map(async (uid) => {
      try {
        const snap = await getDoc(doc(db, 'users', uid));
        if (snap.exists()) {
          const d = snap.data() as Record<string, unknown>;
          profileMap.set(uid, {
            username: String(d.username || ''),
            reputationScore: Math.max(0, Math.round(Number(d.reputationScore || 0))),
          });
        }
      } catch {
        // Non-fatal: fall back to guide's snapshotted authorReputation
      }
    }),
  );

  // If admin UID still wasn't known, match by resolved profile username ("Trail Rider" / "Admin")
  if (!resolvedAdminUid) {
    for (const [uid, info] of profileMap.entries()) {
      const uname = info.username.trim().toLowerCase();
      if (uname === 'trail rider' || uname === 'admin') {
        resolvedAdminUid = uid;
        cachedAdminOwnerUid = uid;
        break;
      }
    }
  }

  const adminProfile = resolvedAdminUid ? profileMap.get(resolvedAdminUid) : undefined;

  return guides.map((g) => {
    const profile = profileMap.get(g.authorId.trim());
    if (isAdminOrTrailRiderAuthor(g.authorId, g.authorName, resolvedAdminUid, profile?.username)) {
      return {
        ...g,
        authorId: resolvedAdminUid || g.authorId,
        authorName: 'Admin',
        authorPhotoUrl: '',
        authorReputation: adminProfile
          ? adminProfile.reputationScore
          : profile
            ? profile.reputationScore
            : g.authorReputation,
      };
    }
    if (profile) {
      return {
        ...g,
        authorReputation: profile.reputationScore,
      };
    }
    return g;
  });
}

export async function fetchCatalogData(): Promise<{
  vehicles: Vehicle[];
  problems: Problem[];
  guides: RepairGuide[];
  isUsingStarterPreview: boolean;
}> {
  let dbVehicles: Vehicle[] = [];
  let dbProblems: Problem[] = [];
  let dbGuides: RepairGuide[] = [];

  const [vRes, pRes, summaryRes, metaRes] = await Promise.all([
    getDocs(query(collection(db, 'vehicles'), orderBy('year', 'desc'), limit(150))).catch((error) => {
      handleFirestoreError(error, OperationType.LIST, 'vehicles');
    }),
    getDocs(query(collection(db, 'problems'), orderBy('fixCount', 'desc'), limit(300))).catch((error) => {
      handleFirestoreError(error, OperationType.LIST, 'problems');
    }),
    getDocs(query(collection(db, 'guide_summaries'), orderBy('averageRating', 'desc'), limit(200))).catch(() => null),
    getDoc(doc(db, 'meta', 'seed')).catch(() => null),
  ]);

  dbVehicles = vRes.docs.map((d) => mapVehicle(d.id, d.data() as Record<string, unknown>));

  dbProblems = pRes.docs.map((d) => mapProblem(d.id, d.data() as Record<string, unknown>));

  if (summaryRes && summaryRes.docs.length > 0) {
    dbGuides = summaryRes.docs.map((d) => mapGuideSummary(d.id, d.data() as Record<string, unknown>));
    // Guard against unindexed live guides (e.g. guides saved without a matching guide_summaries doc)
    const indexedProblemIds = new Set(dbGuides.map((g) => g.problemId));
    const hasUnindexedProblemFix = dbProblems.some(
      (p) => p.fixCount > 0 && !indexedProblemIds.has(p.id),
    );
    const missingCoilGuide = !dbGuides.some((g) => g.id === 'guide_audi_a4_coils_1');
    if (hasUnindexedProblemFix || missingCoilGuide) {
      try {
        const fullGuidesSnap = await getDocs(query(collection(db, 'guides'), limit(200)));
        const existingGuideIds = new Set(dbGuides.map((g) => g.id));
        for (const d of fullGuidesSnap.docs) {
          if (!existingGuideIds.has(d.id)) {
            dbGuides.push(mapGuide(d.id, d.data() as Record<string, unknown>));
            existingGuideIds.add(d.id);
          }
        }
      } catch {
        // Non-fatal: keep indexed guides visible
      }
    }
  } else {
    // Seamless fallback before guide_summaries has been backfilled
    const gRes = await getDocs(
      query(collection(db, 'guides'), orderBy('averageRating', 'desc'), limit(200)),
    ).catch((error) => {
      handleFirestoreError(error, OperationType.LIST, 'guides');
    });
    dbGuides = gRes.docs.map((d) => mapGuide(d.id, d.data() as Record<string, unknown>));
  }

  const metaSeeded = Boolean(metaRes && metaRes.exists());
  const metaSeedOwnerUid = metaSeeded
    ? String((metaRes?.data() as Record<string, unknown> | undefined)?.seededBy || '').trim() || null
    : null;

  const prioritizeMainVehicle = (list: Vehicle[]): Vehicle[] => {
    const main = list.find((v) => v.id === MAIN_VEHICLE_ID);
    if (!main) return list;
    return [main, ...list.filter((v) => v.id !== MAIN_VEHICLE_ID)];
  };

  // Ensure the 2.0T Ignition Coil Pack P0300/P0301 guide and problem are never absent
  const ensureCoilMisfireFallback = async (
    currentProblems: Problem[],
    currentGuides: RepairGuide[],
  ): Promise<{ problems: Problem[]; guides: RepairGuide[] }> => {
    const hasCoilProb = currentProblems.some((p) => p.id === 'prob_audi_a4_coil_misfire');
    const hasCoilGuide = currentGuides.some((g) => g.id === 'guide_audi_a4_coils_1');
    if (hasCoilProb && hasCoilGuide) {
      return { problems: currentProblems, guides: currentGuides };
    }
    const { STARTER_PROBLEMS, STARTER_GUIDES } = await loadSeedCatalog();
    const nextProblems = hasCoilProb
      ? currentProblems
      : [
          ...currentProblems,
          ...STARTER_PROBLEMS.filter((p) => p.id === 'prob_audi_a4_coil_misfire'),
        ];
    const nextGuides = hasCoilGuide
      ? currentGuides
      : [
          ...currentGuides,
          ...STARTER_GUIDES.filter((g) => g.id === 'guide_audi_a4_coils_1'),
        ];
    return { problems: nextProblems, guides: nextGuides };
  };

  const hasEverydaySeeded = dbVehicles.some(
    (v) => v.id === EVERYDAY_STARTER_SENTINEL_VEHICLE_ID,
  );

  if (!metaSeeded || !hasEverydaySeeded) {
    const { STARTER_VEHICLES, STARTER_PROBLEMS, STARTER_GUIDES } = await loadSeedCatalog();
    const vMap = new Map<string, Vehicle>();
    for (const sv of STARTER_VEHICLES) vMap.set(sv.id, sv);
    for (const dv of dbVehicles) vMap.set(dv.id, dv);

    const pMap = new Map<string, Problem>();
    for (const sp of STARTER_PROBLEMS) pMap.set(sp.id, sp);
    for (const dp of dbProblems) pMap.set(dp.id, dp);

    const gMap = new Map<string, RepairGuide>();
    for (const sg of STARTER_GUIDES) gMap.set(sg.id, sg);
    for (const dg of dbGuides) gMap.set(dg.id, dg);

    const enrichedGuides = await enrichGuidesWithSharedAuthorRep(
      Array.from(gMap.values()),
      metaSeedOwnerUid,
    );

    return {
      vehicles: prioritizeMainVehicle(Array.from(vMap.values())),
      problems: Array.from(pMap.values()),
      guides: enrichedGuides,
      isUsingStarterPreview: !metaSeeded,
    };
  }

  // Only dynamically load starter fallback when main vehicle/problems/guides are actually missing
  const hasMainVehicle = dbVehicles.some((v) => v.id === MAIN_VEHICLE_ID);
  const hasMainProblem = dbProblems.some((p) => p.vehicleId === MAIN_VEHICLE_ID);
  const hasMainGuide = dbGuides.some((g) => g.vehicleId === MAIN_VEHICLE_ID);

  if (!hasMainVehicle || !hasMainProblem || !hasMainGuide) {
    const { STARTER_VEHICLES, STARTER_PROBLEMS, STARTER_GUIDES } = await loadSeedCatalog();
    const pMap = new Map<string, Problem>();
    for (const sp of STARTER_PROBLEMS.filter((p) => p.vehicleId === MAIN_VEHICLE_ID)) {
      pMap.set(sp.id, sp);
    }
    for (const dp of dbProblems) pMap.set(dp.id, dp);

    const gMap = new Map<string, RepairGuide>();
    for (const sg of STARTER_GUIDES.filter((g) => g.vehicleId === MAIN_VEHICLE_ID)) {
      gMap.set(sg.id, sg);
    }
    for (const dg of dbGuides) gMap.set(dg.id, dg);

    const enrichedGuides = await enrichGuidesWithSharedAuthorRep(
      Array.from(gMap.values()),
      metaSeedOwnerUid,
    );

    if (!hasMainVehicle) {
      const mainVehs = STARTER_VEHICLES.filter((v) => v.id === MAIN_VEHICLE_ID);
      return {
        vehicles: prioritizeMainVehicle([...mainVehs, ...dbVehicles]),
        problems: Array.from(pMap.values()),
        guides: enrichedGuides,
        isUsingStarterPreview: false,
      };
    }

    return {
      vehicles: prioritizeMainVehicle(dbVehicles),
      problems: Array.from(pMap.values()),
      guides: enrichedGuides,
      isUsingStarterPreview: false,
    };
  }

  const guaranteed = await ensureCoilMisfireFallback(dbProblems, dbGuides);
  const enrichedGuides = await enrichGuidesWithSharedAuthorRep(
    guaranteed.guides,
    metaSeedOwnerUid,
  );

  return {
    vehicles: prioritizeMainVehicle(dbVehicles),
    problems: guaranteed.problems,
    guides: enrichedGuides,
    isUsingStarterPreview: false,
  };
}

export class DuplicateVehicleError extends Error {
  existingVehicle: Vehicle;

  constructor(existingVehicle: Vehicle) {
    super(`${formatVehicleTitle(existingVehicle)} is already listed in the catalog.`);
    this.name = 'DuplicateVehicleError';
    this.existingVehicle = existingVehicle;
  }
}

export async function findExistingVehicleInFirestore(candidate: {
  year: number;
  make: string;
  model: string;
  engine?: string;
}): Promise<Vehicle | null> {
  const cleanYear = Math.min(2030, Math.max(1950, Math.round(candidate.year)));
  const { STARTER_VEHICLES } = await loadSeedCatalog();
  const candidates: Vehicle[] = [...STARTER_VEHICLES];
  try {
    const snap = await getDocs(
      query(collection(db, 'vehicles'), where('year', '==', cleanYear), limit(100)),
    );
    for (const d of snap.docs) {
      if (REMOVED_VEHICLE_ID_SET.has(d.id)) continue;
      if (!candidates.some((c) => c.id === d.id)) {
        candidates.push(mapVehicle(d.id, d.data() as Record<string, unknown>));
      }
    }
  } catch {
    // Fallback to starter catalog match if offline/unavailable
  }
  const { exactMatch } = findMatchingCatalogVehicles(candidates, candidate);
  return exactMatch;
}

export async function createVehicle(
  input: {
    year: number;
    make: string;
    model: string;
    engine: string;
    trim: string;
    bodyStyle: string;
  },
  uid: string,
): Promise<Vehicle> {
  const cleanYear = Math.min(2030, Math.max(1950, Math.round(input.year || 0)));
  if (!Number.isFinite(input.year) || input.year < 1950 || input.year > 2030) {
    throw new Error('Vehicle year must be between 1950 and 2030.');
  }
  const cleanMake = clampStr(cleanVehicleField(input.make), VALIDATION_LIMITS.makeMax);
  const cleanModel = clampStr(cleanVehicleField(input.model), VALIDATION_LIMITS.modelMax);
  const cleanEngine = clampStr(cleanVehicleField(input.engine), VALIDATION_LIMITS.engineMax);
  const cleanTrim = clampStr(cleanVehicleField(input.trim), VALIDATION_LIMITS.trimMax);
  const cleanBodyStyle = clampStr(cleanVehicleField(input.bodyStyle || 'Sedan'), 40) || 'Sedan';

  if (!cleanMake || !cleanModel) {
    throw new Error('Vehicle make and model are required.');
  }

  const existing = await findExistingVehicleInFirestore({
    year: cleanYear,
    make: cleanMake,
    model: cleanModel,
    engine: cleanEngine,
  });
  if (existing) {
    throw new DuplicateVehicleError(existing);
  }

  const id = makeSafeId('veh');
  const path = `vehicles/${id}`;
  const payload = {
    id,
    year: cleanYear,
    make: cleanMake,
    model: cleanModel,
    engine: cleanEngine,
    trim: cleanTrim,
    bodyStyle: cleanBodyStyle,
    problemCount: 0,
    guideCount: 0,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'vehicles', id), payload);
    return {
      ...payload,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createProblem(
  vehicle: Vehicle,
  input: {
    category: ProblemCategory;
    title: string;
    symptoms: string;
    symptomTags?: SymptomTag[];
    dtcCodes: string[];
    severity: ProblemSeverity;
  },
  user: UserPublicProfile,
): Promise<Problem> {
  await ensureVehicleInFirestore(vehicle, user.uid);
  const id = makeSafeId('prob');
  const path = `problems/${id}`;
  const cleanTitle = clampStr(cleanVehicleField(input.title), VALIDATION_LIMITS.problemTitleMax);
  if (cleanTitle.length < VALIDATION_LIMITS.problemTitleMin) {
    throw new Error('Problem title must be at least 4 characters.');
  }

  const cleanCodes = input.dtcCodes
    .map((c) => c.trim().toUpperCase().slice(0, 12))
    .filter(Boolean)
    .slice(0, VALIDATION_LIMITS.dtcCodesMax);

  const cleanTags = (input.symptomTags || []).slice(0, 7);
  const safeCreatorName = clampStr(user.username || 'Community Member', 50) || 'Community Member';

  const batch = writeBatch(db);
  batch.set(doc(db, 'problems', id), {
    id,
    vehicleId: vehicle.id,
    category: input.category,
    title: cleanTitle,
    symptoms: clampStr(input.symptoms, VALIDATION_LIMITS.symptomsMax),
    ...(cleanTags.length > 0 ? { symptomTags: cleanTags } : {}),
    dtcCodes: cleanCodes,
    severity: input.severity,
    fixCount: 0,
    createdBy: user.uid,
    createdByName: safeCreatorName,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    const vSnap = await getDoc(doc(db, 'vehicles', vehicle.id));
    if (vSnap.exists()) {
      const currentCount = Number((vSnap.data() as Record<string, unknown>).problemCount || 0);
      batch.update(doc(db, 'vehicles', vehicle.id), {
        problemCount: currentCount + 1,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return {
      id,
      vehicleId: vehicle.id,
      category: input.category,
      title: cleanTitle,
      symptoms: clampStr(input.symptoms, VALIDATION_LIMITS.symptomsMax),
      ...(cleanTags.length > 0 ? { symptomTags: cleanTags } : {}),
      dtcCodes: cleanCodes,
      severity: input.severity,
      fixCount: 0,
      createdBy: user.uid,
      createdByName: safeCreatorName,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/**
 * Guarantees that a catalog vehicle has at least one catalog problem linked in Firestore
 * (or creates the user-specified problem if provided) so members can immediately post fixes.
 */
export async function ensureVehicleHasCatalogProblem(
  vehicle: Vehicle,
  user: UserPublicProfile,
  optionalProblem?: {
    category?: ProblemCategory;
    title?: string;
    symptoms?: string;
    symptomTags?: SymptomTag[];
    dtcCodes?: string[];
    severity?: ProblemSeverity;
  },
): Promise<{ problem: Problem; wasCreated: boolean }> {
  await ensureVehicleInFirestore(vehicle, user.uid);

  const { STARTER_PROBLEMS } = await loadSeedCatalog();
  const existingFromStarter = STARTER_PROBLEMS.filter((p) => p.vehicleId === vehicle.id);
  let existingFromDb: Problem[] = [];
  try {
    const snap = await getDocs(
      query(collection(db, 'problems'), where('vehicleId', '==', vehicle.id), limit(50)),
    );
    existingFromDb = snap.docs
      .filter((d) => !REMOVED_PROBLEM_ID_SET.has(d.id))
      .map((d) => mapProblem(d.id, d.data() as Record<string, unknown>));
  } catch {
    existingFromDb = [];
  }

  const allExisting = [...existingFromDb];
  for (const sp of existingFromStarter) {
    if (!allExisting.some((p) => p.id === sp.id)) {
      allExisting.push(sp);
    }
  }

  const requestedTitle = cleanVehicleField(optionalProblem?.title || '');
  if (requestedTitle.length >= VALIDATION_LIMITS.problemTitleMin) {
    const matchedByTitle = allExisting.find(
      (p) => normalizeVehicleToken(p.title) === normalizeVehicleToken(requestedTitle),
    );
    if (matchedByTitle) {
      return { problem: matchedByTitle, wasCreated: false };
    }
    const created = await createProblem(
      vehicle,
      {
        category: optionalProblem?.category || 'Engine',
        title: requestedTitle,
        symptoms: optionalProblem?.symptoms || '',
        symptomTags: optionalProblem?.symptomTags || [],
        dtcCodes: optionalProblem?.dtcCodes || [],
        severity: optionalProblem?.severity || 'Medium',
      },
      user,
    );
    return { problem: created, wasCreated: true };
  }

  if (allExisting.length > 0) {
    return { problem: allExisting[0], wasCreated: false };
  }

  const defaultProblem = await createProblem(
    vehicle,
    {
      category: optionalProblem?.category || 'Engine',
      title: 'General Maintenance & Repair',
      symptoms: 'Routine maintenance, wear-item replacement, and common troubleshooting fixes for this vehicle.',
      symptomTags: [],
      dtcCodes: optionalProblem?.dtcCodes || [],
      severity: optionalProblem?.severity || 'Low',
    },
    user,
  );
  return { problem: defaultProblem, wasCreated: true };
}

export async function createRepairGuide(
  vehicle: Vehicle,
  problem: Problem,
  input: {
    title: string;
    summary: string;
    difficulty: GuideDifficulty;
    estimatedTime: EstimatedTime;
    tools: string[];
    parts: string[];
    steps: GuideStep[];
    photos: GuidePhoto[];
  },
  author: UserPublicProfile,
): Promise<RepairGuide> {
  assertSubmissionAllowed(
    author,
    [
      input.title,
      input.summary,
      ...input.tools,
      ...input.parts,
      ...input.steps.map((s) => `${s.title} ${s.instruction}`),
    ].join(' '),
    'guide',
  );
  await ensureProblemInFirestore(problem, vehicle, author.uid, author.username);

  const id = makeSafeId('guide');
  const path = `guides/${id}`;
  const cleanTitle = clampStr(input.title, VALIDATION_LIMITS.guideTitleMax);
  if (cleanTitle.length < VALIDATION_LIMITS.guideTitleMin) {
    throw new Error('Guide title must be at least 5 characters.');
  }

  const cleanTools = input.tools
    .map((t) => t.trim().slice(0, 120))
    .filter(Boolean)
    .slice(0, VALIDATION_LIMITS.toolsMax);

  const cleanParts = input.parts
    .map((p) => p.trim().slice(0, 140))
    .filter(Boolean)
    .slice(0, VALIDATION_LIMITS.partsMax);

  const cleanSteps = input.steps
    .filter((s) => s.instruction.trim().length > 0)
    .slice(0, VALIDATION_LIMITS.stepsMax)
    .map((s, idx) => ({
      stepNumber: idx + 1,
      title: clampStr(s.title || `Step ${idx + 1}`, 120),
      instruction: clampStr(s.instruction, 1500),
      torqueSpec: clampStr(s.torqueSpec || '', VALIDATION_LIMITS.torqueSpecMax),
    }));

  if (cleanSteps.length === 0) {
    throw new Error('Please provide at least one repair instruction step.');
  }

  const cleanPhotos = input.photos
    .filter((p) => p.url.trim().length > 0 && !p.url.startsWith('data:'))
    .slice(0, VALIDATION_LIMITS.photosMax)
    .map((p) => {
      const cleanUrl = clampStr(p.url, VALIDATION_LIMITS.photoUrlMax);
      const cleanCaption = clampStr(p.caption, 200);
      const cleanThumb = p.thumbnailUrl && !p.thumbnailUrl.startsWith('data:')
        ? clampStr(p.thumbnailUrl, VALIDATION_LIMITS.photoUrlMax)
        : '';
      return cleanThumb
        ? { url: cleanUrl, caption: cleanCaption, thumbnailUrl: cleanThumb }
        : { url: cleanUrl, caption: cleanCaption };
    });

  const vehicleLabel = clampStr(
    `${vehicle.year} ${vehicle.make} ${vehicle.model}${vehicle.engine ? ` · ${vehicle.engine}` : ''}`,
    120,
  );
  const safeAuthorName = clampStr(author.username || 'Mechanic', 50) || 'Mechanic';
  const safeProblemTitle = clampStr(problem.title || 'Vehicle Issue', VALIDATION_LIMITS.problemTitleMax) || 'Vehicle Issue';

  const batch = writeBatch(db);
  batch.set(doc(db, 'guides', id), {
    id,
    vehicleId: vehicle.id,
    problemId: problem.id,
    vehicleLabel,
    problemTitle: safeProblemTitle,
    category: problem.category,
    authorId: author.uid,
    authorName: safeAuthorName,
    authorPhotoUrl: clampStr(author.photoUrl, VALIDATION_LIMITS.photoUrlMax),
    authorReputation: Math.max(0, Math.round(author.reputationScore)),
    authorVerified: author.isVerifiedMechanic,
    title: cleanTitle,
    summary: clampStr(input.summary, VALIDATION_LIMITS.summaryMax),
    difficulty: input.difficulty,
    estimatedTime: input.estimatedTime,
    tools: cleanTools,
    parts: cleanParts,
    steps: cleanSteps,
    photos: cleanPhotos,
    ratingSum: 0,
    ratingCount: 0,
    averageRating: 0,
    helpfulCount: 0,
    commentCount: 0,
    isVerifiedGuide: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(
    doc(db, 'guide_summaries', id),
    buildGuideSummaryPayload(
      {
        id,
        vehicleId: vehicle.id,
        problemId: problem.id,
        vehicleLabel,
        problemTitle: safeProblemTitle,
        category: problem.category,
        authorId: author.uid,
        authorName: safeAuthorName,
        authorPhotoUrl: clampStr(author.photoUrl, VALIDATION_LIMITS.photoUrlMax),
        authorReputation: Math.max(0, Math.round(author.reputationScore)),
        authorVerified: author.isVerifiedMechanic,
        title: cleanTitle,
        summary: clampStr(input.summary, VALIDATION_LIMITS.summaryMax),
        difficulty: input.difficulty,
        estimatedTime: input.estimatedTime,
        parts: cleanParts,
        photos: cleanPhotos,
        stepCount: cleanSteps.length,
        photoCount: cleanPhotos.length,
        ratingSum: 0,
        ratingCount: 0,
        averageRating: 0,
        helpfulCount: 0,
        commentCount: 0,
        isVerifiedGuide: false,
      },
      { createdAt: serverTimestamp(), updatedAt: serverTimestamp() },
    ),
  );

  try {
    const [pSnap, vSnap, uSnap] = await Promise.all([
      getDoc(doc(db, 'problems', problem.id)),
      getDoc(doc(db, 'vehicles', vehicle.id)),
      getDoc(doc(db, 'users', author.uid)),
    ]);

    if (pSnap.exists()) {
      const fixCount = Number((pSnap.data() as Record<string, unknown>).fixCount || 0);
      batch.update(doc(db, 'problems', problem.id), {
        fixCount: fixCount + 1,
        updatedAt: serverTimestamp(),
      });
    }
    if (vSnap.exists()) {
      const guideCount = Number((vSnap.data() as Record<string, unknown>).guideCount || 0);
      batch.update(doc(db, 'vehicles', vehicle.id), {
        guideCount: guideCount + 1,
        updatedAt: serverTimestamp(),
      });
    }
    if (uSnap.exists()) {
      const guidesCount = Number((uSnap.data() as Record<string, unknown>).guidesCount || 0);
      batch.update(doc(db, 'users', author.uid), {
        guidesCount: guidesCount + 1,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();

    void notifyVehicleFollowersOfNewGuide({
      vehicleId: vehicle.id,
      vehicleLabel,
      guideId: id,
      guideTitle: cleanTitle,
      authorId: author.uid,
      authorName: safeAuthorName,
    });

    return {
      id,
      vehicleId: vehicle.id,
      problemId: problem.id,
      vehicleLabel,
      problemTitle: clampStr(problem.title, VALIDATION_LIMITS.problemTitleMax),
      category: problem.category,
      authorId: author.uid,
      authorName: clampStr(author.username, 50),
      authorPhotoUrl: clampStr(author.photoUrl, VALIDATION_LIMITS.photoUrlMax),
      authorReputation: Math.max(0, Math.round(author.reputationScore)),
      authorVerified: author.isVerifiedMechanic,
      title: cleanTitle,
      summary: clampStr(input.summary, VALIDATION_LIMITS.summaryMax),
      difficulty: input.difficulty,
      estimatedTime: input.estimatedTime,
      tools: cleanTools,
      parts: cleanParts,
      steps: cleanSteps,
      photos: cleanPhotos,
      ratingSum: 0,
      ratingCount: 0,
      averageRating: 0,
      helpfulCount: 0,
      commentCount: 0,
      isVerifiedGuide: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateOwnRepairGuide(
  guideId: string,
  input: {
    title: string;
    summary: string;
    difficulty: GuideDifficulty;
    estimatedTime: EstimatedTime;
    tools: string[];
    parts: string[];
    steps: GuideStep[];
    photos: GuidePhoto[];
    category?: ProblemCategory;
    isVerifiedGuide?: boolean;
  },
  options?: {
    fallbackGuide?: RepairGuide;
    actingUid?: string;
    actingName?: string;
  },
): Promise<{
  title: string;
  summary: string;
  difficulty: GuideDifficulty;
  estimatedTime: EstimatedTime;
  tools: string[];
  parts: string[];
  steps: GuideStep[];
  photos: GuidePhoto[];
  category?: ProblemCategory;
  isVerifiedGuide?: boolean;
}> {
  const path = `guides/${guideId}`;
  const cleanTitle = clampStr(input.title, VALIDATION_LIMITS.guideTitleMax);
  if (cleanTitle.length < VALIDATION_LIMITS.guideTitleMin) {
    throw new Error('Guide title must be at least 5 characters.');
  }

  const cleanSummary = clampStr(input.summary, VALIDATION_LIMITS.summaryMax);
  const cleanTools = input.tools
    .map((t) => clampStr(t, 120))
    .filter(Boolean)
    .slice(0, VALIDATION_LIMITS.toolsMax);
  const cleanParts = input.parts
    .map((p) => clampStr(p, 140))
    .filter(Boolean)
    .slice(0, VALIDATION_LIMITS.partsMax);
  const cleanSteps = input.steps
    .filter((s) => s.instruction.trim().length > 0)
    .slice(0, VALIDATION_LIMITS.stepsMax)
    .map((s, idx) => ({
      stepNumber: idx + 1,
      title: clampStr(s.title || `Step ${idx + 1}`, 120),
      instruction: clampStr(s.instruction, 1500),
      torqueSpec: clampStr(s.torqueSpec || '', VALIDATION_LIMITS.torqueSpecMax),
    }));

  if (cleanSteps.length === 0) {
    throw new Error('Please provide at least one repair instruction step.');
  }

  const cleanPhotos = input.photos
    .filter((p) => p.url.trim().length > 0 && !p.url.startsWith('data:'))
    .slice(0, VALIDATION_LIMITS.photosMax)
    .map((p) => {
      const cleanUrl = clampStr(p.url, VALIDATION_LIMITS.photoUrlMax);
      const cleanCaption = clampStr(p.caption, 200);
      const cleanThumb = p.thumbnailUrl && !p.thumbnailUrl.startsWith('data:')
        ? clampStr(p.thumbnailUrl, VALIDATION_LIMITS.photoUrlMax)
        : '';
      return cleanThumb
        ? { url: cleanUrl, caption: cleanCaption, thumbnailUrl: cleanThumb }
        : { url: cleanUrl, caption: cleanCaption };
    });

  try {
    const guideRef = doc(db, 'guides', guideId);
    const snap = await getDoc(guideRef);

    let removedMediaUrls: string[] = [];

    if (snap.exists()) {
      const prevData = snap.data() as Record<string, unknown>;
      const prevPhotos = Array.isArray(prevData.photos)
        ? (prevData.photos as Array<{ url?: string; thumbnailUrl?: string }>)
        : [];
      const nextUrls = new Set<string>();
      for (const p of cleanPhotos) {
        nextUrls.add(p.url);
        if (p.thumbnailUrl) nextUrls.add(p.thumbnailUrl);
      }
      removedMediaUrls = prevPhotos
        .flatMap((p) => [
          typeof p?.url === 'string' ? p.url : '',
          typeof p?.thumbnailUrl === 'string' ? p.thumbnailUrl : '',
        ])
        .filter((u) => u.length > 0 && !nextUrls.has(u));

      const payload: Record<string, unknown> = {
        title: cleanTitle,
        summary: cleanSummary,
        difficulty: input.difficulty,
        estimatedTime: input.estimatedTime,
        tools: cleanTools,
        parts: cleanParts,
        steps: cleanSteps,
        photos: cleanPhotos,
        updatedAt: serverTimestamp(),
      };
      if (input.category !== undefined) {
        payload.category = input.category;
      }
      if (typeof input.isVerifiedGuide === 'boolean') {
        payload.isVerifiedGuide = input.isVerifiedGuide;
      }
      await updateDoc(guideRef, payload);
      const summaryPatch: Record<string, unknown> = {
        title: cleanTitle,
        summary: cleanSummary,
        difficulty: input.difficulty,
        estimatedTime: input.estimatedTime,
        parts: cleanParts,
        photos: buildSummaryPhotos(cleanPhotos),
        stepCount: cleanSteps.length,
        photoCount: cleanPhotos.length,
      };
      if (input.category !== undefined) {
        summaryPatch.category = input.category;
      }
      if (typeof input.isVerifiedGuide === 'boolean') {
        summaryPatch.isVerifiedGuide = input.isVerifiedGuide;
      }
      void syncGuideSummaryFields(guideId, summaryPatch);
      if (removedMediaUrls.length > 0) {
        void Promise.all(removedMediaUrls.map((url) => deleteStoredMedia(url)));
      }
    } else if (options?.fallbackGuide) {
      const fb = options.fallbackGuide;
      const { STARTER_VEHICLES, STARTER_PROBLEMS } = await loadSeedCatalog();
      const starterVeh =
        STARTER_VEHICLES.find((v) => v.id === fb.vehicleId) || {
          id: fb.vehicleId,
          year: 2011,
          make: 'Audi',
          model: 'A4',
          engine: '',
          trim: '',
          bodyStyle: 'Sedan',
          problemCount: 1,
          guideCount: 1,
          createdBy: options.actingUid || fb.authorId,
          createdAt: fb.createdAt,
          updatedAt: fb.updatedAt,
        };
      const starterProb =
        STARTER_PROBLEMS.find((p) => p.id === fb.problemId) || {
          id: fb.problemId,
          vehicleId: fb.vehicleId,
          category: input.category ?? fb.category,
          title: fb.problemTitle,
          symptoms: '',
          dtcCodes: [],
          severity: 'Medium' as ProblemSeverity,
          fixCount: 1,
          createdBy: options.actingUid || fb.authorId,
          createdByName: fb.authorName,
          createdAt: fb.createdAt,
          updatedAt: fb.updatedAt,
        };

      await ensureProblemInFirestore(
        starterProb,
        starterVeh,
        options.actingUid || fb.authorId,
        options.actingName || fb.authorName,
      );

      await setDoc(guideRef, {
        id: fb.id,
        vehicleId: fb.vehicleId,
        problemId: fb.problemId,
        vehicleLabel: clampStr(fb.vehicleLabel, 120),
        problemTitle: clampStr(fb.problemTitle, VALIDATION_LIMITS.problemTitleMax),
        category: input.category ?? fb.category,
        authorId: fb.authorId,
        authorName: clampStr(fb.authorName, 50),
        authorPhotoUrl: clampStr(fb.authorPhotoUrl, VALIDATION_LIMITS.photoUrlMax),
        authorReputation: Math.max(0, Math.round(fb.authorReputation)),
        authorVerified: fb.authorVerified,
        title: cleanTitle,
        summary: cleanSummary,
        difficulty: input.difficulty,
        estimatedTime: input.estimatedTime,
        tools: cleanTools,
        parts: cleanParts,
        steps: cleanSteps,
        photos: cleanPhotos,
        ratingSum: fb.ratingSum,
        ratingCount: fb.ratingCount,
        averageRating: fb.averageRating,
        helpfulCount: fb.helpfulCount,
        commentCount: fb.commentCount,
        isVerifiedGuide:
          typeof input.isVerifiedGuide === 'boolean'
            ? input.isVerifiedGuide
            : fb.isVerifiedGuide,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      throw new Error('Repair guide record not found.');
    }

    return {
      title: cleanTitle,
      summary: cleanSummary,
      difficulty: input.difficulty,
      estimatedTime: input.estimatedTime,
      tools: cleanTools,
      parts: cleanParts,
      steps: cleanSteps,
      photos: cleanPhotos,
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(typeof input.isVerifiedGuide === 'boolean'
        ? { isVerifiedGuide: input.isVerifiedGuide }
        : {}),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface AiGuidePartialPatch {
  title?: string;
  summary?: string;
  difficulty?: GuideDifficulty;
  estimatedTime?: EstimatedTime;
  category?: ProblemCategory;
  vehicleLabel?: string;
  tools?: string[];
  parts?: string[];
  steps?: GuideStep[];
  safetyPrecautions?: string[];
  commonMistakes?: string[];
  faqs?: Array<{ question: string; answer: string }>;
}

export type AiGuideSaveResult =
  | { status: 'saved'; updatedFields: string[]; updatedAt: string }
  | { status: 'no_changes' }
  | { status: 'conflict'; latestGuide: RepairGuide };

/**
 * Safely updates an existing published repair guide document in place using
 * partial updateDoc writes. Never creates a duplicate ID, never deletes guides,
 * never replaces unedited fields, and preserves photos, author metadata,
 * creation date, verification status, ratings, and custom fields.
 */
export async function adminUpdateGuideFromAiEditor(
  guideId: string,
  patch: AiGuidePartialPatch,
  options: {
    expectedUpdatedAt: string;
    forceOverwriteConflict?: boolean;
  },
): Promise<AiGuideSaveResult> {
  const path = `guides/${guideId}`;
  try {
    const guideRef = doc(db, 'guides', guideId);
    const snap = await getDoc(guideRef);
    if (!snap.exists()) {
      throw new Error(
        `Original guide document (${guideId}) was not found in Firestore. Refusing to create a duplicate.`,
      );
    }

    const latestGuide = mapGuide(snap.id, snap.data() as Record<string, unknown>);
    if (
      !options.forceOverwriteConflict &&
      options.expectedUpdatedAt &&
      latestGuide.updatedAt &&
      latestGuide.updatedAt !== options.expectedUpdatedAt
    ) {
      return { status: 'conflict', latestGuide };
    }

    const payload: Record<string, unknown> = {};
    const summaryPatch: Record<string, unknown> = {};
    const updatedFields: string[] = [];

    if (patch.title !== undefined) {
      const cleanTitle = clampStr(patch.title, VALIDATION_LIMITS.guideTitleMax);
      if (cleanTitle.length < VALIDATION_LIMITS.guideTitleMin) {
        throw new Error('Guide title must be at least 5 characters.');
      }
      payload.title = cleanTitle;
      summaryPatch.title = cleanTitle;
      updatedFields.push('Title');
    }

    if (patch.summary !== undefined) {
      const cleanSummary = clampStr(patch.summary, VALIDATION_LIMITS.summaryMax);
      payload.summary = cleanSummary;
      summaryPatch.summary = cleanSummary;
      updatedFields.push('Description');
    }

    if (patch.difficulty !== undefined) {
      payload.difficulty = patch.difficulty;
      summaryPatch.difficulty = patch.difficulty;
      updatedFields.push('Difficulty');
    }

    if (patch.estimatedTime !== undefined) {
      payload.estimatedTime = patch.estimatedTime;
      summaryPatch.estimatedTime = patch.estimatedTime;
      updatedFields.push('Estimated Time');
    }

    if (patch.category !== undefined) {
      payload.category = patch.category;
      summaryPatch.category = patch.category;
      updatedFields.push('Category');
    }

    if (patch.vehicleLabel !== undefined) {
      const cleanLabel = clampStr(patch.vehicleLabel, 120);
      if (cleanLabel.length >= 3) {
        payload.vehicleLabel = cleanLabel;
        summaryPatch.vehicleLabel = cleanLabel;
        updatedFields.push('Vehicle Info');
      }
    }

    if (patch.tools !== undefined) {
      payload.tools = patch.tools
        .map((t) => clampStr(t, 120))
        .filter(Boolean)
        .slice(0, VALIDATION_LIMITS.toolsMax);
      updatedFields.push('Tools');
    }

    if (patch.parts !== undefined) {
      const cleanParts = patch.parts
        .map((p) => clampStr(p, 140))
        .filter(Boolean)
        .slice(0, VALIDATION_LIMITS.partsMax);
      payload.parts = cleanParts;
      summaryPatch.parts = cleanParts;
      updatedFields.push('Parts');
    }

    if (patch.steps !== undefined) {
      const cleanSteps = patch.steps
        .filter((s) => s.instruction.trim().length > 0)
        .slice(0, VALIDATION_LIMITS.stepsMax)
        .map((s, idx) => ({
          stepNumber: idx + 1,
          title: clampStr(s.title || `Step ${idx + 1}`, 120),
          instruction: clampStr(s.instruction, 1500),
          torqueSpec: clampStr(s.torqueSpec || '', VALIDATION_LIMITS.torqueSpecMax),
        }));
      if (cleanSteps.length === 0) {
        throw new Error('At least one repair instruction step is required.');
      }
      payload.steps = cleanSteps;
      summaryPatch.stepCount = cleanSteps.length;
      updatedFields.push('Repair Steps');
    }

    if (patch.safetyPrecautions !== undefined) {
      payload.safetyPrecautions = patch.safetyPrecautions
        .map((s) => clampStr(s, 300))
        .filter(Boolean)
        .slice(0, 15);
      updatedFields.push('Safety Precautions');
    }

    if (patch.commonMistakes !== undefined) {
      payload.commonMistakes = patch.commonMistakes
        .map((s) => clampStr(s, 300))
        .filter(Boolean)
        .slice(0, 15);
      updatedFields.push('Helpful Tips');
    }

    if (patch.faqs !== undefined) {
      payload.faqs = patch.faqs
        .map((f) => ({
          question: clampStr(f.question, 220),
          answer: clampStr(f.answer, 800),
        }))
        .filter((f) => f.question.length > 0 && f.answer.length > 0)
        .slice(0, 12);
      updatedFields.push('FAQs');
    }

    if (updatedFields.length === 0) {
      return { status: 'no_changes' };
    }

    payload.updatedAt = serverTimestamp();
    await updateDoc(guideRef, payload);

    // Keep lightweight card summary in sync (creating it only if missing)
    if (Object.keys(summaryPatch).length > 0) {
      const summaryRef = doc(db, 'guide_summaries', guideId);
      const summarySnap = await getDoc(summaryRef).catch(() => null);
      if (summarySnap && summarySnap.exists()) {
        await updateDoc(summaryRef, {
          ...summaryPatch,
          updatedAt: serverTimestamp(),
        }).catch(() => undefined);
      } else {
        const refreshedSnap = await getDoc(guideRef);
        if (refreshedSnap.exists()) {
          const refreshed = mapGuide(refreshedSnap.id, refreshedSnap.data() as Record<string, unknown>);
          await setDoc(
            summaryRef,
            buildGuideSummaryPayload(
              {
                ...refreshed,
                stepCount: refreshed.steps.length,
                photoCount: refreshed.photos.length,
              },
              { createdAt: serverTimestamp(), updatedAt: serverTimestamp() },
            ),
          ).catch(() => undefined);
        }
      }
    }

    const afterSnap = await getDoc(guideRef).catch(() => null);
    const updatedAt = afterSnap?.exists()
      ? mapGuide(afterSnap.id, afterSnap.data() as Record<string, unknown>).updatedAt
      : new Date().toISOString();

    return { status: 'saved', updatedFields, updatedAt };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteRepairGuide(
  guide: RepairGuide,
  options?: {
    deletedByUid?: string;
    deletedByName?: string;
    queueOnFailure?: boolean;
  },
): Promise<{ queuedForCleanup: number }> {
  const path = `guides/${guide.id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'guides', guide.id));

    const [gSnap, gsSnap, pSnap, vSnap, uSnap] = await Promise.all([
      getDoc(doc(db, 'guides', guide.id)),
      getDoc(doc(db, 'guide_summaries', guide.id)).catch(() => null),
      getDoc(doc(db, 'problems', guide.problemId)),
      getDoc(doc(db, 'vehicles', guide.vehicleId)),
      getDoc(doc(db, 'users', guide.authorId)),
    ]);

    if (gsSnap && gsSnap.exists()) {
      batch.delete(doc(db, 'guide_summaries', guide.id));
    }

    if (pSnap.exists()) {
      const fixCount = Number((pSnap.data() as Record<string, unknown>).fixCount || 0);
      batch.update(doc(db, 'problems', guide.problemId), {
        fixCount: Math.max(0, fixCount - 1),
        updatedAt: serverTimestamp(),
      });
    }
    if (vSnap.exists()) {
      const guideCount = Number((vSnap.data() as Record<string, unknown>).guideCount || 0);
      batch.update(doc(db, 'vehicles', guide.vehicleId), {
        guideCount: Math.max(0, guideCount - 1),
        updatedAt: serverTimestamp(),
      });
    }
    if (uSnap.exists()) {
      const guidesCount = Number((uSnap.data() as Record<string, unknown>).guidesCount || 0);
      batch.update(doc(db, 'users', guide.authorId), {
        guidesCount: Math.max(0, guidesCount - 1),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();

    const storedPhotos =
      gSnap.exists() && Array.isArray((gSnap.data() as Record<string, unknown>).photos)
        ? ((gSnap.data() as Record<string, unknown>).photos as Array<{ url?: string; thumbnailUrl?: string }>)
            .flatMap((p) => [
              typeof p?.url === 'string' ? p.url : '',
              typeof p?.thumbnailUrl === 'string' ? p.thumbnailUrl : '',
            ])
            .filter(Boolean)
        : [];
    const legacyVideos =
      gSnap.exists() && Array.isArray((gSnap.data() as Record<string, unknown>).videos)
        ? ((gSnap.data() as Record<string, unknown>).videos as Array<{ url?: string }>)
            .map((v) => (typeof v?.url === 'string' ? v.url : ''))
            .filter(Boolean)
        : [];

    const legacyVideoSet = new Set(legacyVideos);
    const localPhotoUrls = guide.photos.flatMap((p) => [p.url, p.thumbnailUrl || '']);
    const mediaUrlsToDelete = Array.from(
      new Set([...localPhotoUrls, ...storedPhotos, ...legacyVideos]),
    ).filter((u) => u.trim().length > 0);

    let queuedForCleanup = 0;
    if (mediaUrlsToDelete.length > 0) {
      const results = await Promise.all(
        mediaUrlsToDelete.map(async (url) => {
          const outcome = await deleteStoredMediaWithStatus(url);
          return { url, outcome };
        }),
      );

      const shouldQueue = Boolean(options?.queueOnFailure && options?.deletedByUid);
      if (shouldQueue && options?.deletedByUid) {
        const failed = results.filter((r) => r.outcome.status === 'failed');
        if (failed.length > 0) {
          const safeDeletedBy = options.deletedByUid;
          const safeDeletedByName =
            clampStr(options.deletedByName || 'Moderator', VALIDATION_LIMITS.mediaCleanupNameMax) ||
            'Moderator';
          const safeGuideTitle =
            clampStr(guide.title || 'Deleted guide', VALIDATION_LIMITS.guideTitleMax) ||
            'Deleted guide';
          const safeVehicleLabel = clampStr(guide.vehicleLabel || '', 120);
          const safeAuthorId =
            guide.authorId && VALIDATION_LIMITS.idPattern.test(guide.authorId)
              ? guide.authorId.slice(0, VALIDATION_LIMITS.idMax)
              : safeDeletedBy;
          const safeGuideId =
            guide.id && VALIDATION_LIMITS.idPattern.test(guide.id)
              ? guide.id.slice(0, VALIDATION_LIMITS.idMax)
              : makeSafeId('guide');

          await Promise.all(
            failed.map(async ({ url, outcome }) => {
              const safeUrl = clampStr(url, VALIDATION_LIMITS.photoUrlMax);
              if (safeUrl.length < 5) return;
              const mediaType: MediaCleanupType = isMediaRef(safeUrl)
                ? 'firestore_media'
                : legacyVideoSet.has(url)
                  ? 'legacy_video'
                  : 'photo';
              const itemId = makeSafeId('cleanup');
              try {
                await setDoc(doc(db, 'media_cleanup_queue', itemId), {
                  id: itemId,
                  mediaUrl: safeUrl,
                  mediaType,
                  guideId: safeGuideId,
                  guideTitle: safeGuideTitle,
                  vehicleLabel: safeVehicleLabel,
                  guideAuthorId: safeAuthorId,
                  deletedBy: safeDeletedBy,
                  deletedByName: safeDeletedByName,
                  reason:
                    clampStr(
                      outcome.reason || 'File could not be deleted automatically',
                      VALIDATION_LIMITS.mediaCleanupReasonMax,
                    ) || 'File could not be deleted automatically',
                  createdAt: serverTimestamp(),
                });
                queuedForCleanup += 1;
              } catch {
                // Best-effort notification; guide deletion already succeeded
              }
            }),
          );
        }
      }
    }

    return { queuedForCleanup };
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Guide Votes & Q&A Comments
// ---------------------------------------------------------------------------
export async function fetchUserVoteForGuide(
  guideId: string,
  voterId: string,
): Promise<GuideVote | null> {
  const voteId = `${guideId}_${voterId}`;
  const path = `guide_votes/${voteId}`;
  try {
    const snap = await getDoc(doc(db, 'guide_votes', voteId));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    return {
      id: voteId,
      guideId: String(data.guideId || guideId),
      voterId: String(data.voterId || voterId),
      stars: Number(data.stars || 0),
      helpful: Boolean(data.helpful),
      createdAt: toIsoString(data.createdAt),
      updatedAt: toIsoString(data.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function submitGuideVote(
  guide: RepairGuide,
  voterId: string,
  stars: number,
  helpful: boolean,
  voterName?: string,
): Promise<{ guide: RepairGuide; vote: GuideVote }> {
  const voteId = `${guide.id}_${voterId}`;
  const votePath = `guide_votes/${voteId}`;
  const guidePath = `guides/${guide.id}`;
  let activePath = guidePath;
  let committedAttempted = false;

  try {
    const guideSnap = await getDoc(doc(db, 'guides', guide.id));
    if (!guideSnap.exists()) {
      throw new Error('This starter sample guide has not been synced to the live database yet. Sign in as admin to sync or post a new guide.');
    }

    const gData = guideSnap.data() as Record<string, unknown>;
    const authorId = String(gData.authorId || guide.authorId || '');
    if (authorId && authorId === voterId) {
      throw new Error('You cannot rate or upvote your own repair guide.');
    }

    const validAuthorId = Boolean(authorId) && VALIDATION_LIMITS.idPattern.test(authorId);

    activePath = votePath;
    const [voteSnap, authorSnap, summarySnap] = await Promise.all([
      getDoc(doc(db, 'guide_votes', voteId)),
      validAuthorId ? getDoc(doc(db, 'users', authorId)) : Promise.resolve(null),
      getDoc(doc(db, 'guide_summaries', guide.id)).catch(() => null),
    ]);

    const prevVote = voteSnap.exists() ? (voteSnap.data() as Record<string, unknown>) : null;
    const prevStars =
      prevVote && typeof prevVote.stars === 'number' && Number.isInteger(prevVote.stars)
        ? Math.max(0, prevVote.stars)
        : 0;
    const prevHelpful =
      prevVote && typeof prevVote.helpful === 'boolean' ? prevVote.helpful : false;

    const cleanStars = Math.min(5, Math.max(0, Math.round(stars)));
    const baseRatingSum =
      typeof gData.ratingSum === 'number' && Number.isInteger(gData.ratingSum)
        ? Math.max(0, gData.ratingSum)
        : 0;
    const baseRatingCount =
      typeof gData.ratingCount === 'number' && Number.isInteger(gData.ratingCount)
        ? Math.max(0, gData.ratingCount)
        : 0;
    const baseHelpfulCount =
      typeof gData.helpfulCount === 'number' && Number.isInteger(gData.helpfulCount)
        ? Math.max(0, gData.helpfulCount)
        : 0;

    const nextRatingSum = Math.max(0, baseRatingSum - prevStars + cleanStars);
    let nextRatingCount = baseRatingCount;
    if (prevStars === 0 && cleanStars > 0) nextRatingCount += 1;
    if (prevStars > 0 && cleanStars === 0) nextRatingCount = Math.max(0, nextRatingCount - 1);

    const nextAverage =
      nextRatingCount > 0 ? Math.round((nextRatingSum / nextRatingCount) * 10) / 10 : 0;

    let nextHelpfulCount = baseHelpfulCount;
    if (!prevHelpful && helpful) nextHelpfulCount += 1;
    if (prevHelpful && !helpful) nextHelpfulCount = Math.max(0, nextHelpfulCount - 1);

    const batch = writeBatch(db);
    const batchPaths: string[] = [votePath, guidePath];
    if (prevVote) {
      batch.update(doc(db, 'guide_votes', voteId), {
        stars: cleanStars,
        helpful,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(doc(db, 'guide_votes', voteId), {
        id: voteId,
        guideId: guide.id,
        voterId,
        stars: cleanStars,
        helpful,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.update(doc(db, 'guides', guide.id), {
      ratingSum: nextRatingSum,
      ratingCount: nextRatingCount,
      averageRating: nextAverage,
      helpfulCount: nextHelpfulCount,
      updatedAt: serverTimestamp(),
    });

    if (summarySnap && summarySnap.exists()) {
      batch.update(doc(db, 'guide_summaries', guide.id), {
        ratingSum: nextRatingSum,
        ratingCount: nextRatingCount,
        averageRating: nextAverage,
        helpfulCount: nextHelpfulCount,
        updatedAt: serverTimestamp(),
      });
    }

    let nextAuthorRep = guide.authorReputation;
    if (authorSnap && authorSnap.exists() && authorId !== voterId) {
      const aData = authorSnap.data() as Record<string, unknown>;
      const currentRep =
        typeof aData.reputationScore === 'number' && Number.isInteger(aData.reputationScore)
          ? Math.max(0, aData.reputationScore)
          : 0;
      const prevRepContribution = (prevHelpful ? 10 : 0) + (prevStars >= 4 ? 5 : 0);
      const newRepContribution = (helpful ? 10 : 0) + (cleanStars >= 4 ? 5 : 0);
      const repDelta = Math.max(-15, Math.min(15, newRepContribution - prevRepContribution));
      nextAuthorRep = Math.min(1000000, Math.max(0, currentRep + repDelta));
      if (repDelta !== 0) {
        batchPaths.push(`users/${authorId}`);
        batch.update(doc(db, 'users', authorId), {
          reputationScore: nextAuthorRep,
          lastRepRef: guide.id,
          updatedAt: serverTimestamp(),
        });
      }
    }

    activePath = batchPaths.join(' + ');
    committedAttempted = true;
    await batch.commit();

    const addedHelpful = !prevHelpful && helpful;
    const changedStars = cleanStars > 0 && cleanStars !== prevStars;
    if (authorId && authorId !== voterId && (addedHelpful || changedStars)) {
      const cleanActorName = clampStr(voterName || 'A community member', 50) || 'A community member';
      let title: string;
      if (addedHelpful && changedStars) {
        title = `${cleanActorName} rated ${cleanStars}★ & marked Helpful`;
      } else if (addedHelpful) {
        title = `${cleanActorName} marked your guide Helpful`;
      } else {
        title = `${cleanActorName} rated your guide ${cleanStars}★`;
      }
      void safeSendNotifications([
        {
          recipientId: authorId,
          actorId: voterId,
          actorName: cleanActorName,
          type: 'guide_vote',
          title,
          body: `"${guide.title}"`,
          targetType: 'guide',
          targetId: guide.id,
          vehicleLabel: guide.vehicleLabel,
        },
      ]);
    }

    const nowIso = new Date().toISOString();
    return {
      guide: {
        ...guide,
        authorId: authorId || guide.authorId,
        authorReputation: nextAuthorRep,
        ratingSum: nextRatingSum,
        ratingCount: nextRatingCount,
        averageRating: nextAverage,
        helpfulCount: nextHelpfulCount,
        updatedAt: nowIso,
      },
      vote: {
        id: voteId,
        guideId: guide.id,
        voterId,
        stars: cleanStars,
        helpful,
        createdAt: prevVote ? toIsoString(prevVote.createdAt) : nowIso,
        updatedAt: nowIso,
      },
    };
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('starter sample guide') ||
        error.message.includes('cannot rate or upvote your own') ||
        error.message.includes('currently suspended'))
    ) {
      throw error;
    }
    if (committedAttempted) {
      try {
        const voterSnap = await getDoc(doc(db, 'users', voterId));
        if (voterSnap.exists() && voterSnap.data()?.isSuspended === true) {
          throw new Error('Your account is currently suspended and cannot rate or upvote guides.');
        }
      } catch (diagErr) {
        if (diagErr instanceof Error && diagErr.message.includes('currently suspended')) {
          throw diagErr;
        }
      }
    }
    handleFirestoreError(error, OperationType.WRITE, activePath);
  }
}

export async function fetchCommentsForGuide(guideId: string): Promise<GuideComment[]> {
  const path = 'guide_comments';
  try {
    const snap = await getDocs(
      query(
        collection(db, 'guide_comments'),
        where('guideId', '==', guideId),
        limit(100),
      ),
    );
    return snap.docs
      .map((d) => mapComment(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createGuideComment(
  guide: RepairGuide,
  author: UserPublicProfile,
  body: string,
  isQuestion: boolean,
  replyTo?: {
    commentId: string;
    authorId: string;
    authorName: string;
  },
): Promise<GuideComment> {
  const cleanBody = clampStr(body, VALIDATION_LIMITS.commentMax);
  if (cleanBody.length < VALIDATION_LIMITS.commentMin) {
    throw new Error('Comment must be at least 2 characters.');
  }
  assertSubmissionAllowed(author, cleanBody, 'comment');

  const id = makeSafeId('cmt');
  const path = `guide_comments/${id}`;
  const cleanAuthorName = clampStr(author.username, 50) || 'Member';
  const hasReplyTarget = Boolean(
    replyTo &&
      replyTo.commentId &&
      VALIDATION_LIMITS.idPattern.test(replyTo.commentId) &&
      replyTo.authorId &&
      VALIDATION_LIMITS.idPattern.test(replyTo.authorId) &&
      replyTo.authorName.trim(),
  );
  const cleanReplyAuthorName = hasReplyTarget
    ? clampStr(replyTo!.authorName, 50)
    : undefined;

  try {
    const guideSnap = await getDoc(doc(db, 'guides', guide.id));
    if (!guideSnap.exists()) {
      throw new Error('Comments can be added once this guide is published in the live database.');
    }
    const batch = writeBatch(db);
    batch.set(doc(db, 'guide_comments', id), {
      id,
      guideId: guide.id,
      authorId: author.uid,
      authorName: cleanAuthorName,
      authorVerified: author.isVerifiedMechanic,
      body: cleanBody,
      isQuestion,
      ...(hasReplyTarget
        ? {
            parentCommentId: replyTo!.commentId,
            replyToAuthorId: replyTo!.authorId,
            replyToAuthorName: cleanReplyAuthorName,
          }
        : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const currentCount = Number((guideSnap.data() as Record<string, unknown>).commentCount || 0);
    batch.update(doc(db, 'guides', guide.id), {
      commentCount: currentCount + 1,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    void syncGuideSummaryFields(guide.id, { commentCount: currentCount + 1 });

    const notificationsToSend: PendingNotificationInput[] = [];
    if (hasReplyTarget && replyTo!.authorId !== author.uid) {
      notificationsToSend.push({
        recipientId: replyTo!.authorId,
        actorId: author.uid,
        actorName: cleanAuthorName,
        type: 'comment_reply',
        title: `${cleanAuthorName} replied to your comment`,
        body: `"${cleanBody}" on ${guide.title}`,
        targetType: 'guide',
        targetId: guide.id,
        vehicleLabel: guide.vehicleLabel,
      });
    }
    if (guide.authorId && guide.authorId !== author.uid && guide.authorId !== replyTo?.authorId) {
      notificationsToSend.push({
        recipientId: guide.authorId,
        actorId: author.uid,
        actorName: cleanAuthorName,
        type: 'guide_comment',
        title: `${isQuestion ? 'New question' : 'New comment'} on ${guide.title}`,
        body: `${cleanAuthorName}: "${cleanBody}"`,
        targetType: 'guide',
        targetId: guide.id,
        vehicleLabel: guide.vehicleLabel,
      });
    }
    if (notificationsToSend.length > 0) {
      void safeSendNotifications(notificationsToSend);
    }

    return {
      id,
      guideId: guide.id,
      authorId: author.uid,
      authorName: cleanAuthorName,
      authorVerified: author.isVerifiedMechanic,
      body: cleanBody,
      isQuestion,
      ...(hasReplyTarget
        ? {
            parentCommentId: replyTo!.commentId,
            replyToAuthorId: replyTo!.authorId,
            replyToAuthorName: cleanReplyAuthorName,
          }
        : {}),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    if (error instanceof Error && error.message.includes('live database')) throw error;
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteGuideComment(comment: GuideComment): Promise<void> {
  const path = `guide_comments/${comment.id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'guide_comments', comment.id));
    const guideSnap = await getDoc(doc(db, 'guides', comment.guideId));
    if (guideSnap.exists()) {
      const currentCount = Number((guideSnap.data() as Record<string, unknown>).commentCount || 0);
      const nextCount = Math.max(0, currentCount - 1);
      batch.update(doc(db, 'guides', comment.guideId), {
        commentCount: nextCount,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      void syncGuideSummaryFields(comment.guideId, { commentCount: nextCount });
    } else {
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Personal "My Garage" Saved Cars
// ---------------------------------------------------------------------------
export async function fetchMyGarageCars(ownerId: string): Promise<GarageCar[]> {
  const path = 'garage_cars';
  try {
    const snap = await getDocs(
      query(collection(db, 'garage_cars'), where('ownerId', '==', ownerId), limit(50)),
    );
    return snap.docs
      .map((d) => mapGarageCar(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addCarToMyGarage(
  ownerId: string,
  input: {
    vehicleId: string;
    year: number;
    make: string;
    model: string;
    engine: string;
    nickname: string;
    mileage: number;
  },
): Promise<GarageCar> {
  const cleanYear = Math.min(2030, Math.max(1950, Math.round(input.year || 2020)));
  const cleanMake = clampStr(cleanVehicleField(input.make), VALIDATION_LIMITS.makeMax);
  const cleanModel = clampStr(cleanVehicleField(input.model), VALIDATION_LIMITS.modelMax);
  const cleanEngine = clampStr(cleanVehicleField(input.engine), VALIDATION_LIMITS.engineMax);

  if (!cleanMake || !cleanModel) {
    throw new Error('Vehicle make and model are required.');
  }

  // Prevent duplicate entries in My Garage
  const existingCars = await fetchMyGarageCars(ownerId);
  const duplicate = existingCars.find((car) => {
    if (input.vehicleId && input.vehicleId !== 'custom' && car.vehicleId === input.vehicleId) {
      return true;
    }
    return (
      car.year === cleanYear &&
      normalizeVehicleToken(car.make) === normalizeVehicleToken(cleanMake) &&
      normalizeVehicleToken(car.model) === normalizeVehicleToken(cleanModel) &&
      (!cleanEngine ||
        !car.engine ||
        normalizeVehicleToken(car.engine) === normalizeVehicleToken(cleanEngine))
    );
  });

  if (duplicate) {
    throw new Error(
      `${duplicate.year} ${duplicate.make} ${duplicate.model} is already saved in your garage.`,
    );
  }

  const id = makeSafeId('gcar');
  const path = `garage_cars/${id}`;
  const payload = {
    id,
    ownerId,
    vehicleId: clampStr(input.vehicleId || 'custom', VALIDATION_LIMITS.idMax),
    year: cleanYear,
    make: cleanMake,
    model: cleanModel,
    engine: cleanEngine,
    nickname: clampStr(input.nickname, VALIDATION_LIMITS.nicknameMax),
    mileage: Math.min(2000000, Math.max(0, Math.round(input.mileage || 0))),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'garage_cars', id), payload);
    return {
      ...payload,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function linkGarageCarToCatalogVehicle(
  garageCarId: string,
  vehicle: Vehicle,
): Promise<void> {
  const path = `garage_cars/${garageCarId}`;
  try {
    await updateDoc(doc(db, 'garage_cars', garageCarId), {
      vehicleId: vehicle.id,
      year: vehicle.year,
      make: clampStr(vehicle.make, VALIDATION_LIMITS.makeMax),
      model: clampStr(vehicle.model, VALIDATION_LIMITS.modelMax),
      engine: clampStr(vehicle.engine, VALIDATION_LIMITS.engineMax),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateGarageCarMileage(
  garageCarId: string,
  mileage: number,
): Promise<number> {
  const cleanMileage = Math.min(2000000, Math.max(0, Math.round(mileage || 0)));
  const path = `garage_cars/${garageCarId}`;
  try {
    await updateDoc(doc(db, 'garage_cars', garageCarId), {
      mileage: cleanMileage,
      updatedAt: serverTimestamp(),
    });
    return cleanMileage;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeCarFromMyGarage(
  garageCarId: string,
  ownerId?: string,
): Promise<void> {
  const path = `garage_cars/${garageCarId}`;
  try {
    if (ownerId) {
      const logSnap = await getDocs(
        query(
          collection(db, 'service_logs'),
          where('ownerId', '==', ownerId),
          where('garageCarId', '==', garageCarId),
          limit(100),
        ),
      );
      if (!logSnap.empty) {
        const batch = writeBatch(db);
        logSnap.docs.forEach((d) => batch.delete(d.ref));
        batch.delete(doc(db, 'garage_cars', garageCarId));
        await batch.commit();
        return;
      }
    }
    await deleteDoc(doc(db, 'garage_cars', garageCarId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Living Service Logbook (owner-scoped maintenance logs & interval reminders)
// ---------------------------------------------------------------------------
export async function fetchMyServiceLogs(ownerId: string): Promise<ServiceLog[]> {
  const path = 'service_logs';
  try {
    const snap = await getDocs(
      query(collection(db, 'service_logs'), where('ownerId', '==', ownerId), limit(250)),
    );
    return snap.docs
      .map((d) => mapServiceLog(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => {
        const dateDiff = b.serviceDate.localeCompare(a.serviceDate);
        if (dateDiff !== 0) return dateDiff;
        return b.mileage - a.mileage;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function normalizeServiceDate(raw: string): string {
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  return new Date().toISOString().slice(0, 10);
}

export async function createServiceLog(
  ownerId: string,
  car: GarageCar,
  input: {
    serviceType: ServiceType;
    title: string;
    mileage: number;
    intervalMiles: number;
    intervalMonths: number;
    serviceDate: string;
    costDollars: number;
    notes: string;
  },
): Promise<ServiceLog> {
  const cleanTitle = clampStr(input.title, VALIDATION_LIMITS.serviceTitleMax);
  if (cleanTitle.length < 2) {
    throw new Error('Please enter a service name (at least 2 characters).');
  }

  const cleanType: ServiceType = VALID_SERVICE_TYPES.has(input.serviceType)
    ? input.serviceType
    : 'other';
  const cleanMileage = Math.min(2000000, Math.max(0, Math.round(input.mileage || 0)));
  const cleanIntervalMiles = Math.min(
    VALIDATION_LIMITS.serviceIntervalMilesMax,
    Math.max(0, Math.round(input.intervalMiles || 0)),
  );
  const cleanIntervalMonths = Math.min(180, Math.max(0, Math.round(input.intervalMonths || 0)));
  const cleanDate = normalizeServiceDate(input.serviceDate);
  const cleanCost = Math.min(50000, Math.max(0, Math.round(input.costDollars || 0)));
  const cleanNotes = clampStr(input.notes || '', VALIDATION_LIMITS.serviceNotesMax);

  const id = makeSafeId('slog');
  const path = `service_logs/${id}`;
  const payload = {
    id,
    ownerId,
    garageCarId: car.id,
    vehicleId: clampStr(car.vehicleId || 'custom', VALIDATION_LIMITS.idMax),
    serviceType: cleanType,
    title: cleanTitle,
    mileage: cleanMileage,
    intervalMiles: cleanIntervalMiles,
    intervalMonths: cleanIntervalMonths,
    serviceDate: cleanDate,
    costDollars: cleanCost,
    notes: cleanNotes,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'service_logs', id), payload);
    return {
      ...payload,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateServiceLog(
  serviceLogId: string,
  input: {
    serviceType: ServiceType;
    title: string;
    mileage: number;
    intervalMiles: number;
    intervalMonths: number;
    serviceDate: string;
    costDollars: number;
    notes: string;
  },
): Promise<{
  serviceType: ServiceType;
  title: string;
  mileage: number;
  intervalMiles: number;
  intervalMonths: number;
  serviceDate: string;
  costDollars: number;
  notes: string;
  updatedAt: string;
}> {
  const cleanTitle = clampStr(input.title, VALIDATION_LIMITS.serviceTitleMax);
  if (cleanTitle.length < 2) {
    throw new Error('Please enter a service name (at least 2 characters).');
  }

  const cleanType: ServiceType = VALID_SERVICE_TYPES.has(input.serviceType)
    ? input.serviceType
    : 'other';
  const cleanMileage = Math.min(2000000, Math.max(0, Math.round(input.mileage || 0)));
  const cleanIntervalMiles = Math.min(
    VALIDATION_LIMITS.serviceIntervalMilesMax,
    Math.max(0, Math.round(input.intervalMiles || 0)),
  );
  const cleanIntervalMonths = Math.min(180, Math.max(0, Math.round(input.intervalMonths || 0)));
  const cleanDate = normalizeServiceDate(input.serviceDate);
  const cleanCost = Math.min(50000, Math.max(0, Math.round(input.costDollars || 0)));
  const cleanNotes = clampStr(input.notes || '', VALIDATION_LIMITS.serviceNotesMax);

  const path = `service_logs/${serviceLogId}`;
  try {
    await updateDoc(doc(db, 'service_logs', serviceLogId), {
      serviceType: cleanType,
      title: cleanTitle,
      mileage: cleanMileage,
      intervalMiles: cleanIntervalMiles,
      intervalMonths: cleanIntervalMonths,
      serviceDate: cleanDate,
      costDollars: cleanCost,
      notes: cleanNotes,
      updatedAt: serverTimestamp(),
    });
    return {
      serviceType: cleanType,
      title: cleanTitle,
      mileage: cleanMileage,
      intervalMiles: cleanIntervalMiles,
      intervalMonths: cleanIntervalMonths,
      serviceDate: cleanDate,
      costDollars: cleanCost,
      notes: cleanNotes,
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteServiceLog(serviceLogId: string): Promise<void> {
  const path = `service_logs/${serviceLogId}`;
  try {
    await deleteDoc(doc(db, 'service_logs', serviceLogId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// User Content Reports & Staff Review Queue
// ---------------------------------------------------------------------------
export async function submitContentReport(input: {
  targetType: ReportTargetType;
  targetId: string;
  guideId: string;
  targetTitle: string;
  reporter: UserPublicProfile;
  reason: ReportReason;
  details: string;
}): Promise<ContentReport> {
  const reportId = `${input.targetType}_${input.targetId}_${input.reporter.uid}`;
  const path = `reports/${reportId}`;

  try {
    const targetRef =
      input.targetType === 'guide'
        ? doc(db, 'guides', input.targetId)
        : input.targetType === 'dm_message'
          ? doc(db, 'dm_threads', input.guideId, 'messages', input.targetId)
          : doc(db, 'guide_comments', input.targetId);
    const [targetSnap, existingSnap] = await Promise.all([
      getDoc(targetRef),
      getDoc(doc(db, 'reports', reportId)),
    ]);

    if (!targetSnap.exists()) {
      throw new Error(
        input.targetType === 'dm_message'
          ? 'This message could not be found in the conversation.'
          : 'This starter preview item must be synced to the live database before it can be reported.',
      );
    }
    if (existingSnap.exists()) {
      throw new Error('You have already flagged this item. Moderators have it in their queue.');
    }

    const cleanTitle = clampStr(input.targetTitle, 160) || 'Reported item';
    const cleanDetails = clampStr(input.details, VALIDATION_LIMITS.reportDetailsMax);
    const cleanReporterName = clampStr(input.reporter.username, 50) || 'Member';

    await setDoc(doc(db, 'reports', reportId), {
      id: reportId,
      targetType: input.targetType,
      targetId: input.targetId,
      guideId: input.guideId,
      targetTitle: cleanTitle,
      reporterId: input.reporter.uid,
      reporterName: cleanReporterName,
      reason: input.reason,
      details: cleanDetails,
      status: 'open',
      reviewedBy: '',
      reviewedByName: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const nowIso = new Date().toISOString();
    return {
      id: reportId,
      targetType: input.targetType,
      targetId: input.targetId,
      guideId: input.guideId,
      targetTitle: cleanTitle,
      reporterId: input.reporter.uid,
      reporterName: cleanReporterName,
      reason: input.reason,
      details: cleanDetails,
      status: 'open',
      reviewedBy: '',
      reviewedByName: '',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('already flagged') || error.message.includes('live database'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// ---------------------------------------------------------------------------
// Saved My Wallet DIY Savings Tracker
// ---------------------------------------------------------------------------
export interface HomeSummaryStats {
  siteTotalDollars: number;
  siteFixCount: number;
  openQuestionsCount: number;
}

/**
 * Lightweight homepage summary fetch:
 * 1) Reads single precomputed `meta/stats` counter doc (1 read total) when present.
 * 2) Otherwise runs Firestore server-side sum/count aggregations instead of downloading
 *    up to 700 full documents from `wallet_savings` and `help_questions`.
 */
export async function fetchHomeSummaryStats(): Promise<HomeSummaryStats> {
  try {
    const metaSnap = await getDoc(doc(db, 'meta', 'stats'));
    if (metaSnap.exists()) {
      const data = metaSnap.data() as Record<string, unknown>;
      const total = Number(data.siteTotalDollars);
      const fixes = Number(data.siteFixCount);
      const openQ = Number(data.openQuestionsCount);
      if (Number.isFinite(total) && Number.isFinite(fixes) && Number.isFinite(openQ)) {
        return {
          siteTotalDollars: Math.max(0, Math.round(total)),
          siteFixCount: Math.max(0, Math.round(fixes)),
          openQuestionsCount: Math.max(0, Math.round(openQ)),
        };
      }
    }
  } catch {
    // Fall through to server-side aggregations
  }

  const [walletAgg, openQCount] = await Promise.all([
    getAggregateFromServer(collection(db, 'wallet_savings'), {
      totalDollars: sum('amountSaved'),
      fixCount: count(),
    }).catch(() => null),
    getCountFromServer(
      query(collection(db, 'help_questions'), where('status', '==', 'open')),
    ).catch(() => null),
  ]);

  const aggData = walletAgg?.data();
  return {
    siteTotalDollars: Math.max(0, Math.round(Number(aggData?.totalDollars || 0))),
    siteFixCount: Math.max(0, Math.round(Number(aggData?.fixCount || 0))),
    openQuestionsCount: Math.max(0, Math.round(Number(openQCount?.data().count || 0))),
  };
}

export async function fetchWalletSavingsSummary(): Promise<WalletSavingsSummary> {
  const path = 'wallet_savings';
  try {
    const [{ STARTER_WALLET_SAVINGS }, snap] = await Promise.all([
      loadSeedCatalog(),
      getDocs(query(collection(db, 'wallet_savings'), limit(500))),
    ]);
    const merged = new Map<string, WalletSaving>();
    for (const s of STARTER_WALLET_SAVINGS) {
      merged.set(s.id, s);
    }
    for (const d of snap.docs) {
      const mapped = mapWalletSaving(d.id, d.data() as Record<string, unknown>);
      if (mapped.userId.startsWith('seed_') || REMOVED_GUIDE_ID_SET.has(mapped.guideId)) {
        continue;
      }
      merged.set(d.id, mapped);
    }

    let siteTotalDollars = 0;
    let siteFixCount = 0;
    const byGuideDollars: Record<string, number> = {};
    const byGuideCount: Record<string, number> = {};

    for (const entry of merged.values()) {
      const amt = Math.max(0, Math.round(entry.amountSaved));
      siteTotalDollars += amt;
      siteFixCount += 1;
      byGuideDollars[entry.guideId] = (byGuideDollars[entry.guideId] || 0) + amt;
      byGuideCount[entry.guideId] = (byGuideCount[entry.guideId] || 0) + 1;
    }

    return {
      siteTotalDollars,
      siteFixCount,
      byGuideDollars,
      byGuideCount,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchUserWalletSaving(
  guideId: string,
  uid: string,
): Promise<WalletSaving | null> {
  const savingId = `${guideId}_${uid}`;
  const path = `wallet_savings/${savingId}`;
  try {
    const snap = await getDoc(doc(db, 'wallet_savings', savingId));
    if (!snap.exists()) return null;
    return mapWalletSaving(savingId, snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function submitWalletSaving(
  guide: RepairGuide,
  uid: string,
  amountSaved: number,
  actorName?: string,
): Promise<WalletSaving> {
  const cleanAmount = Math.round(amountSaved);
  if (
    Number.isNaN(cleanAmount) ||
    cleanAmount < VALIDATION_LIMITS.walletSavingMin ||
    cleanAmount > VALIDATION_LIMITS.walletSavingMax
  ) {
    throw new Error(
      `Enter a realistic DIY savings estimate between $${VALIDATION_LIMITS.walletSavingMin} and $${VALIDATION_LIMITS.walletSavingMax}.`,
    );
  }

  const savingId = `${guide.id}_${uid}`;
  const path = `wallet_savings/${savingId}`;
  try {
    const [guideSnap, existingSnap] = await Promise.all([
      getDoc(doc(db, 'guides', guide.id)),
      getDoc(doc(db, 'wallet_savings', savingId)),
    ]);
    if (!guideSnap.exists()) {
      throw new Error(
        'This starter sample guide has not been synced to the live database yet. Sign in as admin to sync or log savings on a community guide.',
      );
    }

    const nowIso = new Date().toISOString();
    const vehicleLabel = clampStr(guide.vehicleLabel, 120) || 'Vehicle';
    const guideTitle = clampStr(guide.title, VALIDATION_LIMITS.guideTitleMax) || 'Repair Guide';
    const cleanActorName = clampStr(actorName || 'A community member', 50) || 'A community member';

    if (existingSnap.exists()) {
      const existingData = existingSnap.data() as Record<string, unknown>;
      const prevAmount = Number(existingData.amountSaved || 0);
      await updateDoc(doc(db, 'wallet_savings', savingId), {
        amountSaved: cleanAmount,
        updatedAt: serverTimestamp(),
      });
      if (prevAmount !== cleanAmount && guide.vehicleId) {
        void notifyVehicleFollowersOfWalletSaving({
          vehicleId: guide.vehicleId,
          vehicleLabel: String(existingData.vehicleLabel || vehicleLabel),
          guideId: guide.id,
          guideTitle: String(existingData.guideTitle || guideTitle),
          actorId: uid,
          actorName: cleanActorName,
          amountSaved: cleanAmount,
        });
      }
      return {
        id: savingId,
        guideId: guide.id,
        userId: uid,
        vehicleLabel: String(existingData.vehicleLabel || guide.vehicleLabel),
        guideTitle: String(existingData.guideTitle || guide.title),
        amountSaved: cleanAmount,
        createdAt: toIsoString(existingData.createdAt),
        updatedAt: nowIso,
      };
    }

    await setDoc(doc(db, 'wallet_savings', savingId), {
      id: savingId,
      guideId: guide.id,
      userId: uid,
      vehicleLabel,
      guideTitle,
      amountSaved: cleanAmount,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (guide.vehicleId) {
      void notifyVehicleFollowersOfWalletSaving({
        vehicleId: guide.vehicleId,
        vehicleLabel,
        guideId: guide.id,
        guideTitle,
        actorId: uid,
        actorName: cleanActorName,
        amountSaved: cleanAmount,
      });
    }

    return {
      id: savingId,
      guideId: guide.id,
      userId: uid,
      vehicleLabel,
      guideTitle,
      amountSaved: cleanAmount,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    if (error instanceof Error && error.message.includes('starter sample guide')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------------------------------------------------------------------------
// Needs Help Unanswered & Solved Q&A Feed
// ---------------------------------------------------------------------------
export async function fetchHelpQuestions(): Promise<HelpQuestion[]> {
  const path = 'help_questions';
  try {
    const [{ STARTER_HELP_QUESTIONS }, snap] = await Promise.all([
      loadSeedCatalog(),
      getDocs(query(collection(db, 'help_questions'), limit(200))),
    ]);
    const map = new Map<string, HelpQuestion>();
    for (const sq of STARTER_HELP_QUESTIONS) {
      map.set(sq.id, sq);
    }
    for (const d of snap.docs) {
      if (REMOVED_HELP_QUESTION_ID_SET.has(d.id)) continue;
      map.set(d.id, mapHelpQuestion(d.id, d.data() as Record<string, unknown>));
    }
    return Array.from(map.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAnswersForQuestion(questionId: string): Promise<HelpAnswer[]> {
  const path = 'help_answers';
  try {
    const snap = await getDocs(
      query(
        collection(db, 'help_answers'),
        where('questionId', '==', questionId),
        limit(100),
      ),
    );
    return snap.docs
      .map((d) => mapHelpAnswer(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => {
        if (a.isAccepted !== b.isAccepted) return a.isAccepted ? -1 : 1;
        if (a.authorVerified !== b.authorVerified) return a.authorVerified ? -1 : 1;
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createHelpQuestion(
  input: {
    vehicle: Vehicle;
    category: ProblemCategory;
    dtcCode: string;
    symptomTag: SymptomTag | '';
    title: string;
    details: string;
  },
  author: UserPublicProfile,
): Promise<HelpQuestion> {
  const cleanTitle = clampStr(input.title, VALIDATION_LIMITS.questionTitleMax);
  if (cleanTitle.length < VALIDATION_LIMITS.questionTitleMin) {
    throw new Error('Question title must be at least 8 characters.');
  }
  assertSubmissionAllowed(author, `${cleanTitle} ${input.details}`, 'question');

  const id = makeSafeId('hq');
  const path = `help_questions/${id}`;
  const vehicleLabel = clampStr(
    `${input.vehicle.year} ${input.vehicle.make} ${input.vehicle.model}${input.vehicle.engine ? ` · ${input.vehicle.engine}` : ''}`,
    120,
  );
  const cleanCode = clampStr(input.dtcCode.toUpperCase().replace(/[^A-Z0-9]/g, ''), 12);
  const cleanDetails = clampStr(input.details, VALIDATION_LIMITS.questionDetailsMax);
  const cleanAuthorName = clampStr(author.username, 50) || 'Member';

  try {
    await setDoc(doc(db, 'help_questions', id), {
      id,
      vehicleId: input.vehicle.id,
      vehicleLabel,
      category: input.category,
      dtcCode: cleanCode,
      symptomTag: input.symptomTag,
      title: cleanTitle,
      details: cleanDetails,
      authorId: author.uid,
      authorName: cleanAuthorName,
      authorVerified: author.isVerifiedMechanic,
      status: 'open',
      answerCount: 0,
      acceptedAnswerId: '',
      acceptedSolverId: '',
      acceptedSolverName: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const nowIso = new Date().toISOString();
    return {
      id,
      vehicleId: input.vehicle.id,
      vehicleLabel,
      category: input.category,
      dtcCode: cleanCode,
      symptomTag: input.symptomTag,
      title: cleanTitle,
      details: cleanDetails,
      authorId: author.uid,
      authorName: cleanAuthorName,
      authorVerified: author.isVerifiedMechanic,
      status: 'open',
      answerCount: 0,
      acceptedAnswerId: '',
      acceptedSolverId: '',
      acceptedSolverName: '',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createHelpAnswer(
  question: HelpQuestion,
  body: string,
  author: UserPublicProfile,
): Promise<HelpAnswer> {
  const cleanBody = clampStr(body, VALIDATION_LIMITS.answerMax);
  if (cleanBody.length < VALIDATION_LIMITS.answerMin) {
    throw new Error('Answer must be at least 5 characters.');
  }
  assertSubmissionAllowed(author, cleanBody, 'answer');

  const id = makeSafeId('ha');
  const path = `help_answers/${id}`;
  try {
    const qSnap = await getDoc(doc(db, 'help_questions', question.id));
    if (!qSnap.exists()) {
      throw new Error(
        'This starter preview question must be synced by an admin before replies can be stored. Or post a new question right above!',
      );
    }

    const batch = writeBatch(db);
    const cleanAuthorName = clampStr(author.username, 50) || 'Member';
    const cleanCert = clampStr(author.certification || '', VALIDATION_LIMITS.certificationMax);
    batch.set(doc(db, 'help_answers', id), {
      id,
      questionId: question.id,
      authorId: author.uid,
      authorName: cleanAuthorName,
      authorVerified: author.isVerifiedMechanic,
      authorCertification: cleanCert,
      body: cleanBody,
      isAccepted: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const currentCount = Number((qSnap.data() as Record<string, unknown>).answerCount || 0);
    batch.update(doc(db, 'help_questions', question.id), {
      answerCount: currentCount + 1,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    if (question.authorId && question.authorId !== author.uid) {
      void safeSendNotifications([
        {
          recipientId: question.authorId,
          actorId: author.uid,
          actorName: cleanAuthorName,
          type: 'help_answer',
          title: `${cleanAuthorName} answered your Needs Help post`,
          body: `"${cleanBody}" on ${question.title}`,
          targetType: 'help_question',
          targetId: question.id,
          vehicleLabel: question.vehicleLabel,
        },
      ]);
    }

    const nowIso = new Date().toISOString();
    return {
      id,
      questionId: question.id,
      authorId: author.uid,
      authorName: cleanAuthorName,
      authorVerified: author.isVerifiedMechanic,
      authorCertification: cleanCert,
      body: cleanBody,
      isAccepted: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    if (error instanceof Error && error.message.includes('starter preview question')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function acceptHelpAnswer(
  question: HelpQuestion,
  answer: HelpAnswer,
  actingUid: string,
  actingName?: string,
): Promise<{ question: HelpQuestion; answer: HelpAnswer; awardedRep: boolean }> {
  if (answer.authorId === question.authorId || answer.authorId === actingUid) {
    throw new Error('You cannot accept your own reply to award reputation points.');
  }
  const path = `help_questions/${question.id}`;
  try {
    const [qSnap, aSnap, solverSnap] = await Promise.all([
      getDoc(doc(db, 'help_questions', question.id)),
      getDoc(doc(db, 'help_answers', answer.id)),
      getDoc(doc(db, 'users', answer.authorId)),
    ]);

    if (!qSnap.exists() || !aSnap.exists()) {
      throw new Error('Question or answer record not found.');
    }

    const batch = writeBatch(db);
    batch.update(doc(db, 'help_questions', question.id), {
      status: 'solved',
      acceptedAnswerId: answer.id,
      acceptedSolverId: answer.authorId,
      acceptedSolverName: clampStr(answer.authorName, 50),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'help_answers', answer.id), {
      isAccepted: true,
      updatedAt: serverTimestamp(),
    });

    let awardedRep = false;
    if (solverSnap.exists()) {
      const currentRep = Number((solverSnap.data() as Record<string, unknown>).reputationScore || 0);
      batch.update(doc(db, 'users', answer.authorId), {
        reputationScore: currentRep + 25,
        lastRepRef: answer.id,
        updatedAt: serverTimestamp(),
      });
      awardedRep = true;
    }

    await batch.commit();

    if (answer.authorId && answer.authorId !== actingUid) {
      void safeSendNotifications([
        {
          recipientId: answer.authorId,
          actorId: actingUid,
          actorName: clampStr(actingName || question.authorName || 'Member', 50) || 'Member',
          type: 'answer_accepted',
          title: 'Your answer was marked Accepted!',
          body: `+25 reputation earned on "${question.title}"`,
          targetType: 'help_question',
          targetId: question.id,
          vehicleLabel: question.vehicleLabel,
        },
      ]);
    }

    const nowIso = new Date().toISOString();
    return {
      question: {
        ...question,
        status: 'solved',
        acceptedAnswerId: answer.id,
        acceptedSolverId: answer.authorId,
        acceptedSolverName: answer.authorName,
        updatedAt: nowIso,
      },
      answer: {
        ...answer,
        isAccepted: true,
        updatedAt: nowIso,
      },
      awardedRep,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteHelpQuestion(questionId: string): Promise<void> {
  const path = `help_questions/${questionId}`;
  try {
    await deleteDoc(doc(db, 'help_questions', questionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteHelpAnswer(answer: HelpAnswer): Promise<void> {
  const path = `help_answers/${answer.id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'help_answers', answer.id));
    const qSnap = await getDoc(doc(db, 'help_questions', answer.questionId));
    if (qSnap.exists()) {
      const currentCount = Number((qSnap.data() as Record<string, unknown>).answerCount || 0);
      batch.update(doc(db, 'help_questions', answer.questionId), {
        answerCount: Math.max(0, currentCount - 1),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Follow This Vehicle & In-App Notifications
// ---------------------------------------------------------------------------
interface PendingNotificationInput {
  recipientId: string;
  actorId: string;
  actorName: string;
  type: NotificationType;
  title: string;
  body: string;
  targetType: NotificationTargetType;
  targetId: string;
  vehicleLabel: string;
}

async function safeSendNotifications(items: PendingNotificationInput[]): Promise<void> {
  try {
    const deduped = new Map<string, PendingNotificationInput>();
    for (const item of items) {
      if (!item.recipientId || item.recipientId === item.actorId) continue;
      if (!VALIDATION_LIMITS.idPattern.test(item.recipientId)) continue;
      if (!VALIDATION_LIMITS.idPattern.test(item.targetId)) continue;
      if (!deduped.has(item.recipientId)) {
        deduped.set(item.recipientId, item);
      }
    }
    if (deduped.size === 0) return;

    const entries = Array.from(deduped.values());
    const recipientSnaps = await Promise.all(
      entries.map((entry) => getDoc(doc(db, 'users', entry.recipientId))),
    );

    const validEntries = entries.filter((_, idx) => recipientSnaps[idx]?.exists());
    if (validEntries.length === 0) return;

    for (let i = 0; i < validEntries.length; i += 6) {
      const chunk = validEntries.slice(i, i + 6);
      const batch = writeBatch(db);
      for (const entry of chunk) {
        const id = makeSafeId('ntf');
        const title = clampStr(entry.title, VALIDATION_LIMITS.notificationTitleMax) || 'New update';
        const body = clampStr(entry.body, VALIDATION_LIMITS.notificationBodyMax) || 'Tap to view update.';
        batch.set(doc(db, 'notifications', id), {
          id,
          recipientId: entry.recipientId,
          actorId: entry.actorId,
          actorName: clampStr(entry.actorName || 'Member', 50) || 'Member',
          type: entry.type,
          title: title.length >= 3 ? title : 'New update',
          body: body.length >= 3 ? body : 'Tap to view update.',
          targetType: entry.targetType,
          targetId: entry.targetId,
          vehicleLabel: clampStr(entry.vehicleLabel || '', 120),
          isRead: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (err) {
    // Non-fatal so notification delivery issues never block core repair contributions
    console.warn('Notification dispatch skipped:', err);
  }
}

async function notifyVehicleFollowersOfNewGuide(input: {
  vehicleId: string;
  vehicleLabel: string;
  guideId: string;
  guideTitle: string;
  authorId: string;
  authorName: string;
}): Promise<void> {
  try {
    const followsSnap = await getDocs(
      query(
        collection(db, 'vehicle_follows'),
        where('vehicleId', '==', input.vehicleId),
        limit(100),
      ),
    );
    if (followsSnap.empty) return;

    const items: PendingNotificationInput[] = [];
    for (const d of followsSnap.docs) {
      const followerId = String((d.data() as Record<string, unknown>).followerId || '');
      if (!followerId || followerId === input.authorId) continue;
      items.push({
        recipientId: followerId,
        actorId: input.authorId,
        actorName: input.authorName,
        type: 'new_guide',
        title: `New fix posted for ${input.vehicleLabel}`,
        body: `${input.authorName} published "${input.guideTitle}"`,
        targetType: 'guide',
        targetId: input.guideId,
        vehicleLabel: input.vehicleLabel,
      });
    }
    if (items.length > 0) {
      await safeSendNotifications(items);
    }
  } catch (err) {
    console.warn('Follower notification lookup skipped:', err);
  }
}

async function notifyVehicleFollowersOfWalletSaving(input: {
  vehicleId: string;
  vehicleLabel: string;
  guideId: string;
  guideTitle: string;
  actorId: string;
  actorName: string;
  amountSaved: number;
}): Promise<void> {
  try {
    const followsSnap = await getDocs(
      query(
        collection(db, 'vehicle_follows'),
        where('vehicleId', '==', input.vehicleId),
        limit(100),
      ),
    );
    if (followsSnap.empty) return;

    const formattedAmount = `$${input.amountSaved.toLocaleString()}`;
    const items: PendingNotificationInput[] = [];
    for (const d of followsSnap.docs) {
      const followerId = String((d.data() as Record<string, unknown>).followerId || '');
      if (!followerId || followerId === input.actorId) continue;
      items.push({
        recipientId: followerId,
        actorId: input.actorId,
        actorName: input.actorName,
        type: 'wallet_saved',
        title: `${input.actorName} saved ${formattedAmount} on ${input.vehicleLabel}`,
        body: `Used "${input.guideTitle}"`,
        targetType: 'guide',
        targetId: input.guideId,
        vehicleLabel: input.vehicleLabel,
      });
    }
    if (items.length > 0) {
      await safeSendNotifications(items);
    }
  } catch (err) {
    console.warn('Wallet savings follower notification lookup skipped:', err);
  }
}

export async function fetchGuideById(guideId: string): Promise<RepairGuide | null> {
  const path = `guides/${guideId}`;
  try {
    const [snap, seedSnap] = await Promise.all([
      getDoc(doc(db, 'guides', guideId)),
      cachedAdminOwnerUid ? Promise.resolve(null) : getDoc(doc(db, 'meta', 'seed')).catch(() => null),
    ]);
    const seedOwnerUid = seedSnap?.exists()
      ? String((seedSnap.data() as Record<string, unknown> | undefined)?.seededBy || '').trim() || null
      : cachedAdminOwnerUid;
    if (snap.exists()) {
      const guide = mapGuide(snap.id, snap.data() as Record<string, unknown>);
      const [enriched] = await enrichGuidesWithSharedAuthorRep([guide], seedOwnerUid);
      return enriched;
    }
    const { STARTER_GUIDES } = await loadSeedCatalog();
    const starter = STARTER_GUIDES.find((g) => g.id === guideId) || null;
    if (!starter) return null;
    const [enriched] = await enrichGuidesWithSharedAuthorRep([starter], seedOwnerUid);
    return enriched;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

const GARAGE_UNFOLLOW_OPT_OUT_PREFIX = 'wrenchit_unfollowed_garage_vehicles_';

function getGarageOptOutSet(uid: string): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(`${GARAGE_UNFOLLOW_OPT_OUT_PREFIX}${uid}`);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

function setGarageOptOutVehicle(uid: string, vehicleId: string, muted: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    const next = getGarageOptOutSet(uid);
    if (muted) {
      next.add(vehicleId);
    } else {
      next.delete(vehicleId);
    }
    window.localStorage.setItem(
      `${GARAGE_UNFOLLOW_OPT_OUT_PREFIX}${uid}`,
      JSON.stringify(Array.from(next)),
    );
  } catch {
    // Ignore storage quota issues
  }
}

export async function fetchMyVehicleFollows(uid: string): Promise<VehicleFollow[]> {
  const path = 'vehicle_follows';
  try {
    const snap = await getDocs(
      query(collection(db, 'vehicle_follows'), where('followerId', '==', uid), limit(50)),
    );
    return snap.docs
      .map((d) => mapVehicleFollow(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function followVehicle(
  vehicle: Vehicle,
  followerId: string,
): Promise<VehicleFollow> {
  await ensureVehicleInFirestore(vehicle, followerId);
  const followId = `${vehicle.id}_${followerId}`;
  const path = `vehicle_follows/${followId}`;
  const vehicleLabel = clampStr(formatVehicleTitle(vehicle), 120) || 'Vehicle';

  setGarageOptOutVehicle(followerId, vehicle.id, false);

  try {
    await setDoc(doc(db, 'vehicle_follows', followId), {
      id: followId,
      vehicleId: vehicle.id,
      followerId,
      vehicleLabel,
      createdAt: serverTimestamp(),
    });
    return {
      id: followId,
      vehicleId: vehicle.id,
      followerId,
      vehicleLabel,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function unfollowVehicle(
  vehicleId: string,
  followerId: string,
  markGarageOptOut = true,
): Promise<void> {
  const followId = `${vehicleId}_${followerId}`;
  const path = `vehicle_follows/${followId}`;
  if (markGarageOptOut) {
    setGarageOptOutVehicle(followerId, vehicleId, true);
  }
  try {
    await deleteDoc(doc(db, 'vehicle_follows', followId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncGarageVehicleFollows(
  garageCars: GarageCar[],
  catalogVehicles: Vehicle[],
  uid: string,
  existingFollows?: VehicleFollow[],
): Promise<VehicleFollow[]> {
  const current = existingFollows ? [...existingFollows] : await fetchMyVehicleFollows(uid);
  const followedIds = new Set(current.map((f) => f.vehicleId));
  const optedOutIds = getGarageOptOutSet(uid);

  const catalogById = new Map(catalogVehicles.map((v) => [v.id, v]));
  const added: VehicleFollow[] = [];

  for (const car of garageCars) {
    const matched =
      (car.vehicleId && car.vehicleId !== 'custom' ? catalogById.get(car.vehicleId) : undefined) ||
      null;
    if (!matched) continue;
    if (followedIds.has(matched.id) || optedOutIds.has(matched.id)) continue;
    try {
      const created = await followVehicle(matched, uid);
      followedIds.add(matched.id);
      added.push(created);
    } catch {
      // Skip non-fatal follow sync failures (e.g. unverified account)
    }
  }

  return [...added, ...current];
}

export function subscribeToNotifications(
  uid: string,
  onData: (items: AppNotification[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const q = query(collection(db, 'notifications'), where('recipientId', '==', uid), limit(40));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => mapAppNotification(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      onData(items);
    },
    (err) => {
      console.error('Notifications listener error:', err);
      if (onError) {
        onError(err);
      }
    },
  );
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  const path = `notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, 'notifications', notificationId), {
      isRead: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markAllNotificationsRead(notifications: AppNotification[]): Promise<void> {
  const unread = notifications.filter((n) => !n.isRead);
  if (unread.length === 0) return;
  try {
    const batch = writeBatch(db);
    unread.forEach((n) => {
      batch.update(doc(db, 'notifications', n.id), {
        isRead: true,
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'notifications_mark_all_read');
  }
}

export async function deleteNotification(notificationId: string): Promise<void> {
  const path = `notifications/${notificationId}`;
  try {
    await deleteDoc(doc(db, 'notifications', notificationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

