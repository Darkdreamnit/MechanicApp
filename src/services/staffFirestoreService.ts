import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  clampStr,
  deleteRepairGuide,
  isSafeAnnouncementLink,
  makeSafeId,
  mapComment,
  mapHelpAnswer,
  mapHelpQuestion,
  mapReport,
  syncGuideSummaryFields,
  mapUserPrivate,
  mapUserPublic,
  mapWalletSaving,
  mergeModeratorPermissions,
  normalizeBlockedTerms,
  normalizeDomainList,
  setCachedBlockedTerms,
  setCachedSiteControls,
  toIsoString,
} from './firestoreService';
import {
  type AdminRole,
  type AnnouncementTone,
  type AuditLogEntry,
  type ContentReport,
  type EstimatedTime,
  type GuideComment,
  type GuideDifficulty,
  type GuidePhoto,
  type HelpAnswer,
  type HelpQuestion,
  type MediaCleanupItem,
  type MediaCleanupType,
  type ModeratorPermissions,
  type ModeratorRole,
  type Problem,
  type ProblemCategory,
  type ProblemSeverity,
  type RepairGuide,
  type ReportStatus,
  type UserPrivateInfo,
  type UserPublicProfile,
  VALIDATION_LIMITS,
  type Vehicle,
  type WalletSaving,
} from '../types/repair';

export async function adminMigrateGuidePhotos(
  guideId: string,
  photos: GuidePhoto[],
): Promise<GuidePhoto[]> {
  const path = `guides/${guideId}`;
  const cleanPhotos = photos
    .filter((p) => p.url.trim().length > 0 && !p.url.startsWith('data:'))
    .slice(0, VALIDATION_LIMITS.photosMax)
    .map((p) => ({
      url: clampStr(p.url, VALIDATION_LIMITS.photoUrlMax),
      caption: clampStr(p.caption, 200),
    }));

  try {
    await updateDoc(doc(db, 'guides', guideId), {
      photos: cleanPhotos,
      updatedAt: serverTimestamp(),
    });
    void syncGuideSummaryFields(guideId, {
      photos: cleanPhotos.slice(0, 3),
      photoCount: cleanPhotos.length,
    });
    return cleanPhotos;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function logStaffAction(entry: {
  actorId: string;
  actorName: string;
  actorRole: 'admin' | 'moderator';
  action: string;
  targetType: string;
  targetId: string;
  targetLabel?: string;
  details?: string;
}): Promise<AuditLogEntry | null> {
  if (!entry.actorId || !VALIDATION_LIMITS.idPattern.test(entry.actorId)) {
    return null;
  }
  const id = makeSafeId('audit');
  const cleanTargetId =
    entry.targetId && VALIDATION_LIMITS.idPattern.test(entry.targetId)
      ? clampStr(entry.targetId, VALIDATION_LIMITS.idMax)
      : 'site';
  const payload = {
    id,
    actorId: entry.actorId,
    actorName: clampStr(entry.actorName || (entry.actorRole === 'admin' ? 'Admin' : 'Moderator'), 50),
    actorRole: entry.actorRole,
    action: clampStr(entry.action, 60) || 'staff_action',
    targetType: clampStr(entry.targetType, 40) || 'site',
    targetId: cleanTargetId,
    targetLabel: clampStr(entry.targetLabel || '', VALIDATION_LIMITS.auditLabelMax),
    details: clampStr(entry.details || '', VALIDATION_LIMITS.auditDetailsMax),
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'audit_logs', id), payload);
    return {
      ...payload,
      createdAt: new Date().toISOString(),
    };
  } catch (err) {
    console.warn('Audit log write skipped:', err);
    return null;
  }
}

export async function adminDeleteAuditLog(logId: string): Promise<void> {
  const path = `audit_logs/${logId}`;
  try {
    await deleteDoc(doc(db, 'audit_logs', logId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminClearAuditLogs(logIds: string[]): Promise<number> {
  if (logIds.length === 0) return 0;
  try {
    const ops = logIds.map((id) => (b: ReturnType<typeof writeBatch>) => {
      b.delete(doc(db, 'audit_logs', id));
    });
    await commitBatchedOps(ops);
    return logIds.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'audit_logs_bulk');
  }
}

export async function adminFetchDashboardData(): Promise<{
  users: UserPublicProfile[];
  privateUsers: Record<string, UserPrivateInfo>;
  admins: Record<string, AdminRole>;
  moderators: Record<string, ModeratorRole>;
  comments: GuideComment[];
  reports: ContentReport[];
  mediaCleanupQueue: MediaCleanupItem[];
  helpQuestions: HelpQuestion[];
  helpAnswers: HelpAnswer[];
  walletSavings: WalletSaving[];
  auditLogs: AuditLogEntry[];
  counts: {
    vehicles: number;
    problems: number;
    guides: number;
    comments: number;
  };
}> {
  try {
    const [
      uSnap,
      privSnap,
      admSnap,
      modSnap,
      cSnap,
      rSnap,
      cleanupSnap,
      hqSnap,
      haSnap,
      wsSnap,
      auditSnap,
      vCount,
      pCount,
      gCount,
      cCount,
    ] = await Promise.all([
      getDocs(query(collection(db, 'users'), limit(200))),
      getDocs(query(collection(db, 'users_private'), limit(200))),
      getDocs(query(collection(db, 'admins'), limit(50))),
      getDocs(query(collection(db, 'moderators'), limit(100))),
      getDocs(query(collection(db, 'guide_comments'), limit(200))),
      getDocs(query(collection(db, 'reports'), limit(150))),
      getDocs(query(collection(db, 'media_cleanup_queue'), limit(200))),
      getDocs(query(collection(db, 'help_questions'), limit(200))),
      getDocs(query(collection(db, 'help_answers'), limit(300))),
      getDocs(query(collection(db, 'wallet_savings'), limit(300))),
      getDocs(query(collection(db, 'audit_logs'), limit(250))),
      getCountFromServer(collection(db, 'vehicles')),
      getCountFromServer(collection(db, 'problems')),
      getCountFromServer(collection(db, 'guides')),
      getCountFromServer(collection(db, 'guide_comments')),
    ]);

    const privateUsers: Record<string, UserPrivateInfo> = {};
    for (const d of privSnap.docs) {
      privateUsers[d.id] = mapUserPrivate(d.id, d.data() as Record<string, unknown>);
    }

    const admins: Record<string, AdminRole> = {};
    for (const d of admSnap.docs) {
      const data = d.data() as Record<string, unknown>;
      admins[d.id] = {
        uid: d.id,
        email: String(data.email || ''),
        grantedBy: String(data.grantedBy || ''),
        createdAt: toIsoString(data.createdAt),
      };
    }

    const moderators: Record<string, ModeratorRole> = {};
    for (const d of modSnap.docs) {
      const data = d.data() as Record<string, unknown>;
      moderators[d.id] = {
        uid: d.id,
        username: String(data.username || ''),
        grantedBy: String(data.grantedBy || ''),
        permissions: mergeModeratorPermissions(data.permissions),
        createdAt: toIsoString(data.createdAt),
      };
    }

    const mediaCleanupQueue: MediaCleanupItem[] = cleanupSnap.docs
      .map((d) => {
        const data = d.data() as Record<string, unknown>;
        const rawType = String(data.mediaType || 'photo');
        const mediaType: MediaCleanupType =
          rawType === 'legacy_video' || rawType === 'firestore_media' ? rawType : 'photo';
        return {
          id: String(data.id || d.id),
          mediaUrl: String(data.mediaUrl || ''),
          mediaType,
          guideId: String(data.guideId || ''),
          guideTitle: String(data.guideTitle || 'Deleted guide'),
          vehicleLabel: String(data.vehicleLabel || ''),
          guideAuthorId: String(data.guideAuthorId || ''),
          deletedBy: String(data.deletedBy || ''),
          deletedByName: String(data.deletedByName || 'Moderator'),
          reason: String(data.reason || 'File deletion required admin permissions'),
          createdAt: toIsoString(data.createdAt),
        };
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const auditLogs: AuditLogEntry[] = auditSnap.docs
      .map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: String(data.id || d.id),
          actorId: String(data.actorId || ''),
          actorName: String(data.actorName || 'Staff'),
          actorRole: (String(data.actorRole) === 'moderator' ? 'moderator' : 'admin') as
            | 'admin'
            | 'moderator',
          action: String(data.action || ''),
          targetType: String(data.targetType || ''),
          targetId: String(data.targetId || ''),
          targetLabel: String(data.targetLabel || ''),
          details: String(data.details || ''),
          createdAt: toIsoString(data.createdAt),
        };
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return {
      users: uSnap.docs
        .map((d) => mapUserPublic(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.reputationScore - a.reputationScore),
      privateUsers,
      admins,
      moderators,
      comments: cSnap.docs
        .map((d) => mapComment(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
      reports: rSnap.docs
        .map((d) => mapReport(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
      mediaCleanupQueue,
      helpQuestions: hqSnap.docs
        .map((d) => mapHelpQuestion(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
      helpAnswers: haSnap.docs
        .map((d) => mapHelpAnswer(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()),
      walletSavings: wsSnap.docs
        .map((d) => mapWalletSaving(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
      auditLogs,
      counts: {
        vehicles: vCount.data().count,
        problems: pCount.data().count,
        guides: gCount.data().count,
        comments: cCount.data().count,
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admin_dashboard');
  }
}

export async function adminUpdateUser(
  uid: string,
  updates: Partial<{
    username: string;
    photoUrl: string;
    isVerifiedMechanic: boolean;
    isSuspended: boolean;
    isMuted: boolean;
    suspendedUntil: string;
    suspensionReason: string;
    reputationScore: number;
  }>,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (typeof updates.username === 'string') {
      payload.username = clampStr(updates.username, VALIDATION_LIMITS.usernameMax);
    }
    if (typeof updates.photoUrl === 'string') {
      payload.photoUrl = clampStr(updates.photoUrl, VALIDATION_LIMITS.photoUrlMax);
    }
    if (typeof updates.isVerifiedMechanic === 'boolean') {
      payload.isVerifiedMechanic = updates.isVerifiedMechanic;
    }
    if (typeof updates.isSuspended === 'boolean') {
      payload.isSuspended = updates.isSuspended;
    }
    if (typeof updates.isMuted === 'boolean') {
      payload.isMuted = updates.isMuted;
    }
    if (typeof updates.suspendedUntil === 'string') {
      payload.suspendedUntil = clampStr(updates.suspendedUntil, VALIDATION_LIMITS.suspendedUntilMax);
    }
    if (typeof updates.suspensionReason === 'string') {
      payload.suspensionReason = clampStr(
        updates.suspensionReason,
        VALIDATION_LIMITS.suspensionReasonMax,
      );
    }
    if (typeof updates.reputationScore === 'number') {
      payload.reputationScore = Math.max(0, Math.round(updates.reputationScore));
    }
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminSetAdminRole(
  targetUid: string,
  targetEmail: string,
  grantedByUid: string,
  grant: boolean,
): Promise<void> {
  const path = `admins/${targetUid}`;
  try {
    if (grant) {
      await setDoc(doc(db, 'admins', targetUid), {
        uid: targetUid,
        email: clampStr(targetEmail, 160),
        grantedBy: grantedByUid,
        createdAt: serverTimestamp(),
      });
    } else {
      await deleteDoc(doc(db, 'admins', targetUid));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminSetModeratorRole(
  targetUid: string,
  targetUsername: string,
  grantedByUid: string,
  grant: boolean,
  permissions?: ModeratorPermissions,
): Promise<void> {
  const path = `moderators/${targetUid}`;
  try {
    if (grant) {
      await setDoc(doc(db, 'moderators', targetUid), {
        uid: targetUid,
        username: clampStr(targetUsername, VALIDATION_LIMITS.usernameMax) || 'Moderator',
        grantedBy: grantedByUid,
        permissions: mergeModeratorPermissions(permissions),
        createdAt: serverTimestamp(),
      });
    } else {
      await deleteDoc(doc(db, 'moderators', targetUid));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminUpdateModeratorPermissions(
  targetUid: string,
  targetUsername: string,
  permissions: ModeratorPermissions,
  grantedByUid: string,
): Promise<ModeratorPermissions> {
  const path = `moderators/${targetUid}`;
  const cleanPerms = mergeModeratorPermissions(permissions);
  try {
    await setDoc(doc(db, 'moderators', targetUid), {
      uid: targetUid,
      username: clampStr(targetUsername, VALIDATION_LIMITS.usernameMax) || 'Moderator',
      grantedBy: grantedByUid,
      permissions: cleanPerms,
      createdAt: serverTimestamp(),
    });
    return cleanPerms;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminSendNotifications(input: {
  recipientIds: string[];
  actorId: string;
  actorName: string;
  type: 'admin_notice' | 'admin_warning';
  title: string;
  body: string;
}): Promise<number> {
  const uniqueIds = Array.from(
    new Set(
      input.recipientIds.filter((uid) => uid && VALIDATION_LIMITS.idPattern.test(uid)),
    ),
  );
  if (uniqueIds.length === 0) {
    throw new Error('Select at least one recipient.');
  }
  const cleanTitle = clampStr(input.title, VALIDATION_LIMITS.notificationTitleMax);
  const cleanBody = clampStr(input.body, VALIDATION_LIMITS.notificationBodyMax);
  if (cleanTitle.length < 3) {
    throw new Error('Notification title must be at least 3 characters.');
  }
  if (cleanBody.length < 3) {
    throw new Error('Notification message must be at least 3 characters.');
  }
  const cleanActorName = clampStr(input.actorName || 'Admin', 50);
  const targetId = makeSafeId('notice');

  try {
    const ops = uniqueIds.map((recipientId) => (b: ReturnType<typeof writeBatch>) => {
      const id = makeSafeId('ntf');
      b.set(doc(db, 'notifications', id), {
        id,
        recipientId,
        actorId: input.actorId,
        actorName: cleanActorName,
        type: input.type,
        title: cleanTitle,
        body: cleanBody,
        targetType: 'site',
        targetId,
        vehicleLabel: '',
        isRead: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    await commitBatchedOps(ops);
    return uniqueIds.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'notifications_broadcast');
  }
}

export async function adminDeleteUserRecords(uid: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', uid));
    batch.delete(doc(db, 'users_private', uid));
    batch.delete(doc(db, 'admins', uid));
    batch.delete(doc(db, 'moderators', uid));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminUpdateVehicle(
  vehicleId: string,
  updates: { year: number; make: string; model: string; engine: string; trim: string; bodyStyle: string },
): Promise<void> {
  const path = `vehicles/${vehicleId}`;
  try {
    await updateDoc(doc(db, 'vehicles', vehicleId), {
      year: Math.min(2030, Math.max(1950, Math.round(updates.year))),
      make: clampStr(updates.make, VALIDATION_LIMITS.makeMax),
      model: clampStr(updates.model, VALIDATION_LIMITS.modelMax),
      engine: clampStr(updates.engine, VALIDATION_LIMITS.engineMax),
      trim: clampStr(updates.trim, VALIDATION_LIMITS.trimMax),
      bodyStyle: clampStr(updates.bodyStyle, 40),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminDeleteVehicle(vehicleId: string): Promise<void> {
  const path = `vehicles/${vehicleId}`;
  try {
    await deleteDoc(doc(db, 'vehicles', vehicleId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminUpdateProblem(
  problemId: string,
  updates: { category: ProblemCategory; title: string; symptoms: string; severity: ProblemSeverity; dtcCodes: string[] },
): Promise<void> {
  const path = `problems/${problemId}`;
  try {
    await updateDoc(doc(db, 'problems', problemId), {
      category: updates.category,
      title: clampStr(updates.title, VALIDATION_LIMITS.problemTitleMax),
      symptoms: clampStr(updates.symptoms, VALIDATION_LIMITS.symptomsMax),
      severity: updates.severity,
      dtcCodes: updates.dtcCodes.slice(0, VALIDATION_LIMITS.dtcCodesMax),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminDeleteProblem(problem: Problem): Promise<void> {
  const path = `problems/${problem.id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'problems', problem.id));
    const vSnap = await getDoc(doc(db, 'vehicles', problem.vehicleId));
    if (vSnap.exists()) {
      const current = Number((vSnap.data() as Record<string, unknown>).problemCount || 0);
      batch.update(doc(db, 'vehicles', problem.vehicleId), {
        problemCount: Math.max(0, current - 1),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminToggleVerifyGuide(guideId: string, verified: boolean): Promise<void> {
  const path = `guides/${guideId}`;
  try {
    await updateDoc(doc(db, 'guides', guideId), {
      isVerifiedGuide: verified,
      updatedAt: serverTimestamp(),
    });
    void syncGuideSummaryFields(guideId, { isVerifiedGuide: verified });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminUpdateGuideAuthor(
  guideId: string,
  author: {
    authorId: string;
    authorName: string;
    authorPhotoUrl?: string;
    authorVerified?: boolean;
  },
): Promise<{
  authorId: string;
  authorName: string;
  authorPhotoUrl: string;
  authorVerified: boolean;
}> {
  const path = `guides/${guideId}`;
  const cleanAuthorId = clampStr(author.authorId.trim(), 128);
  const cleanAuthorName = clampStr(author.authorName.trim(), VALIDATION_LIMITS.usernameMax);
  const cleanPhotoUrl = clampStr((author.authorPhotoUrl || '').trim(), VALIDATION_LIMITS.photoUrlMax);
  const cleanVerified = Boolean(author.authorVerified);

  if (!cleanAuthorId || !VALIDATION_LIMITS.idPattern.test(cleanAuthorId)) {
    throw new Error('Invalid author account ID.');
  }
  if (!cleanAuthorName) {
    throw new Error('Author name cannot be empty.');
  }

  try {
    const patch = {
      authorId: cleanAuthorId,
      authorName: cleanAuthorName,
      authorPhotoUrl: cleanPhotoUrl,
      authorVerified: cleanVerified,
    };
    await updateDoc(doc(db, 'guides', guideId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
    void syncGuideSummaryFields(guideId, patch);
    return patch;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminSaveSiteSettings(
  settings: {
    announcement: string;
    announcementTone?: AnnouncementTone;
    announcementLink?: string;
    announcementStartsAt?: string;
    announcementEndsAt?: string;
    allowCommunityVehicles: boolean;
    maintenanceNotice: boolean;
    readOnlyMode?: boolean;
    pauseNewGuides?: boolean;
    pauseNewComments?: boolean;
    pauseNewQuestions?: boolean;
    featuredGuideIds?: string[];
    contactEmail?: string;
    safetyNotice?: string;
    blockedTerms?: string[];
    requireApprovalNewUsers?: boolean;
    newUserApprovalDays?: number;
    approvalFlaggedKeywords?: string[];
    newMemberDailyGuideCap?: number;
    newMemberCapDays?: number;
    blockedEmailDomains?: string[];
    flagExternalLinks?: boolean;
    preventDuplicatePosts?: boolean;
    heroHeadline?: string;
    heroSubtitle?: string;
    showLeaderboardSection?: boolean;
    showWalletSavings?: boolean;
    termsOverride?: string;
    privacyOverride?: string;
    leaderboardExcludedUids?: string[];
    brandAccentPreset?: 'orange' | 'red' | 'cobalt' | 'amber';
    heroImageUrl?: string;
    footerTagline?: string;
    guideCollectionsJson?: string;
    scheduledSwitchesJson?: string;
  },
  adminUid: string,
): Promise<void> {
  const path = 'settings/site';
  const cleanBlockedTerms = normalizeBlockedTerms(settings.blockedTerms || []);
  const cleanApprovalKeywords = normalizeBlockedTerms(settings.approvalFlaggedKeywords || []);
  const cleanBlockedDomains = normalizeDomainList(settings.blockedEmailDomains || []);
  const cleanExcludedUids = Array.from(
    new Set(
      (settings.leaderboardExcludedUids || [])
        .map((id) => String(id || '').trim())
        .filter((id) => id.length > 0 && VALIDATION_LIMITS.idPattern.test(id)),
    ),
  ).slice(0, 100);
  const cleanTone: AnnouncementTone =
    settings.announcementTone === 'warning' || settings.announcementTone === 'urgent'
      ? settings.announcementTone
      : 'info';
  const rawLink = clampStr(settings.announcementLink || '', VALIDATION_LIMITS.announcementLinkMax);
  const cleanLink = isSafeAnnouncementLink(rawLink) ? rawLink : '';
  const cleanStartRaw = String(settings.announcementStartsAt || '').trim();
  const cleanEndRaw = String(settings.announcementEndsAt || '').trim();
  const cleanStartsAt =
    cleanStartRaw && Number.isFinite(Date.parse(cleanStartRaw))
      ? new Date(Date.parse(cleanStartRaw)).toISOString()
      : '';
  const cleanEndsAt =
    cleanEndRaw && Number.isFinite(Date.parse(cleanEndRaw))
      ? new Date(Date.parse(cleanEndRaw)).toISOString()
      : '';
  const cleanFeaturedIds = Array.from(
    new Set(
      (settings.featuredGuideIds || [])
        .map((id) => id.trim())
        .filter((id) => id.length > 0 && VALIDATION_LIMITS.idPattern.test(id)),
    ),
  ).slice(0, VALIDATION_LIMITS.featuredGuidesMax);
  const readOnlyMode = Boolean(settings.readOnlyMode);
  const pauseNewGuides = Boolean(settings.pauseNewGuides);
  const pauseNewComments = Boolean(settings.pauseNewComments);
  const pauseNewQuestions = Boolean(settings.pauseNewQuestions);
  const requireApprovalNewUsers = Boolean(settings.requireApprovalNewUsers);
  const newUserApprovalDays = Math.min(
    365,
    Math.max(0, Math.round(Number(settings.newUserApprovalDays ?? 7))),
  );
  const newMemberDailyGuideCap = Math.min(
    100,
    Math.max(0, Math.round(Number(settings.newMemberDailyGuideCap ?? 0))),
  );
  const newMemberCapDays = Math.min(
    365,
    Math.max(0, Math.round(Number(settings.newMemberCapDays ?? 7))),
  );
  const flagExternalLinks = Boolean(settings.flagExternalLinks);
  const preventDuplicatePosts = settings.preventDuplicatePosts !== false;
  const showLeaderboardSection = settings.showLeaderboardSection !== false;
  const showWalletSavings = settings.showWalletSavings !== false;

  try {
    await setDoc(doc(db, 'settings', 'site'), {
      announcement: clampStr(settings.announcement, VALIDATION_LIMITS.announcementMax),
      announcementTone: cleanTone,
      announcementLink: cleanLink,
      announcementStartsAt: cleanStartsAt,
      announcementEndsAt: cleanEndsAt,
      allowCommunityVehicles: settings.allowCommunityVehicles,
      maintenanceNotice: settings.maintenanceNotice,
      readOnlyMode,
      pauseNewGuides,
      pauseNewComments,
      pauseNewQuestions,
      featuredGuideIds: cleanFeaturedIds,
      contactEmail: clampStr(settings.contactEmail || '', VALIDATION_LIMITS.contactEmailMax),
      safetyNotice: clampStr(settings.safetyNotice || '', VALIDATION_LIMITS.safetyNoticeMax),
      blockedTerms: cleanBlockedTerms,
      requireApprovalNewUsers,
      newUserApprovalDays,
      approvalFlaggedKeywords: cleanApprovalKeywords,
      newMemberDailyGuideCap,
      newMemberCapDays,
      blockedEmailDomains: cleanBlockedDomains,
      flagExternalLinks,
      preventDuplicatePosts,
      heroHeadline: clampStr(settings.heroHeadline || '', VALIDATION_LIMITS.heroHeadlineMax),
      heroSubtitle: clampStr(settings.heroSubtitle || '', VALIDATION_LIMITS.heroSubtitleMax),
      showLeaderboardSection,
      showWalletSavings,
      termsOverride: clampStr(settings.termsOverride || '', VALIDATION_LIMITS.legalOverrideMax),
      privacyOverride: clampStr(settings.privacyOverride || '', VALIDATION_LIMITS.legalOverrideMax),
      leaderboardExcludedUids: cleanExcludedUids,
      brandAccentPreset:
        settings.brandAccentPreset === 'red' ||
        settings.brandAccentPreset === 'cobalt' ||
        settings.brandAccentPreset === 'amber'
          ? settings.brandAccentPreset
          : 'orange',
      heroImageUrl: clampStr(settings.heroImageUrl || '', VALIDATION_LIMITS.heroImageUrlMax),
      footerTagline: clampStr(settings.footerTagline || '', VALIDATION_LIMITS.footerTaglineMax),
      guideCollectionsJson: clampStr(
        settings.guideCollectionsJson || '',
        VALIDATION_LIMITS.guideCollectionsJsonMax,
      ),
      scheduledSwitchesJson: clampStr(
        settings.scheduledSwitchesJson || '',
        VALIDATION_LIMITS.scheduledSwitchesJsonMax,
      ),
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    });
    setCachedBlockedTerms(cleanBlockedTerms);
    setCachedSiteControls({
      readOnlyMode,
      pauseNewGuides,
      pauseNewComments,
      pauseNewQuestions,
      requireApprovalNewUsers,
      newUserApprovalDays,
      approvalFlaggedKeywords: cleanApprovalKeywords,
      newMemberDailyGuideCap,
      newMemberCapDays,
      blockedEmailDomains: cleanBlockedDomains,
      flagExternalLinks,
      preventDuplicatePosts,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminRecalculateReputations(
  users: UserPublicProfile[],
  guides: RepairGuide[],
): Promise<void> {
  try {
    const batch = writeBatch(db);
    for (const user of users) {
      const userGuides = guides.filter((g) => g.authorId === user.uid);
      const computedRep = userGuides.reduce(
        (sum, g) => sum + g.helpfulCount * 10 + g.ratingSum * 2 + (g.isVerifiedGuide ? 25 : 0),
        0,
      );
      batch.update(doc(db, 'users', user.uid), {
        reputationScore: computedRep,
        guidesCount: userGuides.length,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'users_reputation_sync');
  }
}

export async function moderatorFetchToolsData(): Promise<{
  users: UserPublicProfile[];
  comments: GuideComment[];
  reports: ContentReport[];
  counts: {
    vehicles: number;
    problems: number;
    guides: number;
    comments: number;
  };
}> {
  try {
    const [uSnap, cSnap, rSnap, vCount, pCount, gCount, cCount] = await Promise.all([
      getDocs(query(collection(db, 'users'), limit(200))),
      getDocs(query(collection(db, 'guide_comments'), limit(150))),
      getDocs(query(collection(db, 'reports'), limit(150))),
      getCountFromServer(collection(db, 'vehicles')),
      getCountFromServer(collection(db, 'problems')),
      getCountFromServer(collection(db, 'guides')),
      getCountFromServer(collection(db, 'guide_comments')),
    ]);

    return {
      users: uSnap.docs
        .map((d) => mapUserPublic(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.reputationScore - a.reputationScore),
      comments: cSnap.docs
        .map((d) => mapComment(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
      reports: rSnap.docs
        .map((d) => mapReport(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
      counts: {
        vehicles: vCount.data().count,
        problems: pCount.data().count,
        guides: gCount.data().count,
        comments: cCount.data().count,
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'moderator_tools');
  }
}

export async function moderatorUpdateMemberFlags(
  uid: string,
  updates: { isVerifiedMechanic?: boolean; isSuspended?: boolean },
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (typeof updates.isVerifiedMechanic === 'boolean') {
      payload.isVerifiedMechanic = updates.isVerifiedMechanic;
    }
    if (typeof updates.isSuspended === 'boolean') {
      payload.isSuspended = updates.isSuspended;
    }
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function moderatorUpdateGuideMeta(
  guideId: string,
  updates: {
    isVerifiedGuide?: boolean;
    title?: string;
    summary?: string;
    difficulty?: GuideDifficulty;
    estimatedTime?: EstimatedTime;
    category?: ProblemCategory;
  },
): Promise<void> {
  const path = `guides/${guideId}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (typeof updates.isVerifiedGuide === 'boolean') {
      payload.isVerifiedGuide = updates.isVerifiedGuide;
    }
    if (typeof updates.title === 'string') {
      const cleanTitle = clampStr(updates.title, VALIDATION_LIMITS.guideTitleMax);
      if (cleanTitle.length < VALIDATION_LIMITS.guideTitleMin) {
        throw new Error('Guide title must be at least 5 characters.');
      }
      payload.title = cleanTitle;
    }
    if (typeof updates.summary === 'string') {
      payload.summary = clampStr(updates.summary, VALIDATION_LIMITS.summaryMax);
    }
    if (updates.difficulty) {
      payload.difficulty = updates.difficulty;
    }
    if (updates.estimatedTime) {
      payload.estimatedTime = updates.estimatedTime;
    }
    if (updates.category) {
      payload.category = updates.category;
    }
    await updateDoc(doc(db, 'guides', guideId), payload);
    const { updatedAt: _u, ...summaryPatch } = payload;
    if (Object.keys(summaryPatch).length > 0) {
      void syncGuideSummaryFields(guideId, summaryPatch);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateReportStatus(
  reportId: string,
  status: ReportStatus,
  reviewerUid: string,
  reviewerName: string,
): Promise<void> {
  const path = `reports/${reportId}`;
  try {
    await updateDoc(doc(db, 'reports', reportId), {
      status,
      reviewedBy: reviewerUid,
      reviewedByName: clampStr(reviewerName, 50) || 'Staff',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMediaCleanupQueueItem(itemId: string): Promise<void> {
  const path = `media_cleanup_queue/${itemId}`;
  try {
    await deleteDoc(doc(db, 'media_cleanup_queue', itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Admin: Needs Help Q&A Manager
// ---------------------------------------------------------------------------
export async function adminUpdateHelpQuestion(
  questionId: string,
  updates: {
    title?: string;
    details?: string;
    category?: ProblemCategory;
    dtcCode?: string;
    status?: 'open' | 'solved';
  },
): Promise<void> {
  const path = `help_questions/${questionId}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (typeof updates.title === 'string') {
      const cleanTitle = clampStr(updates.title, VALIDATION_LIMITS.questionTitleMax);
      if (cleanTitle.length < VALIDATION_LIMITS.questionTitleMin) {
        throw new Error('Question title must be at least 8 characters.');
      }
      payload.title = cleanTitle;
    }
    if (typeof updates.details === 'string') {
      payload.details = clampStr(updates.details, VALIDATION_LIMITS.questionDetailsMax);
    }
    if (updates.category) {
      payload.category = updates.category;
    }
    if (typeof updates.dtcCode === 'string') {
      payload.dtcCode = clampStr(updates.dtcCode.toUpperCase().replace(/[^A-Z0-9]/g, ''), 12);
    }
    if (updates.status === 'open') {
      payload.status = 'open';
      payload.acceptedAnswerId = '';
      payload.acceptedSolverId = '';
      payload.acceptedSolverName = '';
    } else if (updates.status === 'solved') {
      payload.status = 'solved';
    }
    await updateDoc(doc(db, 'help_questions', questionId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminDeleteHelpQuestion(
  questionId: string,
  answers: HelpAnswer[],
): Promise<void> {
  const path = `help_questions/${questionId}`;
  try {
    const linked = answers.filter((a) => a.questionId === questionId);
    const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
    for (const ans of linked) {
      ops.push((b) => b.delete(doc(db, 'help_answers', ans.id)));
    }
    ops.push((b) => b.delete(doc(db, 'help_questions', questionId)));
    for (let i = 0; i < ops.length; i += 400) {
      const batch = writeBatch(db);
      for (const apply of ops.slice(i, i + 400)) {
        apply(batch);
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminDeleteHelpAnswer(
  answer: HelpAnswer,
  question?: HelpQuestion,
): Promise<void> {
  const path = `help_answers/${answer.id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'help_answers', answer.id));
    if (question) {
      const qSnap = await getDoc(doc(db, 'help_questions', question.id));
      if (qSnap.exists()) {
        const data = qSnap.data() as Record<string, unknown>;
        const count = Number(data.answerCount || 0);
        const qUpdate: Record<string, unknown> = {
          answerCount: Math.max(0, count - 1),
          updatedAt: serverTimestamp(),
        };
        if (answer.isAccepted || String(data.acceptedAnswerId || '') === answer.id) {
          qUpdate.status = 'open';
          qUpdate.acceptedAnswerId = '';
          qUpdate.acceptedSolverId = '';
          qUpdate.acceptedSolverName = '';
        }
        batch.update(doc(db, 'help_questions', question.id), qUpdate);
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Admin: Duplicate Vehicle & Problem Merger
// ---------------------------------------------------------------------------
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

export async function adminMergeVehicles(
  sourceVehicle: Vehicle,
  targetVehicle: Vehicle,
): Promise<{
  movedProblems: number;
  movedGuides: number;
  movedGarageCars: number;
  movedQuestions: number;
  removedFollows: number;
}> {
  if (sourceVehicle.id === targetVehicle.id) {
    throw new Error('Choose two different vehicles to merge.');
  }
  const path = `vehicles/${sourceVehicle.id}`;
  const targetLabel = clampStr(
    `${targetVehicle.year} ${targetVehicle.make} ${targetVehicle.model}${targetVehicle.engine ? ` · ${targetVehicle.engine}` : ''}`,
    120,
  );
  try {
    const [
      srcProblemsSnap,
      srcGuidesSnap,
      srcGarageSnap,
      srcServiceSnap,
      srcQuestionsSnap,
      srcFollowsSnap,
      tgtProblemsSnap,
      tgtGuidesSnap,
    ] = await Promise.all([
      getDocs(query(collection(db, 'problems'), where('vehicleId', '==', sourceVehicle.id))),
      getDocs(query(collection(db, 'guides'), where('vehicleId', '==', sourceVehicle.id))),
      getDocs(query(collection(db, 'garage_cars'), where('vehicleId', '==', sourceVehicle.id))),
      getDocs(query(collection(db, 'service_logs'), where('vehicleId', '==', sourceVehicle.id))),
      getDocs(query(collection(db, 'help_questions'), where('vehicleId', '==', sourceVehicle.id))),
      getDocs(query(collection(db, 'vehicle_follows'), where('vehicleId', '==', sourceVehicle.id))),
      getDocs(query(collection(db, 'problems'), where('vehicleId', '==', targetVehicle.id))),
      getDocs(query(collection(db, 'guides'), where('vehicleId', '==', targetVehicle.id))),
    ]);

    const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

    for (const d of srcProblemsSnap.docs) {
      ops.push((b) =>
        b.update(d.ref, { vehicleId: targetVehicle.id, updatedAt: serverTimestamp() }),
      );
    }
    for (const d of srcGuidesSnap.docs) {
      ops.push((b) =>
        b.update(d.ref, {
          vehicleId: targetVehicle.id,
          vehicleLabel: targetLabel,
          updatedAt: serverTimestamp(),
        }),
      );
    }
    for (const d of srcGarageSnap.docs) {
      ops.push((b) =>
        b.update(d.ref, {
          vehicleId: targetVehicle.id,
          year: targetVehicle.year,
          make: targetVehicle.make,
          model: targetVehicle.model,
          engine: targetVehicle.engine,
          updatedAt: serverTimestamp(),
        }),
      );
    }
    for (const d of srcServiceSnap.docs) {
      ops.push((b) =>
        b.update(d.ref, { vehicleId: targetVehicle.id, updatedAt: serverTimestamp() }),
      );
    }
    for (const d of srcQuestionsSnap.docs) {
      ops.push((b) =>
        b.update(d.ref, {
          vehicleId: targetVehicle.id,
          vehicleLabel: targetLabel,
          updatedAt: serverTimestamp(),
        }),
      );
    }
    for (const d of srcFollowsSnap.docs) {
      ops.push((b) => b.delete(d.ref));
    }

    const totalProblems = tgtProblemsSnap.size + srcProblemsSnap.size;
    const totalGuides = tgtGuidesSnap.size + srcGuidesSnap.size;
    ops.push((b) =>
      b.update(doc(db, 'vehicles', targetVehicle.id), {
        problemCount: totalProblems,
        guideCount: totalGuides,
        updatedAt: serverTimestamp(),
      }),
    );
    ops.push((b) => b.delete(doc(db, 'vehicles', sourceVehicle.id)));

    await commitBatchedOps(ops);

    return {
      movedProblems: srcProblemsSnap.size,
      movedGuides: srcGuidesSnap.size,
      movedGarageCars: srcGarageSnap.size,
      movedQuestions: srcQuestionsSnap.size,
      removedFollows: srcFollowsSnap.size,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminMergeProblems(
  sourceProblem: Problem,
  targetProblem: Problem,
): Promise<{ movedGuides: number }> {
  if (sourceProblem.id === targetProblem.id) {
    throw new Error('Choose two different problems to merge.');
  }
  const path = `problems/${sourceProblem.id}`;
  try {
    const [srcGuidesSnap, tgtGuidesSnap, srcVehSnap, tgtVehSnap] = await Promise.all([
      getDocs(query(collection(db, 'guides'), where('problemId', '==', sourceProblem.id))),
      getDocs(query(collection(db, 'guides'), where('problemId', '==', targetProblem.id))),
      getDoc(doc(db, 'vehicles', sourceProblem.vehicleId)),
      getDoc(doc(db, 'vehicles', targetProblem.vehicleId)),
    ]);

    let targetVehicleLabel = '';
    if (tgtVehSnap.exists()) {
      const tv = tgtVehSnap.data() as Record<string, unknown>;
      targetVehicleLabel = clampStr(
        `${Number(tv.year || '')} ${String(tv.make || '')} ${String(tv.model || '')}${tv.engine ? ` · ${String(tv.engine)}` : ''}`.trim(),
        120,
      );
    }

    const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
    for (const d of srcGuidesSnap.docs) {
      const guideUpdate: Record<string, unknown> = {
        problemId: targetProblem.id,
        problemTitle: clampStr(targetProblem.title, VALIDATION_LIMITS.problemTitleMax),
        vehicleId: targetProblem.vehicleId,
        updatedAt: serverTimestamp(),
      };
      if (targetVehicleLabel.length >= 3) {
        guideUpdate.vehicleLabel = targetVehicleLabel;
      }
      ops.push((b) => b.update(d.ref, guideUpdate));
    }

    ops.push((b) =>
      b.update(doc(db, 'problems', targetProblem.id), {
        fixCount: tgtGuidesSnap.size + srcGuidesSnap.size,
        updatedAt: serverTimestamp(),
      }),
    );

    if (srcVehSnap.exists()) {
      const sv = srcVehSnap.data() as Record<string, unknown>;
      const updates: Record<string, unknown> = {
        problemCount: Math.max(0, Number(sv.problemCount || 0) - 1),
        updatedAt: serverTimestamp(),
      };
      if (sourceProblem.vehicleId !== targetProblem.vehicleId) {
        updates.guideCount = Math.max(0, Number(sv.guideCount || 0) - srcGuidesSnap.size);
      }
      ops.push((b) => b.update(doc(db, 'vehicles', sourceProblem.vehicleId), updates));
    }

    if (sourceProblem.vehicleId !== targetProblem.vehicleId && tgtVehSnap.exists()) {
      const tv = tgtVehSnap.data() as Record<string, unknown>;
      ops.push((b) =>
        b.update(doc(db, 'vehicles', targetProblem.vehicleId), {
          guideCount: Number(tv.guideCount || 0) + srcGuidesSnap.size,
          updatedAt: serverTimestamp(),
        }),
      );
    }

    ops.push((b) => b.delete(doc(db, 'problems', sourceProblem.id)));
    await commitBatchedOps(ops);

    return { movedGuides: srcGuidesSnap.size };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------------------------------------------------------------------------
// Admin: Bulk Moderation & Wallet Savings Inspector
// ---------------------------------------------------------------------------
export async function adminBulkDeleteComments(comments: GuideComment[]): Promise<number> {
  if (comments.length === 0) return 0;
  try {
    const decrementByGuide = new Map<string, number>();
    const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
    for (const c of comments) {
      ops.push((b) => b.delete(doc(db, 'guide_comments', c.id)));
      decrementByGuide.set(c.guideId, (decrementByGuide.get(c.guideId) || 0) + 1);
    }
    const guideEntries = Array.from(decrementByGuide.entries());
    const guideSnaps = await Promise.all(
      guideEntries.map(([guideId]) => getDoc(doc(db, 'guides', guideId))),
    );
    guideEntries.forEach(([guideId, dec], idx) => {
      const snap = guideSnaps[idx];
      if (snap.exists()) {
        const current = Number((snap.data() as Record<string, unknown>).commentCount || 0);
        ops.push((b) =>
          b.update(doc(db, 'guides', guideId), {
            commentCount: Math.max(0, current - dec),
            updatedAt: serverTimestamp(),
          }),
        );
      }
    });
    await commitBatchedOps(ops);
    return comments.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'guide_comments_bulk');
  }
}

export async function adminBulkDeleteGuides(
  guides: RepairGuide[],
  actor: { uid: string; name: string },
): Promise<{ deletedCount: number; queuedForCleanup: number }> {
  let deletedCount = 0;
  let queuedForCleanup = 0;
  for (const g of guides) {
    const res = await deleteRepairGuide(g, {
      deletedByUid: actor.uid,
      deletedByName: actor.name,
      queueOnFailure: true,
    });
    deletedCount += 1;
    queuedForCleanup += res.queuedForCleanup;
  }
  return { deletedCount, queuedForCleanup };
}

export async function adminDeleteWalletSaving(savingId: string): Promise<void> {
  const path = `wallet_savings/${savingId}`;
  try {
    await deleteDoc(doc(db, 'wallet_savings', savingId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminBulkDeleteWalletSavings(savingIds: string[]): Promise<number> {
  if (savingIds.length === 0) return 0;
  try {
    const ops = savingIds.map((id) => (b: ReturnType<typeof writeBatch>) => {
      b.delete(doc(db, 'wallet_savings', id));
    });
    await commitBatchedOps(ops);
    return savingIds.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'wallet_savings_bulk');
  }
}
