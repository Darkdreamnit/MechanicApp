import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  SAMPLE_MECHANIC_PROFILE,
  STARTER_GUIDES,
  STARTER_PROBLEMS,
  STARTER_VEHICLES,
} from '../data/seedCatalog';
import { BOOTSTRAP_ADMIN_EMAIL, db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  type AdminRole,
  type EstimatedTime,
  type GarageCar,
  type GuideComment,
  type GuideDifficulty,
  type GuidePhoto,
  type GuideStep,
  type GuideVote,
  type ModeratorRole,
  type Problem,
  type ProblemCategory,
  type ProblemSeverity,
  type RepairGuide,
  type SiteSettings,
  type UserPrivateInfo,
  type UserPublicProfile,
  VALIDATION_LIMITS,
  type Vehicle,
} from '../types/repair';

function toIsoString(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

function clampStr(str: string, max: number): string {
  return str.trim().slice(0, max);
}

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, VALIDATION_LIMITS.idMax);
}

function mapVehicle(id: string, data: Record<string, unknown>): Vehicle {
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

function mapProblem(id: string, data: Record<string, unknown>): Problem {
  return {
    id,
    vehicleId: String(data.vehicleId || ''),
    category: (data.category as ProblemCategory) || 'Engine',
    title: String(data.title || ''),
    symptoms: String(data.symptoms || ''),
    dtcCodes: Array.isArray(data.dtcCodes) ? data.dtcCodes.map(String) : [],
    severity: (data.severity as ProblemSeverity) || 'Medium',
    fixCount: Number(data.fixCount || 0),
    createdBy: String(data.createdBy || ''),
    createdByName: String(data.createdByName || 'Community'),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function mapGuide(id: string, data: Record<string, unknown>): RepairGuide {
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
    steps: Array.isArray(data.steps)
      ? data.steps.map((s: Record<string, unknown>, idx) => ({
          stepNumber: Number(s.stepNumber || idx + 1),
          title: String(s.title || `Step ${idx + 1}`),
          instruction: String(s.instruction || ''),
        }))
      : [],
    photos: Array.isArray(data.photos)
      ? data.photos.map((p: Record<string, unknown>) => ({
          url: String(p.url || ''),
          caption: String(p.caption || ''),
        }))
      : [],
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

function mapUserPublic(id: string, data: Record<string, unknown>): UserPublicProfile {
  return {
    uid: String(data.uid || id),
    username: String(data.username || 'Mechanic'),
    photoUrl: String(data.photoUrl || ''),
    bio: String(data.bio || ''),
    reputationScore: Number(data.reputationScore || 0),
    guidesCount: Number(data.guidesCount || 0),
    isVerifiedMechanic: Boolean(data.isVerifiedMechanic),
    isSuspended: Boolean(data.isSuspended),
    joinedAt: toIsoString(data.joinedAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function mapUserPrivate(id: string, data: Record<string, unknown>): UserPrivateInfo {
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
    nickname: String(data.nickname || ''),
    mileage: Number(data.mileage || 0),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function mapComment(id: string, data: Record<string, unknown>): GuideComment {
  return {
    id,
    guideId: String(data.guideId || ''),
    authorId: String(data.authorId || ''),
    authorName: String(data.authorName || 'Member'),
    authorVerified: Boolean(data.authorVerified),
    body: String(data.body || ''),
    isQuestion: Boolean(data.isQuestion),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

// ---------------------------------------------------------------------------
// Auth, Profile & Admin Role Helpers
// ---------------------------------------------------------------------------
export async function checkIsAdmin(user: User | null): Promise<boolean> {
  if (!user) return false;
  if (user.email === BOOTSTRAP_ADMIN_EMAIL && user.emailVerified) {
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

export async function ensureUserProfile(
  user: User,
  preferredUsername?: string,
): Promise<{ publicProfile: UserPublicProfile; privateInfo: UserPrivateInfo }> {
  const pubRef = doc(db, 'users', user.uid);
  const privRef = doc(db, 'users_private', user.uid);
  const pubPath = `users/${user.uid}`;
  const privPath = `users_private/${user.uid}`;

  let publicProfile: UserPublicProfile;
  try {
    const pubSnap = await getDoc(pubRef);
    if (!pubSnap.exists()) {
      const rawName =
        preferredUsername ||
        user.displayName ||
        (user.email ? user.email.split('@')[0] : 'GarageMember');
      const username = clampStr(rawName, VALIDATION_LIMITS.usernameMax) || 'GarageMember';
      const safeUsername =
        username.length < VALIDATION_LIMITS.usernameMin ? `${username}_bay` : username;
      const photoUrl = clampStr(user.photoURL || '', VALIDATION_LIMITS.photoUrlMax);
      const isBootstrapAdmin = user.email === BOOTSTRAP_ADMIN_EMAIL && user.emailVerified;

      await setDoc(pubRef, {
        uid: user.uid,
        username: safeUsername,
        photoUrl,
        bio: isBootstrapAdmin
          ? 'Platform Administrator & Lead Shop Steward'
          : 'DIYer & community garage contributor',
        reputationScore: 0,
        guidesCount: 0,
        isVerifiedMechanic: isBootstrapAdmin,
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

  return { publicProfile, privateInfo };
}

export async function getUserPublicProfile(uid: string): Promise<UserPublicProfile | null> {
  if (uid === SAMPLE_MECHANIC_PROFILE.uid) {
    try {
      const snap = await getDoc(doc(db, 'users', uid));
      if (snap.exists()) return mapUserPublic(uid, snap.data() as Record<string, unknown>);
      return SAMPLE_MECHANIC_PROFILE;
    } catch {
      return SAMPLE_MECHANIC_PROFILE;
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

export async function updateOwnUserProfile(
  uid: string,
  updates: { username: string; photoUrl: string; bio: string },
): Promise<UserPublicProfile> {
  const path = `users/${uid}`;
  const cleanUsername = clampStr(updates.username, VALIDATION_LIMITS.usernameMax);
  if (cleanUsername.length < VALIDATION_LIMITS.usernameMin) {
    throw new Error('Username must be at least 2 characters.');
  }
  try {
    await updateDoc(doc(db, 'users', uid), {
      username: cleanUsername,
      photoUrl: clampStr(updates.photoUrl, VALIDATION_LIMITS.photoUrlMax),
      bio: clampStr(updates.bio, VALIDATION_LIMITS.bioMax),
      updatedAt: serverTimestamp(),
    });
    const snap = await getDoc(doc(db, 'users', uid));
    return mapUserPublic(uid, (snap.data() || {}) as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Seed Starter Catalog (idempotent, guarded by meta/seed sentinel)
// ---------------------------------------------------------------------------
export async function seedStarterCatalogIfNeeded(adminUid: string, force = false): Promise<boolean> {
  const metaPath = 'meta/seed';
  try {
    const metaSnap = await getDoc(doc(db, 'meta', 'seed'));
    if (metaSnap.exists() && !force) {
      return false;
    }

    // Batch 1: Sample mechanic profile + starter vehicles (must exist before problems)
    const batchVehicles = writeBatch(db);
    batchVehicles.set(doc(db, 'users', SAMPLE_MECHANIC_PROFILE.uid), {
      uid: SAMPLE_MECHANIC_PROFILE.uid,
      username: SAMPLE_MECHANIC_PROFILE.username,
      photoUrl: SAMPLE_MECHANIC_PROFILE.photoUrl,
      bio: SAMPLE_MECHANIC_PROFILE.bio,
      reputationScore: SAMPLE_MECHANIC_PROFILE.reputationScore,
      guidesCount: SAMPLE_MECHANIC_PROFILE.guidesCount,
      isVerifiedMechanic: true,
      isSuspended: false,
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    for (const v of STARTER_VEHICLES) {
      batchVehicles.set(doc(db, 'vehicles', v.id), {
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
    }
    await batchVehicles.commit();

    // Batch 2: Starter problems (vehicles now exist for exists() rule)
    const batchProblems = writeBatch(db);
    for (const p of STARTER_PROBLEMS) {
      batchProblems.set(doc(db, 'problems', p.id), {
        id: p.id,
        vehicleId: p.vehicleId,
        category: p.category,
        title: p.title,
        symptoms: p.symptoms,
        dtcCodes: p.dtcCodes,
        severity: p.severity,
        fixCount: p.fixCount,
        createdBy: adminUid,
        createdByName: p.createdByName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batchProblems.commit();

    // Batch 3: Starter repair guides + seed sentinel (vehicles & problems now exist)
    const batchGuides = writeBatch(db);
    for (const g of STARTER_GUIDES) {
      batchGuides.set(doc(db, 'guides', g.id), {
        id: g.id,
        vehicleId: g.vehicleId,
        problemId: g.problemId,
        vehicleLabel: g.vehicleLabel,
        problemTitle: g.problemTitle,
        category: g.category,
        authorId: g.authorId,
        authorName: g.authorName,
        authorPhotoUrl: g.authorPhotoUrl,
        authorReputation: g.authorReputation,
        authorVerified: g.authorVerified,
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
    }

    batchGuides.set(doc(db, 'meta', 'seed'), {
      seeded: true,
      seededBy: adminUid,
      seededAt: serverTimestamp(),
    });

    await batchGuides.commit();
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, metaPath);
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
export async function fetchSiteSettings(): Promise<SiteSettings | null> {
  const path = 'settings/site';
  try {
    const snap = await getDoc(doc(db, 'settings', 'site'));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    return {
      announcement: String(data.announcement || ''),
      allowCommunityVehicles: data.allowCommunityVehicles !== false,
      maintenanceNotice: Boolean(data.maintenanceNotice),
      updatedBy: String(data.updatedBy || ''),
      updatedAt: toIsoString(data.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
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

  try {
    const vSnap = await getDocs(query(collection(db, 'vehicles'), orderBy('year', 'desc'), limit(150)));
    dbVehicles = vSnap.docs.map((d) => mapVehicle(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'vehicles');
  }

  try {
    const pSnap = await getDocs(query(collection(db, 'problems'), orderBy('fixCount', 'desc'), limit(300)));
    dbProblems = pSnap.docs.map((d) => mapProblem(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'problems');
  }

  try {
    const gSnap = await getDocs(query(collection(db, 'guides'), orderBy('averageRating', 'desc'), limit(200)));
    dbGuides = gSnap.docs.map((d) => mapGuide(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'guides');
  }

  // Merge starter preview items when database hasn't been fully seeded yet so out-of-the-box works seamlessly
  let metaSeeded = false;
  try {
    const metaSnap = await getDoc(doc(db, 'meta', 'seed'));
    metaSeeded = metaSnap.exists();
  } catch {
    metaSeeded = false;
  }

  if (!metaSeeded) {
    const vMap = new Map<string, Vehicle>();
    for (const sv of STARTER_VEHICLES) vMap.set(sv.id, sv);
    for (const dv of dbVehicles) vMap.set(dv.id, dv);

    const pMap = new Map<string, Problem>();
    for (const sp of STARTER_PROBLEMS) pMap.set(sp.id, sp);
    for (const dp of dbProblems) pMap.set(dp.id, dp);

    const gMap = new Map<string, RepairGuide>();
    for (const sg of STARTER_GUIDES) gMap.set(sg.id, sg);
    for (const dg of dbGuides) gMap.set(dg.id, dg);

    return {
      vehicles: Array.from(vMap.values()),
      problems: Array.from(pMap.values()),
      guides: Array.from(gMap.values()),
      isUsingStarterPreview: true,
    };
  }

  return {
    vehicles: dbVehicles,
    problems: dbProblems,
    guides: dbGuides,
    isUsingStarterPreview: false,
  };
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
  const id = makeSafeId('veh');
  const path = `vehicles/${id}`;
  const payload = {
    id,
    year: Math.min(2030, Math.max(1950, Math.round(input.year))),
    make: clampStr(input.make, VALIDATION_LIMITS.makeMax),
    model: clampStr(input.model, VALIDATION_LIMITS.modelMax),
    engine: clampStr(input.engine, VALIDATION_LIMITS.engineMax),
    trim: clampStr(input.trim, VALIDATION_LIMITS.trimMax),
    bodyStyle: clampStr(input.bodyStyle || 'Sedan', 40),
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
    dtcCodes: string[];
    severity: ProblemSeverity;
  },
  user: UserPublicProfile,
): Promise<Problem> {
  await ensureVehicleInFirestore(vehicle, user.uid);
  const id = makeSafeId('prob');
  const path = `problems/${id}`;
  const cleanTitle = clampStr(input.title, VALIDATION_LIMITS.problemTitleMax);
  if (cleanTitle.length < VALIDATION_LIMITS.problemTitleMin) {
    throw new Error('Problem title must be at least 4 characters.');
  }

  const cleanCodes = input.dtcCodes
    .map((c) => c.trim().toUpperCase().slice(0, 12))
    .filter(Boolean)
    .slice(0, VALIDATION_LIMITS.dtcCodesMax);

  const batch = writeBatch(db);
  batch.set(doc(db, 'problems', id), {
    id,
    vehicleId: vehicle.id,
    category: input.category,
    title: cleanTitle,
    symptoms: clampStr(input.symptoms, VALIDATION_LIMITS.symptomsMax),
    dtcCodes: cleanCodes,
    severity: input.severity,
    fixCount: 0,
    createdBy: user.uid,
    createdByName: clampStr(user.username, 50),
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
      dtcCodes: cleanCodes,
      severity: input.severity,
      fixCount: 0,
      createdBy: user.uid,
      createdByName: clampStr(user.username, 50),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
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
    }));

  if (cleanSteps.length === 0) {
    throw new Error('Please provide at least one repair instruction step.');
  }

  const cleanPhotos = input.photos
    .filter((p) => p.url.trim().length > 0 && !p.url.startsWith('data:'))
    .slice(0, VALIDATION_LIMITS.photosMax)
    .map((p) => ({
      url: clampStr(p.url, VALIDATION_LIMITS.photoUrlMax),
      caption: clampStr(p.caption, 200),
    }));

  const vehicleLabel = clampStr(
    `${vehicle.year} ${vehicle.make} ${vehicle.model}${vehicle.engine ? ` · ${vehicle.engine}` : ''}`,
    120,
  );

  const batch = writeBatch(db);
  batch.set(doc(db, 'guides', id), {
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
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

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
  },
): Promise<void> {
  const path = `guides/${guideId}`;
  try {
    await updateDoc(doc(db, 'guides', guideId), {
      title: clampStr(input.title, VALIDATION_LIMITS.guideTitleMax),
      summary: clampStr(input.summary, VALIDATION_LIMITS.summaryMax),
      difficulty: input.difficulty,
      estimatedTime: input.estimatedTime,
      tools: input.tools.slice(0, VALIDATION_LIMITS.toolsMax),
      parts: input.parts.slice(0, VALIDATION_LIMITS.partsMax),
      steps: input.steps.slice(0, VALIDATION_LIMITS.stepsMax).map((s, idx) => ({
        stepNumber: idx + 1,
        title: clampStr(s.title, 120),
        instruction: clampStr(s.instruction, 1500),
      })),
      photos: input.photos
        .filter((p) => !p.url.startsWith('data:'))
        .slice(0, VALIDATION_LIMITS.photosMax)
        .map((p) => ({
          url: clampStr(p.url, VALIDATION_LIMITS.photoUrlMax),
          caption: clampStr(p.caption, 200),
        })),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteRepairGuide(guide: RepairGuide): Promise<void> {
  const path = `guides/${guide.id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'guides', guide.id));

    const [pSnap, vSnap, uSnap] = await Promise.all([
      getDoc(doc(db, 'problems', guide.problemId)),
      getDoc(doc(db, 'vehicles', guide.vehicleId)),
      getDoc(doc(db, 'users', guide.authorId)),
    ]);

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
): Promise<{ guide: RepairGuide; vote: GuideVote }> {
  if (guide.authorId === voterId) {
    throw new Error('You cannot rate or upvote your own repair guide.');
  }
  const voteId = `${guide.id}_${voterId}`;
  const votePath = `guide_votes/${voteId}`;

  try {
    const [guideSnap, voteSnap, authorSnap] = await Promise.all([
      getDoc(doc(db, 'guides', guide.id)),
      getDoc(doc(db, 'guide_votes', voteId)),
      getDoc(doc(db, 'users', guide.authorId)),
    ]);

    if (!guideSnap.exists()) {
      throw new Error('This starter sample guide has not been synced to the live database yet. Sign in as admin to sync or post a new guide.');
    }

    const gData = guideSnap.data() as Record<string, unknown>;
    const prevVote = voteSnap.exists() ? (voteSnap.data() as Record<string, unknown>) : null;
    const prevStars = prevVote ? Number(prevVote.stars || 0) : 0;
    const prevHelpful = prevVote ? Boolean(prevVote.helpful) : false;

    const cleanStars = Math.min(5, Math.max(0, Math.round(stars)));
    let nextRatingSum = Number(gData.ratingSum || 0) - prevStars + cleanStars;
    let nextRatingCount = Number(gData.ratingCount || 0);
    if (prevStars === 0 && cleanStars > 0) nextRatingCount += 1;
    if (prevStars > 0 && cleanStars === 0) nextRatingCount = Math.max(0, nextRatingCount - 1);
    nextRatingSum = Math.max(0, nextRatingSum);

    const nextAverage =
      nextRatingCount > 0 ? Math.round((nextRatingSum / nextRatingCount) * 10) / 10 : 0;

    let nextHelpfulCount = Number(gData.helpfulCount || 0);
    if (!prevHelpful && helpful) nextHelpfulCount += 1;
    if (prevHelpful && !helpful) nextHelpfulCount = Math.max(0, nextHelpfulCount - 1);

    const batch = writeBatch(db);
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

    if (authorSnap.exists()) {
      const currentRep = Number((authorSnap.data() as Record<string, unknown>).reputationScore || 0);
      const prevRepContribution = (prevHelpful ? 10 : 0) + (prevStars >= 4 ? 5 : 0);
      const newRepContribution = (helpful ? 10 : 0) + (cleanStars >= 4 ? 5 : 0);
      const repDelta = Math.max(-15, Math.min(15, newRepContribution - prevRepContribution));
      if (repDelta !== 0) {
        batch.update(doc(db, 'users', guide.authorId), {
          reputationScore: Math.max(0, currentRep + repDelta),
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();

    const nowIso = new Date().toISOString();
    return {
      guide: {
        ...guide,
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
    if (error instanceof Error && error.message.includes('starter sample guide')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, votePath);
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
): Promise<GuideComment> {
  const cleanBody = clampStr(body, VALIDATION_LIMITS.commentMax);
  if (cleanBody.length < VALIDATION_LIMITS.commentMin) {
    throw new Error('Comment must be at least 2 characters.');
  }

  const id = makeSafeId('cmt');
  const path = `guide_comments/${id}`;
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
      authorName: clampStr(author.username, 50),
      authorVerified: author.isVerifiedMechanic,
      body: cleanBody,
      isQuestion,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const currentCount = Number((guideSnap.data() as Record<string, unknown>).commentCount || 0);
    batch.update(doc(db, 'guides', guide.id), {
      commentCount: currentCount + 1,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    return {
      id,
      guideId: guide.id,
      authorId: author.uid,
      authorName: clampStr(author.username, 50),
      authorVerified: author.isVerifiedMechanic,
      body: cleanBody,
      isQuestion,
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
      batch.update(doc(db, 'guides', comment.guideId), {
        commentCount: Math.max(0, currentCount - 1),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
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
  const id = makeSafeId('gcar');
  const path = `garage_cars/${id}`;
  const payload = {
    id,
    ownerId,
    vehicleId: clampStr(input.vehicleId || 'custom', VALIDATION_LIMITS.idMax),
    year: Math.min(2030, Math.max(1950, Math.round(input.year))),
    make: clampStr(input.make, VALIDATION_LIMITS.makeMax),
    model: clampStr(input.model, VALIDATION_LIMITS.modelMax),
    engine: clampStr(input.engine, VALIDATION_LIMITS.engineMax),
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

export async function removeCarFromMyGarage(garageCarId: string): Promise<void> {
  const path = `garage_cars/${garageCarId}`;
  try {
    await deleteDoc(doc(db, 'garage_cars', garageCarId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Admin Console Management Operations (strictly Admin-only)
// ---------------------------------------------------------------------------
export async function adminFetchDashboardData(): Promise<{
  users: UserPublicProfile[];
  privateUsers: Record<string, UserPrivateInfo>;
  admins: Record<string, AdminRole>;
  moderators: Record<string, ModeratorRole>;
  comments: GuideComment[];
  counts: {
    vehicles: number;
    problems: number;
    guides: number;
    comments: number;
  };
}> {
  try {
    const [uSnap, privSnap, admSnap, modSnap, cSnap, vCount, pCount, gCount, cCount] =
      await Promise.all([
        getDocs(query(collection(db, 'users'), limit(200))),
        getDocs(query(collection(db, 'users_private'), limit(200))),
        getDocs(query(collection(db, 'admins'), limit(50))),
        getDocs(query(collection(db, 'moderators'), limit(100))),
        getDocs(query(collection(db, 'guide_comments'), limit(150))),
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

// ---------------------------------------------------------------------------
// Moderator Tools Operations (strictly subordinate to Admin; zero PII/role access)
// ---------------------------------------------------------------------------
export async function moderatorFetchToolsData(): Promise<{
  users: UserPublicProfile[];
  comments: GuideComment[];
  counts: {
    vehicles: number;
    problems: number;
    guides: number;
    comments: number;
  };
}> {
  try {
    const [uSnap, cSnap, vCount, pCount, gCount, cCount] = await Promise.all([
      getDocs(query(collection(db, 'users'), limit(200))),
      getDocs(query(collection(db, 'guide_comments'), limit(150))),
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
