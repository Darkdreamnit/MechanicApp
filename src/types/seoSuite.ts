export type SeoSubSectionId =
  | 'overview'
  | 'site-audit'
  | 'content-optimizer'
  | 'keyword-research'
  | 'keyword-clustering'
  | 'rank-tracking'
  | 'search-performance'
  | 'content-gap'
  | 'internal-links'
  | 'schema-manager'
  | 'sitemap-robots'
  | 'redirects'
  | 'backlinks'
  | 'competitor-analysis'
  | 'image-seo'
  | 'action-center'
  | 'reports'
  | 'integrations-settings';

export type SeoSeverity = 'critical' | 'high' | 'medium' | 'low';
export type SeoDateRange = '7d' | '28d' | '3m' | '6m' | '12m' | 'custom';

export interface SeoInventoryItem {
  id: string;
  entityType: 'article' | 'guide' | 'diagnostic' | 'obd' | 'vehicle' | 'hub';
  title: string;
  path: string;
  fullUrl: string;
  category: string;
  seoTitle: string;
  metaDescription: string;
  h1: string;
  wordCount: number;
  imageUrl: string;
  imageAlt: string;
  imagesTotal: number;
  imagesMissingAlt: number;
  imagesDuplicateAlt: number;
  internalLinksOut: Array<{ href: string; anchor: string }>;
  externalLinksOut: Array<{ href: string; anchor: string }>;
  hasSchema: boolean;
  schemaTypes: string[];
  noindex: boolean;
  isPublished: boolean;
  hasTorqueSpecs?: boolean;
  hasObdCode?: boolean;
  stepCount?: number;
  hasSafetyWarning?: boolean;
  hasToolsParts?: boolean;
  hasFaqs?: boolean;
  primaryKeyword?: string;
  updatedAt?: string;
}

export interface SeoAuditFinding {
  id: string;
  category: 'on_page' | 'technical' | 'automotive' | 'links' | 'images' | 'schema';
  severity: SeoSeverity | 'passed';
  checkKey: string;
  title: string;
  affectedUrl: string;
  entityType?: SeoInventoryItem['entityType'];
  entityId?: string;
  description: string;
  whyItMatters: string;
  recommendedFix: string;
  canAutoFix?: boolean;
  autoFixType?: 'create_noindex_override' | 'generate_meta_override' | 'fix_trailing_slash' | 'open_optimizer';
}

export interface SeoCrawledPageResult {
  url: string;
  path: string;
  statusCode: number;
  redirectLocation?: string;
  latencyMs: number;
  blockedByRobots?: boolean;
  title: string;
  metaDescription: string;
  robotsMeta: string;
  canonical: string;
  h1s: string[];
  h2s: string[];
  h3s: string[];
  wordCount: number;
  imagesTotal: number;
  imagesMissingAlt: number;
  imagesDuplicateAlt: number;
  internalLinks: Array<{ href: string; anchor: string }>;
  externalLinks: Array<{ href: string; anchor: string }>;
  jsonLdTypes: string[];
  hasViewportMeta: boolean;
  error?: string;
}

export interface SeoAuditSnapshot {
  id: string;
  mode: 'full' | 'quick' | 'single' | 'scheduled';
  pagesCrawled: number;
  score: number;
  criticalCount: number;
  highCount: number;
  mediumCount: number;
  lowCount: number;
  passedCount: number;
  findings: SeoAuditFinding[];
  crawledPages?: SeoCrawledPageResult[];
  createdBy: string;
  createdAt: string;
}

export interface SeoActionTask {
  id: string;
  source: 'site_audit' | 'internal_links' | 'image_seo' | 'schema' | 'page_speed' | 'gsc' | 'manual';
  severity: SeoSeverity;
  title: string;
  description: string;
  targetUrl: string;
  entityType?: string;
  entityId?: string;
  recommendedFix?: string;
  whyItMatters?: string;
  status: 'pending' | 'completed' | 'dismissed';
  effort: 'quick' | 'medium' | 'deep';
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export type KeywordIntent = 'informational' | 'commercial' | 'transactional' | 'navigational' | 'question';

export interface SeoKeywordRecord {
  id: string;
  keyword: string;
  intent: KeywordIntent;
  source: 'provider_api' | 'csv_import' | 'gsc' | 'ai_ideation' | 'manual';
  clusterTopic: string;
  targetUrl?: string;
  notes?: string;
  searchVolume?: number | null;
  keywordDifficulty?: number | null;
  cpc?: number | null;
  lastSyncedAt?: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface SeoClusterGroup {
  primaryTopic: string;
  primaryKeyword: string;
  secondaryKeywords: string[];
  intent: KeywordIntent;
  suggestedTitle: string;
  suggestedH2s: string[];
  matchedExistingUrl: string;
  cannibalizationNote: string;
  actionRecommendation: 'create_new_article' | 'update_existing_page' | 'merge_with_pillar';
}

export interface SeoRankHistoryPoint {
  date: string;
  position: number | null;
  source: 'serp_api' | 'csv_import' | 'gsc_avg';
}

export interface SeoRankTarget {
  id: string;
  keyword: string;
  targetUrl: string;
  intent: KeywordIntent;
  country: string;
  device: 'desktop' | 'mobile';
  currentPosition?: number | null;
  previousPosition?: number | null;
  gscClicks?: number | null;
  gscImpressions?: number | null;
  gscCtr?: number | null;
  gscAvgPosition?: number | null;
  source?: string;
  lastCheckedAt?: string;
  history: SeoRankHistoryPoint[];
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export type SeoSchemaType =
  | 'Article'
  | 'BlogPosting'
  | 'HowTo'
  | 'BreadcrumbList'
  | 'Organization'
  | 'WebSite'
  | 'WebPage'
  | 'Person'
  | 'VideoObject'
  | 'FAQPage';

export interface SeoSchemaConfig {
  id: string;
  pathKey: string;
  schemaType: SeoSchemaType;
  enabled: boolean;
  jsonLdString: string;
  notes?: string;
  updatedBy: string;
  updatedAt: string;
}

export interface SeoRobotsVersion {
  id: string;
  content: string;
  label: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface SeoReportRecord {
  id: string;
  cadence: 'weekly' | 'monthly' | 'custom';
  title: string;
  dateRangeLabel: string;
  payload: Record<string, unknown>;
  createdBy: string;
  createdAt: string;
}

export interface SeoAutomationLogEntry {
  id: string;
  task: string;
  status: 'ok' | 'warning' | 'error';
  message: string;
  ranAt: string;
}

export interface SeoAutomationConfig {
  id: 'global';
  weeklyAuditEnabled: boolean;
  weeklyAuditDay: 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday';
  rankAlertDropThreshold: number;
  weeklyReportEnabled: boolean;
  monthlyReportEnabled: boolean;
  cwvCheckEnabled: boolean;
  gscSiteUrl: string;
  ga4PropertyId: string;
  lastAuditRunAt?: string;
  nextAuditRunAt?: string;
  logs: SeoAutomationLogEntry[];
  updatedBy: string;
  updatedAt: string;
}

export interface SeoIntegrationsStatusResponse {
  integrations: {
    gemini: { configured: boolean; label: string; envVar: string };
    googleOAuth: { configured: boolean; clientId: string; label: string; scopes: string[] };
  };
  usage: {
    startedAt: string;
    aiCalls: number;
    crawlRequests: number;
    gscCalls: number;
    ga4Calls: number;
    cacheHits: number;
    cacheMisses: number;
    rateLimitedCount: number;
  };
}

export interface GscRow {
  keys: string[];
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
}

export interface GscQueryResponse {
  connected: boolean;
  fetchedAt?: string;
  siteUrl?: string;
  message?: string;
  error?: string;
  dateSeries?: GscRow[];
  queries?: GscRow[];
  pages?: GscRow[];
  devices?: GscRow[];
  countries?: GscRow[];
}

export interface Ga4Row {
  dimensionValues: Array<{ value: string }>;
  metricValues: Array<{ value: string }>;
}

export interface Ga4QueryResponse {
  connected: boolean;
  fetchedAt?: string;
  propertyId?: string;
  message?: string;
  error?: string;
  dateRows?: Ga4Row[];
  landingPages?: Ga4Row[];
  channels?: Ga4Row[];
}

export interface BacklinkCsvRow {
  sourceDomain: string;
  sourceUrl: string;
  targetUrl: string;
  anchorText: string;
  relType: 'follow' | 'nofollow' | 'ugc' | 'sponsored';
  authorityScore?: number | null;
  firstSeen?: string;
  status: 'active' | 'lost' | 'new';
}

export interface AiOptimizeSuggestion {
  summaryAssessment: string;
  searchIntent: KeywordIntent | 'mixed';
  intentAlignmentNote: string;
  proposedSeoTitle: string;
  proposedMetaDescription: string;
  proposedSummary: string;
  primaryKeyword: string;
  secondaryKeywords: string[];
  recommendedHeadings: string[];
  structuralFixes: string[];
  readabilityImprovements: string[];
  missingTopicsAndSubtopics: string[];
  automotiveSpecificChecks: string[];
  generatedFaqs: Array<{ question: string; answer: string }>;
  suggestedInternalLinks: Array<{ targetUrl: string; anchorText: string; placementHint: string }>;
}

export interface ContentGapOpportunity {
  gapType:
    | 'uncovered_topic'
    | 'missing_subtopic'
    | 'incomplete_cluster'
    | 'unanswered_faq'
    | 'cannibalization_risk'
    | 'expansion_candidate'
    | 'internal_linking_gap';
  topic: string;
  reason: string;
  suggestedArticleTitle: string;
  suggestedCategory: string;
  primaryKeyword: string;
  secondaryKeywords: string[];
  suggestedOutline: string[];
  existingRelatedUrl: string;
  priority: 'high' | 'medium' | 'low';
}

export interface GapCreateArticlePrefill {
  topic: string;
  category: string;
  primaryKeyword: string;
  secondaryKeywords: string[];
  outline: string[];
}
