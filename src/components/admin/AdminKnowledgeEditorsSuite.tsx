import React, { useEffect, useState } from 'react';
import {
  Activity,
  BookOpen,
  CalendarClock,
  Cpu,
  History,
  Link2,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  bulkImportObdCsv,
  deleteDiagnosticTopic,
  deleteFaqGlossaryItem,
  deleteIntervalOverride,
  deleteObdOverride,
  fetchContentRevisions,
  fetchDiagnosticTopics,
  fetchFaqGlossary,
  fetchIntervalOverrides,
  fetchObdOverrides,
  linkGuidePartsAndEstimate,
  saveDiagnosticTopic,
  saveFaqGlossaryItem,
  saveIntervalOverride,
  saveObdOverride,
  seedDefaultDiagnosticTopics,
  deleteContentRevision,
} from '../../services/adminSuiteService';
import type {
  ContentRevision,
  DiagnosticTopicDoc,
  FaqGlossaryItem,
  FaqGlossaryKind,
  IntervalOverrideDoc,
  ObdOverrideDoc,
} from '../../types/adminControls';
import {
  PROBLEM_CATEGORIES,
  PROBLEM_SEVERITIES,
  type RepairGuide,
} from '../../types/repair';

const INPUT_CLS =
  'w-full min-h-[38px] px-3 rounded-xl bg-[#0B0D10] border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500/60';
const BTN_PRIMARY =
  'inline-flex items-center justify-center gap-2 min-h-[40px] px-4 rounded-xl bg-[#F97316] hover:bg-orange-400 disabled:opacity-50 text-slate-950 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap';
const BTN_SECONDARY =
  'inline-flex items-center justify-center gap-2 min-h-[38px] px-3.5 rounded-xl bg-[#1D2432] hover:bg-[#273145] disabled:opacity-50 text-slate-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap';

const EMPTY_TOPIC: DiagnosticTopicDoc = {
  id: '',
  title: '',
  shortLabel: '',
  category: 'Engine',
  severity: 'Medium',
  difficulty: 'Beginner',
  estimatedTime: '30-60 mins',
  warningLight: '',
  component: 'Engine',
  keywords: [],
  description: '',
  symptomsToLookFor: [],
  possibleCauses: [],
  diagnosticSteps: [],
  possibleRepairs: [],
  toolsRequired: [],
  safetyWarning: '',
  whenToSeePro: '',
  sampleCodes: [],
  published: true,
};

export function AdminDiagnosticTopicsPanel({ adminUid }: { adminUid: string }) {
  const [topics, setTopics] = useState<DiagnosticTopicDoc[]>([]);
  const [form, setForm] = useState<DiagnosticTopicDoc>(EMPTY_TOPIC);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setTopics(await fetchDiagnosticTopics(true));
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim()) return;
    await saveDiagnosticTopic(form, adminUid);
    setForm(EMPTY_TOPIC);
    setMsg('Diagnostic topic saved to Firestore.');
    await load();
  }

  async function handleSeed() {
    const count = await seedDefaultDiagnosticTopics(adminUid);
    setMsg(`Seeded ${count} default diagnostic topics into Firestore.`);
    await load();
  }

  const linesToList = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);

  return (
    <div className="space-y-6">
      <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Activity className="w-5 h-5 text-orange-400" />
              Diagnostic Center Topic Editor
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Override or add symptom-based diagnostic guides. Bundled defaults remain as fallback until seeded or overridden.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={handleSeed} className={BTN_SECONDARY}>
              <Upload className="w-4 h-4" />
              Seed Defaults
            </button>
            <button type="button" onClick={load} className={BTN_SECONDARY}>
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {msg && <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200">{msg}</div>}

        <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-[#0B0D10] p-4 rounded-xl border border-white/10">
          <input className={INPUT_CLS} placeholder="Slug ID (optional, e.g. engine-overheating)" value={form.id} onChange={(e) => setForm({ ...form, id: e.target.value })} />
          <input className={INPUT_CLS} required placeholder="Topic title *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <input className={INPUT_CLS} placeholder="Short card label" value={form.shortLabel} onChange={(e) => setForm({ ...form, shortLabel: e.target.value })} />
          <input className={INPUT_CLS} placeholder="Component (e.g. Cooling System)" value={form.component} onChange={(e) => setForm({ ...form, component: e.target.value })} />
          <select className={INPUT_CLS} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as DiagnosticTopicDoc['category'] })}>
            {PROBLEM_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select className={INPUT_CLS} value={form.severity} onChange={(e) => setForm({ ...form, severity: e.target.value as DiagnosticTopicDoc['severity'] })}>
            {PROBLEM_SEVERITIES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <textarea rows={2} className={`${INPUT_CLS} md:col-span-2 py-2`} placeholder="Overview description *" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <textarea rows={3} className={`${INPUT_CLS} py-2`} placeholder="Symptoms (one per line)" value={form.symptomsToLookFor.join('\n')} onChange={(e) => setForm({ ...form, symptomsToLookFor: linesToList(e.target.value) })} />
          <textarea rows={3} className={`${INPUT_CLS} py-2`} placeholder="Possible causes (one per line)" value={form.possibleCauses.join('\n')} onChange={(e) => setForm({ ...form, possibleCauses: linesToList(e.target.value) })} />
          <textarea rows={3} className={`${INPUT_CLS} py-2`} placeholder="Diagnostic steps (one per line)" value={form.diagnosticSteps.join('\n')} onChange={(e) => setForm({ ...form, diagnosticSteps: linesToList(e.target.value) })} />
          <textarea rows={3} className={`${INPUT_CLS} py-2`} placeholder="Tools required (one per line)" value={form.toolsRequired.join('\n')} onChange={(e) => setForm({ ...form, toolsRequired: linesToList(e.target.value) })} />
          <input className={INPUT_CLS} placeholder="Safety warning" value={form.safetyWarning} onChange={(e) => setForm({ ...form, safetyWarning: e.target.value })} />
          <input className={INPUT_CLS} placeholder="Sample OBD codes (comma separated)" value={form.sampleCodes.join(', ')} onChange={(e) => setForm({ ...form, sampleCodes: e.target.value.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean) })} />
          <div className="md:col-span-2 flex items-center justify-between gap-2 pt-1">
            <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input type="checkbox" checked={form.published} onChange={(e) => setForm({ ...form, published: e.target.checked })} />
              Published
            </label>
            <div className="flex gap-2">
              {form.id && <button type="button" onClick={() => setForm(EMPTY_TOPIC)} className={BTN_SECONDARY}>Cancel Edit</button>}
              <button type="submit" className={BTN_PRIMARY}><Save className="w-4 h-4" /> Save Topic</button>
            </div>
          </div>
        </form>

        <div className="space-y-2">
          {topics.map((t) => (
            <div key={t.id} className="flex items-center justify-between gap-3 bg-[#0B0D10] border border-white/10 rounded-xl p-3">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white truncate">
                  {t.title} {!t.published && <span className="text-amber-400">(Draft)</span>}
                </div>
                <div className="text-[11px] text-slate-400">{t.category} · {t.severity} · {t.sampleCodes.join(', ') || 'No codes'}</div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button type="button" onClick={() => setForm(t)} className={BTN_SECONDARY}>Edit</button>
                <button type="button" onClick={async () => { await deleteDiagnosticTopic(t.id); await load(); }} className="min-h-[36px] px-2.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-300 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AdminObdOverridesPanel({ adminUid }: { adminUid: string }) {
  const [items, setItems] = useState<ObdOverrideDoc[]>([]);
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [system, setSystem] = useState('Powertrain');
  const [severity, setSeverity] = useState<ObdOverrideDoc['severity']>('Medium');
  const [summary, setSummary] = useState('');
  const [causes, setCauses] = useState('');
  const [csv, setCsv] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    setItems(await fetchObdOverrides());
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    await saveObdOverride(
      {
        code,
        title,
        system,
        severity,
        summary,
        causes: causes.split('\n').map((s) => s.trim()).filter(Boolean),
        nextSteps: [],
      },
      adminUid,
    );
    setCode(''); setTitle(''); setSummary(''); setCauses('');
    setMsg('OBD-II code saved.');
    await load();
  }

  async function handleCsvImport() {
    const n = await bulkImportObdCsv(csv, adminUid);
    setCsv('');
    setMsg(`Imported ${n} OBD-II code override${n === 1 ? '' : 's'}.`);
    await load();
  }

  return (
    <div className="space-y-6">
      <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <Cpu className="w-5 h-5 text-blue-400" />
          OBD-II Code Dictionary Manager
        </h2>
        {msg && <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200">{msg}</div>}

        <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-[#0B0D10] p-4 rounded-xl border border-white/10">
          <input className={INPUT_CLS} required placeholder="Code (e.g. P0420)" value={code} onChange={(e) => setCode(e.target.value)} />
          <input className={INPUT_CLS} required placeholder="Short title" value={title} onChange={(e) => setTitle(e.target.value)} />
          <input className={INPUT_CLS} placeholder="System (Powertrain, Chassis...)" value={system} onChange={(e) => setSystem(e.target.value)} />
          <select className={INPUT_CLS} value={severity} onChange={(e) => setSeverity(e.target.value as ObdOverrideDoc['severity'])}>
            {PROBLEM_SEVERITIES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <textarea rows={2} className={`${INPUT_CLS} md:col-span-2 py-2`} placeholder="Plain-English summary" value={summary} onChange={(e) => setSummary(e.target.value)} />
          <textarea rows={2} className={`${INPUT_CLS} md:col-span-2 py-2`} placeholder="Common causes (one per line)" value={causes} onChange={(e) => setCauses(e.target.value)} />
          <div className="md:col-span-2 flex justify-end">
            <button type="submit" className={BTN_PRIMARY}><Save className="w-4 h-4" /> Save OBD Code</button>
          </div>
        </form>

        <div className="bg-[#0B0D10] p-4 rounded-xl border border-white/10 space-y-2.5">
          <div className="text-xs font-semibold text-white">Bulk CSV Import</div>
          <p className="text-[11px] text-slate-400">Format: <code>code,title,system,severity,summary,cause1;cause2</code></p>
          <textarea rows={3} className={`${INPUT_CLS} py-2 font-mono`} value={csv} onChange={(e) => setCsv(e.target.value)} placeholder="P0171,System Too Lean Bank 1,Powertrain,Medium,Too much air or too little fuel,Vacuum leak;MAF sensor" />
          <button type="button" onClick={handleCsvImport} disabled={!csv.trim()} className={BTN_SECONDARY}>
            <Upload className="w-4 h-4" /> Import CSV Rows
          </button>
        </div>

        <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
          {items.map((it) => (
            <div key={it.code} className="flex items-center justify-between gap-3 bg-[#0B0D10] border border-white/10 rounded-xl p-3">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white"><span className="font-mono text-blue-300">{it.code}</span> · {it.title}</div>
                <div className="text-[11px] text-slate-400 truncate">{it.system} · {it.severity}</div>
              </div>
              <button type="button" onClick={async () => { await deleteObdOverride(it.code); await load(); }} className="min-h-[34px] px-2.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-300 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AdminIntervalOverridesPanel({ adminUid }: { adminUid: string }) {
  const [items, setItems] = useState<IntervalOverrideDoc[]>([]);
  const [serviceType, setServiceType] = useState('Oil Change');
  const [vehicleMatch, setVehicleMatch] = useState('ALL');
  const [intervalMiles, setIntervalMiles] = useState(5000);
  const [intervalMonths, setIntervalMonths] = useState(6);
  const [sourceType, setSourceType] = useState<'oem' | 'guideline'>('guideline');
  const [sourceNote, setSourceNote] = useState('');

  async function load() {
    setItems(await fetchIntervalOverrides());
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    await saveIntervalOverride(
      { serviceType, vehicleMatch, intervalMiles, intervalMonths, sourceType, sourceNote },
      adminUid,
    );
    setSourceNote('');
    await load();
  }

  return (
    <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
      <h2 className="text-lg font-bold text-white flex items-center gap-2">
        <CalendarClock className="w-5 h-5 text-emerald-400" />
        Maintenance Interval Editor
      </h2>
      <p className="text-xs text-slate-400">
        Clearly label manufacturer (OEM) intervals vs. general DIY guidelines. Do not invent OEM specs.
      </p>
      <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-[#0B0D10] p-4 rounded-xl border border-white/10">
        <input className={INPUT_CLS} required placeholder="Service (e.g. Oil Change)" value={serviceType} onChange={(e) => setServiceType(e.target.value)} />
        <input className={INPUT_CLS} required placeholder='Vehicle match (e.g. "ALL" or "2019 Camry")' value={vehicleMatch} onChange={(e) => setVehicleMatch(e.target.value)} />
        <select className={INPUT_CLS} value={sourceType} onChange={(e) => setSourceType(e.target.value as 'oem' | 'guideline')}>
          <option value="guideline">General Guideline</option>
          <option value="oem">Manufacturer (OEM)</option>
        </select>
        <input type="number" className={INPUT_CLS} min={0} placeholder="Miles" value={intervalMiles} onChange={(e) => setIntervalMiles(Number(e.target.value) || 0)} />
        <input type="number" className={INPUT_CLS} min={0} placeholder="Months" value={intervalMonths} onChange={(e) => setIntervalMonths(Number(e.target.value) || 0)} />
        <input className={INPUT_CLS} placeholder="Source / owner's manual note" value={sourceNote} onChange={(e) => setSourceNote(e.target.value)} />
        <div className="md:col-span-3 flex justify-end">
          <button type="submit" className={BTN_PRIMARY}><Plus className="w-4 h-4" /> Save Interval Rule</button>
        </div>
      </form>
      <div className="space-y-2">
        {items.map((it) => (
          <div key={it.id} className="flex items-center justify-between gap-3 bg-[#0B0D10] border border-white/10 rounded-xl p-3">
            <div>
              <div className="text-xs font-semibold text-white">
                {it.serviceType} · <span className="text-slate-400">{it.vehicleMatch}</span>
              </div>
              <div className="text-[11px] text-slate-400 tabular-nums">
                {it.intervalMiles.toLocaleString()} mi / {it.intervalMonths} mo ·{' '}
                <span className={it.sourceType === 'oem' ? 'text-emerald-300' : 'text-amber-300'}>
                  {it.sourceType === 'oem' ? 'OEM' : 'Guideline'}
                </span>
                {it.sourceNote ? ` · ${it.sourceNote}` : ''}
              </div>
            </div>
            <button type="button" onClick={async () => { await deleteIntervalOverride(it.id); await load(); }} className="min-h-[34px] px-2.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-300 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminFaqGlossaryPanel({ adminUid }: { adminUid: string }) {
  const [items, setItems] = useState<FaqGlossaryItem[]>([]);
  const [kind, setKind] = useState<FaqGlossaryKind>('faq');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState('General');

  async function load() {
    setItems(await fetchFaqGlossary(true));
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    await saveFaqGlossaryItem({ kind, title, body, category, published: true }, adminUid);
    setTitle(''); setBody('');
    await load();
  }

  return (
    <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
      <h2 className="text-lg font-bold text-white flex items-center gap-2">
        <BookOpen className="w-5 h-5 text-blue-400" />
        FAQ, Glossary &amp; Reusable Safety Snippets
      </h2>
      <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-[#0B0D10] p-4 rounded-xl border border-white/10">
        <select className={INPUT_CLS} value={kind} onChange={(e) => setKind(e.target.value as FaqGlossaryKind)}>
          <option value="faq">FAQ Entry</option>
          <option value="glossary">Glossary Term</option>
          <option value="safety">Safety Warning Snippet</option>
        </select>
        <input className={INPUT_CLS} placeholder="Category" value={category} onChange={(e) => setCategory(e.target.value)} />
        <input className={INPUT_CLS} required placeholder="Question / Term / Title *" value={title} onChange={(e) => setTitle(e.target.value)} />
        <textarea rows={3} className={`${INPUT_CLS} md:col-span-3 py-2`} required placeholder="Answer, definition, or reusable safety warning..." value={body} onChange={(e) => setBody(e.target.value)} />
        <div className="md:col-span-3 flex justify-end">
          <button type="submit" className={BTN_PRIMARY}><Save className="w-4 h-4" /> Save Entry</button>
        </div>
      </form>
      <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
        {items.map((it) => (
          <div key={it.id} className="flex items-start justify-between gap-3 bg-[#0B0D10] border border-white/10 rounded-xl p-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white">
                <span className="uppercase text-[10px] text-orange-400 mr-1.5">{it.kind}</span>
                {it.title}
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">{it.body}</p>
            </div>
            <button type="button" onClick={async () => { await deleteFaqGlossaryItem(it.id); await load(); }} className="min-h-[34px] px-2.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-300 cursor-pointer shrink-0"><Trash2 className="w-3.5 h-3.5" /></button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminRevisionsAndLinkerPanel({
  guides,
  onRefreshCatalog,
}: {
  guides: RepairGuide[];
  onRefreshCatalog: () => Promise<void>;
}) {
  const [revisions, setRevisions] = useState<ContentRevision[]>([]);
  const [guideId, setGuideId] = useState('');
  const [toolsText, setToolsText] = useState('');
  const [partsText, setPartsText] = useState('');
  const [costMin, setCostMin] = useState('');
  const [costMax, setCostMax] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    setRevisions(await fetchContentRevisions(60));
  }

  useEffect(() => {
    void load();
  }, []);

  function selectGuide(id: string) {
    setGuideId(id);
    const g = guides.find((x) => x.id === id);
    setToolsText(g?.tools?.join('\n') || '');
    setPartsText(g?.parts?.join('\n') || '');
    setCostMin(typeof g?.estimatedCostMin === 'number' ? String(g.estimatedCostMin) : '');
    setCostMax(typeof g?.estimatedCostMax === 'number' ? String(g.estimatedCostMax) : '');
  }

  async function handleSaveLinks(e: React.FormEvent) {
    e.preventDefault();
    if (!guideId) return;
    await linkGuidePartsAndEstimate(
      guideId,
      toolsText.split('\n'),
      partsText.split('\n'),
      costMin.trim() ? Number(costMin) : undefined,
      costMax.trim() ? Number(costMax) : undefined,
    );
    await onRefreshCatalog();
    setMsg('Guide tools, parts, and cost estimate updated.');
  }

  return (
    <div className="space-y-6">
      <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <Link2 className="w-5 h-5 text-orange-400" />
          Guide Parts, Tools &amp; Cost Estimator Linker
        </h2>
        {msg && <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200">{msg}</div>}
        <form onSubmit={handleSaveLinks} className="space-y-3 bg-[#0B0D10] p-4 rounded-xl border border-white/10">
          <select className={INPUT_CLS} value={guideId} onChange={(e) => selectGuide(e.target.value)}>
            <option value="">Choose a repair guide to update...</option>
            {guides.map((g) => (
              <option key={g.id} value={g.id}>{g.title} ({g.vehicleLabel})</option>
            ))}
          </select>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <textarea rows={4} className={`${INPUT_CLS} py-2`} placeholder="Required tools (one per line, max 25)" value={toolsText} onChange={(e) => setToolsText(e.target.value)} />
            <textarea rows={4} className={`${INPUT_CLS} py-2`} placeholder="Required parts & supplies (one per line, max 25)" value={partsText} onChange={(e) => setPartsText(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input type="number" min={0} className={INPUT_CLS} placeholder="Est. Min Cost ($)" value={costMin} onChange={(e) => setCostMin(e.target.value)} />
            <input type="number" min={0} className={INPUT_CLS} placeholder="Est. Max Cost ($)" value={costMax} onChange={(e) => setCostMax(e.target.value)} />
          </div>
          <div className="flex justify-end">
            <button type="submit" disabled={!guideId} className={BTN_PRIMARY}><Save className="w-4 h-4" /> Save Linked Data</button>
          </div>
        </form>
      </div>

      <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-white flex items-center gap-2">
            <History className="w-4 h-4 text-blue-400" />
            Content Revision History &amp; Snapshots
          </h3>
          <button type="button" onClick={load} className={BTN_SECONDARY}><RefreshCw className="w-4 h-4" /></button>
        </div>
        {revisions.length === 0 ? (
          <p className="text-xs text-slate-400">No revision snapshots recorded yet. Bulk find-and-replace automatically saves rollback backups here.</p>
        ) : (
          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {revisions.map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-3 bg-[#0B0D10] border border-white/10 rounded-xl p-3">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white truncate">{r.label}</div>
                  <div className="text-[11px] text-slate-400">{r.targetType} · {r.createdAt?.slice(0, 16).replace('T', ' ')}</div>
                </div>
                <button type="button" onClick={async () => { await deleteContentRevision(r.id); await load(); }} className="min-h-[34px] px-2.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-300 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
