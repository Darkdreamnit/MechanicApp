import {
  DEFAULT_THEME_CONFIG,
  type SiteThemeConfig,
  THEME_FONT_OPTIONS,
  type ThemeShadowLevel,
} from '../types/themeManager';

const HEX_COLOR_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const FONT_LINK_ELEMENT_ID = 'wig-dynamic-theme-fonts';
const THEME_STYLE_ELEMENT_ID = 'wig-dynamic-theme-vars';
const CUSTOM_CSS_ELEMENT_ID = 'wig-dynamic-custom-css';

export function isValidHexColor(value: string): boolean {
  return HEX_COLOR_RE.test(value.trim());
}

export function normalizeHex(value: string, fallback = '#000000'): string {
  const clean = value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(clean)) return clean.toUpperCase();
  const short = clean.match(/^#([0-9a-fA-F])([0-9a-fA-F])([0-9a-fA-F])$/);
  if (short) {
    return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`.toUpperCase();
  }
  return fallback;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const norm = normalizeHex(hex, '');
  if (!norm) return null;
  const num = parseInt(norm.slice(1), 16);
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(Number(n) || 0)));
  const toHex = (n: number) => clamp(n).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export function hexToRgba(hex: string, alpha: number): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return `rgba(0,0,0,${alpha})`;
  const clamped = Math.max(0, Math.min(1, alpha));
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${clamped})`;
}

export function relativeLuminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  const channel = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b);
}

export function getContrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return Number(((hi + 0.05) / (lo + 0.05)).toFixed(2));
}

export function isSafeAssetUrl(url: string): boolean {
  const trimmed = (url || '').trim();
  if (!trimmed) return false;
  if (/^https:\/\//i.test(trimmed)) return true;
  if (/^http:\/\//i.test(trimmed)) return true;
  if (/^\/[a-zA-Z0-9._\-/]+$/.test(trimmed)) return true;
  return false;
}

export function getFontCssFamily(fontId: string, fallbackId: string): string {
  const found =
    THEME_FONT_OPTIONS.find((f) => f.id === fontId) ||
    THEME_FONT_OPTIONS.find((f) => f.id === fallbackId);
  return found ? found.cssFamily : 'system-ui, sans-serif';
}

export function buildShadowCss(level: ThemeShadowLevel, shadowColor: string, strength = 35): string {
  const k = Math.max(0, Math.min(1, strength / 100));
  if (level === 'none' || k === 0) return 'none';
  if (level === 'sm') return `0 2px 6px ${hexToRgba(shadowColor, 0.25 * k + 0.04)}`;
  if (level === 'md') return `0 8px 20px ${hexToRgba(shadowColor, 0.35 * k + 0.08)}`;
  return `0 18px 42px ${hexToRgba(shadowColor, 0.45 * k + 0.12)}`;
}

export function deepMergeThemeConfig(raw: Partial<SiteThemeConfig> | null | undefined): SiteThemeConfig {
  if (!raw || typeof raw !== 'object') return structuredClone(DEFAULT_THEME_CONFIG);
  const base = structuredClone(DEFAULT_THEME_CONFIG);

  return {
    ...base,
    ...raw,
    colors: { ...base.colors, ...(raw.colors || {}) },
    typography: {
      ...base.typography,
      ...(raw.typography || {}),
      desktop: { ...base.typography.desktop, ...(raw.typography?.desktop || {}) },
      tablet: { ...base.typography.tablet, ...(raw.typography?.tablet || {}) },
      mobile: { ...base.typography.mobile, ...(raw.typography?.mobile || {}) },
    },
    header: {
      ...base.header,
      ...(raw.header || {}),
      navItems:
        Array.isArray(raw.header?.navItems) && raw.header.navItems.length > 0
          ? raw.header.navItems
          : base.header.navItems,
    },
    footer: {
      ...base.footer,
      ...(raw.footer || {}),
      socialLinks: { ...base.footer.socialLinks, ...(raw.footer?.socialLinks || {}) },
      columns:
        Array.isArray(raw.footer?.columns) && raw.footer.columns.length > 0
          ? raw.footer.columns
          : base.footer.columns,
    },
    buttonsForms: { ...base.buttonsForms, ...(raw.buttonsForms || {}) },
    components: Object.fromEntries(
      Object.keys(base.components).map((k) => {
        const key = k as keyof typeof base.components;
        return [key, { ...base.components[key], ...(raw.components?.[key] || {}) }];
      }),
    ) as SiteThemeConfig['components'],
    homepage: {
      ...base.homepage,
      ...(raw.homepage || {}),
      promoBanner: { ...base.homepage.promoBanner, ...(raw.homepage?.promoBanner || {}) },
      sections:
        Array.isArray(raw.homepage?.sections) && raw.homepage.sections.length > 0
          ? [
              ...raw.homepage.sections,
              ...base.homepage.sections.filter(
                (def) => !raw.homepage!.sections.some((s) => s.id === def.id),
              ),
            ].sort((a, b) => a.order - b.order)
          : base.homepage.sections,
    },
    assets: { ...base.assets, ...(raw.assets || {}) },
    responsive: {
      desktop: { ...base.responsive.desktop, ...(raw.responsive?.desktop || {}) },
      tablet: { ...base.responsive.tablet, ...(raw.responsive?.tablet || {}) },
      mobile: { ...base.responsive.mobile, ...(raw.responsive?.mobile || {}) },
    },
    tokens: { ...base.tokens, ...(raw.tokens || {}) },
    customCss: { ...base.customCss, ...(raw.customCss || {}) },
  };
}

export interface CustomCssValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  sanitizedCss: string;
}

/**
 * Validates and sanitizes administrator custom CSS to block script execution,
 * external resource imports, HTML tag breakouts, and destructive global rules.
 */
export function validateCustomCss(rawCss: string): CustomCssValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const css = (rawCss || '').trim();

  if (!css) {
    return { valid: true, errors: [], warnings: [], sanitizedCss: '' };
  }

  if (css.length > 20000) {
    errors.push('Custom CSS exceeds the 20,000-character limit.');
  }

  if (/<\s*\/?\s*(style|script|link|iframe|object|embed)/i.test(css)) {
    errors.push('HTML tags (<style>, <script>, etc.) are not allowed inside custom CSS.');
  }
  if (/javascript\s*:/i.test(css) || /vbscript\s*:/i.test(css)) {
    errors.push('Executable URL schemes (javascript:, vbscript:) are blocked.');
  }
  if (/expression\s*\(/i.test(css) || /-moz-binding\s*:/i.test(css) || /behavior\s*:/i.test(css)) {
    errors.push('Legacy executable CSS expressions (expression(), behavior:, -moz-binding:) are blocked.');
  }
  if (/@import\b/i.test(css)) {
    errors.push('@import rules are blocked for performance and security. Use the Typography Manager to load fonts.');
  }
  if (/data\s*:\s*(text\/html|application\/|image\/svg\+xml)/i.test(css)) {
    errors.push('Potentially unsafe data: URLs are not allowed in custom CSS.');
  }

  const openBraces = (css.match(/\{/g) || []).length;
  const closeBraces = (css.match(/\}/g) || []).length;
  if (openBraces !== closeBraces) {
    errors.push(`Unbalanced curly braces detected (${openBraces} opening vs. ${closeBraces} closing).`);
  }

  if (/(body|html|#root)\s*\{[^}]*display\s*:\s*none/i.test(css)) {
    errors.push('Rules that hide html, body, or #root are blocked to protect website availability.');
  }
  if (/(header|nav|form|button)\s*\{[^}]*(display\s*:\s*none|visibility\s*:\s*hidden|pointer-events\s*:\s*none)/i.test(css)) {
    warnings.push('One of your rules may hide or disable headers, navigation, forms, or buttons.');
  }
  if (/input\[type=["']?password/i.test(css)) {
    warnings.push('Avoid altering password input visibility or styling security controls.');
  }
  if (/z-index\s*:\s*9{4,}/i.test(css)) {
    warnings.push('Very high z-index values can cover modals, authentication dialogs, or admin controls.');
  }

  const sanitizedCss = css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/@import[^;]*;/gi, '')
    .replace(/<\s*\/?\s*[a-z][^>]*>/gi, '');

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    sanitizedCss: errors.length === 0 ? sanitizedCss : '',
  };
}

export function scopeCustomCss(css: string, scopeSelector: string): string {
  if (!css.trim()) return '';
  return css.replace(/(^|\})\s*([^{}@][^{}]*)\{/g, (_m, brace: string, selector: string) => {
    const trimmed = selector.trim();
    if (!trimmed) return `${brace} {`;
    const scoped = trimmed
      .split(',')
      .map((s) => {
        const part = s.trim();
        if (!part) return '';
        if (part.startsWith(':root') || part.startsWith('html') || part.startsWith('body')) {
          return part.replace(/^(:root|html|body)/, scopeSelector);
        }
        return `${scopeSelector} ${part}`;
      })
      .filter(Boolean)
      .join(', ');
    return `${brace}\n${scoped} {`;
  });
}

export function buildThemeVariableDeclarations(config: SiteThemeConfig): string {
  const c = config.colors;
  const t = config.typography;
  const h = config.header;
  const f = config.footer;
  const bf = config.buttonsForms;
  const r = config.responsive;
  const g = config.tokens;
  const guideCard = config.components.guideCard;
  const contentCard = config.components.contentCard;

  const headingFont = getFontCssFamily(t.headingFontId, 'outfit');
  const bodyFont = getFontCssFamily(t.bodyFontId, 'dm-sans');
  const monoFont = getFontCssFamily(t.monoFontId, 'jetbrains-mono');

  const btnRadius =
    bf.buttonShape === 'pill'
      ? '9999px'
      : bf.buttonShape === 'sharp'
        ? '2px'
        : `${Math.max(0, Math.min(32, bf.buttonRadiusPx))}px`;

  return `
  --font-display: ${headingFont};
  --font-sans: ${bodyFont};
  --font-mono: ${monoFont};

  --brand-accent: ${c.primary};
  --brand-accent-hover: ${c.hoverColor};
  --brand-accent-soft: ${hexToRgba(c.primary, 0.14)};
  --brand-accent-border: ${hexToRgba(c.primary, 0.38)};
  --brand-accent-text: ${c.highlight};

  --surface-canvas: ${c.bgCanvas};
  --surface-card: ${c.bgCard};
  --surface-elevated: ${c.bgSecondary};
  --text-primary: ${c.textMain};
  --text-muted: ${c.textMuted};
  --border-hairline: ${c.borderColor};

  --wig-primary: ${c.primary};
  --wig-secondary: ${c.secondary};
  --wig-accent: ${c.accent};
  --wig-highlight: ${c.highlight};
  --wig-bg-canvas: ${c.bgCanvas};
  --wig-bg-secondary: ${c.bgSecondary};
  --wig-bg-section: ${c.bgSection};
  --wig-bg-card: ${c.bgCard};
  --wig-bg-modal: ${c.bgModal};
  --wig-text-main: ${c.textMain};
  --wig-text-secondary: ${c.textSecondary};
  --wig-text-heading: ${c.textHeading};
  --wig-text-link: ${c.textLink};
  --wig-text-muted: ${c.textMuted};
  --wig-btn-primary-bg: ${c.primaryBtnBg};
  --wig-btn-primary-text: ${c.primaryBtnText};
  --wig-btn-secondary-bg: ${c.secondaryBtnBg};
  --wig-btn-secondary-text: ${c.secondaryBtnText};
  --wig-hover: ${c.hoverColor};
  --wig-active: ${c.activeColor};
  --wig-disabled: ${c.disabledColor};
  --wig-focus: ${c.focusOutline};
  --wig-header-bg: ${c.headerBg};
  --wig-nav-text: ${c.navText};
  --wig-nav-active: ${c.navActive};
  --wig-dropdown-bg: ${c.dropdownBg};
  --wig-dropdown-text: ${c.dropdownText};
  --wig-border: ${c.borderColor};
  --wig-border-hover: ${c.borderHoverColor};
  --wig-shadow-color: ${c.shadowColor};

  --wig-heading-weight: ${t.headingWeight};
  --wig-body-weight: ${t.bodyWeight};
  --wig-line-height: ${t.lineHeight};
  --wig-letter-spacing: ${t.letterSpacingEm}em;
  --wig-paragraph-spacing: ${t.paragraphSpacingPx}px;
  --wig-font-base: ${t.desktop.baseSizePx}px;
  --wig-font-h1: ${t.desktop.h1SizePx}px;
  --wig-font-h2: ${t.desktop.h2SizePx}px;
  --wig-font-h3: ${t.desktop.h3SizePx}px;

  --wig-header-height: ${h.heightPx}px;
  --wig-header-shadow: ${buildShadowCss(h.shadow, c.shadowColor, g.shadowStrength)};
  --wig-logo-size: ${h.logoSizePx}px;
  --wig-nav-gap: ${h.navSpacingPx}px;
  --wig-mobile-menu-bg: ${h.mobileMenuBg};

  --wig-footer-bg: ${f.bgColor};
  --wig-footer-text: ${f.textColor};
  --wig-footer-heading: ${f.headingColor};
  --wig-footer-link: ${f.linkColor};
  --wig-footer-py: ${f.paddingYPx}px;

  --wig-btn-height: ${bf.buttonHeightPx}px;
  --wig-btn-px: ${bf.buttonPaddingXPx}px;
  --wig-btn-radius: ${btnRadius};
  --wig-btn-font-size: ${bf.buttonFontSizePx}px;
  --wig-btn-font-weight: ${bf.buttonFontWeight};
  --wig-btn-border-w: ${bf.buttonBorderWidth}px;
  --wig-btn-shadow: ${buildShadowCss(bf.buttonShadow, c.shadowColor, g.shadowStrength)};

  --wig-input-bg: ${bf.inputBg};
  --wig-input-border: ${bf.inputBorder};
  --wig-input-text: ${bf.inputText};
  --wig-input-placeholder: ${bf.placeholderColor};
  --wig-input-focus: ${bf.focusRingColor};
  --wig-input-height: ${bf.inputHeightPx}px;
  --wig-input-radius: ${bf.inputRadiusPx}px;
  --wig-label-color: ${bf.labelColor};
  --wig-error-color: ${bf.errorColor};
  --wig-success-color: ${bf.successColor};

  --wig-radius-sm: ${g.radiusSmPx}px;
  --wig-radius-md: ${g.radiusMdPx}px;
  --wig-radius-lg: ${g.radiusLgPx}px;
  --wig-card-radius: ${contentCard.radiusPx}px;
  --wig-card-padding: ${contentCard.paddingPx}px;
  --wig-card-shadow: ${buildShadowCss(contentCard.shadow, c.shadowColor, g.shadowStrength)};
  --wig-guide-card-radius: ${guideCard.radiusPx}px;
  --wig-guide-card-shadow: ${buildShadowCss(guideCard.shadow, c.shadowColor, g.shadowStrength)};

  --wig-max-width: ${r.desktop.contentMaxWidthPx}px;
  --wig-section-pad: ${r.desktop.sectionPaddingPx}px;
  --wig-card-gap: ${r.desktop.cardGapPx}px;
`.trim();
}

export function buildThemeStylesheet(config: SiteThemeConfig): string {
  const vars = buildThemeVariableDeclarations(config);
  const t = config.typography;
  const r = config.responsive;
  const c = config.colors;
  const bf = config.buttonsForms;
  const btnHoverRule =
    bf.buttonHoverAnim === 'lift'
      ? 'transform: translateY(-1px);'
      : bf.buttonHoverAnim === 'brighten'
        ? 'filter: brightness(1.06);'
        : '';

  return `
:root[data-theme-managed="true"] {
  color-scheme: ${config.mode};
  ${vars}
}

:root[data-theme-managed="true"] body {
  background-color: var(--wig-bg-canvas) !important;
  color: var(--wig-text-main) !important;
  font-family: var(--font-sans) !important;
  font-size: var(--wig-font-base);
  font-weight: var(--wig-body-weight);
  line-height: var(--wig-line-height);
  letter-spacing: var(--wig-letter-spacing);
}

:root[data-theme-managed="true"] h1,
:root[data-theme-managed="true"] h2,
:root[data-theme-managed="true"] h3,
:root[data-theme-managed="true"] h4 {
  font-family: var(--font-display) !important;
  font-weight: var(--wig-heading-weight);
  color: var(--wig-text-heading);
}

:root[data-theme-managed="true"] header[data-wig-header="true"] {
  background-color: ${hexToRgba(c.headerBg, 0.96)} !important;
  border-color: var(--wig-border) !important;
  box-shadow: var(--wig-header-shadow);
}

:root[data-theme-managed="true"] footer[data-wig-footer="true"] {
  background-color: var(--wig-footer-bg) !important;
  color: var(--wig-footer-text) !important;
  border-color: var(--wig-border) !important;
  padding-top: var(--wig-footer-py);
  padding-bottom: var(--wig-footer-py);
}

:root[data-theme-managed="true"] .bg-\\[\\#0B0D10\\],
:root[data-theme-managed="true"] .bg-\\[\\#0B0D10\\]\\/95,
:root[data-theme-managed="true"] .bg-\\[\\#0B0D10\\]\\/90,
:root[data-theme-managed="true"] .bg-\\[\\#0F131B\\] {
  background-color: var(--wig-bg-canvas) !important;
}

:root[data-theme-managed="true"] .bg-\\[\\#131720\\],
:root[data-theme-managed="true"] .bg-\\[\\#161B26\\] {
  background-color: var(--wig-bg-card) !important;
  box-shadow: var(--wig-card-shadow);
}

:root[data-theme-managed="true"] .bg-\\[\\#1D2432\\],
:root[data-theme-managed="true"] .bg-\\[\\#181D27\\],
:root[data-theme-managed="true"] .bg-\\[\\#191F2C\\],
:root[data-theme-managed="true"] .bg-\\[\\#1A202C\\],
:root[data-theme-managed="true"] .bg-\\[\\#1A2232\\],
:root[data-theme-managed="true"] .bg-\\[\\#1E2533\\] {
  background-color: var(--wig-bg-secondary) !important;
}

:root[data-theme-managed="true"] .border-white\\/10,
:root[data-theme-managed="true"] .border-white\\/15,
:root[data-theme-managed="true"] .border-white\\/20 {
  border-color: var(--wig-border) !important;
}

:root[data-theme-managed="true"] .text-white {
  color: var(--wig-text-heading) !important;
}

:root[data-theme-managed="true"] .text-slate-100,
:root[data-theme-managed="true"] .text-slate-200 {
  color: var(--wig-text-main) !important;
}

:root[data-theme-managed="true"] .text-slate-300 {
  color: var(--wig-text-secondary) !important;
}

:root[data-theme-managed="true"] .text-slate-400,
:root[data-theme-managed="true"] .text-slate-500 {
  color: var(--wig-text-muted) !important;
}

/* Primary accent buttons & inks */
:root[data-theme-managed="true"] .bg-\\[\\#F97316\\] {
  background-color: var(--wig-btn-primary-bg) !important;
  color: var(--wig-btn-primary-text) !important;
  border-radius: var(--wig-btn-radius);
  box-shadow: var(--wig-btn-shadow);
}
:root[data-theme-managed="true"] .bg-\\[\\#F97316\\]:hover,
:root[data-theme-managed="true"] .hover\\:bg-\\[\\#EA580C\\]:hover {
  background-color: var(--wig-hover) !important;
  ${btnHoverRule}
}
:root[data-theme-managed="true"] .text-\\[\\#F97316\\],
:root[data-theme-managed="true"] .text-orange-400 {
  color: var(--wig-primary) !important;
}
:root[data-theme-managed="true"] .text-orange-300,
:root[data-theme-managed="true"] .text-orange-200 {
  color: var(--wig-highlight) !important;
}
:root[data-theme-managed="true"] .border-\\[\\#F97316\\] {
  border-color: var(--wig-primary) !important;
}
:root[data-theme-managed="true"] .bg-orange-500\\/10,
:root[data-theme-managed="true"] .bg-orange-500\\/15,
:root[data-theme-managed="true"] .bg-orange-500\\/20 {
  background-color: var(--brand-accent-soft) !important;
}

/* Preserve readable white ink on solid semantic buttons */
:root[data-theme-managed="true"] .bg-blue-600.text-white,
:root[data-theme-managed="true"] .bg-blue-600 .text-white,
:root[data-theme-managed="true"] .bg-emerald-600.text-white,
:root[data-theme-managed="true"] .bg-emerald-600 .text-white,
:root[data-theme-managed="true"] .bg-red-600.text-white,
:root[data-theme-managed="true"] .bg-red-600 .text-white {
  color: #ffffff !important;
}

/* Hero scrim adaptation */
:root[data-theme-managed="true"][data-theme="light"] .bg-gradient-to-t.from-\\[\\#0B0D10\\] {
  background-image: linear-gradient(
    to top,
    ${hexToRgba(c.bgCanvas, 0.96)},
    ${hexToRgba(c.bgCanvas, 0.85)},
    ${hexToRgba(c.bgCanvas, 0.65)}
  ) !important;
}

/* Forms */
:root[data-theme-managed="true"] main input:not([type="checkbox"]):not([type="radio"]):not([type="color"]):not([type="range"]),
:root[data-theme-managed="true"] main select,
:root[data-theme-managed="true"] main textarea {
  background-color: var(--wig-input-bg);
  border-color: var(--wig-input-border);
  color: var(--wig-input-text);
  border-radius: var(--wig-input-radius);
}
:root[data-theme-managed="true"] main input::placeholder,
:root[data-theme-managed="true"] main textarea::placeholder {
  color: var(--wig-input-placeholder);
}
:root[data-theme-managed="true"] main :focus-visible {
  outline: 2px solid var(--wig-focus);
  outline-offset: 2px;
}

/* Content container width */
:root[data-theme-managed="true"] main[data-wig-main="true"] {
  max-width: var(--wig-max-width) !important;
}

/* Responsive Typography & Spacing */
@media (max-width: 1024px) {
  :root[data-theme-managed="true"] {
    --wig-font-base: ${t.tablet.baseSizePx}px;
    --wig-font-h1: ${t.tablet.h1SizePx}px;
    --wig-font-h2: ${t.tablet.h2SizePx}px;
    --wig-font-h3: ${t.tablet.h3SizePx}px;
    --wig-max-width: ${r.tablet.contentMaxWidthPx}px;
    --wig-section-pad: ${r.tablet.sectionPaddingPx}px;
    --wig-card-gap: ${r.tablet.cardGapPx}px;
  }
}

@media (max-width: 640px) {
  :root[data-theme-managed="true"] {
    --wig-font-base: ${t.mobile.baseSizePx}px;
    --wig-font-h1: ${t.mobile.h1SizePx}px;
    --wig-font-h2: ${t.mobile.h2SizePx}px;
    --wig-font-h3: ${t.mobile.h3SizePx}px;
    --wig-max-width: ${r.mobile.contentMaxWidthPx}px;
    --wig-section-pad: ${r.mobile.sectionPaddingPx}px;
    --wig-card-gap: ${r.mobile.cardGapPx}px;
  }
}
`.trim();
}

export function loadThemeGoogleFonts(config: SiteThemeConfig): void {
  if (typeof document === 'undefined') return;
  const ids = [
    config.typography.headingFontId,
    config.typography.bodyFontId,
    config.typography.monoFontId,
  ];
  const queries = Array.from(
    new Set(
      ids
        .map((id) => THEME_FONT_OPTIONS.find((f) => f.id === id)?.googleQuery)
        .filter((q): q is string => Boolean(q)),
    ),
  );
  if (queries.length === 0) return;

  const href = `https://fonts.googleapis.com/css2?${queries.map((q) => `family=${q}`).join('&')}&display=swap`;
  let link = document.getElementById(FONT_LINK_ELEMENT_ID) as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.id = FONT_LINK_ELEMENT_ID;
    link.rel = 'stylesheet';
    document.head.appendChild(link);
  }
  if (link.href !== href) {
    link.href = href;
  }
}

export function applySiteThemeToDocument(
  config: SiteThemeConfig | null,
  options?: { isDefaultUntouched?: boolean },
): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  let styleEl = document.getElementById(THEME_STYLE_ELEMENT_ID) as HTMLStyleElement | null;
  let cssEl = document.getElementById(CUSTOM_CSS_ELEMENT_ID) as HTMLStyleElement | null;

  if (!config || options?.isDefaultUntouched) {
    root.removeAttribute('data-theme-managed');
    if (styleEl) styleEl.textContent = '';
    if (cssEl) cssEl.textContent = '';
    return;
  }

  root.setAttribute('data-theme-managed', 'true');
  root.setAttribute('data-theme', config.mode);
  root.classList.toggle('dark', config.mode === 'dark');
  root.style.colorScheme = config.mode;

  loadThemeGoogleFonts(config);

  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = THEME_STYLE_ELEMENT_ID;
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = buildThemeStylesheet(config);

  if (config.assets.faviconUrl && isSafeAssetUrl(config.assets.faviconUrl)) {
    const iconLink = document.querySelector('link[rel="icon"]') as HTMLLinkElement | null;
    if (iconLink) {
      iconLink.href = config.assets.faviconUrl;
    }
  }

  if (config.customCss?.enabled && config.customCss.css.trim()) {
    const validation = validateCustomCss(config.customCss.css);
    if (validation.valid && validation.sanitizedCss) {
      if (!cssEl) {
        cssEl = document.createElement('style');
        cssEl.id = CUSTOM_CSS_ELEMENT_ID;
        document.head.appendChild(cssEl);
      }
      const scope =
        config.customCss.scope === 'public' ? 'body:not([data-in-admin="true"])' : 'body';
      cssEl.textContent = scopeCustomCss(validation.sanitizedCss, scope);
    } else if (cssEl) {
      cssEl.textContent = '';
    }
  } else if (cssEl) {
    cssEl.textContent = '';
  }
}

export function summarizeThemeDiff(
  prev: SiteThemeConfig,
  next: SiteThemeConfig,
): string[] {
  const changes: string[] = [];
  if (prev.mode !== next.mode) changes.push(`Surface mode (${prev.mode} → ${next.mode})`);
  if (prev.presetId !== next.presetId || prev.name !== next.name) {
    changes.push(`Theme name/preset (${next.name})`);
  }
  if (JSON.stringify(prev.colors) !== JSON.stringify(next.colors)) {
    changes.push('Colors & branding palette');
  }
  if (JSON.stringify(prev.typography) !== JSON.stringify(next.typography)) {
    changes.push('Typography & responsive font scales');
  }
  if (JSON.stringify(prev.header) !== JSON.stringify(next.header)) {
    changes.push('Header & navigation layout');
  }
  if (JSON.stringify(prev.footer) !== JSON.stringify(next.footer)) {
    changes.push('Footer design & links');
  }
  if (JSON.stringify(prev.buttonsForms) !== JSON.stringify(next.buttonsForms)) {
    changes.push('Button & form controls');
  }
  if (JSON.stringify(prev.components) !== JSON.stringify(next.components)) {
    changes.push('Reusable component styles');
  }
  if (JSON.stringify(prev.homepage) !== JSON.stringify(next.homepage)) {
    changes.push('Homepage builder & section order');
  }
  if (JSON.stringify(prev.assets) !== JSON.stringify(next.assets)) {
    changes.push('Brand assets & imagery');
  }
  if (JSON.stringify(prev.responsive) !== JSON.stringify(next.responsive)) {
    changes.push('Responsive breakpoint rules');
  }
  if (JSON.stringify(prev.tokens) !== JSON.stringify(next.tokens)) {
    changes.push('Global radius, spacing & shadow tokens');
  }
  if (JSON.stringify(prev.customCss) !== JSON.stringify(next.customCss)) {
    changes.push('Advanced custom CSS');
  }
  return changes;
}
