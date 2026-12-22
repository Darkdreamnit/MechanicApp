import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  Check,
  ExternalLink,
  FileText,
  LayoutTemplate,
  Loader2,
  Lock,
  Mail,
  Megaphone,
  Palette,
  PauseCircle,
  Save,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Star,
} from 'lucide-react';
import {
  type AnnouncementTone,
  BRAND_ACCENT_PRESETS,
  type BrandAccentPreset,
  type RepairGuide,
  VALIDATION_LIMITS,
} from '../../types/repair';

export interface SiteControlsFormState {
  announcement: string;
  announcementTone: AnnouncementTone;
  announcementLink: string;
  announcementStartsAt: string;
  announcementEndsAt: string;
  allowCommunityVehicles: boolean;
  maintenanceNotice: boolean;
  readOnlyMode: boolean;
  pauseNewGuides: boolean;
  pauseNewComments: boolean;
  pauseNewQuestions: boolean;
  featuredGuideIds: string[];
  contactEmail: string;
  safetyNotice: string;
  blockedTermsText: string;
  requireApprovalNewUsers: boolean;
  newUserApprovalDays: number;
  approvalFlaggedKeywordsText: string;
  newMemberDailyGuideCap: number;
  newMemberCapDays: number;
  blockedEmailDomainsText: string;
  flagExternalLinks: boolean;
  preventDuplicatePosts: boolean;
  heroHeadline: string;
  heroSubtitle: string;
  showLeaderboardSection: boolean;
  showWalletSavings: boolean;
  termsOverride: string;
  privacyOverride: string;
  brandAccentPreset: BrandAccentPreset;
  heroImageUrl: string;
  footerTagline: string;
  guideCollectionsJson?: string;
  scheduledSwitchesJson?: string;
}

interface AdminSiteSettingsPanelProps {
  form: SiteControlsFormState;
  setForm: React.Dispatch<React.SetStateAction<SiteControlsFormState>>;
  guides: RepairGuide[];
  saving: boolean;
  savedNote: string | null;
  onSave: () => Promise<void>;
}

const TONE_OPTIONS: Array<{
  key: AnnouncementTone;
  label: string;
  previewClass: string;
}> = [
  {
    key: 'info',
    label: 'Info (Blue)',
    previewClass: 'bg-sky-500/15 border-sky-500/30 text-sky-200',
  },
  {
    key: 'warning',
    label: 'Warning (Amber)',
    previewClass: 'bg-amber-500/15 border-amber-500/30 text-amber-200',
  },
  {
    key: 'urgent',
    label: 'Urgent (Red)',
    previewClass: 'bg-red-500/15 border-red-500/30 text-red-200',
  },
];

function isoToLocalInput(iso: string): string {
  if (!iso) return '';
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return '';
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function localInputToIso(val: string): string {
  const trimmed = val.trim();
  if (!trimmed) return '';
  const ts = Date.parse(trimmed);
  if (!Number.isFinite(ts)) return '';
  return new Date(ts).toISOString();
}

export function AdminSiteSettingsPanel({
  form,
  setForm,
  guides,
  saving,
  savedNote,
  onSave,
}: AdminSiteSettingsPanelProps) {
  const [guideSearch, setGuideSearch] = useState('');

  const candidateGuides = useMemo(() => {
    const q = guideSearch.trim().toLowerCase();
    return guides
      .filter((g) => {
        if (!q) return true;
        return `${g.title} ${g.vehicleLabel} ${g.problemTitle} ${g.authorName}`
          .toLowerCase()
          .includes(q);
      })
      .slice(0, 24);
  }, [guides, guideSearch]);

  const toggleFeatured = (guideId: string) => {
    setForm((prev) => {
      const exists = prev.featuredGuideIds.includes(guideId);
      if (exists) {
        return {
          ...prev,
          featuredGuideIds: prev.featuredGuideIds.filter((id) => id !== guideId),
        };
      }
      if (prev.featuredGuideIds.length >= VALIDATION_LIMITS.featuredGuidesMax) {
        return prev;
      }
      return {
        ...prev,
        featuredGuideIds: [...prev.featuredGuideIds, guideId],
      };
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
            <SlidersHorizontal className="w-5 h-5 text-orange-400" />
            Site Controls & Feature Toggles
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Adjust live site behavior, banners, pinned homepage guides, spam filters, and legal notices without redeploying.
          </p>
        </div>
        <button
          type="button"
          onClick={onSave}
          disabled={saving}
          className="px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-2 shrink-0 cursor-pointer"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save All Site Controls
        </button>
      </div>

      {savedNote && (
        <div className="px-3.5 py-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 text-xs font-semibold flex items-center gap-2">
          <Check className="w-4 h-4" />
          {savedNote}
        </div>
      )}

      {/* Announcement Banner */}
      <div className="rounded-xl bg-[#131720] border border-white/10 p-5 space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-white">
          <Megaphone className="w-4 h-4 text-orange-400" />
          Announcement Banner
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-400">Banner message</label>
            <input
              type="text"
              maxLength={VALIDATION_LIMITS.announcementMax}
              value={form.announcement}
              onChange={(e) => setForm((p) => ({ ...p, announcement: e.target.value }))}
              placeholder="Leave blank to hide banner"
              className="w-full h-10 px-3 rounded-lg bg-[#0B0D10] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500/50"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-400">
              Optional link (/path or https://...)
            </label>
            <input
              type="text"
              maxLength={VALIDATION_LIMITS.announcementLinkMax}
              value={form.announcementLink}
              onChange={(e) => setForm((p) => ({ ...p, announcementLink: e.target.value }))}
              placeholder="e.g. /obd-codes or https://wrenchitguide.com/..."
              className="w-full h-10 px-3 rounded-lg bg-[#0B0D10] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500/50"
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-slate-400 mr-1">Banner color:</span>
          {TONE_OPTIONS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setForm((p) => ({ ...p, announcementTone: t.key }))}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                form.announcementTone === t.key
                  ? t.previewClass
                  : 'bg-[#0B0D10] border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        {/* Schedule Window */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-white/10">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-400 flex items-center gap-1.5">
                <CalendarClock className="w-3.5 h-3.5 text-slate-400" />
                Start date &amp; time (optional)
              </label>
              {form.announcementStartsAt && (
                <button
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, announcementStartsAt: '' }))}
                  className="text-[11px] text-slate-400 hover:text-white cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
            <input
              type="datetime-local"
              value={isoToLocalInput(form.announcementStartsAt)}
              onChange={(e) =>
                setForm((p) => ({ ...p, announcementStartsAt: localInputToIso(e.target.value) }))
              }
              className="w-full h-10 px-3 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-white focus:outline-none focus:border-orange-500/50 [color-scheme:dark]"
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-400 flex items-center gap-1.5">
                <CalendarClock className="w-3.5 h-3.5 text-slate-400" />
                End / expire date &amp; time (optional)
              </label>
              {form.announcementEndsAt && (
                <button
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, announcementEndsAt: '' }))}
                  className="text-[11px] text-slate-400 hover:text-white cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
            <input
              type="datetime-local"
              value={isoToLocalInput(form.announcementEndsAt)}
              onChange={(e) =>
                setForm((p) => ({ ...p, announcementEndsAt: localInputToIso(e.target.value) }))
              }
              className="w-full h-10 px-3 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-white focus:outline-none focus:border-orange-500/50 [color-scheme:dark]"
            />
          </div>
        </div>

        {/* Schedule Validation & Status */}
        {(() => {
          const msg = form.announcement.trim();
          const startTs = form.announcementStartsAt ? Date.parse(form.announcementStartsAt) : NaN;
          const endTs = form.announcementEndsAt ? Date.parse(form.announcementEndsAt) : NaN;
          const nowTs = Date.now();
          const invalidRange =
            Number.isFinite(startTs) && Number.isFinite(endTs) && endTs <= startTs;

          let statusText = 'Hidden (empty message)';
          let statusClass = 'text-slate-400 border-white/10 bg-[#0B0D10]';
          if (invalidRange) {
            statusText = 'Invalid window — end time must be after start time';
            statusClass = 'text-red-200 border-red-500/40 bg-red-500/10';
          } else if (msg) {
            if (Number.isFinite(startTs) && nowTs < startTs) {
              statusText = `Scheduled — goes live ${new Date(startTs).toLocaleString()}`;
              statusClass = 'text-sky-200 border-sky-500/30 bg-sky-500/10';
            } else if (Number.isFinite(endTs) && nowTs >= endTs) {
              statusText = `Expired — ended ${new Date(endTs).toLocaleString()}`;
              statusClass = 'text-amber-200 border-amber-500/30 bg-amber-500/10';
            } else if (Number.isFinite(endTs)) {
              statusText = `Live now — auto-expires ${new Date(endTs).toLocaleString()}`;
              statusClass = 'text-emerald-200 border-emerald-500/30 bg-emerald-500/10';
            } else {
              statusText = 'Live now — stays visible until cleared';
              statusClass = 'text-emerald-200 border-emerald-500/30 bg-emerald-500/10';
            }
          }

          const previewToneClass =
            form.announcementTone === 'urgent'
              ? 'bg-red-600/20 border-red-500/35 text-red-100'
              : form.announcementTone === 'warning'
                ? 'bg-amber-500/15 border-amber-500/30 text-amber-100'
                : 'bg-blue-600/15 border-blue-500/25 text-blue-200';
          const rawLink = form.announcementLink.trim();
          const isExternal = rawLink.startsWith('https://') || rawLink.startsWith('http://');

          return (
            <div className="space-y-3">
              <div className={`px-3 py-2 rounded-lg border text-[11px] font-semibold flex flex-wrap items-center justify-between gap-2 ${statusClass}`}>
                <span>Schedule status: {statusText}</span>
                {(form.announcementStartsAt || form.announcementEndsAt) && (
                  <span className="text-[10px] opacity-80">Times shown in your local timezone (stored in UTC)</span>
                )}
              </div>

              <div className="rounded-lg border border-white/10 overflow-hidden bg-[#0B0D10]">
                <div className="px-3 py-1.5 bg-black/40 border-b border-white/10 text-[10px] uppercase tracking-wider text-slate-500 font-bold">
                  Live Header Banner Preview
                </div>
                <div className="px-3 py-2.5 flex items-center justify-between text-[11px] text-slate-400 border-b border-white/5">
                  <span className="font-bold text-white tracking-tight">WrenchItGuide</span>
                  <span className="text-[10px] text-slate-500">Vehicles · OBD Codes · Needs Help</span>
                </div>
                {msg ? (
                  <div className={`${previewToneClass} border-b px-4 py-2.5 text-center text-xs sm:text-sm`}>
                    <span>{msg}</span>
                    {rawLink && (
                      <span className="ml-2 inline-flex items-center gap-1 underline font-semibold">
                        Learn more
                        {isExternal && <ExternalLink className="w-3 h-3" />}
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="px-4 py-3 text-center text-[11px] text-slate-500 italic">
                    Type a banner message above to preview how it will look beneath the site header.
                  </div>
                )}
              </div>
            </div>
          );
        })()}
      </div>

      {/* Live Feature Toggles */}
      <div className="rounded-xl bg-[#131720] border border-white/10 p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold text-white">
          <PauseCircle className="w-4 h-4 text-orange-400" />
          Live Mode & Posting Controls
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {([
            {
              key: 'readOnlyMode',
              title: 'Read-only mode',
              desc: 'Blocks new guides, comments, questions, and answers site-wide while keeping browsing open.',
              danger: true,
              Icon: Lock,
            },
            {
              key: 'maintenanceNotice',
              title: 'Maintenance notice banner',
              desc: 'Shows a scheduled maintenance bar at the top of the app.',
              danger: false,
              Icon: ShieldAlert,
            },
            {
              key: 'pauseNewGuides',
              title: 'Pause new repair guides',
              desc: 'Temporarily stops members from publishing new repair guides.',
              danger: false,
              Icon: PauseCircle,
            },
            {
              key: 'pauseNewComments',
              title: 'Pause new comments',
              desc: 'Temporarily disables comments and replies on guides.',
              danger: false,
              Icon: PauseCircle,
            },
            {
              key: 'pauseNewQuestions',
              title: 'Pause Needs Help Q&A posting',
              desc: 'Stops new questions and answers in the Needs Help forum.',
              danger: false,
              Icon: PauseCircle,
            },
            {
              key: 'allowCommunityVehicles',
              title: 'Allow community vehicles',
              desc: 'Lets members add new year/make/model vehicles to the catalog.',
              danger: false,
              Icon: Check,
            },
          ] as const).map(({ key, title, desc, danger, Icon }) => {
            const checked = Boolean(form[key]);
            return (
              <label
                key={key}
                className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                  checked && danger
                    ? 'bg-red-500/10 border-red-500/40'
                    : checked
                      ? 'bg-orange-500/10 border-orange-500/35'
                      : 'bg-[#0B0D10] border-white/10 hover:border-white/20'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => setForm((p) => ({ ...p, [key]: e.target.checked }))}
                  className="mt-1 accent-orange-500 w-4 h-4 shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Icon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    {title}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">{desc}</p>
                </div>
              </label>
            );
          })}
        </div>
      </div>

      {/* Featured Guides */}
      <div className="rounded-xl bg-[#131720] border border-white/10 p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Star className="w-4 h-4 text-orange-400" />
              Pinned Homepage Featured Guides ({form.featuredGuideIds.length}/
              {VALIDATION_LIMITS.featuredGuidesMax})
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Select up to {VALIDATION_LIMITS.featuredGuidesMax} guides to highlight on the homepage.
            </p>
          </div>
          {form.featuredGuideIds.length > 0 && (
            <button
              type="button"
              onClick={() => setForm((p) => ({ ...p, featuredGuideIds: [] }))}
              className="text-xs font-bold text-slate-400 hover:text-white cursor-pointer"
            >
              Clear pinned
            </button>
          )}
        </div>

        <input
          type="text"
          value={guideSearch}
          onChange={(e) => setGuideSearch(e.target.value)}
          placeholder="Filter guides by title, vehicle, or author..."
          className="w-full h-9 px-3 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500/50"
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1">
          {candidateGuides.map((g) => {
            const pinned = form.featuredGuideIds.includes(g.id);
            const atLimit =
              !pinned && form.featuredGuideIds.length >= VALIDATION_LIMITS.featuredGuidesMax;
            return (
              <button
                key={g.id}
                type="button"
                disabled={atLimit}
                onClick={() => toggleFeatured(g.id)}
                className={`p-2.5 rounded-lg border text-left transition-colors flex items-start gap-2.5 cursor-pointer disabled:opacity-40 ${
                  pinned
                    ? 'bg-orange-500/15 border-orange-500/50'
                    : 'bg-[#0B0D10] border-white/10 hover:border-white/20'
                }`}
              >
                <Star
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    pinned ? 'text-orange-400 fill-orange-400' : 'text-slate-600'
                  }`}
                />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">{g.title}</div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {g.vehicleLabel} · by {g.authorName}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Footer Notices & Spam Words */}
      <div className="rounded-xl bg-[#131720] border border-white/10 p-5 space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-white">
          <Mail className="w-4 h-4 text-orange-400" />
          Contact, Safety Notice & Spam Filter
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-400">Public contact email</label>
            <input
              type="email"
              maxLength={VALIDATION_LIMITS.contactEmailMax}
              value={form.contactEmail}
              onChange={(e) => setForm((p) => ({ ...p, contactEmail: e.target.value }))}
              placeholder="wrenchitguide@gmail.com"
              className="w-full h-10 px-3 rounded-lg bg-[#0B0D10] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500/50"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-400">
              Footer safety disclaimer (optional override)
            </label>
            <textarea
              rows={2}
              maxLength={VALIDATION_LIMITS.safetyNoticeMax}
              value={form.safetyNotice}
              onChange={(e) => setForm((p) => ({ ...p, safetyNotice: e.target.value }))}
              placeholder="Leave blank to use default DIY safety disclaimer."
              className="w-full p-2.5 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500/50 resize-none"
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-400">
            Blocked words & spam links (one per line or comma-separated)
          </label>
          <textarea
            rows={4}
            value={form.blockedTermsText}
            onChange={(e) => setForm((p) => ({ ...p, blockedTermsText: e.target.value }))}
            placeholder={'bit.ly\ncrypto-bonus\nfree-parts.ru'}
            className="w-full p-3 rounded-lg bg-[#0B0D10] border border-white/10 text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500/50"
          />
          <p className="text-[11px] text-slate-500">
            Blocks new guides, comments, help questions, and answers containing any listed term (max {VALIDATION_LIMITS.blockedTermsMax} terms).
          </p>
        </div>
      </div>

      {/* Pre-Publish Approval Queue & Spam Guardrails */}
      <div className="rounded-xl bg-[#131720] border border-white/10 p-5 space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-white">
          <ShieldCheck className="w-4 h-4 text-orange-400" />
          Pre-Publish Approval &amp; Posting Guardrails
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="flex items-start gap-3 p-3 rounded-lg border bg-[#0B0D10] border-white/10 cursor-pointer">
            <input
              type="checkbox"
              checked={form.requireApprovalNewUsers}
              onChange={(e) => setForm((p) => ({ ...p, requireApprovalNewUsers: e.target.checked }))}
              className="mt-1 accent-orange-500 w-4 h-4 shrink-0"
            />
            <div>
              <div className="text-xs font-bold text-white">Hold new-account posts for approval</div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Posts from members newer than the review window go to the Approval Queue before going live.
              </p>
            </div>
          </label>
          <label className="flex items-start gap-3 p-3 rounded-lg border bg-[#0B0D10] border-white/10 cursor-pointer">
            <input
              type="checkbox"
              checked={form.flagExternalLinks}
              onChange={(e) => setForm((p) => ({ ...p, flagExternalLinks: e.target.checked }))}
              className="mt-1 accent-orange-500 w-4 h-4 shrink-0"
            />
            <div>
              <div className="text-xs font-bold text-white">Auto-flag posts with external links</div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Routes submissions containing http/https/www links into the Approval Queue.
              </p>
            </div>
          </label>
          <label className="flex items-start gap-3 p-3 rounded-lg border bg-[#0B0D10] border-white/10 cursor-pointer">
            <input
              type="checkbox"
              checked={form.preventDuplicatePosts}
              onChange={(e) => setForm((p) => ({ ...p, preventDuplicatePosts: e.target.checked }))}
              className="mt-1 accent-orange-500 w-4 h-4 shrink-0"
            />
            <div>
              <div className="text-xs font-bold text-white">Prevent duplicate submissions</div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Flags rapid repeat submissions with identical titles or bodies from the same account.
              </p>
            </div>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-400">New-user approval window (days)</label>
            <input
              type="number"
              min={0}
              max={365}
              value={form.newUserApprovalDays}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  newUserApprovalDays: Math.min(365, Math.max(0, Number(e.target.value || 0))),
                }))
              }
              className="w-full h-10 px-3 rounded-lg bg-[#0B0D10] border border-white/10 text-sm text-white focus:outline-none focus:border-orange-500/50"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-400">Daily guide cap (0 = unlimited)</label>
            <input
              type="number"
              min={0}
              max={100}
              value={form.newMemberDailyGuideCap}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  newMemberDailyGuideCap: Math.min(100, Math.max(0, Number(e.target.value || 0))),
                }))
              }
              className="w-full h-10 px-3 rounded-lg bg-[#0B0D10] border border-white/10 text-sm text-white focus:outline-none focus:border-orange-500/50"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-400">Guide cap applies for (days)</label>
            <input
              type="number"
              min={0}
              max={365}
              value={form.newMemberCapDays}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  newMemberCapDays: Math.min(365, Math.max(0, Number(e.target.value || 0))),
                }))
              }
              className="w-full h-10 px-3 rounded-lg bg-[#0B0D10] border border-white/10 text-sm text-white focus:outline-none focus:border-orange-500/50"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-400">
              Flagged keywords for manual review (one per line or comma-separated)
            </label>
            <textarea
              rows={3}
              value={form.approvalFlaggedKeywordsText}
              onChange={(e) => setForm((p) => ({ ...p, approvalFlaggedKeywordsText: e.target.value }))}
              placeholder={'whatsapp\ntelegram\ncontact me'}
              className="w-full p-2.5 rounded-lg bg-[#0B0D10] border border-white/10 text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500/50"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-400">
              Blocked disposable email domains (one per line or comma-separated)
            </label>
            <textarea
              rows={3}
              value={form.blockedEmailDomainsText}
              onChange={(e) => setForm((p) => ({ ...p, blockedEmailDomainsText: e.target.value }))}
              placeholder={'mailinator.com\ntempmail.org\nguerrillamail.com'}
              className="w-full p-2.5 rounded-lg bg-[#0B0D10] border border-white/10 text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500/50"
            />
          </div>
        </div>
      </div>

      {/* Live Text & Homepage Layout Editor */}
      <div className="rounded-xl bg-[#131720] border border-white/10 p-5 space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-white">
          <LayoutTemplate className="w-4 h-4 text-orange-400" />
          Live Text &amp; Homepage Layout Editor
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-400">
              Homepage hero headline (blank = default)
            </label>
            <input
              type="text"
              maxLength={VALIDATION_LIMITS.heroHeadlineMax}
              value={form.heroHeadline}
              onChange={(e) => setForm((p) => ({ ...p, heroHeadline: e.target.value }))}
              placeholder="Diagnose faster. Fix it right the first time."
              className="w-full h-10 px-3 rounded-lg bg-[#0B0D10] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500/50"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-400">
              Homepage hero subtitle (blank = default)
            </label>
            <input
              type="text"
              maxLength={VALIDATION_LIMITS.heroSubtitleMax}
              value={form.heroSubtitle}
              onChange={(e) => setForm((p) => ({ ...p, heroSubtitle: e.target.value }))}
              placeholder="Look up your exact vehicle, filter by symptom, and follow verified mechanic photo & clip guides..."
              className="w-full h-10 px-3 rounded-lg bg-[#0B0D10] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500/50"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="flex items-start gap-3 p-3 rounded-lg border bg-[#0B0D10] border-white/10 cursor-pointer">
            <input
              type="checkbox"
              checked={form.showWalletSavings}
              onChange={(e) => setForm((p) => ({ ...p, showWalletSavings: e.target.checked }))}
              className="mt-1 accent-orange-500 w-4 h-4 shrink-0"
            />
            <div>
              <div className="text-xs font-bold text-white">Show DIY wallet savings counter</div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Displays community dollars saved and claim counts inside the homepage hero.
              </p>
            </div>
          </label>
          <label className="flex items-start gap-3 p-3 rounded-lg border bg-[#0B0D10] border-white/10 cursor-pointer">
            <input
              type="checkbox"
              checked={form.showLeaderboardSection}
              onChange={(e) => setForm((p) => ({ ...p, showLeaderboardSection: e.target.checked }))}
              className="mt-1 accent-orange-500 w-4 h-4 shrink-0"
            />
            <div>
              <div className="text-xs font-bold text-white">Show Top Wrench leaderboard navigation</div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Toggles visibility of the public Top Wrench leaderboard link in the header.
              </p>
            </div>
          </label>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2 border-t border-white/10">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-400 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-slate-400" />
              Terms of Service override (blank = built-in Terms)
            </label>
            <textarea
              rows={5}
              maxLength={VALIDATION_LIMITS.legalOverrideMax}
              value={form.termsOverride}
              onChange={(e) => setForm((p) => ({ ...p, termsOverride: e.target.value }))}
              placeholder="Optional custom Terms of Service text. Leave blank to keep default legal page."
              className="w-full p-2.5 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500/50"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-400 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-slate-400" />
              Privacy Policy override (blank = built-in Privacy)
            </label>
            <textarea
              rows={5}
              maxLength={VALIDATION_LIMITS.legalOverrideMax}
              value={form.privacyOverride}
              onChange={(e) => setForm((p) => ({ ...p, privacyOverride: e.target.value }))}
              placeholder="Optional custom Privacy Policy text. Leave blank to keep default legal page."
              className="w-full p-2.5 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500/50"
            />
          </div>
        </div>
      </div>

      {/* Theme & Brand Presets */}
      <div className="rounded-xl bg-[#131720] border border-white/10 p-5 space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-white">
          <Palette className="w-4 h-4 text-orange-400" />
          Theme &amp; Brand Presets
        </div>
        <p className="text-xs text-slate-400 -mt-2">
          Choose the site-wide accent color applied to primary actions, active highlights, and Dark Bay / Garage Daylight themes.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {BRAND_ACCENT_PRESETS.map((preset) => {
            const active = form.brandAccentPreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => setForm((p) => ({ ...p, brandAccentPreset: preset.id }))}
                className={`p-3 rounded-xl border text-left transition-colors cursor-pointer space-y-2 ${
                  active
                    ? 'bg-white/[0.06] border-white/40 ring-1 ring-white/25'
                    : 'bg-[#0B0D10] border-white/10 hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="w-6 h-6 rounded-lg border border-white/20 shrink-0"
                    style={{ backgroundColor: preset.primary }}
                  />
                  {active && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-300">
                      <Check className="w-3 h-3" />
                      Active
                    </span>
                  )}
                </div>
                <div>
                  <div className="text-xs font-bold text-white">{preset.label}</div>
                  <div className="text-[11px] text-slate-400 leading-snug">{preset.description}</div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2 border-t border-white/10">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-400">
              Custom hero banner image URL (blank = default shop bay)
            </label>
            <input
              type="url"
              maxLength={VALIDATION_LIMITS.heroImageUrlMax}
              value={form.heroImageUrl}
              onChange={(e) => setForm((p) => ({ ...p, heroImageUrl: e.target.value }))}
              placeholder="https://... or /images/hero.jpg"
              className="w-full h-10 px-3 rounded-lg bg-[#0B0D10] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500/50"
            />
            <p className="text-[11px] text-slate-500">
              Uses an https:// URL or site-relative /path. Falls back cleanly if the image fails to load.
            </p>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-400">
              Footer tagline (blank = default)
            </label>
            <input
              type="text"
              maxLength={VALIDATION_LIMITS.footerTaglineMax}
              value={form.footerTagline}
              onChange={(e) => setForm((p) => ({ ...p, footerTagline: e.target.value }))}
              placeholder="Community Vehicle Diagnostics & Photo Repair Guides"
              className="w-full h-10 px-3 rounded-lg bg-[#0B0D10] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500/50"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
