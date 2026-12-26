import type {
  EstimatedTime,
  GuideDifficulty,
  ProblemCategory,
  ProblemSeverity,
} from './repair';

export type HomepageSectionId =
  | 'quick_access'
  | 'common_problems'
  | 'learning_center'
  | 'community'
  | 'newsletter'
  | 'featured_guides'
  | 'curated_collections'
  | 'polls_requests'
  | 'sponsor_slot';

export interface HomepageSectionConfig {
  id: HomepageSectionId;
  label: string;
  description: string;
  enabled: boolean;
  order: number;
}

export const DEFAULT_HOMEPAGE_SECTIONS: HomepageSectionConfig[] = [
  {
    id: 'quick_access',
    label: 'Quick Access Dashboard',
    description: 'Action cards for Diagnostics, Repair Guides, Maintenance, OBD-II, Tips, and Parts.',
    enabled: true,
    order: 0,
  },
  {
    id: 'featured_guides',
    label: 'Featured Guides (Pinned)',
    description: 'Editor-pinned repair guides configured in Site Controls.',
    enabled: true,
    order: 1,
  },
  {
    id: 'common_problems',
    label: 'Common Vehicle Problems',
    description: 'Cards for overheating, battery, brakes, misfires, oil leaks, and check engine.',
    enabled: true,
    order: 2,
  },
  {
    id: 'learning_center',
    label: 'Automotive Learning Center',
    description: 'Latest beginner mechanic guides and educational articles.',
    enabled: true,
    order: 3,
  },
  {
    id: 'community',
    label: 'Community Questions',
    description: 'Recent member questions from the Needs Help board.',
    enabled: true,
    order: 4,
  },
  {
    id: 'polls_requests',
    label: 'Community Polls & Feature Requests',
    description: 'Live member polls and top-voted roadmap requests.',
    enabled: true,
    order: 5,
  },
  {
    id: 'sponsor_slot',
    label: 'Home Sponsor / Ad Slot',
    description: 'Optional sponsor card managed in Ad Slots.',
    enabled: false,
    order: 6,
  },
  {
    id: 'newsletter',
    label: 'Newsletter Signup',
    description: 'Email signup banner saved securely to Firestore.',
    enabled: true,
    order: 7,
  },
  {
    id: 'curated_collections',
    label: 'Curated Guide Collections',
    description: 'Multi-guide learning bundles from Guide Collections.',
    enabled: true,
    order: 8,
  },
];

export interface NavMenuItem {
  id: string;
  label: string;
  target: string; // tab id or https:// URL
  external?: boolean;
  visible: boolean;
  order: number;
}

export interface FooterLinkItem {
  id: string;
  label: string;
  target: string;
  external?: boolean;
  group: 'explore' | 'support' | 'legal';
  visible: boolean;
}

export const DEFAULT_FOOTER_LINKS: FooterLinkItem[] = [
  { id: 'f-diagnostics', label: 'Diagnostic Center', target: 'diagnostics', group: 'explore', visible: true },
  { id: 'f-maintenance', label: 'Maintenance Tracker', target: 'maintenance', group: 'explore', visible: true },
  { id: 'f-obd', label: 'OBD-II Codes', target: 'obd-codes', group: 'explore', visible: true },
  { id: 'f-tips', label: 'Automotive Tips', target: 'tips', group: 'explore', visible: true },
  { id: 'f-parts', label: 'Parts & Tools', target: 'parts-tools', group: 'explore', visible: true },
  { id: 'f-support', label: 'Contact & Support', target: 'modal:support', group: 'support', visible: true },
  { id: 'f-changelog', label: "What's New", target: 'modal:changelog', group: 'support', visible: true },
];

export interface BrandingConfig {
  siteName: string;
  tagline: string;
  logoUrl: string;
  faviconUrl: string;
  defaultOgImageUrl: string;
  accentHex: string;
}

export const DEFAULT_BRANDING: BrandingConfig = {
  siteName: 'WrenchItGuide',
  tagline: 'Your Guide to Smarter Car Repairs.',
  logoUrl: '',
  faviconUrl: '',
  defaultOgImageUrl: '',
  accentHex: '#F97316',
};

export interface MaintenanceModeConfig {
  enabled: boolean;
  headline: string;
  message: string;
  etaText: string;
  allowNewsletter: boolean;
}

export const DEFAULT_MAINTENANCE_MODE: MaintenanceModeConfig = {
  enabled: false,
  headline: 'Scheduled Garage Maintenance',
  message: 'We are tuning up WrenchItGuide with new upgrades. Please check back shortly.',
  etaText: '',
  allowNewsletter: true,
};

export interface FeatureFlagsConfig {
  newsletter: boolean;
  partsTools: boolean;
  learningCenter: boolean;
  diagnostics: boolean;
  maintenance: boolean;
  directMessages: boolean;
  garage: boolean;
  registration: boolean;
  googleSignIn: boolean;
  guestBrowsing: boolean;
  photoUploads: boolean;
  pollsAndRequests: boolean;
  supportInbox: boolean;
}

export const DEFAULT_FEATURE_FLAGS: FeatureFlagsConfig = {
  newsletter: true,
  partsTools: true,
  learningCenter: true,
  diagnostics: true,
  maintenance: true,
  directMessages: true,
  garage: true,
  registration: true,
  googleSignIn: true,
  guestBrowsing: true,
  photoUploads: true,
  pollsAndRequests: true,
  supportInbox: true,
};

export interface RateLimitsConfig {
  guidesPerDay: number;
  commentsPerHour: number;
  reportsPerDay: number;
  questionsPerDay: number;
  ticketsPerDay: number;
  newAccountLinkCooldownHours: number;
  requireEmailVerificationToPost: boolean;
  autoFlagMinScore: number;
}

export const DEFAULT_RATE_LIMITS: RateLimitsConfig = {
  guidesPerDay: 5,
  commentsPerHour: 20,
  reportsPerDay: 10,
  questionsPerDay: 5,
  ticketsPerDay: 5,
  newAccountLinkCooldownHours: 24,
  requireEmailVerificationToPost: true,
  autoFlagMinScore: 2,
};

export interface WatchlistConfig {
  keywords: string[];
  disposableEmailDomains: string[];
  blockedDomains: string[];
  reservedUsernames: string[];
}

export const DEFAULT_WATCHLIST: WatchlistConfig = {
  keywords: [],
  disposableEmailDomains: [],
  blockedDomains: [],
  reservedUsernames: ['admin', 'moderator', 'wrenchitguide', 'support', 'staff'],
};

export interface LeaderboardConfig {
  seasonLabel: string;
  guidePoints: number;
  verifiedGuideBonus: number;
  helpfulVotePoints: number;
  answerPoints: number;
  acceptedAnswerBonus: number;
  resetNote: string;
}

export const DEFAULT_LEADERBOARD_CONFIG: LeaderboardConfig = {
  seasonLabel: 'Current Season',
  guidePoints: 25,
  verifiedGuideBonus: 15,
  helpfulVotePoints: 5,
  answerPoints: 10,
  acceptedAnswerBonus: 20,
  resetNote: '',
};

export interface AffiliateConfig {
  enabled: boolean;
  trackClicks: boolean;
  amazonTag: string;
  defaultTagParam: string;
  disclosureText: string;
}

export const DEFAULT_AFFILIATE_CONFIG: AffiliateConfig = {
  enabled: true,
  trackClicks: true,
  amazonTag: '',
  defaultTagParam: '',
  disclosureText:
    'Some retailer links on WrenchItGuide are affiliate links. If you purchase through them, we may earn a small commission at no extra cost to you.',
};

export type AdSlotPlacement = 'home_sponsor' | 'parts_top' | 'guide_footer' | 'diagnostics_sidebar';

export interface AdSlot {
  id: string;
  placement: AdSlotPlacement;
  enabled: boolean;
  sponsorName: string;
  headline: string;
  body: string;
  ctaLabel: string;
  ctaUrl: string;
  imageUrl?: string;
  startIso?: string;
  endIso?: string;
  disclosureLabel: string;
}

export interface LegalVersionsConfig {
  termsVersion: string;
  privacyVersion: string;
  safetyDisclaimerVersion: string;
  affiliateDisclosureVersion: string;
  forceReacceptAfterIso: string;
  safetyDisclaimerText: string;
  affiliateDisclosureText: string;
}

export const DEFAULT_LEGAL_VERSIONS: LegalVersionsConfig = {
  termsVersion: '1.0',
  privacyVersion: '1.0',
  safetyDisclaimerVersion: '1.0',
  affiliateDisclosureVersion: '1.0',
  forceReacceptAfterIso: '',
  safetyDisclaimerText:
    'Always work on a cool engine, support vehicles with rated jack stands on level ground, wear eye protection, and consult a certified technician whenever you are unsure.',
  affiliateDisclosureText:
    'WrenchItGuide participates in affiliate programs with select automotive tool and parts retailers.',
};

export interface SitemapConfig {
  baseUrl: string;
  excludedPaths: string[];
  robotsExtraRules: string;
  defaultNoindexGuestProfiles: boolean;
}

export const DEFAULT_SITEMAP_CONFIG: SitemapConfig = {
  baseUrl: 'https://wrenchitguide.com',
  excludedPaths: ['/admin', '/moderator', '/account'],
  robotsExtraRules: '',
  defaultNoindexGuestProfiles: false,
};

export interface PlatformConfig {
  homepageSections: HomepageSectionConfig[];
  navMenu: NavMenuItem[];
  footerLinks: FooterLinkItem[];
  branding: BrandingConfig;
  maintenanceMode: MaintenanceModeConfig;
  featureFlags: FeatureFlagsConfig;
  rateLimits: RateLimitsConfig;
  watchlist: WatchlistConfig;
  leaderboard: LeaderboardConfig;
  affiliate: AffiliateConfig;
  adSlots: AdSlot[];
  legalVersions: LegalVersionsConfig;
  sitemapConfig: SitemapConfig;
  updatedBy?: string;
  updatedAt?: string;
}

export const DEFAULT_PLATFORM_CONFIG: PlatformConfig = {
  homepageSections: DEFAULT_HOMEPAGE_SECTIONS,
  navMenu: [],
  footerLinks: DEFAULT_FOOTER_LINKS,
  branding: DEFAULT_BRANDING,
  maintenanceMode: DEFAULT_MAINTENANCE_MODE,
  featureFlags: DEFAULT_FEATURE_FLAGS,
  rateLimits: DEFAULT_RATE_LIMITS,
  watchlist: DEFAULT_WATCHLIST,
  leaderboard: DEFAULT_LEADERBOARD_CONFIG,
  affiliate: DEFAULT_AFFILIATE_CONFIG,
  adSlots: [],
  legalVersions: DEFAULT_LEGAL_VERSIONS,
  sitemapConfig: DEFAULT_SITEMAP_CONFIG,
};

export interface WebhookSecretsConfig {
  discordWebhookUrl: string;
  slackWebhookUrl: string;
  genericWebhookUrl: string;
  notifyOnReport: boolean;
  notifyOnTicket: boolean;
  notifyOnVerification: boolean;
  notifyOnSignup: boolean;
  updatedBy?: string;
  updatedAt?: string;
}

export const DEFAULT_WEBHOOK_SECRETS: WebhookSecretsConfig = {
  discordWebhookUrl: '',
  slackWebhookUrl: '',
  genericWebhookUrl: '',
  notifyOnReport: true,
  notifyOnTicket: true,
  notifyOnVerification: true,
  notifyOnSignup: false,
};

export interface DiagnosticTopicDoc {
  id: string;
  title: string;
  shortLabel: string;
  category: ProblemCategory;
  severity: ProblemSeverity;
  difficulty: GuideDifficulty;
  estimatedTime: EstimatedTime;
  warningLight: string;
  component: string;
  keywords: string[];
  description: string;
  symptomsToLookFor: string[];
  possibleCauses: string[];
  diagnosticSteps: string[];
  possibleRepairs: string[];
  toolsRequired: string[];
  safetyWarning: string;
  whenToSeePro: string;
  sampleCodes: string[];
  published: boolean;
  updatedAt?: string;
  updatedBy?: string;
}

export interface ObdOverrideDoc {
  code: string;
  title: string;
  system: string;
  severity: ProblemSeverity;
  summary: string;
  causes: string[];
  nextSteps: string[];
  updatedAt?: string;
  updatedBy?: string;
}

export type IntervalSourceType = 'oem' | 'guideline';

export interface IntervalOverrideDoc {
  id: string;
  serviceType: string;
  vehicleMatch: string; // e.g. "ALL" or "2018 Honda Civic"
  intervalMiles: number;
  intervalMonths: number;
  sourceType: IntervalSourceType;
  sourceNote: string;
  updatedAt?: string;
  updatedBy?: string;
}

export type FaqGlossaryKind = 'faq' | 'glossary' | 'safety';

export interface FaqGlossaryItem {
  id: string;
  kind: FaqGlossaryKind;
  title: string;
  body: string;
  category: string;
  published: boolean;
  updatedAt?: string;
  updatedBy?: string;
}

export interface UrlRedirect {
  id: string;
  fromPath: string;
  toPath: string;
  statusCode: 301 | 302;
  enabled: boolean;
  note: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface SeoOverride {
  id: string;
  pathKey: string; // e.g. "home", "diagnostics", "/guides/abc"
  metaTitle: string;
  metaDescription: string;
  canonicalUrl: string;
  ogImageUrl: string;
  noindex: boolean;
  updatedAt?: string;
  updatedBy?: string;
}

export type VerificationStatus = 'pending' | 'approved' | 'rejected';

export interface VerificationRequest {
  id: string;
  userId: string;
  username: string;
  credentialsSummary: string;
  certificationType: string;
  proofUrl: string;
  status: VerificationStatus;
  reviewNote: string;
  reviewedBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type AnnouncementFormat = 'banner' | 'popup';
export type AnnouncementAudience = 'all' | 'guests' | 'members' | 'admins';
export type AnnouncementDevice = 'all' | 'desktop' | 'mobile';
export type AnnouncementStyle = 'info' | 'warning' | 'success' | 'urgent';

export interface SiteAnnouncement {
  id: string;
  title: string;
  message: string;
  format: AnnouncementFormat;
  style: AnnouncementStyle;
  audience: AnnouncementAudience;
  device: AnnouncementDevice;
  targetRoutes: string[]; // ['*'] or ['home', 'diagnostics']
  ctaLabel: string;
  ctaUrl: string;
  startIso: string;
  endIso: string;
  dismissible: boolean;
  enabled: boolean;
  updatedAt?: string;
  updatedBy?: string;
}

export interface CommunityPollOption {
  id: string;
  label: string;
}

export interface CommunityPoll {
  id: string;
  question: string;
  description: string;
  options: CommunityPollOption[];
  enabled: boolean;
  closesIso: string;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type FeatureRequestStatus = 'new' | 'planned' | 'in_progress' | 'shipped' | 'declined';

export interface FeatureRequestItem {
  id: string;
  title: string;
  description: string;
  category: string;
  status: FeatureRequestStatus;
  authorId: string;
  authorName: string;
  voterIds: string[];
  voteCount: number;
  adminNote: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface NewsletterCampaign {
  id: string;
  subject: string;
  preheader: string;
  bodyMarkdown: string;
  segment: 'all' | 'homepage' | 'footer' | 'active';
  recipientCount: number;
  status: 'draft' | 'ready' | 'archived';
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AffiliateClickEvent {
  id: string;
  itemId: string;
  itemTitle: string;
  retailerName: string;
  targetUrl: string;
  createdAt?: string;
}

export type SupportTicketKind = 'bug' | 'vehicle_suggestion' | 'sponsor' | 'general';
export type SupportTicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';

export interface SupportTicket {
  id: string;
  kind: SupportTicketKind;
  name: string;
  email: string;
  subject: string;
  message: string;
  pageUrl: string;
  status: SupportTicketStatus;
  adminNote: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ChangelogEntry {
  id: string;
  version: string;
  title: string;
  summary: string;
  category: 'feature' | 'fix' | 'content' | 'safety';
  published: boolean;
  releaseDate: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ContentRevision {
  id: string;
  targetType: 'guide' | 'article' | 'part_tool' | 'diagnostic_topic' | 'find_replace_batch';
  targetId: string;
  label: string;
  snapshotJson: string;
  savedBy: string;
  createdAt?: string;
}
