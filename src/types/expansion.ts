export type AnalyticsEventType =
  | 'guide_view'
  | 'article_view'
  | 'search'
  | 'search_click'
  | 'search_zero'
  | 'page_view'
  | 'diagnostic_view'
  | 'obd_view'
  | 'recommendation_impression'
  | 'recommendation_click'
  | 'photo_analysis_start'
  | 'photo_analysis_ok'
  | 'photo_analysis_fail'
  | 'guide_helpful_yes'
  | 'guide_helpful_no'
  | 'guide_complete'
  | 'signup'
  | 'vehicle_add'
  | 'bookmark'
  | 'ai_guide_gen'
  | 'ai_guide_edit'
  | 'affiliate_click';

export interface AnalyticsEventMeta {
  sessionId?: string;
  isNewVisitor?: boolean;
  isSignedIn?: boolean;
  searchCategory?: string;
  resultCount?: number;
  vehicleMake?: string;
  vehicleModel?: string;
  repairCategory?: string;
  contentType?: string;
  source?: string;
  userType?: 'guest' | 'registered';
  durationSec?: number;
  placement?: string;
  tokenEstimate?: number;
}

export interface PhotoAssistantConfig {
  enabled: boolean;
  maxImageSizeMb: number;
  dailyLimitGuest: number;
  dailyLimitFreeUser: number;
  dailyLimitPremiumUser: number;
  accessMode: 'all' | 'registered' | 'premium';
  requireVehicle: boolean;
  updatedBy?: string;
  updatedAt?: string;
}

export const DEFAULT_PHOTO_ASSISTANT_CONFIG: PhotoAssistantConfig = {
  enabled: true,
  maxImageSizeMb: 5,
  dailyLimitGuest: 5,
  dailyLimitFreeUser: 20,
  dailyLimitPremiumUser: 60,
  accessMode: 'all',
  requireVehicle: false,
};

export interface PhotoIdentificationResult {
  identifiedComponent: string;
  commonName: string;
  automotiveSystem: string;
  confidenceLevel: 'High visual match' | 'Moderate visual match' | 'Uncertain — verify in person';
  confidenceExplanation: string;
  alternativeIdentifications: string[];
  whatPartDoes: string;
  identificationExplanation: string;
  vehicleCompatibilityNotes: string;
  visibleWearOrDamage: string;
  damageAssessmentType:
    | 'Visual identification only'
    | 'Possible wear or damage observed (not confirmed)'
    | 'Unable to assess condition from photo';
  possibleProblems: string[];
  commonFailureSymptoms: string[];
  whatToInspect: string[];
  recommendedNextSteps: string[];
  isSafetyCritical: boolean;
  safetyWarnings: string[];
  missingDetailsNote: string;
  suggestedSearchKeywords: string[];
  relatedDtcCodes: string[];
  limitationsNote: string;
}

export interface PhotoAnalysisRecord {
  id: string;
  userId: string;
  vehicleId: string;
  vehicleLabel: string;
  userNotes: string;
  imageUrl: string;
  imageMimeType: string;
  result: PhotoIdentificationResult;
  createdAt: string;
}

export const NEGATIVE_FEEDBACK_REASONS = [
  'Instructions were unclear',
  "I couldn't find the problem",
  'The repair did not work',
  'I need more pictures or diagrams',
  'The guide does not match my vehicle',
  'I need additional troubleshooting steps',
  'Other',
] as const;

export type NegativeFeedbackReason = (typeof NEGATIVE_FEEDBACK_REASONS)[number];

export interface GuideFeedbackVote {
  id: string;
  guideId: string;
  guideTitle: string;
  voterKey: string;
  userId?: string;
  isAnonymous: boolean;
  helpful: boolean;
  reasons: string[];
  comment: string;
  createdAt: string;
  updatedAt: string;
}

export interface GuideFeedbackStats {
  guideId: string;
  totalVotes: number;
  helpfulVotes: number;
  notHelpfulVotes: number;
  helpfulPct: number | null;
  reasonCounts: Array<{ reason: string; count: number }>;
  recentFeedback: GuideFeedbackVote[];
}

export interface GuideWriterLaunchContext {
  topic?: string;
  feedbackSummary?: string;
  customInstruction?: string;
  nonce: number;
}
