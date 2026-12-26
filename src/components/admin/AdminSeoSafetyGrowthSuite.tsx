import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  Globe,
  Link2Off,
  Mail,
  Megaphone,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Trophy,
  Vote,
} from 'lucide-react';
import {
  deleteCommunityPoll,
  deleteFeatureRequest,
  deleteNewsletterCampaign,
  deleteSeoOverride,
  deleteSiteAnnouncement,
  deleteUrlRedirect,
  fetchCommunityPolls,
  fetchFeatureRequests,
  fetchNewsletterCampaigns,
  fetchSeoOverrides,
  fetchSiteAnnouncements,
  fetchUrlRedirects,
  saveCommunityPoll,
  saveNewsletterCampaign,
  savePlatformConfig,
  saveSeoOverride,
  saveSiteAnnouncement,
  saveUrlRedirect,
  updateFeatureRequestAdmin,
} from '../../services/adminSuiteService';
import type {
  AnnouncementAudience,
  AnnouncementDevice,
  AnnouncementFormat,
  AnnouncementStyle,
  CommunityPoll,
  FeatureRequestItem,
  FeatureRequestStatus,
  NewsletterCampaign,
  PlatformConfig,
  SeoOverride,
  SiteAnnouncement,
  UrlRedirect,
} from '../../types/adminControls';
import type { Article, PartToolItem, RepairGuide } from '../../types/repair';

const INPUT_CLS =
  'w-full min-h-[38px] px-3 rounded-xl bg-[#0B0D10] border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500/60';
const BTN_PRIMARY =
  'inline-flex items-center justify-center gap-2 min-h-[40px] px-4 rounded-xl bg-[#F97316] hover:bg-orange-400 disabled:opacity-50 text-slate-950 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap';
const BTN_SECONDARY =
  'inline-flex items-center justify-center gap-2 min-h-[38px] px-3.5 rounded-xl bg-[#1D2432] hover:bg-[#273145] disabled:opacity-50 text-slate-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap';

export function AdminRedirectsPanel({ adminUid }: { adminUid: string }) {
  const [items, setItems] = useState<UrlRedirect[]>([]);
  const [fromPath, setFromPath] = useState('');
  const [toPath, setToPath] = useState('');
  const [statusCode, setStatusCode] = useState<301 | 302>(301);
  const [note, setNote] = useState('');

  async function load() {
    setItems(await fetchUrlRedirects());
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    await saveUrlRedirect({ fromPath, toPath, statusCode, enabled: true, note }, adminUid);
    setFromPath(''); setToPath(''); setNote('');
    await load();
  }

  return (
    <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
      <h2 className="text-lg font-bold text-white flex items-center gap-2">
        <ArrowRightLeft className="w-5 h-5 text-blue-400" />
        URL Redirect Manager (301 / 302)
      </h2>
      <p className="text-xs text-slate-400">
        Route legacy paths to active pages so bookmarks and search links never land on a dead page.
      </p>
      <form onSubmit={handleAdd} className="grid grid-cols-1 md:grid-cols-12 gap-2.5 bg-[#0B0D10] p-4 rounded-xl border border-white/10">
        <input className={`${INPUT_CLS} md:col-span-3`} required placeholder="/old-path" value={fromPath} onChange={(e) => setFromPath(e.target.value)} />
        <input className={`${INPUT_CLS} md:col-span-4`} required placeholder="/new-path or tab id" value={toPath} onChange={(e) => setToPath(e.target.value)} />
        <select className={`${INPUT_CLS} md:col-span-2`} value={statusCode} onChange={(e) => setStatusCode(Number(e.target.value) === 302 ? 302 : 301)}>
          <option value={301}>301 Permanent</option>
          <option value={302}>302 Temporary</option>
        </select>
        <input className={`${INPUT_CLS} md:col-span-3`} placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
        <div className="md:col-span-12 flex justify-end">
          <button type="submit" className={BTN_PRIMARY}><Plus className="w-4 h-4" /> Add Redirect</button>
        </div>
      </form>
      <div className="space-y-2">
        {items.map((r) => (
          <div key={r.id} className="flex items-center justify-between gap-3 bg-[#0B0D10] border border-white/10 rounded-xl p-3">
            <div className="min-w-0">
              <div className="text-xs font-mono text-white truncate">
                <span className="text-amber-300">{r.statusCode}</span> {r.fromPath} <span className="text-slate-500">→</span> {r.toPath}
              </div>
              {r.note && <div className="text-[11px] text-slate-400">{r.note}</div>}
            </div>
            <button type="button" onClick={async () => { await deleteUrlRedirect(r.id); await load(); }} className="min-h-[34px] px-2.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-300 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminSeoOverridesPanel({
  config,
  adminUid,
  onConfigSaved,
}: {
  config: PlatformConfig;
  adminUid: string;
  onConfigSaved: (next: PlatformConfig) => void;
}) {
  const [overrides, setOverrides] = useState<SeoOverride[]>([]);
  const [pathKey, setPathKey] = useState('home');
  const [metaTitle, setMetaTitle] = useState('');
  const [metaDescription, setMetaDescription] = useState('');
  const [canonicalUrl, setCanonicalUrl] = useState('');
  const [ogImageUrl, setOgImageUrl] = useState('');
  const [noindex, setNoindex] = useState(false);
  const [sitemap, setSitemap] = useState(config.sitemapConfig);
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    setOverrides(await fetchSeoOverrides());
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleSaveOverride(e: React.FormEvent) {
    e.preventDefault();
    await saveSeoOverride({ pathKey, metaTitle, metaDescription, canonicalUrl, ogImageUrl, noindex }, adminUid);
    setMetaTitle(''); setMetaDescription(''); setCanonicalUrl(''); setOgImageUrl(''); setNoindex(false);
    setMsg('SEO override saved.');
    await load();
  }

  async function handleSaveSitemap() {
    const next = await savePlatformConfig({ ...config, sitemapConfig: sitemap }, adminUid);
    onConfigSaved(next);
    setMsg('Sitemap & robots preferences saved.');
  }

  return (
    <div className="space-y-6">
      <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <Globe className="w-5 h-5 text-emerald-400" />
          Per-Page SEO Meta &amp; Indexing Overrides
        </h2>
        {msg && <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200">{msg}</div>}
        <form onSubmit={handleSaveOverride} className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-[#0B0D10] p-4 rounded-xl border border-white/10">
          <input className={INPUT_CLS} required placeholder='Page key (e.g. "home", "diagnostics", "guides")' value={pathKey} onChange={(e) => setPathKey(e.target.value)} />
          <input className={INPUT_CLS} placeholder="Meta title override" value={metaTitle} onChange={(e) => setMetaTitle(e.target.value)} />
          <textarea rows={2} className={`${INPUT_CLS} md:col-span-2 py-2`} placeholder="Meta description override" value={metaDescription} onChange={(e) => setMetaDescription(e.target.value)} />
          <input className={INPUT_CLS} placeholder="Canonical URL (optional)" value={canonicalUrl} onChange={(e) => setCanonicalUrl(e.target.value)} />
          <input className={INPUT_CLS} placeholder="OG share image URL (optional)" value={ogImageUrl} onChange={(e) => setOgImageUrl(e.target.value)} />
          <div className="md:col-span-2 flex items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input type="checkbox" checked={noindex} onChange={(e) => setNoindex(e.target.checked)} />
              Apply <code>noindex</code> to this page
            </label>
            <button type="submit" className={BTN_PRIMARY}><Save className="w-4 h-4" /> Save Override</button>
          </div>
        </form>
        <div className="space-y-2">
          {overrides.map((o) => (
            <div key={o.id} className="flex items-center justify-between gap-3 bg-[#0B0D10] border border-white/10 rounded-xl p-3">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white">
                  {o.pathKey} {o.noindex && <span className="text-amber-300 ml-1">(noindex)</span>}
                </div>
                <div className="text-[11px] text-slate-400 truncate">{o.metaTitle || o.metaDescription || 'Metadata override'}</div>
              </div>
              <button type="button" onClick={async () => { await deleteSeoOverride(o.id); await load(); }} className="min-h-[34px] px-2.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-300 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-white">Sitemap &amp; Robots.txt Rules</h3>
          <button type="button" onClick={handleSaveSitemap} className={BTN_SECONDARY}><Save className="w-4 h-4" /> Save Rules</button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <input className={INPUT_CLS} value={sitemap.baseUrl} onChange={(e) => setSitemap({ ...sitemap, baseUrl: e.target.value })} placeholder="https://wrenchitguide.com" />
          <input
            className={INPUT_CLS}
            value={sitemap.excludedPaths.join(', ')}
            onChange={(e) => setSitemap({ ...sitemap, excludedPaths: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) })}
            placeholder="/admin, /moderator, /account"
          />
          <textarea
            rows={3}
            className={`${INPUT_CLS} md:col-span-2 py-2 font-mono`}
            value={sitemap.robotsExtraRules}
            onChange={(e) => setSitemap({ ...sitemap, robotsExtraRules: e.target.value })}
            placeholder="Disallow: /private/"
          />
        </div>
      </div>
    </div>
  );
}

export function AdminBrokenLinkScannerPanel({
  guides,
  articles,
  partsTools,
}: {
  guides: RepairGuide[];
  articles: Article[];
  partsTools: PartToolItem[];
}) {
  const issues = useMemo(() => {
    const out: Array<{ source: string; title: string; detail: string; severity: 'warn' | 'error' }> = [];
    for (const g of guides) {
      if (!g.photos || g.photos.length === 0) {
        out.push({ source: 'Guide', title: g.title, detail: 'Missing cover/step photos', severity: 'warn' });
      } else {
        for (const p of g.photos) {
          if (!p.url || p.url.startsWith('/uploads/')) {
            out.push({ source: 'Guide', title: g.title, detail: `Broken or legacy photo ref: ${p.url || '(empty)'}`, severity: 'error' });
          }
        }
      }
      if (!g.summary || g.summary.trim().length < 20) {
        out.push({ source: 'Guide', title: g.title, detail: 'Short or missing summary (< 20 chars)', severity: 'warn' });
      }
    }
    for (const a of articles) {
      if (a.imageUrl && !a.imageUrl.startsWith('/') && !a.imageUrl.startsWith('http')) {
        out.push({ source: 'Article', title: a.title, detail: `Malformed image URL: ${a.imageUrl}`, severity: 'error' });
      }
    }
    for (const pt of partsTools) {
      if (pt.retailerUrl && !/^https?:\/\//i.test(pt.retailerUrl)) {
        out.push({ source: 'Parts & Tools', title: pt.title, detail: `Invalid retailer URL: ${pt.retailerUrl}`, severity: 'error' });
      }
      if (pt.isAffiliate && !pt.retailerUrl) {
        out.push({ source: 'Parts & Tools', title: pt.title, detail: 'Marked affiliate but has no retailer URL', severity: 'warn' });
      }
    }
    return out;
  }, [guides, articles, partsTools]);

  return (
    <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Link2Off className="w-5 h-5 text-amber-400" />
            Broken Link &amp; Missing Asset Scanner
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Scans loaded guides, Learning Center articles, and Parts &amp; Tools listings for dead links, legacy photo paths, and missing summaries.
          </p>
        </div>
        <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-[#0B0D10] border border-white/10 text-slate-200 tabular-nums">
          {issues.length} findings
        </span>
      </div>

      {issues.length === 0 ? (
        <div className="p-6 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          No malformed URLs, legacy uploads, or missing summaries found in loaded content.
        </div>
      ) : (
        <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
          {issues.map((iss, idx) => (
            <div key={idx} className="flex items-start gap-2.5 bg-[#0B0D10] border border-white/10 rounded-xl p-3">
              <AlertTriangle className={`w-4 h-4 shrink-0 mt-0.5 ${iss.severity === 'error' ? 'text-red-400' : 'text-amber-400'}`} />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white truncate">
                  <span className="text-slate-400 mr-1.5">[{iss.source}]</span>
                  {iss.title}
                </div>
                <div className="text-[11px] text-slate-400 break-all">{iss.detail}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminAnnouncementsPanel({ adminUid }: { adminUid: string }) {
  const [items, setItems] = useState<SiteAnnouncement[]>([]);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [format, setFormat] = useState<AnnouncementFormat>('banner');
  const [style, setStyle] = useState<AnnouncementStyle>('info');
  const [audience, setAudience] = useState<AnnouncementAudience>('all');
  const [device, setDevice] = useState<AnnouncementDevice>('all');
  const [targetRoutes, setTargetRoutes] = useState('*');
  const [ctaLabel, setCtaLabel] = useState('');
  const [ctaUrl, setCtaUrl] = useState('');

  async function load() {
    setItems(await fetchSiteAnnouncements(true));
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    await saveSiteAnnouncement(
      {
        title,
        message,
        format,
        style,
        audience,
        device,
        targetRoutes: targetRoutes.split(',').map((s) => s.trim()).filter(Boolean),
        ctaLabel,
        ctaUrl,
        startIso: '',
        endIso: '',
        dismissible: true,
        enabled: true,
      },
      adminUid,
    );
    setTitle(''); setMessage(''); setCtaLabel(''); setCtaUrl('');
    await load();
  }

  return (
    <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
      <h2 className="text-lg font-bold text-white flex items-center gap-2">
        <Megaphone className="w-5 h-5 text-orange-400" />
        Targeted Announcements &amp; Popups
      </h2>
      <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-[#0B0D10] p-4 rounded-xl border border-white/10">
        <input className={INPUT_CLS} placeholder="Short title (optional)" value={title} onChange={(e) => setTitle(e.target.value)} />
        <select className={INPUT_CLS} value={format} onChange={(e) => setFormat(e.target.value as AnnouncementFormat)}>
          <option value="banner">Top Banner</option>
          <option value="popup">Popup Modal</option>
        </select>
        <select className={INPUT_CLS} value={style} onChange={(e) => setStyle(e.target.value as AnnouncementStyle)}>
          <option value="info">Info (Blue)</option>
          <option value="success">Success (Green)</option>
          <option value="warning">Warning (Amber)</option>
          <option value="urgent">Urgent (Red)</option>
        </select>
        <select className={INPUT_CLS} value={audience} onChange={(e) => setAudience(e.target.value as AnnouncementAudience)}>
          <option value="all">All Visitors</option>
          <option value="guests">Guests Only</option>
          <option value="members">Signed-In Members</option>
          <option value="admins">Admins Only</option>
        </select>
        <select className={INPUT_CLS} value={device} onChange={(e) => setDevice(e.target.value as AnnouncementDevice)}>
          <option value="all">All Devices</option>
          <option value="desktop">Desktop</option>
          <option value="mobile">Mobile</option>
        </select>
        <input className={INPUT_CLS} placeholder='Routes (* or home,diagnostics)' value={targetRoutes} onChange={(e) => setTargetRoutes(e.target.value)} />
        <textarea rows={2} className={`${INPUT_CLS} md:col-span-3 py-2`} required placeholder="Announcement message *" value={message} onChange={(e) => setMessage(e.target.value)} />
        <input className={INPUT_CLS} placeholder="CTA button label (optional)" value={ctaLabel} onChange={(e) => setCtaLabel(e.target.value)} />
        <input className={`${INPUT_CLS} md:col-span-2`} placeholder="CTA URL or tab id (optional)" value={ctaUrl} onChange={(e) => setCtaUrl(e.target.value)} />
        <div className="md:col-span-3 flex justify-end">
          <button type="submit" className={BTN_PRIMARY}><Plus className="w-4 h-4" /> Publish Announcement</button>
        </div>
      </form>

      <div className="space-y-2">
        {items.map((a) => (
          <div key={a.id} className="flex items-start justify-between gap-3 bg-[#0B0D10] border border-white/10 rounded-xl p-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white">
                {a.title || a.format.toUpperCase()} · <span className="text-slate-400">{a.audience} / {a.device} / {a.targetRoutes.join(',')}</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">{a.message}</p>
            </div>
            <button type="button" onClick={async () => { await deleteSiteAnnouncement(a.id); await load(); }} className="min-h-[34px] px-2.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-300 cursor-pointer shrink-0"><Trash2 className="w-3.5 h-3.5" /></button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminPollsFeatureRequestsPanel({ adminUid }: { adminUid: string }) {
  const [polls, setPolls] = useState<CommunityPoll[]>([]);
  const [requests, setRequests] = useState<FeatureRequestItem[]>([]);
  const [question, setQuestion] = useState('');
  const [optionsText, setOptionsText] = useState('Brakes & Suspension\nElectrical & OBD-II\nEngine & Cooling');

  async function load() {
    const [p, r] = await Promise.all([fetchCommunityPolls(), fetchFeatureRequests()]);
    setPolls(p);
    setRequests(r);
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleCreatePoll(e: React.FormEvent) {
    e.preventDefault();
    const opts = optionsText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 8)
      .map((label, i) => ({ id: `opt_${i + 1}`, label }));
    if (opts.length < 2) return;
    await saveCommunityPoll({ question, description: '', options: opts, enabled: true, closesIso: '' }, adminUid);
    setQuestion('');
    await load();
  }

  return (
    <div className="space-y-6">
      <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <Vote className="w-5 h-5 text-blue-400" />
          Community Polls (1 Vote Per Member)
        </h2>
        <form onSubmit={handleCreatePoll} className="space-y-3 bg-[#0B0D10] p-4 rounded-xl border border-white/10">
          <input className={INPUT_CLS} required placeholder="Poll question *" value={question} onChange={(e) => setQuestion(e.target.value)} />
          <textarea rows={3} className={`${INPUT_CLS} py-2`} placeholder="Options (one per line, 2–8 options)" value={optionsText} onChange={(e) => setOptionsText(e.target.value)} />
          <div className="flex justify-end">
            <button type="submit" className={BTN_PRIMARY}><Plus className="w-4 h-4" /> Create Poll</button>
          </div>
        </form>
        <div className="space-y-2">
          {polls.map((p) => (
            <div key={p.id} className="flex items-center justify-between gap-3 bg-[#0B0D10] border border-white/10 rounded-xl p-3">
              <div>
                <div className="text-xs font-semibold text-white">{p.question}</div>
                <div className="text-[11px] text-slate-400">{p.options.map((o) => o.label).join(' · ')}</div>
              </div>
              <button type="button" onClick={async () => { await deleteCommunityPoll(p.id); await load(); }} className="min-h-[34px] px-2.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-300 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-white">Feature Request Board</h3>
          <button type="button" onClick={load} className={BTN_SECONDARY}><RefreshCw className="w-4 h-4" /></button>
        </div>
        {requests.length === 0 ? (
          <p className="text-xs text-slate-400">No community feature requests submitted yet.</p>
        ) : (
          <div className="space-y-2.5">
            {requests.map((r) => (
              <div key={r.id} className="bg-[#0B0D10] border border-white/10 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white">{r.title} <span className="text-orange-400 tabular-nums ml-1">({r.voteCount} votes)</span></div>
                  <p className="text-[11px] text-slate-400 line-clamp-2">{r.description}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <select
                    className={`${INPUT_CLS} w-32`}
                    value={r.status}
                    onChange={async (e) => {
                      await updateFeatureRequestAdmin(r.id, e.target.value as FeatureRequestStatus, r.adminNote);
                      await load();
                    }}
                  >
                    <option value="new">New</option>
                    <option value="planned">Planned</option>
                    <option value="in_progress">In Progress</option>
                    <option value="shipped">Shipped</option>
                    <option value="declined">Declined</option>
                  </select>
                  <button type="button" onClick={async () => { await deleteFeatureRequest(r.id); await load(); }} className="min-h-[36px] px-2.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-300 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminLeaderboardCampaignsPanel({
  config,
  adminUid,
  onConfigSaved,
}: {
  config: PlatformConfig;
  adminUid: string;
  onConfigSaved: (next: PlatformConfig) => void;
}) {
  const [lb, setLb] = useState(config.leaderboard);
  const [campaigns, setCampaigns] = useState<NewsletterCampaign[]>([]);
  const [subject, setSubject] = useState('');
  const [preheader, setPreheader] = useState('');
  const [bodyMarkdown, setBodyMarkdown] = useState('');
  const [segment, setSegment] = useState<NewsletterCampaign['segment']>('all');
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    setCampaigns(await fetchNewsletterCampaigns());
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleSaveLb() {
    const next = await savePlatformConfig({ ...config, leaderboard: lb }, adminUid);
    onConfigSaved(next);
    setMsg('Leaderboard scoring weights and season label saved.');
  }

  async function handleSaveCampaign(e: React.FormEvent) {
    e.preventDefault();
    await saveNewsletterCampaign(
      { subject, preheader, bodyMarkdown, segment, recipientCount: 0, status: 'draft' },
      adminUid,
    );
    setSubject(''); setPreheader(''); setBodyMarkdown('');
    setMsg('Newsletter campaign draft saved. Export subscriber CSV to send in your email provider.');
    await load();
  }

  return (
    <div className="space-y-6">
      <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-400" />
            Leaderboard Scoring Weights &amp; Season Control
          </h2>
          <button type="button" onClick={handleSaveLb} className={BTN_PRIMARY}><Save className="w-4 h-4" /> Save Weights</button>
        </div>
        {msg && <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200">{msg}</div>}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div className="col-span-2 sm:col-span-3">
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">Season Label</label>
            <input className={INPUT_CLS} value={lb.seasonLabel} onChange={(e) => setLb({ ...lb, seasonLabel: e.target.value })} />
          </div>
          {([
            ['guidePoints', 'Guide points'],
            ['verifiedGuideBonus', 'Verified guide bonus'],
            ['helpfulVotePoints', 'Helpful vote points'],
            ['answerPoints', 'Help answer points'],
            ['acceptedAnswerBonus', 'Accepted answer bonus'],
          ] as const).map(([key, label]) => (
            <div key={key}>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">{label}</label>
              <input type="number" min={0} className={INPUT_CLS} value={lb[key]} onChange={(e) => setLb({ ...lb, [key]: Number(e.target.value) || 0 })} />
            </div>
          ))}
        </div>
      </div>

      <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
        <h3 className="text-base font-semibold text-white flex items-center gap-2">
          <Mail className="w-4 h-4 text-blue-400" />
          Newsletter Campaign Composer
        </h3>
        <form onSubmit={handleSaveCampaign} className="space-y-3 bg-[#0B0D10] p-4 rounded-xl border border-white/10">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input className={`${INPUT_CLS} md:col-span-2`} required placeholder="Email subject line *" value={subject} onChange={(e) => setSubject(e.target.value)} />
            <select className={INPUT_CLS} value={segment} onChange={(e) => setSegment(e.target.value as NewsletterCampaign['segment'])}>
              <option value="all">Segment: All Subscribers</option>
              <option value="homepage">Segment: Homepage Signups</option>
              <option value="footer">Segment: Footer Signups</option>
              <option value="active">Segment: Active Only</option>
            </select>
          </div>
          <input className={INPUT_CLS} placeholder="Preheader text" value={preheader} onChange={(e) => setPreheader(e.target.value)} />
          <textarea rows={5} className={`${INPUT_CLS} py-2`} required placeholder="Campaign body (plain text / markdown)..." value={bodyMarkdown} onChange={(e) => setBodyMarkdown(e.target.value)} />
          <div className="flex justify-end">
            <button type="submit" className={BTN_PRIMARY}><Save className="w-4 h-4" /> Save Draft Campaign</button>
          </div>
        </form>
        <div className="space-y-2">
          {campaigns.map((c) => (
            <div key={c.id} className="flex items-center justify-between gap-3 bg-[#0B0D10] border border-white/10 rounded-xl p-3">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white truncate">{c.subject}</div>
                <div className="text-[11px] text-slate-400">Segment: {c.segment} · {c.status}</div>
              </div>
              <button type="button" onClick={async () => { await deleteNewsletterCampaign(c.id); await load(); }} className="min-h-[34px] px-2.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-300 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
