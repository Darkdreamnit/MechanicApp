import obdCodesJson from '../data/obdCodes.json';

export type ProblemCategory =
  | 'Engine'
  | 'Transmission'
  | 'Electrical'
  | 'Brakes'
  | 'Suspension'
  | 'AC/Heating';

export const PROBLEM_CATEGORIES: ProblemCategory[] = [
  'Engine',
  'Transmission',
  'Electrical',
  'Brakes',
  'Suspension',
  'AC/Heating',
];

export type ProblemSeverity = 'Low' | 'Medium' | 'High' | 'Safety Critical';

export const PROBLEM_SEVERITIES: ProblemSeverity[] = [
  'Low',
  'Medium',
  'High',
  'Safety Critical',
];

export type GuideDifficulty = 'Beginner' | 'Intermediate' | 'Advanced';

export const GUIDE_DIFFICULTIES: GuideDifficulty[] = [
  'Beginner',
  'Intermediate',
  'Advanced',
];

export type EstimatedTime =
  | '15-30 mins'
  | '30-60 mins'
  | '1-2 hours'
  | '2-4 hours'
  | 'Half day+';

export const ESTIMATED_TIMES: EstimatedTime[] = [
  '15-30 mins',
  '30-60 mins',
  '1-2 hours',
  '2-4 hours',
  'Half day+',
];

export type AccountType = 'DIYer' | 'Mechanic';

export const COMMON_CERTIFICATIONS: string[] = [
  'ASE Master Technician',
  'ASE Certified (A1–A8)',
  'OEM Factory Certified',
  'State Inspection / Emissions',
  'EV / Hybrid High-Voltage',
  'Diesel / Heavy Duty',
];

/**
 * Synchronized validation limits matching firebase-blueprint.json & firestore.rules.
 */
export const VALIDATION_LIMITS = {
  idPattern: /^[a-zA-Z0-9_-]+$/,
  idMax: 128,
  usernameMin: 2,
  usernameMax: 40,
  bioMax: 300,
  certificationMax: 160,
  photoUrlMax: 500,
  makeMax: 50,
  modelMax: 60,
  engineMax: 80,
  trimMax: 60,
  nicknameMax: 60,
  problemTitleMin: 4,
  problemTitleMax: 140,
  symptomsMax: 400,
  dtcCodesMax: 8,
  guideTitleMin: 5,
  guideTitleMax: 140,
  summaryMax: 500,
  toolsMax: 25,
  partsMax: 25,
  stepsMax: 30,
  photosMax: 10,
  commentMin: 2,
  commentMax: 600,
  announcementMax: 240,
  torqueSpecMax: 80,
  reportDetailsMax: 400,
  walletSavingMin: 10,
  walletSavingMax: 5000,
  questionTitleMin: 8,
  questionTitleMax: 160,
  questionDetailsMax: 1000,
  answerMin: 5,
  answerMax: 1000,
  notificationTitleMax: 140,
  notificationBodyMax: 240,
  serviceTitleMax: 100,
  serviceNotesMax: 300,
  serviceIntervalMilesMax: 250000,
  mediaCleanupReasonMax: 120,
  mediaCleanupNameMax: 50,
  suspendedUntilMax: 40,
  suspensionReasonMax: 200,
  blockedTermsMax: 100,
  blockedTermMax: 80,
  featuredGuidesMax: 6,
  announcementLinkMax: 300,
  announcementScheduleMax: 40,
  contactEmailMax: 160,
  safetyNoticeMax: 320,
  auditLabelMax: 160,
  auditDetailsMax: 400,
  heroHeadlineMax: 140,
  heroSubtitleMax: 280,
  legalOverrideMax: 20000,
  templateLabelMax: 80,
  templateTitleMax: 140,
  templateBodyMax: 600,
  heroImageUrlMax: 500,
  footerTaglineMax: 160,
  guideCollectionsJsonMax: 15000,
  scheduledSwitchesJsonMax: 10000,
  contactUrlMax: 200,
  forumHandleMax: 60,
  localRegionMax: 80,
  dmBodyMax: 1000,
  dmPreviewMax: 240,
  dmContextLabelMax: 140,
} as const;

export type SymptomTag =
  | 'Weird Noise'
  | "Won't Start"
  | 'Fluid Leak'
  | 'Warning Light'
  | 'Rough Idle / Stalling'
  | 'Vibration / Pull'
  | 'AC / Heat Issue';

export const SYMPTOM_TAGS: SymptomTag[] = [
  'Weird Noise',
  "Won't Start",
  'Fluid Leak',
  'Warning Light',
  'Rough Idle / Stalling',
  'Vibration / Pull',
  'AC / Heat Issue',
];

export const OBD_CODE_DICTIONARY: Record<string, string> = obdCodesJson;

export type DmPrivacyMode = 'everyone' | 'verified_only' | 'off';

export interface UserContactLinks {
  youtube?: string;
  instagram?: string;
  website?: string;
  forumHandle?: string;
}

export interface UserPublicProfile {
  uid: string;
  username: string;
  photoUrl: string;
  bio: string;
  accountType: AccountType;
  certification: string;
  reputationScore: number;
  guidesCount: number;
  isVerifiedMechanic: boolean;
  isSuspended: boolean;
  isMuted?: boolean;
  suspendedUntil?: string;
  suspensionReason?: string;
  dmPrivacy?: DmPrivacyMode;
  contactLinks?: UserContactLinks;
  localHelpEnabled?: boolean;
  localRegion?: string;
  joinedAt: string;
  updatedAt: string;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  emailVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminRole {
  uid: string;
  email: string;
  grantedBy: string;
  createdAt: string;
}

export interface ModeratorPermissions {
  editVerifyGuides: boolean;
  deleteGuides: boolean;
  deleteComments: boolean;
  editProblems: boolean;
  manageUsers: boolean;
  resolveReports: boolean;
}

export const DEFAULT_MODERATOR_PERMISSIONS: ModeratorPermissions = {
  editVerifyGuides: true,
  deleteGuides: true,
  deleteComments: true,
  editProblems: true,
  manageUsers: true,
  resolveReports: true,
};

export interface ModeratorRole {
  uid: string;
  username: string;
  grantedBy: string;
  permissions?: ModeratorPermissions;
  createdAt: string;
}

export interface GarageCar {
  id: string;
  ownerId: string;
  vehicleId: string;
  year: number;
  make: string;
  model: string;
  engine: string;
  nickname: string;
  mileage: number;
  createdAt: string;
  updatedAt: string;
}

export interface Vehicle {
  id: string;
  year: number;
  make: string;
  model: string;
  engine: string;
  trim: string;
  bodyStyle: string;
  problemCount: number;
  guideCount: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface Problem {
  id: string;
  vehicleId: string;
  category: ProblemCategory;
  title: string;
  symptoms: string;
  symptomTags?: SymptomTag[];
  dtcCodes: string[];
  severity: ProblemSeverity;
  fixCount: number;
  createdBy: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export function inferProblemSymptoms(problem: Problem): SymptomTag[] {
  if (problem.symptomTags && problem.symptomTags.length > 0) {
    return problem.symptomTags;
  }
  const text = `${problem.title} ${problem.symptoms} ${problem.category}`.toLowerCase();
  const matched: SymptomTag[] = [];
  if (
    /noise|rattle|whistle|squeal|chirp|clunk|grind|growl|hum|drone|whine|sound/.test(text)
  ) {
    matched.push('Weird Noise');
  }
  if (/start|crank|dead battery|drain|no-start|won't start|shift out of park/.test(text)) {
    matched.push("Won't Start");
  }
  if (/leak|drip|oil|coolant|refrigerant|seepage|crust|fluid/.test(text)) {
    matched.push('Fluid Leak');
  }
  if (
    problem.dtcCodes.length > 0 ||
    /light|warning|mil|check engine|airbag|srs|abs|indicator|code/.test(text)
  ) {
    matched.push('Warning Light');
  }
  if (/idle|stall|misfire|rough|hesitation|underboost|shudder|lean|rich|dilution/.test(text)) {
    matched.push('Rough Idle / Stalling');
  }
  if (/vibration|shimmy|shake|pull|bearing|strut|bushing|wear/.test(text)) {
    matched.push('Vibration / Pull');
  }
  if (/ac|a\/c|warm air|heater|blower|fan|cooling|lukewarm|condenser|thermostat/.test(text)) {
    matched.push('AC / Heat Issue');
  }
  return matched;
}

export interface GuideStep {
  stepNumber: number;
  title: string;
  instruction: string;
  torqueSpec?: string;
}

export interface GuidePhoto {
  url: string;
  caption: string;
}

export interface RepairGuide {
  id: string;
  vehicleId: string;
  problemId: string;
  vehicleLabel: string;
  problemTitle: string;
  category: ProblemCategory;
  authorId: string;
  authorName: string;
  authorPhotoUrl: string;
  authorReputation: number;
  authorVerified: boolean;
  title: string;
  summary: string;
  difficulty: GuideDifficulty;
  estimatedTime: EstimatedTime;
  tools: string[];
  parts: string[];
  steps: GuideStep[];
  photos: GuidePhoto[];
  ratingSum: number;
  ratingCount: number;
  averageRating: number;
  helpfulCount: number;
  commentCount: number;
  isVerifiedGuide: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WalletSaving {
  id: string;
  guideId: string;
  userId: string;
  vehicleLabel: string;
  guideTitle: string;
  amountSaved: number;
  createdAt: string;
  updatedAt: string;
}

export interface WalletSavingsSummary {
  siteTotalDollars: number;
  siteFixCount: number;
  byGuideDollars: Record<string, number>;
  byGuideCount: Record<string, number>;
}

export interface HelpQuestion {
  id: string;
  vehicleId: string;
  vehicleLabel: string;
  category: ProblemCategory;
  dtcCode: string;
  symptomTag: SymptomTag | '';
  title: string;
  details: string;
  authorId: string;
  authorName: string;
  authorVerified: boolean;
  status: 'open' | 'solved';
  answerCount: number;
  acceptedAnswerId: string;
  acceptedSolverId: string;
  acceptedSolverName: string;
  createdAt: string;
  updatedAt: string;
}

export interface HelpAnswer {
  id: string;
  questionId: string;
  authorId: string;
  authorName: string;
  authorVerified: boolean;
  authorCertification: string;
  body: string;
  isAccepted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface GuideVote {
  id: string;
  guideId: string;
  voterId: string;
  stars: number;
  helpful: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface GuideComment {
  id: string;
  guideId: string;
  authorId: string;
  authorName: string;
  authorVerified: boolean;
  body: string;
  isQuestion: boolean;
  parentCommentId?: string;
  replyToAuthorId?: string;
  replyToAuthorName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface VehicleFollow {
  id: string;
  vehicleId: string;
  followerId: string;
  vehicleLabel: string;
  createdAt: string;
}

export type NotificationType =
  | 'comment_reply'
  | 'guide_comment'
  | 'help_answer'
  | 'answer_accepted'
  | 'new_guide'
  | 'guide_vote'
  | 'wallet_saved'
  | 'dm_message'
  | 'mention'
  | 'admin_notice'
  | 'admin_warning'
  | 'signup_completed'
  | 'signup_abandoned';

export type NotificationTargetType =
  | 'guide'
  | 'help_question'
  | 'vehicle'
  | 'site'
  | 'signup_event'
  | 'dm_thread';

export interface AppNotification {
  id: string;
  recipientId: string;
  actorId: string;
  actorName: string;
  type: NotificationType;
  title: string;
  body: string;
  targetType: NotificationTargetType;
  targetId: string;
  vehicleLabel: string;
  isRead: boolean;
  createdAt: string;
  updatedAt: string;
}

export type AnnouncementTone = 'info' | 'warning' | 'urgent';

export type BrandAccentPreset = 'orange' | 'red' | 'cobalt' | 'amber';

export interface BrandAccentPresetMeta {
  id: BrandAccentPreset;
  label: string;
  description: string;
  primary: string;
  hover: string;
  soft: string;
  text: string;
}

export const BRAND_ACCENT_PRESETS: BrandAccentPresetMeta[] = [
  {
    id: 'orange',
    label: 'Shop Bay Orange',
    description: 'Signature warm workshop orange (default)',
    primary: '#F97316',
    hover: '#EA580C',
    soft: 'rgba(249, 115, 22, 0.14)',
    text: '#FDBA74',
  },
  {
    id: 'red',
    label: 'Euro Motorsport Red',
    description: 'Crisp crimson racing contrast',
    primary: '#EF4444',
    hover: '#DC2626',
    soft: 'rgba(239, 68, 68, 0.14)',
    text: '#FCA5A5',
  },
  {
    id: 'cobalt',
    label: 'Precision Cobalt',
    description: 'Cool diagnostic electric blue',
    primary: '#3B82F6',
    hover: '#2563EB',
    soft: 'rgba(59, 130, 246, 0.15)',
    text: '#93C5FD',
  },
  {
    id: 'amber',
    label: 'Stealth Amber',
    description: 'High-visibility garage gauge gold',
    primary: '#F59E0B',
    hover: '#D97706',
    soft: 'rgba(245, 158, 11, 0.15)',
    text: '#FCD34D',
  },
];

export interface GuideCollection {
  id: string;
  title: string;
  description: string;
  badge: string;
  guideIds: string[];
}

export type ScheduledSwitchFeature =
  | 'read_only'
  | 'pause_guides'
  | 'pause_comments'
  | 'pause_questions'
  | 'maintenance_notice';

export interface ScheduledFeatureSwitch {
  id: string;
  label: string;
  feature: ScheduledSwitchFeature;
  startsAt: string;
  endsAt: string;
  enabled: boolean;
}

export interface SiteSettings {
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
  brandAccentPreset?: BrandAccentPreset;
  heroImageUrl?: string;
  footerTagline?: string;
  guideCollectionsJson?: string;
  scheduledSwitchesJson?: string;
  updatedBy: string;
  updatedAt: string;
}

export type ReportTargetType = 'guide' | 'comment' | 'dm_message';

export type ReportReason =
  | 'Spam or self-promotion'
  | 'Wrong part number / info'
  | 'Unsafe repair procedure'
  | 'Harassment or off-topic';

export const REPORT_REASONS: ReportReason[] = [
  'Spam or self-promotion',
  'Wrong part number / info',
  'Unsafe repair procedure',
  'Harassment or off-topic',
];

export type ReportStatus = 'open' | 'resolved' | 'dismissed';

export interface ContentReport {
  id: string;
  targetType: ReportTargetType;
  targetId: string;
  guideId: string;
  targetTitle: string;
  reporterId: string;
  reporterName: string;
  reason: ReportReason;
  details: string;
  status: ReportStatus;
  reviewedBy: string;
  reviewedByName: string;
  createdAt: string;
  updatedAt: string;
}

export type DmThreadStatus = 'pending' | 'accepted' | 'declined';
export type DmContextType = 'profile' | 'guide' | 'help_question';

export interface DmThread {
  id: string;
  participantIds: string[];
  initiatorId: string;
  recipientId: string;
  participantNames: Record<string, string>;
  participantPhotos: Record<string, string>;
  status: DmThreadStatus;
  contextType: DmContextType;
  contextId: string;
  contextLabel: string;
  lastMessageText: string;
  lastMessageSenderId: string;
  lastMessageAt: string;
  unreadBy: string[];
  createdAt: string;
  updatedAt: string;
}

export interface DmMessage {
  id: string;
  threadId: string;
  senderId: string;
  senderName: string;
  body: string;
  createdAt: string;
}

export interface UserBlock {
  id: string;
  blockerId: string;
  blockedId: string;
  blockedName: string;
  createdAt: string;
}

export type ServiceType =
  | 'oil_change'
  | 'spark_plugs'
  | 'brake_fluid'
  | 'timing_service'
  | 'dsg_service'
  | 'other';

export interface ServicePreset {
  type: Exclude<ServiceType, 'other'>;
  label: string;
  shortLabel: string;
  defaultIntervalMiles: number;
  defaultIntervalMonths: number;
  dueSoonMilesWindow: number;
}

export const SERVICE_INTERVAL_PRESETS: ServicePreset[] = [
  {
    type: 'oil_change',
    label: 'Oil & Filter Change',
    shortLabel: 'Oil Change',
    defaultIntervalMiles: 5000,
    defaultIntervalMonths: 6,
    dueSoonMilesWindow: 750,
  },
  {
    type: 'spark_plugs',
    label: 'Spark Plugs & Coils',
    shortLabel: 'Spark Plugs',
    defaultIntervalMiles: 40000,
    defaultIntervalMonths: 48,
    dueSoonMilesWindow: 2500,
  },
  {
    type: 'brake_fluid',
    label: 'Brake Fluid Flush',
    shortLabel: 'Brake Fluid',
    defaultIntervalMiles: 30000,
    defaultIntervalMonths: 24,
    dueSoonMilesWindow: 2000,
  },
  {
    type: 'timing_service',
    label: 'Timing Belt / Chain Service',
    shortLabel: 'Timing',
    defaultIntervalMiles: 90000,
    defaultIntervalMonths: 84,
    dueSoonMilesWindow: 5000,
  },
  {
    type: 'dsg_service',
    label: 'DSG / Transmission Service',
    shortLabel: 'DSG / Trans',
    defaultIntervalMiles: 40000,
    defaultIntervalMonths: 48,
    dueSoonMilesWindow: 2500,
  },
];

export interface ServiceLog {
  id: string;
  ownerId: string;
  garageCarId: string;
  vehicleId: string;
  serviceType: ServiceType;
  title: string;
  mileage: number;
  intervalMiles: number;
  intervalMonths: number;
  serviceDate: string;
  costDollars: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type MediaCleanupType = 'photo' | 'legacy_video' | 'firestore_media';

export interface MediaCleanupItem {
  id: string;
  mediaUrl: string;
  mediaType: MediaCleanupType;
  guideId: string;
  guideTitle: string;
  vehicleLabel: string;
  guideAuthorId: string;
  deletedBy: string;
  deletedByName: string;
  reason: string;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: 'admin' | 'moderator';
  action: string;
  targetType: string;
  targetId: string;
  targetLabel: string;
  details: string;
  createdAt: string;
}

export type TrashItemType = 'guide' | 'comment' | 'help_question' | 'help_answer';

export interface AdminTrashItem {
  id: string;
  itemType: TrashItemType;
  itemId: string;
  itemTitle: string;
  parentId: string;
  snapshotJson: string;
  deletedBy: string;
  deletedByName: string;
  reason: string;
  expiresAt: string;
  createdAt: string;
}

export type ApprovalItemType = 'guide' | 'comment' | 'help_question';

export interface ApprovalQueueItem {
  id: string;
  itemType: ApprovalItemType;
  title: string;
  summary: string;
  vehicleId: string;
  vehicleLabel: string;
  authorId: string;
  authorName: string;
  reason: string;
  payloadJson: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedBy: string;
  reviewedByName: string;
  createdAt: string;
  updatedAt: string;
}

export type ModerationTemplateCategory = 'warning' | 'report_reject' | 'unsafe_removal' | 'general';

export interface ModerationTemplate {
  id: string;
  category: ModerationTemplateCategory;
  label: string;
  title: string;
  body: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type ViewAsRoleState =
  | { mode: 'off' }
  | { mode: 'guest' }
  | { mode: 'new_member' }
  | { mode: 'moderator'; moderatorUid: string; moderatorName: string };

export type AppealType = 'suspension' | 'mute' | 'rejected_post' | 'general';

export interface MemberAppeal {
  id: string;
  userId: string;
  username: string;
  appealType: AppealType;
  referenceId: string;
  message: string;
  status: 'open' | 'approved' | 'dismissed';
  adminReply: string;
  reviewedBy: string;
  reviewedByName: string;
  createdAt: string;
  updatedAt: string;
}

export type EscalationTriggerType =
  | 'guide_reports_threshold'
  | 'user_warnings_30d'
  | 'unsafe_report_flag';

export type EscalationActionType =
  | 'flag_for_review'
  | 'auto_mute_user'
  | 'escalate_admins';

export interface EscalationRule {
  id: string;
  name: string;
  enabled: boolean;
  triggerType: EscalationTriggerType;
  threshold: number;
  actionType: EscalationActionType;
  notifyAdmins: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type BadgeAccent = 'orange' | 'sky' | 'emerald' | 'purple' | 'amber' | 'rose';

export interface CustomBadgeAward {
  id: string;
  userId: string;
  label: string;
  accent: BadgeAccent;
  description: string;
  awardedBy: string;
  awardedByName: string;
  createdAt: string;
}

export const PRESET_SPECIAL_BADGES: Array<{
  label: string;
  accent: BadgeAccent;
  description: string;
}> = [
  { label: 'Founding Member', accent: 'amber', description: 'Joined and supported WrenchItGuide early on.' },
  { label: 'Audi Specialist', accent: 'sky', description: 'Recognized deep expertise with Audi platforms.' },
  { label: 'Shop Verified', accent: 'emerald', description: 'Verified professional technician or shop.' },
  { label: 'Beta Tester', accent: 'purple', description: 'Helped test and refine new site features.' },
  { label: 'Safety Steward', accent: 'rose', description: 'Consistently promotes safe DIY repair practices.' },
  { label: 'Top Wrench Champ', accent: 'orange', description: 'Monthly Top Wrench leaderboard champion.' },
];

export interface LeaderboardWinnerSnapshotEntry {
  uid: string;
  username: string;
  score: number;
  rank: number;
}

export interface LeaderboardSnapshot {
  id: string;
  periodKey: string;
  periodLabel: string;
  category: 'overall' | 'authors' | 'helpers';
  winnersJson: string;
  winners: LeaderboardWinnerSnapshotEntry[];
  archivedBy: string;
  createdAt: string;
}

export type StaffNoteTargetType = 'user' | 'guide' | 'problem' | 'report';

export interface StaffNote {
  id: string;
  targetType: StaffNoteTargetType;
  targetId: string;
  targetLabel: string;
  body: string;
  authorId: string;
  authorName: string;
  authorRole: 'admin' | 'moderator';
  createdAt: string;
}

export const CONTENT_QUALITY_TAG_OPTIONS: Array<{ id: string; label: string; style: string }> = [
  { id: 'missing_torque', label: 'Missing Torque Specs', style: 'bg-amber-500/15 border-amber-500/35 text-amber-200' },
  { id: 'needs_photos', label: 'Needs Photos', style: 'bg-sky-500/15 border-sky-500/35 text-sky-200' },
  { id: 'needs_fact_check', label: 'Needs Fact-Check', style: 'bg-red-500/15 border-red-500/35 text-red-200' },
  { id: 'incomplete_parts', label: 'Incomplete Parts List', style: 'bg-purple-500/15 border-purple-500/35 text-purple-200' },
  { id: 'safety_review', label: 'Safety Review', style: 'bg-rose-500/15 border-rose-500/35 text-rose-200' },
  { id: 'hidden_pending_review', label: 'Hidden / Review Flag', style: 'bg-red-600/20 border-red-500/45 text-red-200' },
  { id: 'featured_candidate', label: 'Featured Candidate', style: 'bg-emerald-500/15 border-emerald-500/35 text-emerald-200' },
];

export interface ContentQualityTagRecord {
  id: string;
  targetType: 'guide' | 'problem';
  targetId: string;
  targetLabel: string;
  tags: string[];
  updatedBy: string;
  updatedByName: string;
  updatedAt: string;
}

export type SignupEventStatus = 'completed' | 'abandoned';
export type SignupEventMethod = 'email' | 'google' | 'unknown';
export type SignupEventStep =
  | 'opened_signup'
  | 'selected_role'
  | 'filled_username'
  | 'filled_email'
  | 'google_popup'
  | 'submitted'
  | 'completed';

export interface SignupEvent {
  id: string;
  status: SignupEventStatus;
  method: SignupEventMethod;
  accountType: AccountType;
  hasCertification: boolean;
  stepReached: SignupEventStep;
  stopReason: string;
  displayName: string;
  userId: string;
  isReadByAdmin: boolean;
  createdAt: string;
  updatedAt: string;
}
