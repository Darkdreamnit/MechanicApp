import React, { useState } from 'react';
import { Clock, Monitor, Smartphone, Tablet, X } from 'lucide-react';
import {
  BRAKE_GUIDE_IMAGE_PATH,
  DIAGNOSTICS_IMAGE_PATH,
  MAINTENANCE_IMAGE_PATH,
} from '../../data/catalogConstants';
import type { TipsArticleDraftState } from '../../types/tipsCreator';
import {
  estimateDraftReadingMinutes,
  serializeDraftToMarkdown,
} from '../../utils/tipsArticleMarkdown';
import { ArticleMarkdownBody } from '../ArticleMarkdownBody';
import { MediaImage } from '../MediaImage';

const PREVIEW_FALLBACKS = [
  MAINTENANCE_IMAGE_PATH,
  DIAGNOSTICS_IMAGE_PATH,
  BRAKE_GUIDE_IMAGE_PATH,
];

export function AdminTipsCreatorPreviewModal({
  draft,
  authorName,
  onClose,
}: {
  draft: TipsArticleDraftState;
  authorName: string;
  onClose: () => void;
}) {
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const markdownBody = serializeDraftToMarkdown(draft);
  const readingMinutes = estimateDraftReadingMinutes(draft);
  const heroSrc =
    draft.imageUrl.trim() ||
    PREVIEW_FALLBACKS[Math.abs((draft.title || 'tip').length) % PREVIEW_FALLBACKS.length];

  const widthClass =
    viewport === 'mobile'
      ? 'max-w-[390px]'
      : viewport === 'tablet'
        ? 'max-w-[768px]'
        : 'max-w-4xl';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label="Article Live Preview"
    >
      <div className="shrink-0 h-14 px-4 sm:px-6 bg-[#0B0D10] border-b border-white/10 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#E11D48]">
            Live Preview
          </span>
          <span className="text-sm text-slate-300 truncate hidden sm:inline">
            {draft.title || 'Untitled Article'}
          </span>
        </div>

        <div className="inline-flex items-center p-1 rounded-xl bg-[#131720] border border-white/10">
          {(
            [
              { id: 'desktop', label: 'Desktop', icon: Monitor },
              { id: 'tablet', label: 'Tablet', icon: Tablet },
              { id: 'mobile', label: 'Mobile', icon: Smartphone },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = viewport === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setViewport(id)}
                className={`min-h-[32px] px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#BB0A30] text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="min-h-[34px] px-3 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
        >
          <X className="w-4 h-4" />
          Close
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div
          className={`${widthClass} mx-auto transition-all duration-200 rounded-2xl border border-white/10 bg-[#131720] overflow-hidden shadow-2xl`}
        >
          <div className="aspect-[21/9] w-full bg-[#0B0D10] overflow-hidden relative">
            <MediaImage
              src={heroSrc}
              alt={draft.imageAlt || draft.title || 'Article preview'}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
            <div className="absolute bottom-4 left-5 right-5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-400 mb-1.5">
                {draft.category}
              </p>
              <h1 className="font-display text-xl sm:text-3xl font-bold text-white leading-tight">
                {draft.title || 'Untitled Article'}
              </h1>
            </div>
          </div>

          {draft.imageCaption && (
            <p className="px-6 pt-3 text-xs text-slate-400 italic text-center">
              {draft.imageCaption}
            </p>
          )}

          <div className="px-5 sm:px-8 py-4 border-b border-white/10 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-slate-400">
            <span className="font-medium text-slate-200">{authorName || 'AudiDTC'}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Clock className="w-3.5 h-3.5" />
              {readingMinutes} min read
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {draft.publicationStatus === 'published'
                ? 'Published'
                : draft.publicationStatus === 'scheduled'
                  ? 'Scheduled'
                  : 'Draft Preview'}
            </span>
          </div>

          <div className="p-5 sm:p-8 space-y-5">
            {draft.summary && (
              <p className="text-base sm:text-lg leading-relaxed text-slate-200 font-medium">
                {draft.summary}
              </p>
            )}

            <ArticleMarkdownBody body={markdownBody} faqs={draft.faqs} />

            {draft.tags.length > 0 && (
              <div className="pt-4 border-t border-white/10 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span className="font-medium text-slate-300">Topics:</span>
                {draft.tags.map((tag, i) => (
                  <span
                    key={i}
                    className="px-2.5 py-1 rounded-md bg-[#0B0D10] border border-white/10 text-slate-300"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
