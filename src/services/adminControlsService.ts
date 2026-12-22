import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { clampStr, makeSafeId, toIsoString } from './firestoreService';
import type {
  AppealType,
  BadgeAccent,
  ContentQualityTagRecord,
  ContentReport,
  CustomBadgeAward,
  EscalationActionType,
  EscalationRule,
  EscalationTriggerType,
  LeaderboardSnapshot,
  LeaderboardWinnerSnapshotEntry,
  MemberAppeal,
  Problem,
  RepairGuide,
  StaffNote,
  StaffNoteTargetType,
  Vehicle,
} from '../types/repair';
import { VALIDATION_LIMITS } from '../types/repair';

// ---------------------------------------------------------------------------
// 1. Member Appeals & Help Inbox
// ---------------------------------------------------------------------------
function mapAppeal(id: string, data: Record<string, unknown>): MemberAppeal {
  const rawType = String(data.appealType || 'general');
  const appealType: AppealType =
    rawType === 'suspension' || rawType === 'mute' || rawType === 'rejected_post'
      ? rawType
      : 'general';
  const rawStatus = String(data.status || 'open');
  const status: 'open' | 'approved' | 'dismissed' =
    rawStatus === 'approved' || rawStatus === 'dismissed' ? rawStatus : 'open';
  return {
    id: String(data.id || id),
    userId: String(data.userId || ''),
    username: String(data.username || 'Member'),
    appealType,
    referenceId: String(data.referenceId || ''),
    message: String(data.message || ''),
    status,
    adminReply: String(data.adminReply || ''),
    reviewedBy: String(data.reviewedBy || ''),
    reviewedByName: String(data.reviewedByName || ''),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

export async function submitMemberAppeal(input: {
  userId: string;
  username: string;
  appealType: AppealType;
  referenceId?: string;
  message: string;
}): Promise<MemberAppeal> {
  const cleanMsg = clampStr(input.message, 800);
  if (cleanMsg.length < 10) {
    throw new Error('Please write at least 10 characters explaining your appeal.');
  }
  const id = makeSafeId('apl');
  const payload = {
    id,
    userId: input.userId,
    username: clampStr(input.username || 'Member', 50),
    appealType: input.appealType,
    referenceId: clampStr(input.referenceId || '', VALIDATION_LIMITS.idMax),
    message: cleanMsg,
    status: 'open' as const,
    adminReply: '',
    reviewedBy: '',
    reviewedByName: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'member_appeals', id), payload);
    const nowIso = new Date().toISOString();
    return { ...payload, createdAt: nowIso, updatedAt: nowIso };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `member_appeals/${id}`);
  }
}

export async function fetchMyAppeals(uid: string): Promise<MemberAppeal[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'member_appeals'), where('userId', '==', uid), limit(25)),
    );
    return snap.docs
      .map((d) => mapAppeal(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch {
    return [];
  }
}

export async function fetchAllAppeals(): Promise<MemberAppeal[]> {
  try {
    const snap = await getDocs(query(collection(db, 'member_appeals'), limit(200)));
    return snap.docs
      .map((d) => mapAppeal(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'member_appeals');
  }
}

export async function reviewMemberAppeal(input: {
  appealId: string;
  status: 'approved' | 'dismissed';
  adminReply: string;
  reviewerUid: string;
  reviewerName: string;
}): Promise<void> {
  try {
    await updateDoc(doc(db, 'member_appeals', input.appealId), {
      status: input.status,
      adminReply: clampStr(input.adminReply || '', 600),
      reviewedBy: input.reviewerUid,
      reviewedByName: clampStr(input.reviewerName || 'Staff', 50),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `member_appeals/${input.appealId}`);
  }
}

export async function deleteMemberAppeal(appealId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'member_appeals', appealId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `member_appeals/${appealId}`);
  }
}

// ---------------------------------------------------------------------------
// 2. Automated Escalation Rules ("If This, Then That")
// ---------------------------------------------------------------------------
function mapRule(id: string, data: Record<string, unknown>): EscalationRule {
  const rawTrigger = String(data.triggerType || 'guide_reports_threshold');
  const triggerType: EscalationTriggerType =
    rawTrigger === 'user_warnings_30d' || rawTrigger === 'unsafe_report_flag'
      ? rawTrigger
      : 'guide_reports_threshold';
  const rawAction = String(data.actionType || 'flag_for_review');
  const actionType: EscalationActionType =
    rawAction === 'auto_mute_user' || rawAction === 'escalate_admins'
      ? rawAction
      : 'flag_for_review';
  return {
    id: String(data.id || id),
    name: String(data.name || 'Rule'),
    enabled: Boolean(data.enabled),
    triggerType,
    threshold: Math.max(1, Math.min(50, Number(data.threshold || 1))),
    actionType,
    notifyAdmins: Boolean(data.notifyAdmins),
    createdBy: String(data.createdBy || ''),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

export async function fetchEscalationRules(): Promise<EscalationRule[]> {
  try {
    const snap = await getDocs(query(collection(db, 'escalation_rules'), limit(100)));
    return snap.docs
      .map((d) => mapRule(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'escalation_rules');
  }
}

export async function saveEscalationRule(input: {
  id?: string;
  name: string;
  enabled: boolean;
  triggerType: EscalationTriggerType;
  threshold: number;
  actionType: EscalationActionType;
  notifyAdmins: boolean;
  actorUid: string;
}): Promise<EscalationRule> {
  const cleanName = clampStr(input.name, 100);
  if (cleanName.length < 3) throw new Error('Rule name must be at least 3 characters.');
  const threshold = Math.max(1, Math.min(50, Math.round(input.threshold || 1)));
  const isUpdate = Boolean(input.id && VALIDATION_LIMITS.idPattern.test(input.id));
  const id = isUpdate && input.id ? input.id : makeSafeId('rule');

  try {
    if (isUpdate) {
      await updateDoc(doc(db, 'escalation_rules', id), {
        name: cleanName,
        enabled: input.enabled,
        triggerType: input.triggerType,
        threshold,
        actionType: input.actionType,
        notifyAdmins: input.notifyAdmins,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'escalation_rules', id), {
        id,
        name: cleanName,
        enabled: input.enabled,
        triggerType: input.triggerType,
        threshold,
        actionType: input.actionType,
        notifyAdmins: input.notifyAdmins,
        createdBy: input.actorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    const nowIso = new Date().toISOString();
    return {
      id,
      name: cleanName,
      enabled: input.enabled,
      triggerType: input.triggerType,
      threshold,
      actionType: input.actionType,
      notifyAdmins: input.notifyAdmins,
      createdBy: input.actorUid,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `escalation_rules/${id}`);
  }
}

export async function deleteEscalationRule(ruleId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'escalation_rules', ruleId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `escalation_rules/${ruleId}`);
  }
}

export interface EscalationMatch {
  rule: EscalationRule;
  targetType: 'guide' | 'user' | 'report';
  targetId: string;
  targetLabel: string;
  reason: string;
}

export function evaluateEscalationMatches(params: {
  rules: EscalationRule[];
  reports: ContentReport[];
  guides: RepairGuide[];
  warningsByUserId: Record<string, number>;
}): EscalationMatch[] {
  const { rules, reports, guides, warningsByUserId } = params;
  const openReports = reports.filter((r) => r.status === 'open');
  const guideById = new Map(guides.map((g) => [g.id, g]));
  const matches: EscalationMatch[] = [];

  for (const rule of rules) {
    if (!rule.enabled) continue;

    if (rule.triggerType === 'guide_reports_threshold') {
      const counts = new Map<string, number>();
      for (const r of openReports) {
        if (r.targetType === 'guide' && r.guideId) {
          counts.set(r.guideId, (counts.get(r.guideId) || 0) + 1);
        }
      }
      for (const [guideId, count] of counts.entries()) {
        if (count >= rule.threshold) {
          const g = guideById.get(guideId);
          matches.push({
            rule,
            targetType: 'guide',
            targetId: guideId,
            targetLabel: g?.title || guideId,
            reason: `${count} open report${count === 1 ? '' : 's'} (threshold: ${rule.threshold})`,
          });
        }
      }
    } else if (rule.triggerType === 'unsafe_report_flag') {
      for (const r of openReports) {
        if (r.reason === 'Unsafe repair procedure') {
          matches.push({
            rule,
            targetType: 'report',
            targetId: r.guideId || r.targetId,
            targetLabel: r.targetTitle || r.targetId,
            reason: `Flagged as "Unsafe repair procedure" by ${r.reporterName}`,
          });
        }
      }
    } else if (rule.triggerType === 'user_warnings_30d') {
      for (const [uid, count] of Object.entries(warningsByUserId)) {
        if (count >= rule.threshold) {
          matches.push({
            rule,
            targetType: 'user',
            targetId: uid,
            targetLabel: uid,
            reason: `${count} warning${count === 1 ? '' : 's'} in 30 days (threshold: ${rule.threshold})`,
          });
        }
      }
    }
  }

  return matches;
}

// ---------------------------------------------------------------------------
// 3. Manually Awarded Custom Badges & Archived Leaderboard Winners
// ---------------------------------------------------------------------------
function mapCustomBadge(id: string, data: Record<string, unknown>): CustomBadgeAward {
  const rawAccent = String(data.accent || 'orange');
  const accent: BadgeAccent =
    rawAccent === 'sky' ||
    rawAccent === 'emerald' ||
    rawAccent === 'purple' ||
    rawAccent === 'amber' ||
    rawAccent === 'rose'
      ? rawAccent
      : 'orange';
  return {
    id: String(data.id || id),
    userId: String(data.userId || ''),
    label: String(data.label || 'Badge'),
    accent,
    description: String(data.description || ''),
    awardedBy: String(data.awardedBy || ''),
    awardedByName: String(data.awardedByName || 'Admin'),
    createdAt: toIsoString(data.createdAt),
  };
}

export async function fetchAllCustomBadges(): Promise<CustomBadgeAward[]> {
  try {
    const snap = await getDocs(query(collection(db, 'custom_badges'), limit(500)));
    return snap.docs
      .map((d) => mapCustomBadge(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch {
    return [];
  }
}

export async function fetchUserCustomBadges(uid: string): Promise<CustomBadgeAward[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'custom_badges'), where('userId', '==', uid), limit(50)),
    );
    return snap.docs
      .map((d) => mapCustomBadge(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch {
    return [];
  }
}

export async function awardCustomBadge(input: {
  userId: string;
  label: string;
  accent: BadgeAccent;
  description: string;
  awardedBy: string;
  awardedByName: string;
}): Promise<CustomBadgeAward> {
  const cleanLabel = clampStr(input.label, 40);
  if (cleanLabel.length < 2) throw new Error('Badge label must be at least 2 characters.');
  const id = makeSafeId('bdg');
  const payload = {
    id,
    userId: input.userId,
    label: cleanLabel,
    accent: input.accent,
    description: clampStr(input.description || '', 160),
    awardedBy: input.awardedBy,
    awardedByName: clampStr(input.awardedByName || 'Admin', 50),
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'custom_badges', id), payload);
    return { ...payload, createdAt: new Date().toISOString() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `custom_badges/${id}`);
  }
}

export async function revokeCustomBadge(badgeId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'custom_badges', badgeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `custom_badges/${badgeId}`);
  }
}

function mapSnapshot(id: string, data: Record<string, unknown>): LeaderboardSnapshot {
  const rawCat = String(data.category || 'overall');
  const category: 'overall' | 'authors' | 'helpers' =
    rawCat === 'authors' || rawCat === 'helpers' ? rawCat : 'overall';
  const winnersJson = String(data.winnersJson || '[]');
  let winners: LeaderboardWinnerSnapshotEntry[] = [];
  try {
    const parsed = JSON.parse(winnersJson);
    if (Array.isArray(parsed)) winners = parsed as LeaderboardWinnerSnapshotEntry[];
  } catch {
    winners = [];
  }
  return {
    id: String(data.id || id),
    periodKey: String(data.periodKey || ''),
    periodLabel: String(data.periodLabel || ''),
    category,
    winnersJson,
    winners,
    archivedBy: String(data.archivedBy || ''),
    createdAt: toIsoString(data.createdAt),
  };
}

export async function fetchLeaderboardSnapshots(): Promise<LeaderboardSnapshot[]> {
  try {
    const snap = await getDocs(query(collection(db, 'leaderboard_snapshots'), limit(50)));
    return snap.docs
      .map((d) => mapSnapshot(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch {
    return [];
  }
}

export async function archiveLeaderboardSnapshot(input: {
  periodKey: string;
  periodLabel: string;
  category: 'overall' | 'authors' | 'helpers';
  winners: LeaderboardWinnerSnapshotEntry[];
  archivedBy: string;
}): Promise<LeaderboardSnapshot> {
  const id = makeSafeId('lbs');
  const winnersJson = JSON.stringify(input.winners.slice(0, 5));
  const payload = {
    id,
    periodKey: clampStr(input.periodKey, 32),
    periodLabel: clampStr(input.periodLabel, 60),
    category: input.category,
    winnersJson,
    archivedBy: input.archivedBy,
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'leaderboard_snapshots', id), payload);
    return {
      ...payload,
      winners: input.winners.slice(0, 5),
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `leaderboard_snapshots/${id}`);
  }
}

export async function deleteLeaderboardSnapshot(snapshotId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'leaderboard_snapshots', snapshotId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `leaderboard_snapshots/${snapshotId}`);
  }
}

// ---------------------------------------------------------------------------
// 4. Private Staff Notes & Content Quality Tags (Strictly Staff-Only)
// ---------------------------------------------------------------------------
function mapStaffNote(id: string, data: Record<string, unknown>): StaffNote {
  const rawType = String(data.targetType || 'user');
  const targetType: StaffNoteTargetType =
    rawType === 'guide' || rawType === 'problem' || rawType === 'report' ? rawType : 'user';
  return {
    id: String(data.id || id),
    targetType,
    targetId: String(data.targetId || ''),
    targetLabel: String(data.targetLabel || ''),
    body: String(data.body || ''),
    authorId: String(data.authorId || ''),
    authorName: String(data.authorName || 'Staff'),
    authorRole: String(data.authorRole) === 'moderator' ? 'moderator' : 'admin',
    createdAt: toIsoString(data.createdAt),
  };
}

export async function fetchStaffNotes(): Promise<StaffNote[]> {
  try {
    const snap = await getDocs(query(collection(db, 'staff_notes'), limit(300)));
    return snap.docs
      .map((d) => mapStaffNote(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'staff_notes');
  }
}

export async function createStaffNote(input: {
  targetType: StaffNoteTargetType;
  targetId: string;
  targetLabel: string;
  body: string;
  authorId: string;
  authorName: string;
  authorRole: 'admin' | 'moderator';
}): Promise<StaffNote> {
  const cleanBody = clampStr(input.body, 600);
  if (cleanBody.length < 2) throw new Error('Note must be at least 2 characters.');
  const id = makeSafeId('snote');
  const payload = {
    id,
    targetType: input.targetType,
    targetId: clampStr(input.targetId, VALIDATION_LIMITS.idMax),
    targetLabel: clampStr(input.targetLabel || input.targetId, 160),
    body: cleanBody,
    authorId: input.authorId,
    authorName: clampStr(input.authorName || 'Staff', 50),
    authorRole: input.authorRole,
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'staff_notes', id), payload);
    return { ...payload, createdAt: new Date().toISOString() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `staff_notes/${id}`);
  }
}

export async function deleteStaffNote(noteId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'staff_notes', noteId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `staff_notes/${noteId}`);
  }
}

export async function fetchContentQualityTags(): Promise<ContentQualityTagRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'content_quality_tags'), limit(300)));
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: String(data.id || d.id),
        targetType: String(data.targetType) === 'problem' ? 'problem' : 'guide',
        targetId: String(data.targetId || ''),
        targetLabel: String(data.targetLabel || ''),
        tags: Array.isArray(data.tags) ? data.tags.map(String).slice(0, 10) : [],
        updatedBy: String(data.updatedBy || ''),
        updatedByName: String(data.updatedByName || 'Staff'),
        updatedAt: toIsoString(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'content_quality_tags');
  }
}

export async function saveContentQualityTags(input: {
  targetType: 'guide' | 'problem';
  targetId: string;
  targetLabel: string;
  tags: string[];
  updatedBy: string;
  updatedByName: string;
}): Promise<ContentQualityTagRecord> {
  const id = `${input.targetType}_${input.targetId}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const cleanTags = Array.from(new Set(input.tags.filter(Boolean))).slice(0, 10);
  const payload = {
    id,
    targetType: input.targetType,
    targetId: input.targetId,
    targetLabel: clampStr(input.targetLabel || input.targetId, 160),
    tags: cleanTags,
    updatedBy: input.updatedBy,
    updatedByName: clampStr(input.updatedByName || 'Staff', 50),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'content_quality_tags', id), payload);
    return { ...payload, updatedAt: new Date().toISOString() };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `content_quality_tags/${id}`);
  }
}

// ---------------------------------------------------------------------------
// 5. Auto-Duplicate Detector & Smart Merge Scanner
// ---------------------------------------------------------------------------
function normalizeTokens(text: string): Set<string> {
  const stop = new Set(['the', 'and', 'for', 'with', 'your', 'how', 'fix', 'replace', 'a', 'an', 'on', 'in', 'of', 'to']);
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !stop.has(t));
  return new Set(tokens);
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const t of a) {
    if (b.has(t)) inter += 1;
  }
  const union = a.size + b.size - inter;
  return union > 0 ? inter / union : 0;
}

export interface DuplicateVehiclePair {
  id: string;
  primary: Vehicle;
  duplicate: Vehicle;
  score: number;
  reason: string;
}

export interface DuplicateProblemPair {
  id: string;
  primary: Problem;
  duplicate: Problem;
  score: number;
  reason: string;
}

export interface DuplicateGuidePair {
  id: string;
  primary: RepairGuide;
  duplicate: RepairGuide;
  score: number;
  reason: string;
}

export function detectDuplicateVehicles(vehicles: Vehicle[]): DuplicateVehiclePair[] {
  const pairs: DuplicateVehiclePair[] = [];
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

  for (let i = 0; i < vehicles.length; i += 1) {
    for (let j = i + 1; j < vehicles.length; j += 1) {
      const a = vehicles[i];
      const b = vehicles[j];
      if (a.year !== b.year) continue;
      const sameMake = norm(a.make) === norm(b.make);
      const sameModel = norm(a.model) === norm(b.model);
      if (!sameMake || !sameModel) continue;

      const engA = norm(a.engine);
      const engB = norm(b.engine);
      let score = 0.72;
      let reason = 'Same year, make, and model';
      if (engA && engB && engA === engB) {
        score = 0.98;
        reason = 'Exact match (capitalization/trim/spacing)';
      } else if (!engA || !engB || engA.includes(engB) || engB.includes(engA)) {
        score = 0.85;
        reason = 'Overlapping engine spec on same model year';
      }
      const [primary, duplicate] =
        a.guideCount + a.problemCount >= b.guideCount + b.problemCount ? [a, b] : [b, a];
      pairs.push({
        id: `dv_${[a.id, b.id].sort().join('__')}`,
        primary,
        duplicate,
        score,
        reason,
      });
    }
  }
  return pairs.sort((a, b) => b.score - a.score).slice(0, 60);
}

export function detectDuplicateProblems(problems: Problem[]): DuplicateProblemPair[] {
  const pairs: DuplicateProblemPair[] = [];
  const tokenCache = new Map(problems.map((p) => [p.id, normalizeTokens(p.title)]));

  for (let i = 0; i < problems.length; i += 1) {
    for (let j = i + 1; j < problems.length; j += 1) {
      const a = problems[i];
      const b = problems[j];
      if (a.vehicleId !== b.vehicleId) continue;

      const sharedDtc = a.dtcCodes.filter((c) => b.dtcCodes.includes(c));
      const sim = jaccardSimilarity(tokenCache.get(a.id)!, tokenCache.get(b.id)!);
      if (sim < 0.52 && sharedDtc.length === 0) continue;

      const score = sharedDtc.length > 0 ? Math.max(sim, 0.82) : sim;
      const reason =
        sharedDtc.length > 0
          ? `Shared OBD2 code: ${sharedDtc.join(', ')}`
          : `${Math.round(sim * 100)}% similar title`;
      const [primary, duplicate] = a.fixCount >= b.fixCount ? [a, b] : [b, a];
      pairs.push({
        id: `dp_${[a.id, b.id].sort().join('__')}`,
        primary,
        duplicate,
        score,
        reason,
      });
    }
  }
  return pairs.sort((a, b) => b.score - a.score).slice(0, 60);
}

export function detectDuplicateGuides(guides: RepairGuide[]): DuplicateGuidePair[] {
  const pairs: DuplicateGuidePair[] = [];
  const tokenCache = new Map(guides.map((g) => [g.id, normalizeTokens(g.title)]));

  for (let i = 0; i < guides.length; i += 1) {
    for (let j = i + 1; j < guides.length; j += 1) {
      const a = guides[i];
      const b = guides[j];
      if (a.problemId !== b.problemId) continue;

      const sim = jaccardSimilarity(tokenCache.get(a.id)!, tokenCache.get(b.id)!);
      if (sim < 0.58) continue;

      const [primary, duplicate] = a.helpfulCount >= b.helpfulCount ? [a, b] : [b, a];
      pairs.push({
        id: `dg_${[a.id, b.id].sort().join('__')}`,
        primary,
        duplicate,
        score: sim,
        reason: `${Math.round(sim * 100)}% similar title on same problem`,
      });
    }
  }
  return pairs.sort((a, b) => b.score - a.score).slice(0, 40);
}
