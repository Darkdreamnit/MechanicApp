import React, { useEffect, useMemo, useState } from 'react';
import {
  Database,
  DollarSign,
  FileText,
  Inbox,
  MousePointerClick,
  Plus,
  RefreshCw,
  Replace,
  Save,
  Sparkles,
  Trash2,
  Webhook,
} from 'lucide-react';
import {
  applyBulkFindReplace,
  deleteChangelogEntry,
  deleteSupportTicket,
  fetchAffiliateClicks,
  fetchChangelogEntries,
  fetchQuotaAuditSnapshot,
  fetchSupportTickets,
  fetchWebhookSecrets,
  type FindReplaceMatch,
  previewBulkFindReplace,
  type QuotaCollectionStat,
  saveChangelogEntry,
  savePlatformConfig,
  saveWebhookSecrets,
  sendTestWebhook,
  updateSupportTicket,
} from '../../services/adminSuiteService';
import type {
  AdSlot,
  AdSlotPlacement,
  AffiliateClickEvent,
  ChangelogEntry,
  PlatformConfig,
  SupportTicket,
  SupportTicketStatus,
  WebhookSecretsConfig,
} from '../../types/adminControls';
import { DEFAULT_WEBHOOK_SECRETS } from '../../types/adminControls';

const INPUT_CLS =
  'w-full min-h-[38px] px-3 rounded-xl bg-[#0B0D10] border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500/60';
const BTN_PRIMARY =
  'inline-flex items-center justify-center gap-2 min-h-[40px] px-4 rounded-xl bg-[#F97316] hover:bg-orange-400 disabled:opacity-50 text-slate-950 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap';
const BTN_SECONDARY =
  'inline-flex items-center justify-center gap-2 min-h-[38px] px-3.5 rounded-xl bg-[#1D2432] hover:bg-[#273145] disabled:opacity-50 text-slate-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap';

export function AdminAffiliateAdsPanel({
  config,
  adminUid,
  onConfigSaved,
}: {
  config: PlatformConfig;
  adminUid: string;
  onConfigSaved: (next: PlatformConfig) => void;
}) {
  const [affiliate, setAffiliate] = useState(config.affiliate);
  const [adSlots, setAdSlots] = useState<AdSlot[]>(config.adSlots);
  const [clicks, setClicks] = useState<AffiliateClickEvent[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  async function loadClicks() {
    setClicks(await fetchAffiliateClicks(150));
  }

  useEffect(() => {
    void loadClicks();
  }, []);

  const topItems = useMemo(() => {
    const map = new Map<string, { title: string; retailer: string; count: number }>();
    for (const c of clicks) {
      const cur = map.get(c.itemId) || { title: c.itemTitle, retailer: c.retailerName, count: 0 };
      cur.count += 1;
      map.set(c.itemId, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count).slice(0, 10);
  }, [clicks]);

  async function handleSave() {
    const next = await savePlatformConfig({ ...config, affiliate, adSlots }, adminUid);
    onConfigSaved(next);
    setMsg('Affiliate settings and sponsor/ad slots saved.');
  }

  function addSlot() {
    setAdSlots((prev) => [
      ...prev,
      {
        id: `ad_${Date.now()}`,
        placement: 'home_sponsor',
        enabled: true,
        sponsorName: 'Sponsor Name',
        headline: 'Featured Automotive Gear',
        body: 'Describe the tool, brand, or partner offer here.',
        ctaLabel: 'Learn More',
        ctaUrl: 'https://',
        disclosureLabel: 'Sponsored',
      },
    ]);
  }

  return (
    <div className="space-y-6">
      <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-emerald-400" />
            Affiliate Links &amp; Sponsor Slot Manager
          </h2>
          <button type="button" onClick={handleSave} className={BTN_PRIMARY}><Save className="w-4 h-4" /> Save Monetization</button>
        </div>
        {msg && <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200">{msg}</div>}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-[#0B0D10] p-4 rounded-xl border border-white/10">
          <input className={INPUT_CLS} placeholder="Amazon Associate Tag (optional)" value={affiliate.amazonTag} onChange={(e) => setAffiliate({ ...affiliate, amazonTag: e.target.value })} />
          <input className={INPUT_CLS} placeholder="Default URL param (e.g. ref=wrenchit)" value={affiliate.defaultTagParam} onChange={(e) => setAffiliate({ ...affiliate, defaultTagParam: e.target.value })} />
          <textarea rows={2} className={`${INPUT_CLS} md:col-span-2 py-2`} value={affiliate.disclosureText} onChange={(e) => setAffiliate({ ...affiliate, disclosureText: e.target.value })} />
          <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input type="checkbox" checked={affiliate.trackClicks} onChange={(e) => setAffiliate({ ...affiliate, trackClicks: e.target.checked })} />
            Track outbound affiliate clicks
          </label>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Sponsor / Ad Slots</h3>
            <button type="button" onClick={addSlot} className={BTN_SECONDARY}><Plus className="w-4 h-4" /> Add Slot</button>
          </div>
          {adSlots.map((slot, idx) => (
            <div key={slot.id} className="bg-[#0B0D10] border border-white/10 rounded-xl p-3.5 space-y-2.5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                <select className={INPUT_CLS} value={slot.placement} onChange={(e) => setAdSlots((prev) => prev.map((s, i) => (i === idx ? { ...s, placement: e.target.value as AdSlotPlacement } : s)))}>
                  <option value="home_sponsor">Homepage Sponsor Card</option>
                  <option value="parts_top">Parts &amp; Tools Top Banner</option>
                  <option value="guide_footer">Repair Guide Footer</option>
                  <option value="diagnostics_sidebar">Diagnostics Sidebar</option>
                </select>
                <input className={INPUT_CLS} value={slot.sponsorName} onChange={(e) => setAdSlots((prev) => prev.map((s, i) => (i === idx ? { ...s, sponsorName: e.target.value } : s)))} placeholder="Sponsor name" />
                <div className="flex items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                    <input type="checkbox" checked={slot.enabled} onChange={(e) => setAdSlots((prev) => prev.map((s, i) => (i === idx ? { ...s, enabled: e.target.checked } : s)))} />
                    Active
                  </label>
                  <button type="button" onClick={() => setAdSlots((prev) => prev.filter((_, i) => i !== idx))} className="min-h-[34px] px-2.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-300 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                <input className={INPUT_CLS} value={slot.headline} onChange={(e) => setAdSlots((prev) => prev.map((s, i) => (i === idx ? { ...s, headline: e.target.value } : s)))} placeholder="Headline" />
                <input className={INPUT_CLS} value={slot.ctaUrl} onChange={(e) => setAdSlots((prev) => prev.map((s, i) => (i === idx ? { ...s, ctaUrl: e.target.value } : s)))} placeholder="https://..." />
                <input className={`${INPUT_CLS} md:col-span-2`} value={slot.body} onChange={(e) => setAdSlots((prev) => prev.map((s, i) => (i === idx ? { ...s, body: e.target.value } : s)))} placeholder="Short description" />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-white flex items-center gap-2">
            <MousePointerClick className="w-4 h-4 text-orange-400" />
            Outbound Affiliate Click Analytics ({clicks.length} recent)
          </h3>
          <button type="button" onClick={loadClicks} className={BTN_SECONDARY}><RefreshCw className="w-4 h-4" /></button>
        </div>
        {topItems.length === 0 ? (
          <p className="text-xs text-slate-400">No affiliate clicks recorded yet.</p>
        ) : (
          <div className="space-y-1.5">
            {topItems.map((row) => (
              <div key={`${row.title}-${row.retailer}`} className="flex items-center justify-between bg-[#0B0D10] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs">
                <span className="text-white truncate">{row.title} <span className="text-slate-400">· {row.retailer}</span></span>
                <span className="font-mono text-emerald-300 tabular-nums">{row.count} clicks</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminQuotaWebhooksPanel({ adminUid }: { adminUid: string }) {
  const [stats, setStats] = useState<QuotaCollectionStat[]>([]);
  const [totalDocs, setTotalDocs] = useState(0);
  const [loading, setLoading] = useState(true);
  const [hooks, setHooks] = useState<WebhookSecretsConfig>(DEFAULT_WEBHOOK_SECRETS);
  const [hookMsg, setHookMsg] = useState<string | null>(null);

  async function loadAll() {
    setLoading(true);
    const [audit, secrets] = await Promise.all([
      fetchQuotaAuditSnapshot(),
      fetchWebhookSecrets().catch(() => DEFAULT_WEBHOOK_SECRETS),
    ]);
    setStats(audit.stats);
    setTotalDocs(audit.totalDocs);
    setHooks(secrets);
    setLoading(false);
  }

  useEffect(() => {
    void loadAll();
  }, []);

  async function handleSaveHooks() {
    await saveWebhookSecrets(hooks, adminUid);
    setHookMsg('Webhook URLs saved strictly to admin-only secrets doc.');
  }

  async function handleTest(ch: 'discord' | 'slack' | 'generic') {
    const url = ch === 'discord' ? hooks.discordWebhookUrl : ch === 'slack' ? hooks.slackWebhookUrl : hooks.genericWebhookUrl;
    const res = await sendTestWebhook(url, ch);
    setHookMsg(res.note);
  }

  return (
    <div className="space-y-6">
      <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Database className="w-5 h-5 text-blue-400" />
              Firestore Quota &amp; Collection Size Monitor
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">Live server-side document counts using low-cost aggregation queries.</p>
          </div>
          <button type="button" onClick={loadAll} className={BTN_SECONDARY}><RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /></button>
        </div>
        <div className="text-xs text-slate-300">
          Total tracked documents across audited collections:{' '}
          <strong className="text-white tabular-nums">{totalDocs.toLocaleString()}</strong>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
          {stats.map((s) => (
            <div key={s.name} className="bg-[#0B0D10] border border-white/10 rounded-xl p-3">
              <div className="text-[11px] font-mono text-slate-400 truncate">{s.name}</div>
              <div className="text-lg font-bold text-white tabular-nums mt-0.5">{s.count < 0 ? '—' : s.count}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <Webhook className="w-4 h-4 text-orange-400" />
              Outbound Webhook Hub (Admin-Only Secrets)
            </h3>
            <p className="text-xs text-slate-400">Stored in <code>admin_secrets/webhooks</code> — never readable by visitors or members. Direct browser test pings may be blocked by CORS on Slack/custom endpoints.</p>
          </div>
          <button type="button" onClick={handleSaveHooks} className={BTN_PRIMARY}><Save className="w-4 h-4" /> Save Webhooks</button>
        </div>
        {hookMsg && <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/30 text-xs text-blue-200">{hookMsg}</div>}
        <div className="space-y-3 bg-[#0B0D10] p-4 rounded-xl border border-white/10">
          {([
            ['discord', 'Discord Webhook URL', 'discordWebhookUrl'],
            ['slack', 'Slack Incoming Webhook URL', 'slackWebhookUrl'],
            ['generic', 'Generic HTTPS Webhook URL', 'genericWebhookUrl'],
          ] as const).map(([ch, label, key]) => (
            <div key={ch} className="flex flex-col sm:flex-row gap-2 sm:items-end">
              <div className="flex-1">
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">{label}</label>
                <input
                  type="password"
                  className={INPUT_CLS}
                  value={hooks[key]}
                  onChange={(e) => setHooks({ ...hooks, [key]: e.target.value })}
                  placeholder="https://..."
                />
              </div>
              <button type="button" onClick={() => handleTest(ch)} className={BTN_SECONDARY}>Test Ping</button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AdminSupportTicketsPanel() {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [filter, setFilter] = useState<'all' | SupportTicketStatus>('all');
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    setTickets(await fetchSupportTickets());
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, []);

  const visible = filter === 'all' ? tickets : tickets.filter((t) => t.status === filter);

  return (
    <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Inbox className="w-5 h-5 text-orange-400" />
            Contact &amp; Support Ticket Inbox
          </h2>
          <p className="text-xs text-slate-400">Private admin-only inbox for bugs, vehicle requests, sponsor inquiries, and general help.</p>
        </div>
        <div className="flex items-center gap-2">
          <select className={`${INPUT_CLS} w-36`} value={filter} onChange={(e) => setFilter(e.target.value as 'all' | SupportTicketStatus)}>
            <option value="all">All Statuses</option>
            <option value="open">Open</option>
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
            <option value="closed">Closed</option>
          </select>
          <button type="button" onClick={load} className={BTN_SECONDARY}><RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /></button>
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="text-xs text-slate-400 py-8 text-center border border-dashed border-white/10 rounded-xl">
          No support tickets match this filter.
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((t) => (
            <div key={t.id} className="bg-[#0B0D10] border border-white/10 rounded-xl p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-sm font-semibold text-white">{t.subject}</span>
                  <span className="text-xs text-slate-400 ml-2">· {t.kind.replace('_', ' ')}</span>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    className={`${INPUT_CLS} w-32`}
                    value={t.status}
                    onChange={async (e) => {
                      await updateSupportTicket(t.id, e.target.value as SupportTicketStatus, t.adminNote);
                      await load();
                    }}
                  >
                    <option value="open">Open</option>
                    <option value="in_progress">In Progress</option>
                    <option value="resolved">Resolved</option>
                    <option value="closed">Closed</option>
                  </select>
                  <button type="button" onClick={async () => { await deleteSupportTicket(t.id); await load(); }} className="min-h-[36px] px-2.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-300 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              </div>
              <div className="text-[11px] text-blue-300">{t.name} ({t.email}) · Page: {t.pageUrl}</div>
              <p className="text-xs text-slate-300 whitespace-pre-wrap">{t.message}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminLegalChangelogPanel({
  config,
  adminUid,
  onConfigSaved,
}: {
  config: PlatformConfig;
  adminUid: string;
  onConfigSaved: (next: PlatformConfig) => void;
}) {
  const [legal, setLegal] = useState(config.legalVersions);
  const [entries, setEntries] = useState<ChangelogEntry[]>([]);
  const [version, setVersion] = useState('v2.1');
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [category, setCategory] = useState<ChangelogEntry['category']>('feature');
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    setEntries(await fetchChangelogEntries(true));
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleSaveLegal(forceReaccept = false) {
    const nextLegal = forceReaccept
      ? { ...legal, forceReacceptAfterIso: new Date().toISOString() }
      : legal;
    const next = await savePlatformConfig({ ...config, legalVersions: nextLegal }, adminUid);
    setLegal(nextLegal);
    onConfigSaved(next);
    setMsg(forceReaccept ? 'Saved legal versions and triggered re-acceptance prompt for all members.' : 'Legal policy versions saved.');
  }

  async function handleAddChangelog(e: React.FormEvent) {
    e.preventDefault();
    await saveChangelogEntry({
      version,
      title,
      summary,
      category,
      published: true,
      releaseDate: new Date().toISOString().slice(0, 10),
    });
    setTitle(''); setSummary('');
    await load();
  }

  return (
    <div className="space-y-6">
      <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <FileText className="w-5 h-5 text-blue-400" />
            Versioned Legal Policies &amp; Consent Tracker
          </h2>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => handleSaveLegal(true)} className={BTN_SECONDARY}>Force Re-Accept Now</button>
            <button type="button" onClick={() => handleSaveLegal(false)} className={BTN_PRIMARY}><Save className="w-4 h-4" /> Save Policies</button>
          </div>
        </div>
        {msg && <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200">{msg}</div>}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {([
            ['termsVersion', 'Terms Ver.'],
            ['privacyVersion', 'Privacy Ver.'],
            ['safetyDisclaimerVersion', 'Safety Ver.'],
            ['affiliateDisclosureVersion', 'Affiliate Ver.'],
          ] as const).map(([key, label]) => (
            <div key={key}>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">{label}</label>
              <input className={INPUT_CLS} value={legal[key]} onChange={(e) => setLegal({ ...legal, [key]: e.target.value })} />
            </div>
          ))}
        </div>
        <textarea rows={2} className={`${INPUT_CLS} py-2`} value={legal.safetyDisclaimerText} onChange={(e) => setLegal({ ...legal, safetyDisclaimerText: e.target.value })} placeholder="Global safety disclaimer text" />
        <textarea rows={2} className={`${INPUT_CLS} py-2`} value={legal.affiliateDisclosureText} onChange={(e) => setLegal({ ...legal, affiliateDisclosureText: e.target.value })} placeholder="Affiliate disclosure text" />
      </div>

      <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
        <h3 className="text-base font-semibold text-white flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-orange-400" />
          What&apos;s New / Changelog Manager
        </h3>
        <form onSubmit={handleAddChangelog} className="grid grid-cols-1 md:grid-cols-4 gap-3 bg-[#0B0D10] p-4 rounded-xl border border-white/10">
          <input className={INPUT_CLS} required placeholder="Version (v2.1)" value={version} onChange={(e) => setVersion(e.target.value)} />
          <select className={INPUT_CLS} value={category} onChange={(e) => setCategory(e.target.value as ChangelogEntry['category'])}>
            <option value="feature">New Feature</option>
            <option value="content">Content Update</option>
            <option value="fix">Bug Fix</option>
            <option value="safety">Safety Note</option>
          </select>
          <input className={`${INPUT_CLS} md:col-span-2`} required placeholder="Release headline *" value={title} onChange={(e) => setTitle(e.target.value)} />
          <textarea rows={2} className={`${INPUT_CLS} md:col-span-4 py-2`} required placeholder="What changed..." value={summary} onChange={(e) => setSummary(e.target.value)} />
          <div className="md:col-span-4 flex justify-end">
            <button type="submit" className={BTN_PRIMARY}><Plus className="w-4 h-4" /> Publish Entry</button>
          </div>
        </form>
        <div className="space-y-2">
          {entries.map((c) => (
            <div key={c.id} className="flex items-start justify-between gap-3 bg-[#0B0D10] border border-white/10 rounded-xl p-3">
              <div>
                <div className="text-xs font-semibold text-white"><span className="font-mono text-orange-400">{c.version}</span> · {c.title}</div>
                <p className="text-[11px] text-slate-400 mt-0.5">{c.summary}</p>
              </div>
              <button type="button" onClick={async () => { await deleteChangelogEntry(c.id); await load(); }} className="min-h-[34px] px-2.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-300 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AdminFindReplacePanel({
  adminUid,
  onRefreshCatalog,
}: {
  adminUid: string;
  onRefreshCatalog: () => Promise<void>;
}) {
  const [findText, setFindText] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [matches, setMatches] = useState<FindReplaceMatch[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function handlePreview() {
    setBusy(true);
    setMsg(null);
    const res = await previewBulkFindReplace(findText, replaceText, ['guides', 'articles', 'parts_tools']);
    setMatches(res);
    setMsg(`Dry-run found ${res.length} matching field${res.length === 1 ? '' : 's'}. Review before applying.`);
    setBusy(false);
  }

  async function handleApply() {
    if (matches.length === 0) return;
    setBusy(true);
    const count = await applyBulkFindReplace(findText, replaceText, matches, adminUid);
    setMatches([]);
    await onRefreshCatalog();
    setMsg(`Applied replacement to ${count} document${count === 1 ? '' : 's'} and saved a rollback snapshot in Revision History.`);
    setBusy(false);
  }

  return (
    <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
      <h2 className="text-lg font-bold text-white flex items-center gap-2">
        <Replace className="w-5 h-5 text-amber-400" />
        Safe Bulk Find &amp; Replace
      </h2>
      <p className="text-xs text-slate-400">
        Always previews every match first and automatically stores a backup snapshot in Content Revision History before modifying documents.
      </p>
      {msg && <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/30 text-xs text-blue-200">{msg}</div>}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-[#0B0D10] p-4 rounded-xl border border-white/10">
        <input className={INPUT_CLS} placeholder="Find exact text (min 2 chars)" value={findText} onChange={(e) => setFindText(e.target.value)} />
        <input className={INPUT_CLS} placeholder="Replace with" value={replaceText} onChange={(e) => setReplaceText(e.target.value)} />
        <div className="md:col-span-2 flex flex-wrap gap-2 justify-end">
          <button type="button" onClick={handlePreview} disabled={busy || findText.length < 2} className={BTN_SECONDARY}>Dry-Run Preview</button>
          <button type="button" onClick={handleApply} disabled={busy || matches.length === 0} className={BTN_PRIMARY}>Apply to {matches.length} Matches</button>
        </div>
      </div>
      {matches.length > 0 && (
        <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
          {matches.map((m, i) => (
            <div key={i} className="bg-[#0B0D10] border border-white/10 rounded-xl p-3 text-[11px] space-y-1">
              <div className="font-semibold text-white">[{m.collection}] {m.title} · <span className="text-slate-400">{m.field}</span></div>
              <div className="text-red-300 font-mono truncate">- {m.beforeSnippet}</div>
              <div className="text-emerald-300 font-mono truncate">+ {m.afterSnippet}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
