import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BookOpen,
  CalendarClock,
  ChevronDown,
  Cpu,
  GraduationCap,
  HelpCircle,
  Search,
  Wrench,
} from 'lucide-react';
import { DIAGNOSTIC_TOPICS } from '../../data/diagnosticsKnowledge';
import { HERO_IMAGE_PATH } from '../../data/catalogConstants';
import type { Article, RepairGuide } from '../../types/repair';
import type {
  SiteThemeConfig,
  ThemePreviewDevice,
  ThemeShadowLevel,
} from '../../types/themeManager';
import {
  buildShadowCss,
  getFontCssFamily,
  hexToRgba,
  scopeCustomCss,
  validateCustomCss,
} from '../../utils/themeEngine';

export type PreviewPageKey =
  | 'home'
  | 'guides'
  | 'diagnostics'
  | 'obd'
  | 'community'
  | 'buttons-forms'
  | 'components'
  | 'typography';

interface ThemeLivePreviewCanvasProps {
  theme: SiteThemeConfig;
  device: ThemePreviewDevice;
  previewPage: PreviewPageKey;
  onChangePreviewPage: (page: PreviewPageKey) => void;
  sampleGuides?: RepairGuide[];
  sampleArticles?: Article[];
}

const PREVIEW_PAGES: Array<{ id: PreviewPageKey; label: string }> = [
  { id: 'home', label: 'Homepage' },
  { id: 'guides', label: 'Guides' },
  { id: 'diagnostics', label: 'Diagnostics' },
  { id: 'obd', label: 'OBD-II' },
  { id: 'community', label: 'Community' },
  { id: 'buttons-forms', label: 'Buttons & Forms' },
  { id: 'components', label: 'Components' },
  { id: 'typography', label: 'Typography' },
];

export function ThemeLivePreviewCanvas({
  theme,
  device,
  previewPage,
  onChangePreviewPage,
  sampleGuides = [],
  sampleArticles = [],
}: ThemeLivePreviewCanvasProps) {
  const [accordionOpen, setAccordionOpen] = useState(true);
  const [sampleTab, setSampleTab] = useState<'all' | 'verified' | 'diy'>('all');

  const c = theme.colors;
  const t = theme.typography;
  const h = theme.header;
  const f = theme.footer;
  const bf = theme.buttonsForms;
  const g = theme.tokens;
  const activeScale =
    device === 'mobile' ? t.mobile : device === 'tablet' ? t.tablet : t.desktop;
  const activeResp =
    device === 'mobile'
      ? theme.responsive.mobile
      : device === 'tablet'
        ? theme.responsive.tablet
        : theme.responsive.desktop;

  const headingFont = getFontCssFamily(t.headingFontId, 'outfit');
  const bodyFont = getFontCssFamily(t.bodyFontId, 'dm-sans');
  const monoFont = getFontCssFamily(t.monoFontId, 'jetbrains-mono');

  const btnRadius =
    bf.buttonShape === 'pill'
      ? 9999
      : bf.buttonShape === 'sharp'
        ? 2
        : bf.buttonRadiusPx;

  const shadowFor = (lvl: ThemeShadowLevel) =>
    buildShadowCss(lvl, c.shadowColor, g.shadowStrength);

  const deviceWidthClass =
    device === 'mobile'
      ? 'w-[390px] max-w-full'
      : device === 'tablet'
        ? 'w-[768px] max-w-full'
        : 'w-full';

  const scopedCustomCss = useMemo(() => {
    if (!theme.customCss.enabled || !theme.customCss.css.trim()) return '';
    const check = validateCustomCss(theme.customCss.css);
    if (!check.valid || !check.sanitizedCss) return '';
    return scopeCustomCss(check.sanitizedCss, '#wig-theme-live-preview');
  }, [theme.customCss.enabled, theme.customCss.css]);

  const orderedNav = useMemo(
    () =>
      [...h.navItems]
        .filter((i) => i.visible)
        .sort((a, b) => a.order - b.order),
    [h.navItems],
  );

  const heroSrc =
    theme.homepage.heroImageUrl.trim() ||
    theme.assets.heroBgUrl.trim() ||
    HERO_IMAGE_PATH;

  const guideCards = useMemo(() => {
    if (sampleGuides.length > 0) return sampleGuides.slice(0, 3);
    return [
      {
        id: 'prev-1',
        title: '2.0T Ignition Coil & Spark Plug Replacement (P0300)',
        vehicleLabel: '2011 Audi A4 2.0T',
        difficulty: 'Intermediate',
        estimatedTime: '1-2 hours',
        summary: 'Step-by-step troubleshooting and coil pack swap to eliminate acceleration misfires.',
      },
      {
        id: 'prev-2',
        title: 'Front Brake Pads & Rotor Replacement Walkthrough',
        vehicleLabel: '2016 Honda Accord',
        difficulty: 'Intermediate',
        estimatedTime: '1-2 hours',
        summary: 'Clear caliper torque notes, slide pin lubrication, and proper bedding procedure.',
      },
      {
        id: 'prev-3',
        title: 'Cabin Air & Engine Air Filter Service',
        vehicleLabel: '2019 Toyota RAV4',
        difficulty: 'Beginner',
        estimatedTime: '15-30 mins',
        summary: 'Fast no-drama routine maintenance to restore airflow and fuel efficiency.',
      },
    ];
  }, [sampleGuides]);

  const cardStyle = (key: keyof SiteThemeConfig['components']): React.CSSProperties => {
    const cfg = theme.components[key];
    return {
      backgroundColor: cfg.bgOverride || c.bgCard,
      borderColor: cfg.borderOverride || c.borderColor,
      borderWidth: `${cfg.borderWidth}px`,
      borderStyle: 'solid',
      borderRadius: `${cfg.radiusPx}px`,
      padding: `${cfg.paddingPx}px`,
      boxShadow: shadowFor(cfg.shadow),
    };
  };

  const primaryBtnStyle: React.CSSProperties = {
    backgroundColor: c.primaryBtnBg,
    color: c.primaryBtnText,
    borderRadius: `${btnRadius}px`,
    minHeight: `${bf.buttonHeightPx}px`,
    paddingLeft: `${bf.buttonPaddingXPx}px`,
    paddingRight: `${bf.buttonPaddingXPx}px`,
    fontSize: `${bf.buttonFontSizePx}px`,
    fontWeight: bf.buttonFontWeight,
    borderWidth: `${bf.buttonBorderWidth}px`,
    borderStyle: bf.buttonBorderWidth > 0 ? 'solid' : 'none',
    borderColor: c.borderColor,
    boxShadow: shadowFor(bf.buttonShadow),
    width: bf.buttonWidth === 'full' ? '100%' : 'auto',
  };

  const secondaryBtnStyle: React.CSSProperties = {
    backgroundColor: c.secondaryBtnBg,
    color: c.secondaryBtnText,
    borderRadius: `${btnRadius}px`,
    minHeight: `${bf.buttonHeightPx}px`,
    paddingLeft: `${bf.buttonPaddingXPx}px`,
    paddingRight: `${bf.buttonPaddingXPx}px`,
    fontSize: `${bf.buttonFontSizePx}px`,
    fontWeight: bf.buttonFontWeight,
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: c.borderColor,
  };

  const inputStyle: React.CSSProperties = {
    backgroundColor: bf.inputBg,
    borderColor: bf.inputBorder,
    borderWidth: '1px',
    borderStyle: 'solid',
    color: bf.inputText,
    borderRadius: `${bf.inputRadiusPx}px`,
    minHeight: `${bf.inputHeightPx}px`,
  };

  const colsCount =
    device === 'mobile'
      ? 1
      : device === 'tablet'
        ? Math.min(2, activeResp.gridColumns)
        : activeResp.gridColumns;

  return (
    <div className="flex flex-col h-full min-h-0 bg-[#080A0D] border border-white/10 rounded-2xl overflow-hidden">
      {/* Preview Toolbar */}
      <div className="px-3 py-2.5 bg-[#0F131B] border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
          {PREVIEW_PAGES.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onChangePreviewPage(p.id)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                previewPage === p.id
                  ? 'bg-[#F97316] text-slate-950 font-semibold'
                  : 'text-slate-300 hover:bg-white/10'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
          {device === 'mobile' ? '390px' : device === 'tablet' ? '768px' : '100%'} · {theme.mode}
        </span>
      </div>

      {/* Viewport Frame */}
      <div className="flex-1 overflow-auto p-3 sm:p-4 flex justify-center bg-[#06080B]">
        {scopedCustomCss && <style>{scopedCustomCss}</style>}
        <div
          id="wig-theme-live-preview"
          className={`${deviceWidthClass} transition-all duration-200 rounded-xl overflow-hidden flex flex-col border`}
          style={{
            backgroundColor: c.bgCanvas,
            color: c.textMain,
            borderColor: c.borderColor,
            fontFamily: bodyFont,
            fontSize: `${activeScale.baseSizePx}px`,
            fontWeight: t.bodyWeight,
            lineHeight: t.lineHeight,
            letterSpacing: `${t.letterSpacingEm}em`,
            minHeight: '560px',
          }}
        >
          {/* Promo Banner */}
          {theme.homepage.promoBanner.enabled && theme.homepage.promoBanner.text.trim() && (
            <div
              className="px-4 py-2 text-center text-xs font-medium"
              style={{
                backgroundColor: theme.homepage.promoBanner.bgColor,
                color: theme.homepage.promoBanner.textColor,
              }}
            >
              {theme.homepage.promoBanner.text}{' '}
              {theme.homepage.promoBanner.linkLabel && (
                <span className="underline font-semibold ml-1">
                  {theme.homepage.promoBanner.linkLabel}
                </span>
              )}
            </div>
          )}

          {/* Header Preview */}
          <div
            className="px-4 flex items-center justify-between gap-4 shrink-0 border-b"
            style={{
              height: `${Math.min(96, Math.max(48, h.heightPx))}px`,
              backgroundColor: c.headerBg,
              borderColor: c.borderColor,
              boxShadow: shadowFor(h.shadow),
            }}
          >
            <div
              className={`flex items-center gap-2 shrink-0 ${
                h.logoPosition === 'center' && device === 'desktop' ? 'mx-auto order-2' : ''
              }`}
            >
              {theme.assets.logoUrl ? (
                <img
                  src={theme.assets.logoUrl}
                  alt={h.brandWordmark}
                  referrerPolicy="no-referrer"
                  style={{ height: `${Math.min(40, Math.max(18, h.logoSizePx))}px` }}
                  className="w-auto object-contain"
                />
              ) : null}
              {h.showBrandText && (
                <span
                  style={{
                    fontFamily: headingFont,
                    fontSize: `${h.logoSizePx}px`,
                    fontWeight: t.headingWeight,
                    color: c.textHeading,
                  }}
                  className="whitespace-nowrap tracking-tight"
                >
                  {h.brandWordmark || 'WrenchItGuide'}
                </span>
              )}
            </div>

            {device === 'desktop' && (
              <div
                className={`hidden md:flex items-center flex-1 ${
                  h.navAlignment === 'left'
                    ? 'justify-start'
                    : h.navAlignment === 'right'
                      ? 'justify-end'
                      : 'justify-center'
                }`}
                style={{ gap: `${Math.min(36, Math.max(8, h.navSpacingPx))}px` }}
              >
                {orderedNav.map((item, idx) => (
                  <span
                    key={item.id}
                    className="text-xs font-medium whitespace-nowrap pb-0.5"
                    style={{
                      color: idx === 0 ? c.navActive : c.navText,
                      borderBottom:
                        idx === 0 ? `2px solid ${c.primary}` : '2px solid transparent',
                    }}
                  >
                    {item.label}
                  </span>
                ))}
              </div>
            )}

            <div className="flex items-center gap-2 shrink-0">
              {h.showSearchButton && activeResp.showHeaderSearch && (
                <span
                  className="w-8 h-8 rounded-lg border flex items-center justify-center"
                  style={{
                    backgroundColor: c.bgCard,
                    borderColor: c.borderColor,
                    color: c.textMuted,
                  }}
                >
                  <Search className="w-3.5 h-3.5" />
                </span>
              )}
              <span
                className="inline-flex items-center justify-center px-3 py-1.5 text-xs font-semibold whitespace-nowrap"
                style={
                  h.authBtnStyle === 'outline'
                    ? {
                        borderRadius: `${btnRadius}px`,
                        border: `1px solid ${c.primary}`,
                        color: c.primary,
                      }
                    : {
                        borderRadius: `${btnRadius}px`,
                        backgroundColor: c.primaryBtnBg,
                        color: c.primaryBtnText,
                      }
                }
              >
                Sign In
              </span>
            </div>
          </div>

          {/* Main Body Preview */}
          <div
            className="flex-1 w-full mx-auto"
            style={{
              padding: `${Math.max(14, activeResp.sectionPaddingPx)}px`,
              maxWidth: `${activeResp.contentMaxWidthPx}px`,
            }}
          >
            {previewPage === 'home' && (
              <div className="space-y-6">
                {theme.homepage.heroEnabled && (
                  <div
                    className="relative overflow-hidden border"
                    style={{
                      borderRadius: `${g.radiusLgPx}px`,
                      borderColor: c.borderColor,
                      backgroundColor: c.bgCard,
                    }}
                  >
                    {activeResp.showHeroImage && (
                      <img
                        src={heroSrc}
                        alt="Hero preview"
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 w-full h-full object-cover opacity-35"
                      />
                    )}
                    <div
                      className="absolute inset-0"
                      style={{
                        background: `linear-gradient(to top, ${hexToRgba(c.bgCanvas, Math.min(0.98, theme.homepage.heroOverlayOpacity / 100))}, ${hexToRgba(c.bgCanvas, Math.max(0.25, theme.homepage.heroOverlayOpacity / 150))})`,
                      }}
                    />
                    <div
                      className={`relative z-10 p-5 sm:p-7 space-y-4 ${
                        theme.homepage.heroAlign === 'center' ? 'text-center' : 'text-left'
                      }`}
                    >
                      <h2
                        style={{
                          fontFamily: headingFont,
                          fontSize: `${activeScale.h1SizePx}px`,
                          fontWeight: t.headingWeight,
                          color: c.textHeading,
                          lineHeight: 1.12,
                        }}
                      >
                        {theme.homepage.heroHeadline || 'Your Guide to Smarter Car Repairs.'}
                      </h2>
                      <p
                        className={
                          theme.homepage.heroAlign === 'center' ? 'mx-auto max-w-xl' : 'max-w-xl'
                        }
                        style={{ color: c.textSecondary }}
                      >
                        {theme.homepage.heroSubtitle}
                      </p>
                      <div
                        className={`flex items-center gap-2 max-w-xl ${
                          theme.homepage.heroAlign === 'center' ? 'mx-auto' : ''
                        }`}
                      >
                        <div
                          className="flex-1 flex items-center gap-2 px-3"
                          style={{
                            ...inputStyle,
                            borderRadius: `${theme.homepage.heroSearchRadiusPx}px`,
                          }}
                        >
                          <Search className="w-4 h-4 shrink-0" style={{ color: c.textMuted }} />
                          <span className="text-xs truncate" style={{ color: bf.placeholderColor }}>
                            Search year, make, model, or P0300...
                          </span>
                        </div>
                      </div>
                      <div
                        className={`flex flex-wrap gap-2.5 ${
                          theme.homepage.heroAlign === 'center' ? 'justify-center' : ''
                        }`}
                      >
                        <button type="button" style={primaryBtnStyle}>
                          {theme.homepage.ctaPrimaryLabel || 'Find a Repair Guide'}
                        </button>
                        <button type="button" style={secondaryBtnStyle}>
                          {theme.homepage.ctaSecondaryLabel || 'Open Diagnostic Center'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Dynamic ordered homepage sections */}
                {[...theme.homepage.sections]
                  .filter((s) => s.enabled)
                  .sort((a, b) => a.order - b.order)
                  .map((sec) => (
                    <div
                      key={sec.id}
                      className="rounded-xl"
                      style={{
                        backgroundColor: sec.bgOverride || 'transparent',
                        paddingTop: `${Math.min(36, sec.spacingYPx)}px`,
                        paddingBottom: `${Math.min(36, sec.spacingYPx)}px`,
                        paddingLeft: sec.bgOverride ? '14px' : '0px',
                        paddingRight: sec.bgOverride ? '14px' : '0px',
                      }}
                    >
                      <div className="mb-3">
                        <h3
                          style={{
                            fontFamily: headingFont,
                            fontSize: `${activeScale.h2SizePx}px`,
                            fontWeight: t.headingWeight,
                            color: c.textHeading,
                          }}
                        >
                          {sec.heading || sec.label}
                        </h3>
                        {sec.description && (
                          <p className="text-xs mt-1" style={{ color: c.textMuted }}>
                            {sec.description}
                          </p>
                        )}
                      </div>

                      {sec.id === 'quick_access' && (
                        <div
                          className="grid"
                          style={{
                            gap: `${activeResp.cardGapPx}px`,
                            gridTemplateColumns: `repeat(${device === 'mobile' ? 1 : Math.min(sec.columns, colsCount)}, minmax(0, 1fr))`,
                          }}
                        >
                          {[
                            { title: 'Diagnose a Problem', icon: Activity },
                            { title: 'Find a Repair Guide', icon: BookOpen },
                            { title: 'Maintenance Tracker', icon: CalendarClock },
                            { title: 'OBD-II Codes', icon: Cpu },
                            { title: 'Automotive Tips', icon: GraduationCap },
                            { title: 'Parts & Tools', icon: Wrench },
                          ]
                            .slice(0, device === 'mobile' ? 3 : 6)
                            .map((item) => {
                              const Icon = item.icon;
                              return (
                                <div key={item.title} style={cardStyle('featureCard')}>
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="space-y-1.5">
                                      <Icon className="w-4 h-4" style={{ color: c.primary }} />
                                      <div
                                        className="text-sm font-semibold"
                                        style={{ color: c.textHeading }}
                                      >
                                        {item.title}
                                      </div>
                                    </div>
                                    <ArrowRight className="w-3.5 h-3.5" style={{ color: c.textMuted }} />
                                  </div>
                                </div>
                              );
                            })}
                        </div>
                      )}

                      {sec.id === 'common_problems' && (
                        <div
                          className="grid"
                          style={{
                            gap: `${activeResp.cardGapPx}px`,
                            gridTemplateColumns: `repeat(${device === 'mobile' ? 1 : Math.min(4, sec.columns)}, minmax(0, 1fr))`,
                          }}
                        >
                          {DIAGNOSTIC_TOPICS.slice(0, 4).map((topic) => (
                            <div key={topic.id} style={cardStyle('diagnosticCard')}>
                              <div className="text-[11px]" style={{ color: c.primary }}>
                                {topic.severity} · {topic.difficulty}
                              </div>
                              <div className="text-xs font-semibold mt-1" style={{ color: c.textHeading }}>
                                {topic.shortLabel}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {sec.id === 'featured_guides' && (
                        <div
                          className="grid"
                          style={{
                            gap: `${activeResp.cardGapPx}px`,
                            gridTemplateColumns: `repeat(${colsCount}, minmax(0, 1fr))`,
                          }}
                        >
                          {guideCards.map((gd) => (
                            <div key={gd.id} style={cardStyle('guideCard')}>
                              <div className="text-[11px]" style={{ color: c.primary }}>
                                {gd.vehicleLabel}
                              </div>
                              <div
                                className="text-sm font-semibold mt-1 line-clamp-2"
                                style={{ color: c.textHeading }}
                              >
                                {gd.title}
                              </div>
                              <div className="text-[11px] mt-1.5" style={{ color: c.textMuted }}>
                                {gd.difficulty} · {gd.estimatedTime}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {sec.id === 'learning_center' && (
                        <div
                          className="grid"
                          style={{
                            gap: `${activeResp.cardGapPx}px`,
                            gridTemplateColumns: `repeat(${device === 'mobile' ? 1 : Math.min(3, sec.columns)}, minmax(0, 1fr))`,
                          }}
                        >
                          {(sampleArticles.length > 0
                            ? sampleArticles.slice(0, 3)
                            : [
                                { id: 'a1', title: 'How to Read Spark Plug Wear', category: 'Engine', readingMinutes: 4 },
                                { id: 'a2', title: 'Understanding Coolant Types', category: 'Maintenance', readingMinutes: 5 },
                                { id: 'a3', title: 'OBD-II Scanner Buying Basics', category: 'Diagnostics', readingMinutes: 6 },
                              ]
                          ).map((art) => (
                            <div key={art.id} style={cardStyle('articleCard')}>
                              <div className="text-[11px]" style={{ color: c.textMuted }}>
                                {art.category} · {art.readingMinutes} min read
                              </div>
                              <div className="text-sm font-semibold mt-1" style={{ color: c.textHeading }}>
                                {art.title}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {sec.id === 'community' && (
                        <div
                          className="grid"
                          style={{
                            gap: `${activeResp.cardGapPx}px`,
                            gridTemplateColumns: `repeat(${device === 'mobile' ? 1 : 2}, minmax(0, 1fr))`,
                          }}
                        >
                          <div style={cardStyle('communityCard')}>
                            <div className="flex items-center justify-between text-[11px]" style={{ color: c.textMuted }}>
                              <span style={{ color: bf.successColor }}>Solved</span>
                              <HelpCircle className="w-3.5 h-3.5" />
                            </div>
                            <div className="text-sm font-semibold mt-1" style={{ color: c.textHeading }}>
                              Rough cold start after replacing battery?
                            </div>
                          </div>
                          <div style={cardStyle('communityCard')}>
                            <div className="flex items-center justify-between text-[11px]" style={{ color: c.textMuted }}>
                              <span style={{ color: c.primary }}>Open</span>
                              <HelpCircle className="w-3.5 h-3.5" />
                            </div>
                            <div className="text-sm font-semibold mt-1" style={{ color: c.textHeading }}>
                              Intermittent P0455 EVAP code after refueling
                            </div>
                          </div>
                        </div>
                      )}

                      {sec.id === 'newsletter' && (
                        <div style={cardStyle('ctaBanner')} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="space-y-1">
                            <div className="text-sm font-semibold" style={{ color: c.textHeading }}>
                              Weekly Garage Notes
                            </div>
                            <div className="text-xs" style={{ color: c.textMuted }}>
                              New repair walkthroughs and maintenance reminders.
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <input
                              type="email"
                              readOnly
                              placeholder="you@example.com"
                              className="px-3 text-xs w-44"
                              style={inputStyle}
                            />
                            <button type="button" style={primaryBtnStyle}>
                              Subscribe
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
              </div>
            )}

            {previewPage === 'guides' && (
              <div className="space-y-4">
                <h2 style={{ fontFamily: headingFont, fontSize: `${activeScale.h2SizePx}px`, color: c.textHeading }}>
                  Repair Guides Catalog
                </h2>
                <div
                  className="grid"
                  style={{
                    gap: `${activeResp.cardGapPx}px`,
                    gridTemplateColumns: `repeat(${colsCount}, minmax(0, 1fr))`,
                  }}
                >
                  {guideCards.map((gd) => (
                    <div key={gd.id} style={cardStyle('guideCard')} className="space-y-2">
                      <div
                        className="rounded-lg overflow-hidden bg-black/30"
                        style={{ aspectRatio: theme.components.guideCard.imageRatio }}
                      >
                        <img
                          src={theme.assets.defaultGuideImageUrl || heroSrc}
                          alt={gd.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover opacity-80"
                        />
                      </div>
                      <div className="text-[11px]" style={{ color: c.primary }}>
                        {gd.vehicleLabel} · {gd.difficulty}
                      </div>
                      <h3 style={{ fontFamily: headingFont, fontSize: `${activeScale.h3SizePx}px`, color: c.textHeading }}>
                        {gd.title}
                      </h3>
                      <p className="text-xs line-clamp-2" style={{ color: c.textMuted }}>
                        {gd.summary}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {previewPage === 'diagnostics' && (
              <div className="space-y-4">
                <h2 style={{ fontFamily: headingFont, fontSize: `${activeScale.h2SizePx}px`, color: c.textHeading }}>
                  Diagnostic Center
                </h2>
                <div
                  className="grid"
                  style={{
                    gap: `${activeResp.cardGapPx}px`,
                    gridTemplateColumns: `repeat(${colsCount}, minmax(0, 1fr))`,
                  }}
                >
                  {DIAGNOSTIC_TOPICS.slice(0, 6).map((topic) => (
                    <div key={topic.id} style={cardStyle('diagnosticCard')} className="space-y-1.5">
                      <div className="text-[11px]" style={{ color: c.textLink }}>
                        {topic.category} · {topic.severity}
                      </div>
                      <h3 style={{ fontFamily: headingFont, fontSize: `${activeScale.h3SizePx}px`, color: c.textHeading }}>
                        {topic.shortLabel}
                      </h3>
                      <p className="text-xs line-clamp-2" style={{ color: c.textMuted }}>
                        {topic.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {previewPage === 'obd' && (
              <div className="space-y-3">
                <h2 style={{ fontFamily: headingFont, fontSize: `${activeScale.h2SizePx}px`, color: c.textHeading }}>
                  OBD-II Fault Codes
                </h2>
                {[
                  { code: 'P0300', title: 'Random / Multiple Cylinder Misfire Detected', sev: 'High' },
                  { code: 'P0420', title: 'Catalyst System Efficiency Below Threshold', sev: 'Medium' },
                  { code: 'P0455', title: 'EVAP System Large Leak Detected', sev: 'Medium' },
                ].map((item) => (
                  <div key={item.code} style={cardStyle('searchCard')} className="flex items-center justify-between gap-3">
                    <div>
                      <span className="font-mono text-sm font-bold" style={{ fontFamily: monoFont, color: c.primary }}>
                        {item.code}
                      </span>
                      <div className="text-xs font-medium mt-0.5" style={{ color: c.textHeading }}>
                        {item.title}
                      </div>
                    </div>
                    <span className="text-[11px]" style={{ color: c.textMuted }}>
                      {item.sev}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {previewPage === 'community' && (
              <div className="space-y-3">
                <h2 style={{ fontFamily: headingFont, fontSize: `${activeScale.h2SizePx}px`, color: c.textHeading }}>
                  Community Discussions
                </h2>
                <div style={cardStyle('communityCard')} className="space-y-1.5">
                  <div className="text-[11px]" style={{ color: bf.successColor }}>
                    Solved · 2018 Ford F-150 · P0301
                  </div>
                  <div className="text-sm font-semibold" style={{ color: c.textHeading }}>
                    Swapped coil #1 to #2 — misfire followed the coil!
                  </div>
                  <p className="text-xs" style={{ color: c.textMuted }}>
                    Confirmed bad ignition coil pack with an OBD-II scanner before ordering parts.
                  </p>
                </div>
              </div>
            )}

            {previewPage === 'buttons-forms' && (
              <div className="space-y-5">
                <h2 style={{ fontFamily: headingFont, fontSize: `${activeScale.h2SizePx}px`, color: c.textHeading }}>
                  Buttons &amp; Form Controls
                </h2>
                <div className="flex flex-wrap gap-3 items-center">
                  <button type="button" style={primaryBtnStyle}>
                    Primary Action
                  </button>
                  <button type="button" style={secondaryBtnStyle}>
                    Secondary Button
                  </button>
                  <button
                    type="button"
                    disabled
                    style={{
                      ...primaryBtnStyle,
                      backgroundColor: c.disabledColor,
                      color: c.textMuted,
                      cursor: 'not-allowed',
                    }}
                  >
                    Disabled State
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium" style={{ color: bf.labelColor }}>
                      Search Field
                    </label>
                    <input type="search" readOnly placeholder="Search repair guides..." className="w-full px-3 text-sm" style={inputStyle} />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium" style={{ color: bf.labelColor }}>
                      Dropdown Select
                    </label>
                    <select className="w-full px-3 text-sm" style={inputStyle} defaultValue="engine">
                      <option value="engine">Engine Repairs</option>
                      <option value="brakes">Brake Systems</option>
                      <option value="electrical">Electrical</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium" style={{ color: bf.labelColor }}>
                      Text Input (Success)
                    </label>
                    <input type="text" readOnly value="P0300 Verified" className="w-full px-3 text-sm" style={{ ...inputStyle, borderColor: bf.successColor }} />
                    <div className="text-[11px]" style={{ color: bf.successColor }}>
                      Valid OBD-II code format.
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium" style={{ color: bf.labelColor }}>
                      Text Input (Error)
                    </label>
                    <input type="text" readOnly value="Invalid" className="w-full px-3 text-sm" style={{ ...inputStyle, borderColor: bf.errorColor }} />
                    <div className="text-[11px]" style={{ color: bf.errorColor }}>
                      Please enter a valid 4-digit model year.
                    </div>
                  </div>
                </div>
                <label className="inline-flex items-center gap-2 text-xs" style={{ color: c.textSecondary }}>
                  <input type="checkbox" defaultChecked style={{ accentColor: c.primary }} />
                  Remember this vehicle in My Garage
                </label>
              </div>
            )}

            {previewPage === 'components' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div style={cardStyle('statBlock')}>
                    <div className="text-xs" style={{ color: c.textMuted }}>Total DIY Saved</div>
                    <div className="text-2xl font-bold tabular-nums mt-1" style={{ color: c.primary }}>$42,810</div>
                  </div>
                  <div style={cardStyle('alertBox')}>
                    <div className="text-xs font-semibold" style={{ color: c.textHeading }}>Safety Alert Box</div>
                    <div className="text-[11px] mt-0.5" style={{ color: c.textSecondary }}>
                      Always support raised vehicles on rated jack stands.
                    </div>
                  </div>
                </div>

                {/* Tabs preview */}
                <div style={cardStyle('tabBar')} className="inline-flex gap-1">
                  {(['all', 'verified', 'diy'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setSampleTab(tab)}
                      className="px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer"
                      style={{
                        backgroundColor: sampleTab === tab ? c.primaryBtnBg : 'transparent',
                        color: sampleTab === tab ? c.primaryBtnText : c.textMuted,
                      }}
                    >
                      {tab === 'all' ? 'All Guides' : tab === 'verified' ? 'Verified' : 'DIY Logs'}
                    </button>
                  ))}
                </div>

                {/* Accordion preview */}
                <div style={cardStyle('accordion')}>
                  <button
                    type="button"
                    onClick={() => setAccordionOpen((v) => !v)}
                    className="w-full flex items-center justify-between text-xs font-semibold cursor-pointer"
                    style={{ color: c.textHeading }}
                  >
                    <span>Accordion Example: Torque Specification Checklist</span>
                    <ChevronDown className={`w-4 h-4 transition-transform ${accordionOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {accordionOpen && (
                    <p className="text-xs mt-2" style={{ color: c.textSecondary }}>
                      Always verify fastener torque values against your vehicle factory service manual.
                    </p>
                  )}
                </div>

                {/* Table preview */}
                <div style={cardStyle('table')} className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr style={{ borderBottom: `1px solid ${c.borderColor}`, color: c.textMuted }}>
                        <th className="py-1.5 pr-3">Service</th>
                        <th className="py-1.5 pr-3">Interval</th>
                        <th className="py-1.5">Est. Time</th>
                      </tr>
                    </thead>
                    <tbody className="tabular-nums" style={{ color: c.textSecondary }}>
                      <tr style={{ borderBottom: `1px solid ${c.borderColor}` }}>
                        <td className="py-1.5 pr-3">Oil &amp; Filter</td>
                        <td className="py-1.5 pr-3">5,000 mi</td>
                        <td className="py-1.5">30 mins</td>
                      </tr>
                      <tr>
                        <td className="py-1.5 pr-3">Brake Fluid Flush</td>
                        <td className="py-1.5 pr-3">2 years</td>
                        <td className="py-1.5">1 hour</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {previewPage === 'typography' && (
              <div className="space-y-4">
                <h1 style={{ fontFamily: headingFont, fontSize: `${activeScale.h1SizePx}px`, fontWeight: t.headingWeight, color: c.textHeading, lineHeight: 1.12 }}>
                  H1 Display Heading
                </h1>
                <h2 style={{ fontFamily: headingFont, fontSize: `${activeScale.h2SizePx}px`, fontWeight: t.headingWeight, color: c.textHeading }}>
                  H2 Section Title
                </h2>
                <h3 style={{ fontFamily: headingFont, fontSize: `${activeScale.h3SizePx}px`, fontWeight: t.headingWeight, color: c.textHeading }}>
                  H3 Card &amp; Step Heading
                </h3>
                <p style={{ color: c.textMain, marginBottom: `${t.paragraphSpacingPx}px` }}>
                  Body paragraph prose shows how line height, letter spacing, and font weight read across repair instructions and diagnostic steps on every screen size.
                </p>
                <p className="text-xs" style={{ color: c.textMuted }}>
                  Muted metadata label · Code sample:{' '}
                  <span style={{ fontFamily: monoFont, color: c.textLink }}>P0300 · 18 Nm</span>
                </p>
                <div className="flex items-center gap-3">
                  <button type="button" style={primaryBtnStyle}>Button Label</button>
                  <span className="text-xs underline" style={{ color: c.textLink }}>Inline Link Style</span>
                </div>
              </div>
            )}
          </div>

          {/* Footer Preview */}
          <div
            className="px-4 border-t shrink-0"
            style={{
              backgroundColor: f.bgColor,
              color: f.textColor,
              borderColor: c.borderColor,
              paddingTop: `${Math.min(48, Math.max(16, f.paddingYPx))}px`,
              paddingBottom: `${Math.min(48, Math.max(16, f.paddingYPx))}px`,
              textAlign: f.alignment === 'center' ? 'center' : 'left',
            }}
          >
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
              <div className="space-y-1">
                {f.showLogo && (
                  <div className="font-bold" style={{ fontFamily: headingFont, color: f.headingColor }}>
                    {h.brandWordmark || 'WrenchItGuide'}
                  </div>
                )}
                <p className="text-[11px]">{f.tagline}</p>
              </div>
              {f.columns
                .filter((col) => col.visible)
                .slice(0, 3)
                .map((col) => (
                  <div key={col.id} className="space-y-1">
                    <div className="font-semibold text-[11px]" style={{ color: f.headingColor }}>
                      {col.heading}
                    </div>
                    <div className="flex flex-col gap-0.5">
                      {col.links
                        .filter((l) => l.visible)
                        .slice(0, 4)
                        .map((lnk) => (
                          <span key={lnk.id} className="text-[11px]" style={{ color: f.linkColor }}>
                            {lnk.label}
                          </span>
                        ))}
                    </div>
                  </div>
                ))}
            </div>
            <div className="mt-4 pt-3 border-t text-[11px]" style={{ borderColor: c.borderColor }}>
              {f.copyrightText}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
