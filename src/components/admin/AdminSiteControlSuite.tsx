import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BadgeCheck,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  LayoutGrid,
  Plus,
  RefreshCw,
  Save,
  ShieldAlert,
  SlidersHorizontal,
  ToggleLeft,
  ToggleRight,
  Trash2,
  Wrench,
} from 'lucide-react';
import {
  exportUserGdprJson,
  fetchVerificationRequests,
  reviewVerificationRequest,
  savePlatformConfig,
} from '../../services/adminSuiteService';
import type {
  FeatureFlagsConfig,
  FooterLinkItem,
  NavMenuItem,
  PlatformConfig,
  VerificationRequest,
} from '../../types/adminControls';
import type { UserPublicProfile } from '../../types/repair';

const INPUT_CLS =
  'w-full min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500/60';
const BTN_PRIMARY =
  'inline-flex items-center justify-center gap-2 min-h-[40px] px-4 rounded-xl bg-[#F97316] hover:bg-orange-400 disabled:opacity-50 text-slate-950 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap';
const BTN_SECONDARY =
  'inline-flex items-center justify-center gap-2 min-h-[38px] px-3.5 rounded-xl bg-[#1D2432] hover:bg-[#273145] disabled:opacity-50 text-slate-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap';

interface ConfigPanelProps {
  config: PlatformConfig;
  adminUid: string;
  onConfigSaved: (next: PlatformConfig) => void;
}

export function AdminHomepageBuilderPanel({
  config,
  adminUid,
  onConfigSaved,
}: ConfigPanelProps) {
  const [sections, setSections] = useState(config.homepageSections);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    setSections(config.homepageSections);
  }, [config.homepageSections]);

  function moveSection(index: number, delta: number) {
    const target = index + delta;
    if (target < 0 || target >= sections.length) return;
    const copy = [...sections];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    setSections(copy.map((s, i) => ({ ...s, order: i })));
  }

  function toggleSection(id: string) {
    setSections((prev) =>
      prev.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s)),
    );
  }

  async function handleSave() {
    setSaving(true);
    setMsg(null);
    try {
      const next = await savePlatformConfig(
        { ...config, homepageSections: sections.map((s, i) => ({ ...s, order: i })) },
        adminUid,
      );
      onConfigSaved(next);
      setMsg('Homepage layout saved. Changes apply live on next render.');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Failed to save homepage layout.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <LayoutGrid className="w-5 h-5 text-orange-400" />
            Homepage Section Builder
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Show, hide, and reorder homepage sections below the Hero. Popular Repair Guides stays removed for fast load times.
          </p>
        </div>
        <button type="button" onClick={handleSave} disabled={saving} className={BTN_PRIMARY}>
          <Save className="w-4 h-4" />
          {saving ? 'Saving...' : 'Save Layout'}
        </button>
      </div>

      {msg && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          {msg}
        </div>
      )}

      <div className="space-y-2.5">
        {sections.map((sec, idx) => (
          <div
            key={sec.id}
            className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
              sec.enabled
                ? 'bg-[#0B0D10] border-white/10'
                : 'bg-[#0B0D10]/50 border-white/5 opacity-70'
            }`}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono text-slate-500 tabular-nums">#{idx + 1}</span>
                <span className="text-sm font-semibold text-white">{sec.label}</span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">{sec.description}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => moveSection(idx, -1)}
                disabled={idx === 0}
                aria-label={`Move ${sec.label} up`}
                className="min-h-[38px] min-w-[38px] rounded-lg bg-[#1D2432] hover:bg-[#273145] disabled:opacity-30 text-slate-200 flex items-center justify-center cursor-pointer"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => moveSection(idx, 1)}
                disabled={idx === sections.length - 1}
                aria-label={`Move ${sec.label} down`}
                className="min-h-[38px] min-w-[38px] rounded-lg bg-[#1D2432] hover:bg-[#273145] disabled:opacity-30 text-slate-200 flex items-center justify-center cursor-pointer"
              >
                <ArrowDown className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => toggleSection(sec.id)}
                className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                  sec.enabled
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                    : 'bg-white/5 text-slate-400 border border-white/10'
                }`}
              >
                {sec.enabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                {sec.enabled ? 'Visible' : 'Hidden'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminNavFooterBrandingPanel({
  config,
  adminUid,
  onConfigSaved,
}: ConfigPanelProps) {
  const [branding, setBranding] = useState(config.branding);
  const [maintenance, setMaintenance] = useState(config.maintenanceMode);
  const [footerLinks, setFooterLinks] = useState<FooterLinkItem[]>(config.footerLinks);
  const [navMenu, setNavMenu] = useState<NavMenuItem[]>(config.navMenu);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    setBranding(config.branding);
    setMaintenance(config.maintenanceMode);
    setFooterLinks(config.footerLinks);
    setNavMenu(config.navMenu);
  }, [config]);

  async function handleSave() {
    setSaving(true);
    setMsg(null);
    try {
      const next = await savePlatformConfig(
        { ...config, branding, maintenanceMode: maintenance, footerLinks, navMenu },
        adminUid,
      );
      onConfigSaved(next);
      setMsg('Branding, navigation, footer links, and maintenance gate saved.');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Failed to save configuration.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Wrench className="w-5 h-5 text-orange-400" />
              Branding, Navigation &amp; Maintenance Mode
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Customize site identity, custom external header/footer links, and the coming-soon gate (admins always bypass).
            </p>
          </div>
          <button type="button" onClick={handleSave} disabled={saving} className={BTN_PRIMARY}>
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save All Changes'}
          </button>
        </div>

        {msg && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200">
            {msg}
          </div>
        )}

        {/* Maintenance Mode Gate */}
        <div
          className={`rounded-xl border p-4 space-y-3 ${
            maintenance.enabled
              ? 'bg-amber-500/10 border-amber-500/40'
              : 'bg-[#0B0D10] border-white/10'
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-semibold text-white">Maintenance Mode / Coming-Soon Gate</div>
              <p className="text-xs text-slate-400">
                Blocks non-admin visitors with a clean maintenance screen while letting admins keep working.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMaintenance((m) => ({ ...m, enabled: !m.enabled }))}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                maintenance.enabled
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-[#1D2432] text-slate-300'
              }`}
            >
              {maintenance.enabled ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
              {maintenance.enabled ? 'Gate ON' : 'Gate OFF'}
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              className={INPUT_CLS}
              value={maintenance.headline}
              onChange={(e) => setMaintenance({ ...maintenance, headline: e.target.value })}
              placeholder="Maintenance headline"
            />
            <input
              className={INPUT_CLS}
              value={maintenance.etaText}
              onChange={(e) => setMaintenance({ ...maintenance, etaText: e.target.value })}
              placeholder="ETA text (optional, e.g. Back around 6 PM EST)"
            />
            <textarea
              rows={2}
              className={`${INPUT_CLS} md:col-span-2 py-2`}
              value={maintenance.message}
              onChange={(e) => setMaintenance({ ...maintenance, message: e.target.value })}
              placeholder="Maintenance message"
            />
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={maintenance.allowNewsletter}
              onChange={(e) => setMaintenance({ ...maintenance, allowNewsletter: e.target.checked })}
            />
            Allow visitors to subscribe to newsletter during maintenance
          </label>
        </div>

        {/* Branding Assets */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">Site Name</label>
            <input
              className={INPUT_CLS}
              value={branding.siteName}
              onChange={(e) => setBranding({ ...branding, siteName: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">Tagline</label>
            <input
              className={INPUT_CLS}
              value={branding.tagline}
              onChange={(e) => setBranding({ ...branding, tagline: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">Custom Logo URL (https://)</label>
            <input
              className={INPUT_CLS}
              value={branding.logoUrl}
              onChange={(e) => setBranding({ ...branding, logoUrl: e.target.value })}
              placeholder="https://.../logo.png"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">Favicon URL</label>
            <input
              className={INPUT_CLS}
              value={branding.faviconUrl}
              onChange={(e) => setBranding({ ...branding, faviconUrl: e.target.value })}
              placeholder="https://.../favicon.png"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">Default Social Share (OG) Image URL</label>
            <input
              className={INPUT_CLS}
              value={branding.defaultOgImageUrl}
              onChange={(e) => setBranding({ ...branding, defaultOgImageUrl: e.target.value })}
              placeholder="https://.../og-cover.jpg"
            />
          </div>
        </div>
      </div>

      {/* Extra Custom Nav Links */}
      <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-white">Custom Header Links</h3>
            <p className="text-xs text-slate-400">Append extra internal or external links to the site footer/menu.</p>
          </div>
          <button
            type="button"
            onClick={() =>
              setNavMenu((prev) => [
                ...prev,
                {
                  id: `nav_${Date.now()}`,
                  label: 'New Link',
                  target: 'https://',
                  external: true,
                  visible: true,
                  order: prev.length,
                },
              ])
            }
            className={BTN_SECONDARY}
          >
            <Plus className="w-4 h-4" />
            Add Link
          </button>
        </div>
        {navMenu.length === 0 ? (
          <p className="text-xs text-slate-500">No custom links added yet.</p>
        ) : (
          <div className="space-y-2">
            {navMenu.map((item, idx) => (
              <div key={item.id} className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center bg-[#0B0D10] p-2.5 rounded-xl border border-white/10">
                <input
                  className={`${INPUT_CLS} md:col-span-4`}
                  value={item.label}
                  onChange={(e) =>
                    setNavMenu((prev) => prev.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x)))
                  }
                  placeholder="Label"
                />
                <input
                  className={`${INPUT_CLS} md:col-span-5`}
                  value={item.target}
                  onChange={(e) =>
                    setNavMenu((prev) => prev.map((x, i) => (i === idx ? { ...x, target: e.target.value } : x)))
                  }
                  placeholder="URL or tab id"
                />
                <label className="md:col-span-2 flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={item.visible}
                    onChange={(e) =>
                      setNavMenu((prev) => prev.map((x, i) => (i === idx ? { ...x, visible: e.target.checked } : x)))
                    }
                  />
                  Visible
                </label>
                <button
                  type="button"
                  onClick={() => setNavMenu((prev) => prev.filter((_, i) => i !== idx))}
                  className="md:col-span-1 min-h-[36px] rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-300 flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Footer Link Manager */}
      <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-white">Footer Links Manager</h3>
            <p className="text-xs text-slate-400">Toggle visibility, rename, or add custom footer links.</p>
          </div>
          <button
            type="button"
            onClick={() =>
              setFooterLinks((prev) => [
                ...prev,
                {
                  id: `fl_${Date.now()}`,
                  label: 'New Footer Link',
                  target: 'https://',
                  external: true,
                  group: 'explore',
                  visible: true,
                },
              ])
            }
            className={BTN_SECONDARY}
          >
            <Plus className="w-4 h-4" />
            Add Footer Link
          </button>
        </div>
        <div className="space-y-2">
          {footerLinks.map((item, idx) => (
            <div key={item.id} className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center bg-[#0B0D10] p-2.5 rounded-xl border border-white/10">
              <input
                className={`${INPUT_CLS} md:col-span-3`}
                value={item.label}
                onChange={(e) =>
                  setFooterLinks((prev) => prev.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x)))
                }
              />
              <input
                className={`${INPUT_CLS} md:col-span-4`}
                value={item.target}
                onChange={(e) =>
                  setFooterLinks((prev) => prev.map((x, i) => (i === idx ? { ...x, target: e.target.value } : x)))
                }
              />
              <select
                className={`${INPUT_CLS} md:col-span-2`}
                value={item.group}
                onChange={(e) =>
                  setFooterLinks((prev) =>
                    prev.map((x, i) =>
                      i === idx ? { ...x, group: e.target.value as FooterLinkItem['group'] } : x,
                    ),
                  )
                }
              >
                <option value="explore">Explore</option>
                <option value="support">Support</option>
                <option value="legal">Legal</option>
              </select>
              <label className="md:col-span-2 flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={item.visible}
                  onChange={(e) =>
                    setFooterLinks((prev) => prev.map((x, i) => (i === idx ? { ...x, visible: e.target.checked } : x)))
                  }
                />
                Show
              </label>
              <button
                type="button"
                onClick={() => setFooterLinks((prev) => prev.filter((_, i) => i !== idx))}
                className="md:col-span-1 min-h-[36px] rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-300 flex items-center justify-center cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const FLAG_META: Array<{ key: keyof FeatureFlagsConfig; label: string; desc: string }> = [
  { key: 'diagnostics', label: 'Diagnostic Center', desc: 'Interactive symptom & warning light troubleshooter' },
  { key: 'maintenance', label: 'Maintenance Tracker', desc: 'Service history, reminders, and intervals' },
  { key: 'learningCenter', label: 'Automotive Learning Center', desc: 'Beginner articles & DIY tips section' },
  { key: 'partsTools', label: 'Parts & Tools Catalog', desc: 'Curated tools, scanners, and retailer links' },
  { key: 'newsletter', label: 'Newsletter Signups', desc: 'Homepage & footer email signup forms' },
  { key: 'garage', label: 'My Garage', desc: 'Member vehicles and saved repair plans' },
  { key: 'directMessages', label: 'Direct Messages (DMs)', desc: 'Private 1-on-1 member messaging' },
  { key: 'pollsAndRequests', label: 'Polls & Feature Requests', desc: 'Community voting board and roadmap' },
  { key: 'supportInbox', label: 'Contact & Support Form', desc: 'Footer support ticket modal' },
  { key: 'registration', label: 'New Member Registration', desc: 'Allow new email/account signups' },
  { key: 'googleSignIn', label: 'Google Sign-In Button', desc: 'Allow Google authentication option' },
  { key: 'guestBrowsing', label: 'Guest Browsing', desc: 'Let signed-out visitors browse public pages' },
  { key: 'photoUploads', label: 'Photo Uploads', desc: 'Allow uploading photos in guides & profiles' },
];

export function AdminFeatureFlagsRateLimitsPanel({
  config,
  adminUid,
  onConfigSaved,
}: ConfigPanelProps) {
  const [flags, setFlags] = useState(config.featureFlags);
  const [limits, setLimits] = useState(config.rateLimits);
  const [keywordsText, setKeywordsText] = useState(config.watchlist.keywords.join(', '));
  const [disposableText, setDisposableText] = useState(config.watchlist.disposableEmailDomains.join(', '));
  const [blockedDomainsText, setBlockedDomainsText] = useState(config.watchlist.blockedDomains.join(', '));
  const [reservedUsersText, setReservedUsersText] = useState(config.watchlist.reservedUsernames.join(', '));
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    setFlags(config.featureFlags);
    setLimits(config.rateLimits);
    setKeywordsText(config.watchlist.keywords.join(', '));
    setDisposableText(config.watchlist.disposableEmailDomains.join(', '));
    setBlockedDomainsText(config.watchlist.blockedDomains.join(', '));
    setReservedUsersText(config.watchlist.reservedUsernames.join(', '));
  }, [config]);

  const splitList = (raw: string) =>
    Array.from(new Set(raw.split(/[\n,]+/).map((s) => s.trim().toLowerCase()).filter(Boolean)));

  async function handleSave() {
    setSaving(true);
    setMsg(null);
    try {
      const next = await savePlatformConfig(
        {
          ...config,
          featureFlags: flags,
          rateLimits: limits,
          watchlist: {
            keywords: splitList(keywordsText),
            disposableEmailDomains: splitList(disposableText),
            blockedDomains: splitList(blockedDomainsText),
            reservedUsernames: splitList(reservedUsersText),
          },
        },
        adminUid,
      );
      onConfigSaved(next);
      setMsg('Feature flags, rate limits, and safety watchlist saved.');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Failed to save safety controls.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <SlidersHorizontal className="w-5 h-5 text-orange-400" />
              Feature Flags &amp; Kill Switches
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Turn entire sections or actions on/off instantly without changing code.
            </p>
          </div>
          <button type="button" onClick={handleSave} disabled={saving} className={BTN_PRIMARY}>
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Controls'}
          </button>
        </div>

        {msg && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200">
            {msg}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {FLAG_META.map((item) => {
            const on = flags[item.key];
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setFlags((f) => ({ ...f, [item.key]: !f[item.key] }))}
                className={`text-left rounded-xl border p-3.5 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                  on
                    ? 'bg-[#0B0D10] border-emerald-500/30 hover:border-emerald-400/50'
                    : 'bg-[#0B0D10]/60 border-white/10 opacity-75'
                }`}
              >
                <div>
                  <div className="text-xs font-semibold text-white">{item.label}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{item.desc}</div>
                </div>
                <span className={`text-xs font-semibold shrink-0 ${on ? 'text-emerald-400' : 'text-slate-500'}`}>
                  {on ? 'ON' : 'OFF'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
        <h3 className="text-base font-semibold text-white flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-amber-400" />
          Rate Limits &amp; Anti-Spam Policy
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {([
            ['guidesPerDay', 'Guides / day'],
            ['commentsPerHour', 'Comments / hour'],
            ['reportsPerDay', 'Reports / day'],
            ['questionsPerDay', 'Questions / day'],
            ['ticketsPerDay', 'Support tickets / day'],
            ['newAccountLinkCooldownHours', 'New acct link wait (hrs)'],
          ] as const).map(([key, label]) => (
            <div key={key}>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">{label}</label>
              <input
                type="number"
                min={0}
                max={500}
                className={INPUT_CLS}
                value={limits[key]}
                onChange={(e) => setLimits({ ...limits, [key]: Math.max(0, Number(e.target.value) || 0) })}
              />
            </div>
          ))}
        </div>
        <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={limits.requireEmailVerificationToPost}
            onChange={(e) => setLimits({ ...limits, requireEmailVerificationToPost: e.target.checked })}
          />
          Require verified email before posting guides, comments, or questions
        </label>
      </div>

      <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
        <h3 className="text-base font-semibold text-white">Safety Watchlist &amp; Reserved Names</h3>
        <p className="text-xs text-slate-400">Comma-separated lists used by moderation and signup checks.</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">Watchlist Keywords</label>
            <textarea rows={3} className={`${INPUT_CLS} py-2`} value={keywordsText} onChange={(e) => setKeywordsText(e.target.value)} placeholder="scam, crypto, spam phrase..." />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">Disposable Email Domains</label>
            <textarea rows={3} className={`${INPUT_CLS} py-2`} value={disposableText} onChange={(e) => setDisposableText(e.target.value)} placeholder="mailinator.com, tempmail.com..." />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">Blocked External Domains</label>
            <textarea rows={3} className={`${INPUT_CLS} py-2`} value={blockedDomainsText} onChange={(e) => setBlockedDomainsText(e.target.value)} placeholder="bad-site.example..." />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">Reserved Usernames</label>
            <textarea rows={3} className={`${INPUT_CLS} py-2`} value={reservedUsersText} onChange={(e) => setReservedUsersText(e.target.value)} placeholder="admin, moderator, support..." />
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminVerificationQueuePanel({
  adminUid,
  users,
}: {
  adminUid: string;
  users: UserPublicProfile[];
}) {
  const [requests, setRequests] = useState<VerificationRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [selectedUid, setSelectedUid] = useState('');
  const [exportMsg, setExportMsg] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setRequests(await fetchVerificationRequests());
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleReview(req: VerificationRequest, status: 'approved' | 'rejected') {
    await reviewVerificationRequest(req, status, notes[req.id] || '', adminUid);
    await load();
  }

  async function handleGdprExport() {
    if (!selectedUid) return;
    setExportMsg('Generating JSON bundle...');
    const data = await exportUserGdprJson(selectedUid);
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wrenchitguide-user-${selectedUid}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setExportMsg('Export downloaded.');
  }

  return (
    <div className="space-y-6">
      <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <BadgeCheck className="w-5 h-5 text-blue-400" />
              Verified Mechanic Badge Requests
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Review credential submissions and automatically promote approved members.
            </p>
          </div>
          <button type="button" onClick={load} className={BTN_SECONDARY}>
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {loading ? (
          <div className="text-xs text-slate-400 py-6 text-center">Loading requests...</div>
        ) : requests.length === 0 ? (
          <div className="text-xs text-slate-400 py-8 text-center border border-dashed border-white/10 rounded-xl">
            No verification requests in the queue yet.
          </div>
        ) : (
          <div className="space-y-3">
            {requests.map((req) => (
              <div key={req.id} className="bg-[#0B0D10] border border-white/10 rounded-xl p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-sm font-semibold text-white">{req.username}</span>
                    <span className="text-xs text-slate-400 ml-2">· {req.certificationType}</span>
                  </div>
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded-lg ${
                      req.status === 'approved'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : req.status === 'rejected'
                          ? 'bg-red-500/15 text-red-300'
                          : 'bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {req.status.toUpperCase()}
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{req.credentialsSummary}</p>
                {req.proofUrl && (
                  <a
                    href={req.proofUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300"
                  >
                    View credential proof <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                {req.status === 'pending' && (
                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <input
                      className={INPUT_CLS}
                      value={notes[req.id] || ''}
                      onChange={(e) => setNotes({ ...notes, [req.id]: e.target.value })}
                      placeholder="Optional review note"
                    />
                    <button type="button" onClick={() => handleReview(req, 'approved')} className={BTN_PRIMARY}>
                      Approve Badge
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReview(req, 'rejected')}
                      className="min-h-[40px] px-4 rounded-xl bg-red-500/15 hover:bg-red-500/25 text-red-200 text-xs font-semibold cursor-pointer"
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* GDPR Data Exporter */}
      <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-3">
        <h3 className="text-base font-semibold text-white flex items-center gap-2">
          <Download className="w-4 h-4 text-orange-400" />
          Single-User GDPR Data Exporter
        </h3>
        <p className="text-xs text-slate-400">
          Download a complete JSON export (profile, private record, guides, and questions) for a user data request.
        </p>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <select
            className={INPUT_CLS}
            value={selectedUid}
            onChange={(e) => setSelectedUid(e.target.value)}
          >
            <option value="">Select a member...</option>
            {users.map((u) => (
              <option key={u.uid} value={u.uid}>
                {u.username} ({u.uid.slice(0, 8)}…)
              </option>
            ))}
          </select>
          <button type="button" onClick={handleGdprExport} disabled={!selectedUid} className={BTN_SECONDARY}>
            <Download className="w-4 h-4" />
            Export JSON
          </button>
        </div>
        {exportMsg && <div className="text-xs text-emerald-300">{exportMsg}</div>}
      </div>
    </div>
  );
}
