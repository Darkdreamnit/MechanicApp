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
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  clampStr,
  mapComment,
  mapReport,
  mapUserPrivate,
  mapUserPublic,
  toIsoString,
} from './firestoreService';
import {
  type AdminRole,
  type ContentReport,
  type EstimatedTime,
  type GuideComment,
  type GuideDifficulty,
  type GuidePhoto,
  type MediaCleanupItem,
  type MediaCleanupType,
  type ModeratorRole,
  type Problem,
  type ProblemCategory,
  type ProblemSeverity,
  type RepairGuide,
  type ReportStatus,
  type UserPrivateInfo,
  type UserPublicProfile,
  VALIDATION_LIMITS,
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
    return cleanPhotos;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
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
      vCount,
      pCount,
      gCount,
      cCount,
    ] = await Promise.all([
      getDocs(query(collection(db, 'users'), limit(200))),
      getDocs(query(collection(db, 'users_private'), limit(200))),
      getDocs(query(collection(db, 'admins'), limit(50))),
      getDocs(query(collection(db, 'moderators'), limit(100))),
      getDocs(query(collection(db, 'guide_comments'), limit(150))),
      getDocs(query(collection(db, 'reports'), limit(150))),
      getDocs(query(collection(db, 'media_cleanup_queue'), limit(200))),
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
): Promise<void> {
  const path = `moderators/${targetUid}`;
  try {
    if (grant) {
      await setDoc(doc(db, 'moderators', targetUid), {
        uid: targetUid,
        username: clampStr(targetUsername, VALIDATION_LIMITS.usernameMax) || 'Moderator',
        grantedBy: grantedByUid,
        createdAt: serverTimestamp(),
      });
    } else {
      await deleteDoc(doc(db, 'moderators', targetUid));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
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
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminSaveSiteSettings(
  settings: { announcement: string; allowCommunityVehicles: boolean; maintenanceNotice: boolean },
  adminUid: string,
): Promise<void> {
  const path = 'settings/site';
  try {
    await setDoc(doc(db, 'settings', 'site'), {
      announcement: clampStr(settings.announcement, VALIDATION_LIMITS.announcementMax),
      allowCommunityVehicles: settings.allowCommunityVehicles,
      maintenanceNotice: settings.maintenanceNotice,
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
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
