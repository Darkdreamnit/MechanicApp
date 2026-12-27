export type ThemeSurfaceMode = 'dark' | 'light';

export type ThemePreviewDevice = 'desktop' | 'tablet' | 'mobile';

export type ThemeManagerTab =
  | 'presets'
  | 'colors'
  | 'typography'
  | 'header'
  | 'footer'
  | 'buttons-forms'
  | 'components'
  | 'homepage'
  | 'pages'
  | 'assets'
  | 'responsive'
  | 'custom-css'
  | 'history';

export type ThemeShadowLevel = 'none' | 'sm' | 'md' | 'lg';
export type ThemeHoverEffect = 'none' | 'border' | 'lift' | 'glow';
export type ThemeImageRatio = '16/9' | '16/10' | '4/3' | '1/1';
export type ThemeContentWidth = 'narrow' | 'default' | 'wide' | 'full';

export interface ThemeFontOption {
  id: string;
  label: string;
  cssFamily: string;
  googleQuery?: string;
  category: 'sans' | 'display' | 'serif' | 'mono';
}

export const THEME_FONT_OPTIONS: ThemeFontOption[] = [
  {
    id: 'outfit',
    label: 'Outfit (Display)',
    cssFamily: '"Outfit", system-ui, -apple-system, sans-serif',
    googleQuery: 'Outfit:wght@400;500;600;700;800',
    category: 'display',
  },
  {
    id: 'dm-sans',
    label: 'DM Sans',
    cssFamily: '"DM Sans", system-ui, -apple-system, sans-serif',
    googleQuery: 'DM+Sans:ital,opsz,wght@0,9..40,400..700;1,9..40,400..700',
    category: 'sans',
  },
  {
    id: 'plus-jakarta-sans',
    label: 'Plus Jakarta Sans',
    cssFamily: '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif',
    googleQuery: 'Plus+Jakarta+Sans:wght@400;500;600;700;800',
    category: 'sans',
  },
  {
    id: 'manrope',
    label: 'Manrope',
    cssFamily: '"Manrope", system-ui, -apple-system, sans-serif',
    googleQuery: 'Manrope:wght@400;500;600;700;800',
    category: 'sans',
  },
  {
    id: 'archivo',
    label: 'Archivo (Industrial)',
    cssFamily: '"Archivo", system-ui, -apple-system, sans-serif',
    googleQuery: 'Archivo:wght@400;500;600;700;800',
    category: 'display',
  },
  {
    id: 'barlow-condensed',
    label: 'Barlow Condensed',
    cssFamily: '"Barlow Condensed", "Arial Narrow", system-ui, sans-serif',
    googleQuery: 'Barlow+Condensed:wght@500;600;700',
    category: 'display',
  },
  {
    id: 'oswald',
    label: 'Oswald (Athletic)',
    cssFamily: '"Oswald", "Arial Narrow", sans-serif',
    googleQuery: 'Oswald:wght@400;500;600;700',
    category: 'display',
  },
  {
    id: 'public-sans',
    label: 'Public Sans',
    cssFamily: '"Public Sans", system-ui, -apple-system, sans-serif',
    googleQuery: 'Public+Sans:wght@400;500;600;700',
    category: 'sans',
  },
  {
    id: 'source-serif-4',
    label: 'Source Serif 4',
    cssFamily: '"Source Serif 4", Georgia, serif',
    googleQuery: 'Source+Serif+4:wght@400;500;600;700',
    category: 'serif',
  },
  {
    id: 'jetbrains-mono',
    label: 'JetBrains Mono',
    cssFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
    googleQuery: 'JetBrains+Mono:wght@400;500;600;700',
    category: 'mono',
  },
  {
    id: 'ibm-plex-mono',
    label: 'IBM Plex Mono',
    cssFamily: '"IBM Plex Mono", ui-monospace, SFMono-Regular, monospace',
    googleQuery: 'IBM+Plex+Mono:wght@400;500;600',
    category: 'mono',
  },
  {
    id: 'system-sans',
    label: 'System UI (Web-safe)',
    cssFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    category: 'sans',
  },
  {
    id: 'georgia',
    label: 'Georgia (Web-safe Serif)',
    cssFamily: 'Georgia, Cambria, "Times New Roman", serif',
    category: 'serif',
  },
];

export interface ThemeColorsConfig {
  // Brand
  primary: string;
  secondary: string;
  accent: string;
  highlight: string;
  // Backgrounds
  bgCanvas: string;
  bgSecondary: string;
  bgSection: string;
  bgCard: string;
  bgModal: string;
  // Typography
  textMain: string;
  textSecondary: string;
  textHeading: string;
  textLink: string;
  textMuted: string;
  // Interactive
  primaryBtnBg: string;
  primaryBtnText: string;
  secondaryBtnBg: string;
  secondaryBtnText: string;
  hoverColor: string;
  activeColor: string;
  disabledColor: string;
  focusOutline: string;
  // Navigation
  headerBg: string;
  navText: string;
  navActive: string;
  dropdownBg: string;
  dropdownText: string;
  // Borders & Shadows
  borderColor: string;
  borderHoverColor: string;
  shadowColor: string;
}

export interface ThemeTypographyScale {
  baseSizePx: number;
  h1SizePx: number;
  h2SizePx: number;
  h3SizePx: number;
}

export interface ThemeTypographyConfig {
  headingFontId: string;
  bodyFontId: string;
  monoFontId: string;
  headingWeight: 500 | 600 | 700 | 800;
  bodyWeight: 400 | 500 | 600;
  lineHeight: number;
  letterSpacingEm: number;
  paragraphSpacingPx: number;
  desktop: ThemeTypographyScale;
  tablet: ThemeTypographyScale;
  mobile: ThemeTypographyScale;
}

export interface ThemeNavItemConfig {
  id: 'lookup' | 'learn' | 'diagnostics' | 'garage' | 'community';
  label: string;
  visible: boolean;
  order: number;
}

export interface ThemeHeaderConfig {
  heightPx: number;
  logoSizePx: number;
  logoPosition: 'left' | 'center';
  navAlignment: 'left' | 'center' | 'right';
  navSpacingPx: number;
  sticky: boolean;
  shadow: ThemeShadowLevel;
  mobileMenuBg: string;
  authBtnStyle: 'solid' | 'outline';
  showSearchButton: boolean;
  showThemeToggle: boolean;
  showBrandText: boolean;
  brandWordmark: string;
  navItems: ThemeNavItemConfig[];
}

export interface ThemeFooterLinkConfig {
  id: string;
  label: string;
  href: string;
  visible: boolean;
  external?: boolean;
}

export interface ThemeFooterColumnConfig {
  id: string;
  heading: string;
  visible: boolean;
  links: ThemeFooterLinkConfig[];
}

export interface ThemeFooterConfig {
  bgColor: string;
  textColor: string;
  headingColor: string;
  linkColor: string;
  showLogo: boolean;
  showSocial: boolean;
  showNewsletter: boolean;
  showSafetyNotice: boolean;
  tagline: string;
  copyrightText: string;
  paddingYPx: number;
  alignment: 'left' | 'center' | 'split';
  socialLinks: {
    youtube: string;
    instagram: string;
    facebook: string;
    x: string;
  };
  columns: ThemeFooterColumnConfig[];
}

export interface ThemeButtonsFormsConfig {
  // Buttons
  buttonShape: 'rounded' | 'sharp' | 'pill';
  buttonHeightPx: number;
  buttonWidth: 'auto' | 'full-mobile' | 'full';
  buttonPaddingXPx: number;
  buttonRadiusPx: number;
  buttonFontSizePx: number;
  buttonFontWeight: 500 | 600 | 700;
  buttonBorderWidth: number;
  buttonHoverAnim: 'none' | 'lift' | 'brighten';
  buttonShadow: ThemeShadowLevel;
  // Forms
  inputBg: string;
  inputBorder: string;
  inputText: string;
  placeholderColor: string;
  focusRingColor: string;
  inputHeightPx: number;
  inputRadiusPx: number;
  labelColor: string;
  errorColor: string;
  successColor: string;
}

export type ThemeComponentKey =
  | 'contentCard'
  | 'guideCard'
  | 'articleCard'
  | 'vehicleCard'
  | 'diagnosticCard'
  | 'searchCard'
  | 'communityCard'
  | 'categoryCard'
  | 'featureCard'
  | 'pricingCard'
  | 'statBlock'
  | 'ctaBanner'
  | 'alertBox'
  | 'badge'
  | 'tabBar'
  | 'accordion'
  | 'table'
  | 'modal'
  | 'sidebar';

export interface ThemeComponentStyle {
  label: string;
  radiusPx: number;
  borderWidth: number;
  paddingPx: number;
  spacingPx: number;
  shadow: ThemeShadowLevel;
  hoverEffect: ThemeHoverEffect;
  imageRatio: ThemeImageRatio;
  bgOverride: string;
  borderOverride: string;
}

export interface ThemeHomepageSectionItem {
  id: string;
  label: string;
  heading: string;
  description: string;
  enabled: boolean;
  order: number;
  bgOverride: string;
  width: ThemeContentWidth;
  spacingYPx: number;
  columns: 1 | 2 | 3 | 4;
}

export interface ThemeHomepageConfig {
  heroEnabled: boolean;
  heroHeadline: string;
  heroSubtitle: string;
  heroImageUrl: string;
  heroOverlayOpacity: number;
  heroAlign: 'left' | 'center';
  heroSearchRadiusPx: number;
  showHeroStats: boolean;
  ctaPrimaryLabel: string;
  ctaSecondaryLabel: string;
  promoBanner: {
    enabled: boolean;
    text: string;
    linkLabel: string;
    linkHref: string;
    bgColor: string;
    textColor: string;
  };
  sections: ThemeHomepageSectionItem[];
}

export type ThemePageLayoutId =
  | 'home'
  | 'guides'
  | 'guide-detail'
  | 'tips'
  | 'articles'
  | 'diagnostics'
  | 'obd-codes'
  | 'maintenance'
  | 'garage'
  | 'community'
  | 'login'
  | 'register'
  | 'dashboard'
  | 'contact';

export interface ThemePageSectionToggle {
  id: string;
  label: string;
  enabled: boolean;
  order: number;
}

export interface ThemePageLayoutConfig {
  id: ThemePageLayoutId;
  label: string;
  description: string;
  contentWidth: ThemeContentWidth;
  sectionGapPx: number;
  columns: 1 | 2 | 3 | 4;
  showHeaderBanner: boolean;
  bgOverride: string;
  customHeading: string;
  customDescription: string;
  imagePlacement: 'top' | 'left' | 'right' | 'hidden';
  sections: ThemePageSectionToggle[];
}

export interface ThemeAssetsConfig {
  logoUrl: string;
  altLogoUrl: string;
  faviconUrl: string;
  heroBgUrl: string;
  sectionBgUrl: string;
  defaultArticleImageUrl: string;
  defaultGuideImageUrl: string;
  defaultVehicleImageUrl: string;
  promoBannerImageUrl: string;
  ogImageUrl: string;
}

export interface ThemeBreakpointConfig {
  contentMaxWidthPx: number;
  sectionPaddingPx: number;
  cardGapPx: number;
  gridColumns: 1 | 2 | 3 | 4;
  imageHeightPx: number;
  showHeroImage: boolean;
  showHeaderSearch: boolean;
}

export interface ThemeResponsiveConfig {
  desktop: ThemeBreakpointConfig;
  tablet: ThemeBreakpointConfig;
  mobile: ThemeBreakpointConfig;
}

export interface ThemeGlobalTokens {
  radiusSmPx: number;
  radiusMdPx: number;
  radiusLgPx: number;
  spacingUnitPx: number;
  shadowStrength: number; // 0..100
}

export interface ThemeCustomCssConfig {
  enabled: boolean;
  scope: 'public' | 'global';
  css: string;
}

export interface SiteThemeConfig {
  version: number;
  presetId: string;
  name: string;
  mode: ThemeSurfaceMode;
  colors: ThemeColorsConfig;
  typography: ThemeTypographyConfig;
  header: ThemeHeaderConfig;
  footer: ThemeFooterConfig;
  buttonsForms: ThemeButtonsFormsConfig;
  components: Record<ThemeComponentKey, ThemeComponentStyle>;
  homepage: ThemeHomepageConfig;
  assets: ThemeAssetsConfig;
  responsive: ThemeResponsiveConfig;
  tokens: ThemeGlobalTokens;
  customCss: ThemeCustomCssConfig;
  updatedAt?: string;
  updatedBy?: string;
}

export interface SavedThemePresetDoc {
  id: string;
  name: string;
  description: string;
  kind: 'theme' | 'palette';
  configJson: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ThemeVersionSnapshotDoc {
  id: string;
  label: string;
  summary: string;
  configJson: string;
  customCssJson?: string;
  publishedBy: string;
  publishedByName: string;
  createdAt: string;
}

export interface ThemePresetDefinition {
  id: string;
  name: string;
  tagline: string;
  mode: ThemeSurfaceMode;
  swatches: [string, string, string, string];
  colors: ThemeColorsConfig;
}

export const THEME_COMPONENT_LABELS: Record<ThemeComponentKey, string> = {
  contentCard: 'Content Cards',
  guideCard: 'Repair Guide Cards',
  articleCard: 'Article Cards',
  vehicleCard: 'Vehicle Cards',
  diagnosticCard: 'Diagnostic Result Cards',
  searchCard: 'Search Result Cards',
  communityCard: 'Community Discussion Cards',
  categoryCard: 'Category Cards',
  featureCard: 'Feature Cards',
  pricingCard: 'Pricing Cards',
  statBlock: 'Statistics Sections',
  ctaBanner: 'Call-to-Action Sections',
  alertBox: 'Alert Boxes',
  badge: 'Badges',
  tabBar: 'Tabs',
  accordion: 'Accordions',
  table: 'Tables',
  modal: 'Modals',
  sidebar: 'Sidebars',
};

function makeDefaultComponentStyle(
  label: string,
  overrides: Partial<ThemeComponentStyle> = {},
): ThemeComponentStyle {
  return {
    label,
    radiusPx: 16,
    borderWidth: 1,
    paddingPx: 20,
    spacingPx: 16,
    shadow: 'none',
    hoverEffect: 'border',
    imageRatio: '16/10',
    bgOverride: '',
    borderOverride: '',
    ...overrides,
  };
}

export function createDefaultComponents(): Record<ThemeComponentKey, ThemeComponentStyle> {
  return {
    contentCard: makeDefaultComponentStyle('Content Cards'),
    guideCard: makeDefaultComponentStyle('Repair Guide Cards', { hoverEffect: 'lift', imageRatio: '16/9' }),
    articleCard: makeDefaultComponentStyle('Article Cards', { imageRatio: '16/10', paddingPx: 16 }),
    vehicleCard: makeDefaultComponentStyle('Vehicle Cards', { paddingPx: 18 }),
    diagnosticCard: makeDefaultComponentStyle('Diagnostic Result Cards', { paddingPx: 18 }),
    searchCard: makeDefaultComponentStyle('Search Result Cards', { radiusPx: 12, paddingPx: 14 }),
    communityCard: makeDefaultComponentStyle('Community Discussion Cards', { paddingPx: 18 }),
    categoryCard: makeDefaultComponentStyle('Category Cards', { paddingPx: 16 }),
    featureCard: makeDefaultComponentStyle('Feature Cards', { paddingPx: 20 }),
    pricingCard: makeDefaultComponentStyle('Pricing Cards', { radiusPx: 20, paddingPx: 24, shadow: 'sm' }),
    statBlock: makeDefaultComponentStyle('Statistics Sections', { radiusPx: 14, paddingPx: 16 }),
    ctaBanner: makeDefaultComponentStyle('Call-to-Action Sections', { radiusPx: 24, paddingPx: 28 }),
    alertBox: makeDefaultComponentStyle('Alert Boxes', { radiusPx: 12, paddingPx: 14, hoverEffect: 'none' }),
    badge: makeDefaultComponentStyle('Badges', { radiusPx: 6, paddingPx: 6, hoverEffect: 'none' }),
    tabBar: makeDefaultComponentStyle('Tabs', { radiusPx: 10, paddingPx: 8, hoverEffect: 'none' }),
    accordion: makeDefaultComponentStyle('Accordions', { radiusPx: 12, paddingPx: 16, hoverEffect: 'none' }),
    table: makeDefaultComponentStyle('Tables', { radiusPx: 14, paddingPx: 12, hoverEffect: 'none' }),
    modal: makeDefaultComponentStyle('Modals', { radiusPx: 20, paddingPx: 24, shadow: 'lg', hoverEffect: 'none' }),
    sidebar: makeDefaultComponentStyle('Sidebars', { radiusPx: 16, paddingPx: 16, hoverEffect: 'none' }),
  };
}

export const DEFAULT_HOMEPAGE_THEME_SECTIONS: ThemeHomepageSectionItem[] = [
  {
    id: 'quick_access',
    label: 'Quick Access Dashboard',
    heading: 'Quick Access Dashboard',
    description: 'Jump directly to diagnostics, repair guides, maintenance logs, and tools.',
    enabled: true,
    order: 0,
    bgOverride: '',
    width: 'default',
    spacingYPx: 20,
    columns: 3,
  },
  {
    id: 'featured_guides',
    label: 'Featured Guides (Pinned)',
    heading: 'Featured Repair Guides',
    description: 'Editor-pinned step-by-step repair guides.',
    enabled: true,
    order: 1,
    bgOverride: '',
    width: 'default',
    spacingYPx: 16,
    columns: 3,
  },
  {
    id: 'common_problems',
    label: 'Popular Vehicle Problems',
    heading: 'Common Vehicle Problems',
    description: 'Explore possible causes, warning signs, and safe diagnostic checks.',
    enabled: true,
    order: 2,
    bgOverride: '',
    width: 'default',
    spacingYPx: 20,
    columns: 4,
  },
  {
    id: 'learning_center',
    label: 'Automotive Tips & Learning Center',
    heading: 'Automotive Learning Center',
    description: 'Friendly explanations of car systems, tools, and smart maintenance habits.',
    enabled: true,
    order: 3,
    bgOverride: '',
    width: 'default',
    spacingYPx: 20,
    columns: 3,
  },
  {
    id: 'community',
    label: 'Community Preview',
    heading: 'Community Garage',
    description: 'Recent troubleshooting questions and answers from fellow car owners.',
    enabled: true,
    order: 4,
    bgOverride: '',
    width: 'default',
    spacingYPx: 20,
    columns: 2,
  },
  {
    id: 'polls_requests',
    label: 'Polls & Feature Requests',
    heading: 'Community Polls & Roadmap',
    description: 'Vote on upcoming guides and tools.',
    enabled: true,
    order: 5,
    bgOverride: '',
    width: 'default',
    spacingYPx: 16,
    columns: 2,
  },
  {
    id: 'sponsor_slot',
    label: 'Promotional / Sponsor Banner',
    heading: 'Featured Partner',
    description: 'Optional promotional slot managed in Admin.',
    enabled: false,
    order: 6,
    bgOverride: '',
    width: 'default',
    spacingYPx: 16,
    columns: 1,
  },
  {
    id: 'newsletter',
    label: 'Newsletter Section',
    heading: 'Practical Car Tips & New Repair Guides',
    description: 'Sign up to receive seasonal maintenance reminders, beginner troubleshooting walkthroughs, and newly published repair tutorials.',
    enabled: true,
    order: 7,
    bgOverride: '',
    width: 'default',
    spacingYPx: 24,
    columns: 1,
  },
  {
    id: 'curated_collections',
    label: 'Curated Guide Collections',
    heading: 'Curated Repair Collections',
    description: 'Multi-guide learning bundles.',
    enabled: true,
    order: 8,
    bgOverride: '',
    width: 'default',
    spacingYPx: 16,
    columns: 2,
  },
];

export const DEFAULT_PAGE_LAYOUTS: ThemePageLayoutConfig[] = [
  {
    id: 'home',
    label: 'Homepage',
    description: 'Landing hero, smart vehicle search, and discovery shelves.',
    contentWidth: 'default',
    sectionGapPx: 48,
    columns: 3,
    showHeaderBanner: true,
    bgOverride: '',
    customHeading: '',
    customDescription: '',
    imagePlacement: 'top',
    sections: [
      { id: 'hero', label: 'Hero & Vehicle Search', enabled: true, order: 0 },
      { id: 'quick_access', label: 'Quick Access Cards', enabled: true, order: 1 },
      { id: 'common_problems', label: 'Common Problems', enabled: true, order: 2 },
      { id: 'learning_center', label: 'Automotive Tips', enabled: true, order: 3 },
      { id: 'community', label: 'Community Preview', enabled: true, order: 4 },
      { id: 'newsletter', label: 'Newsletter Signup', enabled: true, order: 5 },
    ],
  },
  {
    id: 'guides',
    label: 'Repair Guide Listing',
    description: 'Searchable catalog of published step-by-step repair guides.',
    contentWidth: 'default',
    sectionGapPx: 24,
    columns: 3,
    showHeaderBanner: true,
    bgOverride: '',
    customHeading: '',
    customDescription: '',
    imagePlacement: 'top',
    sections: [
      { id: 'filters', label: 'Search & Filter Bar', enabled: true, order: 0 },
      { id: 'grid', label: 'Repair Guide Cards', enabled: true, order: 1 },
      { id: 'cta', label: 'Post a Fix Prompt', enabled: true, order: 2 },
    ],
  },
  {
    id: 'guide-detail',
    label: 'Individual Repair Guide',
    description: 'Full guide reader view with tools, parts, steps, and comments.',
    contentWidth: 'narrow',
    sectionGapPx: 28,
    columns: 1,
    showHeaderBanner: true,
    bgOverride: '',
    customHeading: '',
    customDescription: '',
    imagePlacement: 'top',
    sections: [
      { id: 'header', label: 'Title & Metadata', enabled: true, order: 0 },
      { id: 'tools_parts', label: 'Tools & Parts Checklist', enabled: true, order: 1 },
      { id: 'steps', label: 'Step-by-Step Instructions', enabled: true, order: 2 },
      { id: 'faqs', label: 'FAQs & Tips', enabled: true, order: 3 },
      { id: 'comments', label: 'Q&A Comments', enabled: true, order: 4 },
    ],
  },
  {
    id: 'tips',
    label: 'Automotive Tips',
    description: 'Learning center overview and category browsing.',
    contentWidth: 'default',
    sectionGapPx: 28,
    columns: 3,
    showHeaderBanner: true,
    bgOverride: '',
    customHeading: '',
    customDescription: '',
    imagePlacement: 'top',
    sections: [
      { id: 'featured', label: 'Featured Articles', enabled: true, order: 0 },
      { id: 'categories', label: 'Topic Categories', enabled: true, order: 1 },
      { id: 'glossary', label: 'FAQ & Glossary', enabled: true, order: 2 },
    ],
  },
  {
    id: 'articles',
    label: 'Article Pages',
    description: 'Long-form automotive education article reading layout.',
    contentWidth: 'narrow',
    sectionGapPx: 24,
    columns: 1,
    showHeaderBanner: true,
    bgOverride: '',
    customHeading: '',
    customDescription: '',
    imagePlacement: 'top',
    sections: [
      { id: 'cover', label: 'Cover Image', enabled: true, order: 0 },
      { id: 'body', label: 'Article Content', enabled: true, order: 1 },
      { id: 'related', label: 'Related Articles', enabled: true, order: 2 },
    ],
  },
  {
    id: 'diagnostics',
    label: 'Diagnostic Center',
    description: 'Symptom troubleshooting hubs and warning light guides.',
    contentWidth: 'default',
    sectionGapPx: 28,
    columns: 3,
    showHeaderBanner: true,
    bgOverride: '',
    customHeading: '',
    customDescription: '',
    imagePlacement: 'top',
    sections: [
      { id: 'search', label: 'Symptom Search', enabled: true, order: 0 },
      { id: 'topics', label: 'Diagnostic Topic Grid', enabled: true, order: 1 },
      { id: 'safety', label: 'Safety Advisory', enabled: true, order: 2 },
    ],
  },
  {
    id: 'obd-codes',
    label: 'Trouble Code Pages',
    description: 'OBD-II fault code lookup and detail pages.',
    contentWidth: 'default',
    sectionGapPx: 24,
    columns: 2,
    showHeaderBanner: true,
    bgOverride: '',
    customHeading: '',
    customDescription: '',
    imagePlacement: 'hidden',
    sections: [
      { id: 'lookup', label: 'Code Search Bar', enabled: true, order: 0 },
      { id: 'results', label: 'Code Definitions & Causes', enabled: true, order: 1 },
      { id: 'guides', label: 'Related Repair Guides', enabled: true, order: 2 },
    ],
  },
  {
    id: 'maintenance',
    label: 'Maintenance Pages',
    description: 'Service intervals, fluid trackers, and reminder checklists.',
    contentWidth: 'default',
    sectionGapPx: 24,
    columns: 2,
    showHeaderBanner: true,
    bgOverride: '',
    customHeading: '',
    customDescription: '',
    imagePlacement: 'hidden',
    sections: [
      { id: 'selector', label: 'Vehicle Selector', enabled: true, order: 0 },
      { id: 'intervals', label: 'Interval Schedule', enabled: true, order: 1 },
      { id: 'logbook', label: 'Service Logbook', enabled: true, order: 2 },
    ],
  },
  {
    id: 'garage',
    label: 'My Garage',
    description: 'Saved vehicles, bookmarks, and DIY savings tracker.',
    contentWidth: 'default',
    sectionGapPx: 24,
    columns: 2,
    showHeaderBanner: true,
    bgOverride: '',
    customHeading: '',
    customDescription: '',
    imagePlacement: 'left',
    sections: [
      { id: 'cars', label: 'Saved Vehicles', enabled: true, order: 0 },
      { id: 'saved', label: 'Saved Diagnostics & Guides', enabled: true, order: 1 },
      { id: 'savings', label: 'DIY Savings Summary', enabled: true, order: 2 },
    ],
  },
  {
    id: 'community',
    label: 'Community',
    description: 'Q&A troubleshooting board and Top Wrench leaderboard.',
    contentWidth: 'default',
    sectionGapPx: 24,
    columns: 2,
    showHeaderBanner: true,
    bgOverride: '',
    customHeading: '',
    customDescription: '',
    imagePlacement: 'hidden',
    sections: [
      { id: 'questions', label: 'Open Questions', enabled: true, order: 0 },
      { id: 'polls', label: 'Polls & Requests', enabled: true, order: 1 },
      { id: 'leaderboard', label: 'Top Wrench Preview', enabled: true, order: 2 },
    ],
  },
  {
    id: 'login',
    label: 'Login',
    description: 'Member sign-in dialog layout.',
    contentWidth: 'narrow',
    sectionGapPx: 20,
    columns: 1,
    showHeaderBanner: false,
    bgOverride: '',
    customHeading: '',
    customDescription: '',
    imagePlacement: 'hidden',
    sections: [
      { id: 'form', label: 'Sign In Form', enabled: true, order: 0 },
      { id: 'oauth', label: 'Google Sign In', enabled: true, order: 1 },
    ],
  },
  {
    id: 'register',
    label: 'Registration',
    description: 'New account onboarding dialog layout.',
    contentWidth: 'narrow',
    sectionGapPx: 20,
    columns: 1,
    showHeaderBanner: false,
    bgOverride: '',
    customHeading: '',
    customDescription: '',
    imagePlacement: 'hidden',
    sections: [
      { id: 'form', label: 'Create Account Form', enabled: true, order: 0 },
      { id: 'role', label: 'Account Type Selection', enabled: true, order: 1 },
    ],
  },
  {
    id: 'dashboard',
    label: 'User Dashboard',
    description: 'Member profile, reputation, guides, and engagement panel.',
    contentWidth: 'default',
    sectionGapPx: 24,
    columns: 2,
    showHeaderBanner: true,
    bgOverride: '',
    customHeading: '',
    customDescription: '',
    imagePlacement: 'left',
    sections: [
      { id: 'profile', label: 'Profile Overview', enabled: true, order: 0 },
      { id: 'guides', label: 'My Published Guides', enabled: true, order: 1 },
      { id: 'engagement', label: 'Notifications & Activity', enabled: true, order: 2 },
    ],
  },
  {
    id: 'contact',
    label: 'Contact Page',
    description: 'Support ticket and vehicle suggestion form modal.',
    contentWidth: 'narrow',
    sectionGapPx: 20,
    columns: 1,
    showHeaderBanner: true,
    bgOverride: '',
    customHeading: '',
    customDescription: '',
    imagePlacement: 'hidden',
    sections: [
      { id: 'form', label: 'Support Ticket Form', enabled: true, order: 0 },
      { id: 'details', label: 'Contact Details', enabled: true, order: 1 },
    ],
  },
];

export const BUILT_IN_THEME_PRESETS: ThemePresetDefinition[] = [
  {
    id: 'automotive-performance',
    name: 'Automotive Performance',
    tagline: 'Dark charcoal with racing-inspired orange accents.',
    mode: 'dark',
    swatches: ['#0B0D10', '#131720', '#F97316', '#3B82F6'],
    colors: {
      primary: '#F97316',
      secondary: '#3B82F6',
      accent: '#F97316',
      highlight: '#FDBA74',
      bgCanvas: '#0B0D10',
      bgSecondary: '#0F131B',
      bgSection: '#11151E',
      bgCard: '#131720',
      bgModal: '#161B26',
      textMain: '#F1F5F9',
      textSecondary: '#CBD5E1',
      textHeading: '#FFFFFF',
      textLink: '#60A5FA',
      textMuted: '#94A3B8',
      primaryBtnBg: '#F97316',
      primaryBtnText: '#0B0D10',
      secondaryBtnBg: '#1D2432',
      secondaryBtnText: '#F1F5F9',
      hoverColor: '#EA580C',
      activeColor: '#C2410C',
      disabledColor: '#334155',
      focusOutline: '#3B82F6',
      headerBg: '#0B0D10',
      navText: '#94A3B8',
      navActive: '#FFFFFF',
      dropdownBg: '#131720',
      dropdownText: '#E2E8F0',
      borderColor: '#252D3D',
      borderHoverColor: '#3B475E',
      shadowColor: '#000000',
    },
  },
  {
    id: 'professional-garage',
    name: 'Professional Garage',
    tagline: 'Deep navy slate with crisp engineering blue accents.',
    mode: 'dark',
    swatches: ['#0A1220', '#111C30', '#3B82F6', '#38BDF8'],
    colors: {
      primary: '#3B82F6',
      secondary: '#0EA5E9',
      accent: '#3B82F6',
      highlight: '#93C5FD',
      bgCanvas: '#0A1220',
      bgSecondary: '#0E182B',
      bgSection: '#101B30',
      bgCard: '#111C30',
      bgModal: '#15233B',
      textMain: '#F1F5F9',
      textSecondary: '#CBD5E1',
      textHeading: '#FFFFFF',
      textLink: '#38BDF8',
      textMuted: '#94A3B8',
      primaryBtnBg: '#3B82F6',
      primaryBtnText: '#FFFFFF',
      secondaryBtnBg: '#1B2B47',
      secondaryBtnText: '#E2E8F0',
      hoverColor: '#2563EB',
      activeColor: '#1D4ED8',
      disabledColor: '#334155',
      focusOutline: '#38BDF8',
      headerBg: '#0A1220',
      navText: '#94A3B8',
      navActive: '#FFFFFF',
      dropdownBg: '#111C30',
      dropdownText: '#E2E8F0',
      borderColor: '#213352',
      borderHoverColor: '#33507D',
      shadowColor: '#030712',
    },
  },
  {
    id: 'modern-automotive',
    name: 'Modern Automotive',
    tagline: 'Clean bright canvas with charcoal typography and orange accents.',
    mode: 'light',
    swatches: ['#F5F7FA', '#FFFFFF', '#1E293B', '#EA580C'],
    colors: {
      primary: '#EA580C',
      secondary: '#1E293B',
      accent: '#EA580C',
      highlight: '#C2410C',
      bgCanvas: '#F5F7FA',
      bgSecondary: '#EDF1F6',
      bgSection: '#FFFFFF',
      bgCard: '#FFFFFF',
      bgModal: '#FFFFFF',
      textMain: '#1E293B',
      textSecondary: '#334155',
      textHeading: '#0F172A',
      textLink: '#2563EB',
      textMuted: '#64748B',
      primaryBtnBg: '#EA580C',
      primaryBtnText: '#FFFFFF',
      secondaryBtnBg: '#E2E8F0',
      secondaryBtnText: '#0F172A',
      hoverColor: '#C2410C',
      activeColor: '#9A3412',
      disabledColor: '#CBD5E1',
      focusOutline: '#EA580C',
      headerBg: '#FFFFFF',
      navText: '#475569',
      navActive: '#0F172A',
      dropdownBg: '#FFFFFF',
      dropdownText: '#1E293B',
      borderColor: '#CBD5E1',
      borderHoverColor: '#94A3B8',
      shadowColor: '#0F172A',
    },
  },
  {
    id: 'premium-automotive',
    name: 'Premium Automotive',
    tagline: 'Obsidian black with refined metallic silver and warm amber accents.',
    mode: 'dark',
    swatches: ['#08080A', '#121216', '#D4A359', '#A1A1AA'],
    colors: {
      primary: '#D4A359',
      secondary: '#A1A1AA',
      accent: '#D4A359',
      highlight: '#E9C893',
      bgCanvas: '#08080A',
      bgSecondary: '#0E0E12',
      bgSection: '#111115',
      bgCard: '#141418',
      bgModal: '#18181D',
      textMain: '#F4F4F5',
      textSecondary: '#D4D4D8',
      textHeading: '#FFFFFF',
      textLink: '#E9C893',
      textMuted: '#A1A1AA',
      primaryBtnBg: '#D4A359',
      primaryBtnText: '#09090B',
      secondaryBtnBg: '#232329',
      secondaryBtnText: '#F4F4F5',
      hoverColor: '#C28F44',
      activeColor: '#A67835',
      disabledColor: '#3F3F46',
      focusOutline: '#D4A359',
      headerBg: '#08080A',
      navText: '#A1A1AA',
      navActive: '#FFFFFF',
      dropdownBg: '#141418',
      dropdownText: '#F4F4F5',
      borderColor: '#27272E',
      borderHoverColor: '#3F3F4A',
      shadowColor: '#000000',
    },
  },
  {
    id: 'technical-diagnostics',
    name: 'Technical Diagnostics',
    tagline: 'Precision dark slate interface with electric blue readouts.',
    mode: 'dark',
    swatches: ['#070D14', '#0F1824', '#0EA5E9', '#22D3EE'],
    colors: {
      primary: '#0EA5E9',
      secondary: '#22D3EE',
      accent: '#0EA5E9',
      highlight: '#7DD3FC',
      bgCanvas: '#070D14',
      bgSecondary: '#0C141F',
      bgSection: '#0D1724',
      bgCard: '#0F1824',
      bgModal: '#132030',
      textMain: '#E2E8F0',
      textSecondary: '#CBD5E1',
      textHeading: '#F8FAFC',
      textLink: '#38BDF8',
      textMuted: '#94A3B8',
      primaryBtnBg: '#0EA5E9',
      primaryBtnText: '#04111D',
      secondaryBtnBg: '#19293D',
      secondaryBtnText: '#E2E8F0',
      hoverColor: '#0284C7',
      activeColor: '#0369A1',
      disabledColor: '#334155',
      focusOutline: '#22D3EE',
      headerBg: '#070D14',
      navText: '#94A3B8',
      navActive: '#F8FAFC',
      dropdownBg: '#0F1824',
      dropdownText: '#E2E8F0',
      borderColor: '#1E324A',
      borderHoverColor: '#2D4A6D',
      shadowColor: '#000000',
    },
  },
  {
    id: 'minimalist-workshop',
    name: 'Minimalist Workshop',
    tagline: 'Soft light surfaces with muted steel-blue and slate tones.',
    mode: 'light',
    swatches: ['#F4F5F6', '#FFFFFF', '#334155', '#0F766E'],
    colors: {
      primary: '#0F766E',
      secondary: '#334155',
      accent: '#0F766E',
      highlight: '#14B8A6',
      bgCanvas: '#F4F5F6',
      bgSecondary: '#EAECEF',
      bgSection: '#FFFFFF',
      bgCard: '#FFFFFF',
      bgModal: '#FFFFFF',
      textMain: '#1E293B',
      textSecondary: '#475569',
      textHeading: '#0F172A',
      textLink: '#0F766E',
      textMuted: '#64748B',
      primaryBtnBg: '#0F766E',
      primaryBtnText: '#FFFFFF',
      secondaryBtnBg: '#E2E8F0',
      secondaryBtnText: '#1E293B',
      hoverColor: '#115E59',
      activeColor: '#134E4A',
      disabledColor: '#CBD5E1',
      focusOutline: '#0F766E',
      headerBg: '#FFFFFF',
      navText: '#475569',
      navActive: '#0F172A',
      dropdownBg: '#FFFFFF',
      dropdownText: '#1E293B',
      borderColor: '#D1D5DB',
      borderHoverColor: '#9CA3AF',
      shadowColor: '#0F172A',
    },
  },
];

export const DEFAULT_THEME_CONFIG: SiteThemeConfig = {
  version: 1,
  presetId: 'automotive-performance',
  name: 'Automotive Performance',
  mode: 'dark',
  colors: { ...BUILT_IN_THEME_PRESETS[0].colors },
  typography: {
    headingFontId: 'outfit',
    bodyFontId: 'dm-sans',
    monoFontId: 'jetbrains-mono',
    headingWeight: 700,
    bodyWeight: 400,
    lineHeight: 1.55,
    letterSpacingEm: 0,
    paragraphSpacingPx: 14,
    desktop: { baseSizePx: 16, h1SizePx: 44, h2SizePx: 26, h3SizePx: 18 },
    tablet: { baseSizePx: 15, h1SizePx: 36, h2SizePx: 24, h3SizePx: 17 },
    mobile: { baseSizePx: 15, h1SizePx: 28, h2SizePx: 22, h3SizePx: 16 },
  },
  header: {
    heightPx: 64,
    logoSizePx: 20,
    logoPosition: 'left',
    navAlignment: 'center',
    navSpacingPx: 24,
    sticky: true,
    shadow: 'none',
    mobileMenuBg: '#131720',
    authBtnStyle: 'solid',
    showSearchButton: true,
    showThemeToggle: true,
    showBrandText: true,
    brandWordmark: 'WrenchItGuide',
    navItems: [
      { id: 'lookup', label: 'Home', visible: true, order: 0 },
      { id: 'learn', label: 'Guides', visible: true, order: 1 },
      { id: 'diagnostics', label: 'Diagnostics', visible: true, order: 2 },
      { id: 'garage', label: 'My Garage', visible: true, order: 3 },
      { id: 'community', label: 'Community', visible: true, order: 4 },
    ],
  },
  footer: {
    bgColor: '#0B0D10',
    textColor: '#94A3B8',
    headingColor: '#E2E8F0',
    linkColor: '#94A3B8',
    showLogo: true,
    showSocial: true,
    showNewsletter: false,
    showSafetyNotice: true,
    tagline: 'Community Vehicle Diagnostics & Photo Repair Guides',
    copyrightText: '© WrenchItGuide. All rights reserved.',
    paddingYPx: 28,
    alignment: 'split',
    socialLinks: {
      youtube: '',
      instagram: '',
      facebook: '',
      x: '',
    },
    columns: [
      {
        id: 'col-explore',
        heading: 'Explore',
        visible: true,
        links: [
          { id: 'fl-lookup', label: 'Vehicle Lookup', href: '/', visible: true },
          { id: 'fl-guides', label: 'Repair Guides', href: '/guides', visible: true },
          { id: 'fl-diagnostics', label: 'Diagnostics', href: '/diagnostics', visible: true },
          { id: 'fl-obd', label: 'OBD2 Codes', href: '/obd-codes', visible: true },
        ],
      },
      {
        id: 'col-resources',
        heading: 'Resources',
        visible: true,
        links: [
          { id: 'fl-tips', label: 'Automotive Tips', href: '/tips', visible: true },
          { id: 'fl-parts', label: 'Parts & Tools', href: '/parts-tools', visible: true },
          { id: 'fl-garage', label: 'My Garage', href: '/garage', visible: true },
          { id: 'fl-help', label: 'Needs Help', href: '/needs-help', visible: true },
        ],
      },
      {
        id: 'col-legal',
        heading: 'Site',
        visible: true,
        links: [
          { id: 'fl-leaderboard', label: 'Top Wrench', href: '/leaderboard', visible: true },
          { id: 'fl-terms', label: 'Terms of Service', href: '/terms', visible: true },
          { id: 'fl-privacy', label: 'Privacy Policy', href: '/privacy', visible: true },
        ],
      },
    ],
  },
  buttonsForms: {
    buttonShape: 'rounded',
    buttonHeightPx: 42,
    buttonWidth: 'auto',
    buttonPaddingXPx: 16,
    buttonRadiusPx: 12,
    buttonFontSizePx: 14,
    buttonFontWeight: 600,
    buttonBorderWidth: 0,
    buttonHoverAnim: 'brighten',
    buttonShadow: 'none',
    inputBg: '#0B0D10',
    inputBorder: '#2A3346',
    inputText: '#F1F5F9',
    placeholderColor: '#64748B',
    focusRingColor: '#3B82F6',
    inputHeightPx: 44,
    inputRadiusPx: 12,
    labelColor: '#CBD5E1',
    errorColor: '#F87171',
    successColor: '#34D399',
  },
  components: createDefaultComponents(),
  homepage: {
    heroEnabled: true,
    heroHeadline: 'Your Guide to Smarter Car Repairs.',
    heroSubtitle:
      'Diagnose problems, learn how to make repairs, and keep your vehicle running smoothly with practical automotive guides and tools.',
    heroImageUrl: '',
    heroOverlayOpacity: 75,
    heroAlign: 'left',
    heroSearchRadiusPx: 12,
    showHeroStats: true,
    ctaPrimaryLabel: 'Find a Repair Guide',
    ctaSecondaryLabel: 'Open Diagnostic Center',
    promoBanner: {
      enabled: false,
      text: '',
      linkLabel: 'Learn more',
      linkHref: '/guides',
      bgColor: '#F97316',
      textColor: '#0B0D10',
    },
    sections: DEFAULT_HOMEPAGE_THEME_SECTIONS.map((s) => ({ ...s })),
  },
  assets: {
    logoUrl: '',
    altLogoUrl: '',
    faviconUrl: '',
    heroBgUrl: '',
    sectionBgUrl: '',
    defaultArticleImageUrl: '',
    defaultGuideImageUrl: '',
    defaultVehicleImageUrl: '',
    promoBannerImageUrl: '',
    ogImageUrl: '',
  },
  responsive: {
    desktop: {
      contentMaxWidthPx: 1280,
      sectionPaddingPx: 24,
      cardGapPx: 16,
      gridColumns: 3,
      imageHeightPx: 200,
      showHeroImage: true,
      showHeaderSearch: true,
    },
    tablet: {
      contentMaxWidthPx: 960,
      sectionPaddingPx: 20,
      cardGapPx: 14,
      gridColumns: 2,
      imageHeightPx: 180,
      showHeroImage: true,
      showHeaderSearch: true,
    },
    mobile: {
      contentMaxWidthPx: 480,
      sectionPaddingPx: 14,
      cardGapPx: 12,
      gridColumns: 1,
      imageHeightPx: 160,
      showHeroImage: true,
      showHeaderSearch: true,
    },
  },
  tokens: {
    radiusSmPx: 8,
    radiusMdPx: 12,
    radiusLgPx: 16,
    spacingUnitPx: 4,
    shadowStrength: 35,
  },
  customCss: {
    enabled: false,
    scope: 'public',
    css: '',
  },
};
