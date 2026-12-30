import React, { useEffect } from 'react';
import { ArrowRight, Edit3, ShieldCheck, Star } from 'lucide-react';
import type { RepairGuide } from '../types/repair';
import type { RelatedGuideMatch } from '../utils/relatedGuides';
import { buildGuidePath, buildObdCodePath } from '../utils/seoRouting';
import { trackAnalyticsEvent } from '../services/platformService';
import { MediaImage } from './MediaImage';

export interface DiagnosticFlowStep {
  number: string;
  title: string;
  description: string;
  actionLabel?: string;
  href?: string;
  onClick?: () => void;
}

interface RelatedFixesSectionProps {
  heading?: string;
  subtitle?: string;
  matches: RelatedGuideMatch[];
  diagnosticSteps?: DiagnosticFlowStep[];
  relatedCodes?: Array<{ code: string; description: string; source: 'paired' | 'family' }>;
  onOpenGuide: (guide: RepairGuide) => void;
  onEditGuide?: (guide: RepairGuide) => void;
  isAdmin?: boolean;
  onOpenObdCode?: (code: string) => void;
  exploreAllLabel?: string;
  onExploreAll?: () => void;
  emptyMessage?: string;
  placement?: string;
}

export function RelatedFixesSection({
  heading = 'Related Repairs You May Need',
  subtitle,
  matches,
  diagnosticSteps,
  relatedCodes,
  onOpenGuide,
  onEditGuide,
  isAdmin = false,
  onOpenObdCode,
  exploreAllLabel,
  onExploreAll,
  emptyMessage,
  placement = 'general',
}: RelatedFixesSectionProps) {
  const hasMatches = matches.length > 0;
  const hasSteps = Boolean(diagnosticSteps && diagnosticSteps.length > 0);
  const hasCodes = Boolean(relatedCodes && relatedCodes.length > 0);

  const matchSignature = matches.map((m) => m.guide.id).join(',');
  useEffect(() => {
    if (!hasMatches) return;
    trackAnalyticsEvent(
      'recommendation_impression',
      placement,
      `${placement}: ${matches.length} shown`,
      { placement, resultCount: matches.length },
      `rec_imp:${placement}:${matchSignature}`,
    );
  }, [hasMatches, placement, matchSignature, matches.length]);

  if (!hasMatches && !hasSteps && !hasCodes && !emptyMessage) {
    return null;
  }

  const gridColsClass =
    matches.length >= 3
      ? 'grid-cols-1 md:grid-cols-3'
      : matches.length === 2
        ? 'grid-cols-1 md:grid-cols-2'
        : 'grid-cols-1 max-w-xl';

  return (
    <section
      aria-label={heading}
      className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-6 print:hidden"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1 max-w-2xl">
          <h2 className="text-base sm:text-lg font-semibold text-white tracking-tight">
            {heading}
          </h2>
          {subtitle && (
            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
              {subtitle}
            </p>
          )}
        </div>

        {exploreAllLabel && onExploreAll && (
          <button
            type="button"
            onClick={onExploreAll}
            className="inline-flex items-center gap-1.5 min-h-[38px] text-xs font-semibold text-[#F97316] hover:text-orange-300 whitespace-nowrap shrink-0 transition-colors cursor-pointer self-start sm:self-auto"
          >
            <span>{exploreAllLabel}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Matching Guides Grid */}
      {hasMatches ? (
        <div className={`grid ${gridColsClass} gap-3.5`}>
          {matches.map((item) => {
            const { guide, reason, matchType, vehicleLabel, dtcCodes } = item;
            const kickerColor =
              matchType === 'direct-code' || matchType === 'same-problem'
                ? 'text-[#F97316]'
                : matchType === 'same-vehicle' || matchType === 'same-engine'
                  ? 'text-blue-400'
                  : 'text-slate-400';

            const thumbUrl = guide.photos?.[0]?.thumbnailUrl || guide.photos?.[0]?.url || '';
            return (
              <div
                key={guide.id}
                className="group flex flex-col justify-between gap-3 p-4 rounded-xl bg-[#0B0D10] border border-white/10 hover:border-white/25 transition-colors"
              >
                <a
                  href={buildGuidePath(guide.id)}
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
                      return;
                    }
                    e.preventDefault();
                    trackAnalyticsEvent(
                      'recommendation_click',
                      guide.id,
                      guide.title,
                      { placement, repairCategory: guide.category },
                    );
                    onOpenGuide(guide);
                  }}
                  className="space-y-2.5 min-w-0 block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-lg"
                >
                  {thumbUrl && (
                    <div className="aspect-[16/9] w-full rounded-lg overflow-hidden bg-[#131720] border border-white/10">
                      <MediaImage
                        src={thumbUrl}
                        alt={guide.title}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                      />
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className={`font-medium truncate ${kickerColor}`}>
                      {reason}
                    </span>
                    {guide.isVerifiedGuide && (
                      <ShieldCheck
                        aria-label="Verified guide"
                        className="w-3.5 h-3.5 text-blue-400 shrink-0"
                      />
                    )}
                  </div>

                  <h3 className="text-sm font-semibold text-white group-hover:text-blue-300 leading-snug line-clamp-2 transition-colors">
                    {guide.title}
                  </h3>

                  {guide.summary && (
                    <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                      {guide.summary}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
                    <span className="truncate max-w-full">
                      {item.compatibilityLabel || vehicleLabel}
                    </span>
                    {dtcCodes.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-slate-300">
                          {dtcCodes.slice(0, 2).join(', ')}
                        </span>
                      </>
                    )}
                  </div>
                </a>

                <div className="pt-2.5 border-t border-white/10 flex items-center justify-between gap-2 text-xs text-slate-400 tabular-nums">
                  <div className="flex items-center gap-1.5 min-w-0 truncate">
                    <span>{guide.difficulty}</span>
                    <span aria-hidden="true">·</span>
                    <span>{guide.estimatedTime}</span>
                    {guide.ratingCount > 0 ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-0.5 text-slate-300">
                          <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                          {guide.averageRating.toFixed(1)}
                        </span>
                      </>
                    ) : guide.helpfulCount > 0 ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{guide.helpfulCount} helpful</span>
                      </>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {isAdmin && onEditGuide && (
                      <button
                        type="button"
                        onClick={() => onEditGuide(guide)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-600/15 hover:bg-blue-600/25 border border-blue-500/30 text-[11px] font-medium text-blue-300 whitespace-nowrap cursor-pointer transition-colors"
                        aria-label={`Edit ${guide.title}`}
                      >
                        <Edit3 className="w-3 h-3" />
                        Edit
                      </button>
                    )}
                    <a
                      href={buildGuidePath(guide.id)}
                      onClick={(e) => {
                        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
                          return;
                        }
                        e.preventDefault();
                        trackAnalyticsEvent(
                          'recommendation_click',
                          guide.id,
                          guide.title,
                          { placement, repairCategory: guide.category },
                        );
                        onOpenGuide(guide);
                      }}
                      className="inline-flex items-center gap-1 font-semibold text-slate-200 hover:text-[#F97316] whitespace-nowrap transition-colors"
                    >
                      <span>Read</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                    </a>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : emptyMessage ? (
        <p className="text-xs sm:text-sm text-slate-400">{emptyMessage}</p>
      ) : null}

      {/* Next-Step Diagnostic Flow */}
      {hasSteps && diagnosticSteps && (
        <div className="pt-5 border-t border-white/10 space-y-3">
          <h3 className="text-xs font-semibold text-slate-300">
            Next-Step Diagnostic Flow
          </h3>
          <ol className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
            {diagnosticSteps.map((step) => (
              <li key={step.number} className="space-y-1.5 min-w-0">
                <div className="flex items-baseline gap-2">
                  <span className="font-mono text-xs font-semibold text-[#F97316] tabular-nums shrink-0">
                    {step.number}.
                  </span>
                  <span className="text-sm font-semibold text-white leading-snug">
                    {step.title}
                  </span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed pl-6">
                  {step.description}
                </p>
                {step.actionLabel && step.onClick && (
                  <div className="pl-6 pt-0.5">
                    {step.href ? (
                      <a
                        href={step.href}
                        onClick={(e) => {
                          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
                            return;
                          }
                          e.preventDefault();
                          step.onClick?.();
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-400 hover:text-blue-300 whitespace-nowrap transition-colors cursor-pointer"
                      >
                        <span>{step.actionLabel}</span>
                        <ArrowRight className="w-3 h-3" />
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={step.onClick}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-400 hover:text-blue-300 whitespace-nowrap transition-colors cursor-pointer"
                      >
                        <span>{step.actionLabel}</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* Related OBD2 Codes (shown when viewing a trouble code or guide with linked codes) */}
      {hasCodes && relatedCodes && onOpenObdCode && (
        <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-4">
          <span className="text-xs font-medium text-slate-400 shrink-0">
            Check related codes:
          </span>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {relatedCodes.map((entry) => (
              <a
                key={entry.code}
                href={buildObdCodePath(entry.code)}
                title={entry.description}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
                    return;
                  }
                  e.preventDefault();
                  onOpenObdCode(entry.code);
                }}
                className="inline-flex items-center gap-1.5 text-xs hover:text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <span className="font-mono font-semibold text-[#F97316]">
                  {entry.code}
                </span>
                <span className="text-slate-400 max-w-[180px] truncate">
                  {entry.description}
                </span>
              </a>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
