import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Car,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
  Wrench,
} from 'lucide-react';
import { triggerFileDownload } from '../../services/adminHealthService';
import {
  createProblem,
  createVehicle,
  DuplicateVehicleError,
} from '../../services/firestoreService';
import {
  type HelpQuestion,
  type Problem,
  PROBLEM_CATEGORIES,
  PROBLEM_SEVERITIES,
  type ProblemCategory,
  type ProblemSeverity,
  type RepairGuide,
  type UserPublicProfile,
  type Vehicle,
} from '../../types/repair';

interface AdminContentGapsPanelProps {
  vehicles: Vehicle[];
  problems: Problem[];
  guides: RepairGuide[];
  helpQuestions: HelpQuestion[];
  adminProfile: UserPublicProfile;
  adminUid: string;
  onRefreshCatalog: () => Promise<void>;
  onAudit: (action: string, targetType: string, targetId: string, label: string, details: string) => Promise<void>;
  onOpenHelpTab: () => void;
  onOpenProblemsTab: () => void;
  onOpenVehiclesTab: () => void;
  onStatus: (msg: string) => void;
  onError: (msg: string) => void;
}

const OBD_REGEX = /\b[PBCU][0-3][0-9A-F]{3}\b/gi;

function parseCsvRows(raw: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  const text = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\n') {
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((c) => c.length > 0)) rows.push(row);
  return rows;
}

function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/[^a-z0-9]/g, '');
}

interface ParsedVehicleRow {
  line: number;
  year: number;
  make: string;
  model: string;
  engine: string;
  trim: string;
  bodyStyle: string;
  error?: string;
}

interface ParsedProblemRow {
  line: number;
  vehicleMatch?: Vehicle;
  vehicleHint: string;
  category: ProblemCategory;
  title: string;
  symptoms: string;
  dtcCodes: string[];
  severity: ProblemSeverity;
  error?: string;
}

export function AdminContentGapsPanel({
  vehicles,
  problems,
  guides,
  helpQuestions,
  adminProfile,
  adminUid,
  onRefreshCatalog,
  onAudit,
  onOpenHelpTab,
  onOpenProblemsTab,
  onOpenVehiclesTab,
  onStatus,
  onError,
}: AdminContentGapsPanelProps) {
  const [gapTab, setGapTab] = useState<'vehicles' | 'problems' | 'obd'>('obd');
  const [importMode, setImportMode] = useState<'vehicles' | 'problems'>('vehicles');
  const [csvText, setCsvText] = useState('');
  const [importing, setImporting] = useState(false);
  const [importSummary, setImportSummary] = useState<string | null>(null);

  // Gap calculations
  const vehiclesWithoutProblems = useMemo(() => {
    const withProb = new Set(problems.map((p) => p.vehicleId));
    return vehicles.filter((v) => !withProb.has(v.id));
  }, [vehicles, problems]);

  const problemsWithoutGuides = useMemo(() => {
    const withGuide = new Set(guides.map((g) => g.problemId));
    return problems.filter((p) => !withGuide.has(p.id));
  }, [problems, guides]);

  const unmatchedObdCodes = useMemo(() => {
    const catalogCodes = new Set<string>();
    for (const p of problems) {
      for (const c of p.dtcCodes || []) {
        catalogCodes.add(c.trim().toUpperCase());
      }
    }
    const found = new Map<string, { code: string; count: number; sampleTitle: string; sampleVehicle: string }>();
    for (const q of helpQuestions) {
      const codesInQ = new Set<string>();
      if (q.dtcCode) {
        const up = q.dtcCode.trim().toUpperCase();
        if (up) codesInQ.add(up);
      }
      const matches = `${q.title} ${q.details}`.match(OBD_REGEX) || [];
      for (const m of matches) {
        codesInQ.add(m.toUpperCase());
      }
      for (const code of codesInQ) {
        if (catalogCodes.has(code)) continue;
        const prev = found.get(code) || {
          code,
          count: 0,
          sampleTitle: q.title,
          sampleVehicle: q.vehicleLabel,
        };
        prev.count += 1;
        found.set(code, prev);
      }
    }
    return Array.from(found.values()).sort((a, b) => b.count - a.count);
  }, [problems, helpQuestions]);

  // CSV parsing & preview
  const existingVehicleKeys = useMemo(() => {
    const set = new Set<string>();
    for (const v of vehicles) {
      set.add(`${v.year}|${v.make.toLowerCase()}|${v.model.toLowerCase()}|${(v.engine || '').toLowerCase()}`);
    }
    return set;
  }, [vehicles]);

  const vehiclePreview = useMemo<ParsedVehicleRow[]>(() => {
    if (importMode !== 'vehicles' || !csvText.trim()) return [];
    const rows = parseCsvRows(csvText);
    if (rows.length < 2) return [];
    const headers = rows[0].map(normalizeHeader);
    const idxYear = headers.indexOf('year');
    const idxMake = headers.indexOf('make');
    const idxModel = headers.indexOf('model');
    const idxEngine = headers.indexOf('engine');
    const idxTrim = headers.indexOf('trim');
    const idxBody = headers.findIndex((h) => h === 'bodystyle' || h === 'body');

    return rows.slice(1, 201).map((cols, i) => {
      const year = Number(idxYear >= 0 ? cols[idxYear] : '');
      const make = idxMake >= 0 ? cols[idxMake] || '' : '';
      const model = idxModel >= 0 ? cols[idxModel] || '' : '';
      const engine = idxEngine >= 0 ? cols[idxEngine] || '' : '';
      const trim = idxTrim >= 0 ? cols[idxTrim] || '' : '';
      const bodyStyle = idxBody >= 0 ? cols[idxBody] || 'Sedan' : 'Sedan';

      let error: string | undefined;
      if (!Number.isFinite(year) || year < 1950 || year > 2030) {
        error = 'Invalid year (1950-2030)';
      } else if (!make || !model) {
        error = 'Missing make or model';
      } else if (
        existingVehicleKeys.has(
          `${Math.round(year)}|${make.toLowerCase()}|${model.toLowerCase()}|${engine.toLowerCase()}`,
        )
      ) {
        error = 'Duplicate (already in catalog)';
      }

      return { line: i + 2, year: Math.round(year || 0), make, model, engine, trim, bodyStyle, error };
    });
  }, [csvText, importMode, existingVehicleKeys]);

  const problemPreview = useMemo<ParsedProblemRow[]>(() => {
    if (importMode !== 'problems' || !csvText.trim()) return [];
    const rows = parseCsvRows(csvText);
    if (rows.length < 2) return [];
    const headers = rows[0].map(normalizeHeader);
    const idxVehId = headers.indexOf('vehicleid');
    const idxYear = headers.indexOf('year');
    const idxMake = headers.indexOf('make');
    const idxModel = headers.indexOf('model');
    const idxCat = headers.indexOf('category');
    const idxTitle = headers.indexOf('title');
    const idxSymptoms = headers.indexOf('symptoms');
    const idxCodes = headers.findIndex((h) => h === 'dtccodes' || h === 'obdcodes' || h === 'codes');
    const idxSev = headers.indexOf('severity');

    return rows.slice(1, 201).map((cols, i) => {
      const vehId = idxVehId >= 0 ? cols[idxVehId] || '' : '';
      const yr = Number(idxYear >= 0 ? cols[idxYear] : '');
      const mk = idxMake >= 0 ? (cols[idxMake] || '').trim() : '';
      const md = idxModel >= 0 ? (cols[idxModel] || '').trim() : '';

      let match: Vehicle | undefined;
      if (vehId) {
        match = vehicles.find((v) => v.id === vehId);
      }
      if (!match && yr && mk && md) {
        match = vehicles.find(
          (v) =>
            v.year === yr &&
            v.make.toLowerCase() === mk.toLowerCase() &&
            v.model.toLowerCase() === md.toLowerCase(),
        );
      }

      const rawCat = idxCat >= 0 ? (cols[idxCat] || '').trim() : 'Engine';
      const category = (PROBLEM_CATEGORIES.find(
        (c) => c.toLowerCase() === rawCat.toLowerCase(),
      ) || 'Engine') as ProblemCategory;

      const rawSev = idxSev >= 0 ? (cols[idxSev] || '').trim() : 'Moderate';
      const severity = (PROBLEM_SEVERITIES.find(
        (s) => s.toLowerCase() === rawSev.toLowerCase(),
      ) || 'Moderate') as ProblemSeverity;

      const title = idxTitle >= 0 ? (cols[idxTitle] || '').trim() : '';
      const symptoms = idxSymptoms >= 0 ? (cols[idxSymptoms] || '').trim() : '';
      const dtcRaw = idxCodes >= 0 ? (cols[idxCodes] || '').trim() : '';
      const dtcCodes = dtcRaw
        .split(/[;\s|]+/g)
        .map((c) => c.trim().toUpperCase())
        .filter(Boolean)
        .slice(0, 8);

      const vehicleHint = vehId || [yr || '', mk, md].filter(Boolean).join(' ') || '(missing)';
      let error: string | undefined;
      if (!match) {
        error = 'No matching vehicle in catalog';
      } else if (title.length < 4) {
        error = 'Title must be at least 4 chars';
      }

      return {
        line: i + 2,
        vehicleMatch: match,
        vehicleHint,
        category,
        title,
        symptoms,
        dtcCodes,
        severity,
        error,
      };
    });
  }, [csvText, importMode, vehicles]);

  const validVehicles = vehiclePreview.filter((r) => !r.error);
  const validProblems = problemPreview.filter((r) => !r.error && r.vehicleMatch);

  const handleDownloadTemplate = () => {
    if (importMode === 'vehicles') {
      const sample = [
        'year,make,model,engine,trim,bodyStyle',
        '2021,Audi,S4,3.0T V6,Premium Plus,Sedan',
        '2019,Volkswagen,Golf GTI,2.0T EA888,SE,Hatchback',
      ].join('\n');
      triggerFileDownload('wrenchitguide-vehicles-template.csv', sample, 'text/csv;charset=utf-8');
    } else {
      const v0 = vehicles[0];
      const sample = [
        'vehicleId,year,make,model,category,title,symptoms,dtcCodes,severity',
        `${v0 ? v0.id : ''},${v0 ? v0.year : 2020},${v0 ? v0.make : 'Audi'},${v0 ? v0.model : 'A4'},Engine,"Turbo Underboost Condition","Loss of power under acceleration; check engine light",P0299,Moderate`,
      ].join('\n');
      triggerFileDownload('wrenchitguide-problems-template.csv', sample, 'text/csv;charset=utf-8');
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setCsvText(String(reader.result || ''));
      setImportSummary(null);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleRunImport = async () => {
    setImporting(true);
    setImportSummary(null);
    let created = 0;
    let skipped = 0;
    try {
      if (importMode === 'vehicles') {
        for (const row of validVehicles) {
          try {
            await createVehicle(
              {
                year: row.year,
                make: row.make,
                model: row.model,
                engine: row.engine,
                trim: row.trim,
                bodyStyle: row.bodyStyle || 'Sedan',
              },
              adminUid,
            );
            created += 1;
          } catch (err) {
            if (err instanceof DuplicateVehicleError) {
              skipped += 1;
            } else {
              skipped += 1;
            }
          }
        }
        if (created > 0) {
          await onAudit(
            'bulk_import_vehicles',
            'vehicle',
            'csv_import',
            `${created} vehicles`,
            `Imported ${created} vehicle(s) from CSV${skipped > 0 ? `, skipped ${skipped}` : ''}.`,
          );
        }
        const msg = `Imported ${created} vehicle(s)${skipped > 0 ? ` (${skipped} skipped/duplicate)` : ''}.`;
        setImportSummary(msg);
        onStatus(msg);
      } else {
        for (const row of validProblems) {
          if (!row.vehicleMatch) continue;
          try {
            await createProblem(
              row.vehicleMatch,
              {
                category: row.category,
                title: row.title,
                symptoms: row.symptoms,
                dtcCodes: row.dtcCodes,
                severity: row.severity,
              },
              adminProfile,
            );
            created += 1;
          } catch {
            skipped += 1;
          }
        }
        if (created > 0) {
          await onAudit(
            'bulk_import_problems',
            'problem',
            'csv_import',
            `${created} problems`,
            `Imported ${created} problem(s) from CSV${skipped > 0 ? `, skipped ${skipped}` : ''}.`,
          );
        }
        const msg = `Imported ${created} problem(s)${skipped > 0 ? ` (${skipped} skipped)` : ''}.`;
        setImportSummary(msg);
        onStatus(msg);
      }
      await onRefreshCatalog();
      if (created > 0) setCsvText('');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Bulk import failed.');
    } finally {
      setImporting(false);
    }
  };

  const vehicleMap = useMemo(() => new Map(vehicles.map((v) => [v.id, v])), [vehicles]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
          <AlertCircle className="w-5 h-5 text-orange-400" />
          Content Gap Finder &amp; Bulk CSV Import
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Spot missing problems, zero-guide issues, and unmatched OBD2 codes from Q&amp;A, and seed catalog records in bulk via CSV.
        </p>
      </div>

      {/* Gap Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => setGapTab('obd')}
          className={`text-left rounded-xl border p-4 transition-colors cursor-pointer ${
            gapTab === 'obd'
              ? 'bg-purple-500/15 border-purple-500/40'
              : 'bg-[#131720] border-white/10 hover:border-white/20'
          }`}
        >
          <div className="text-[11px] font-bold uppercase tracking-wider text-purple-300">
            Unmatched OBD2 Codes
          </div>
          <div className="text-2xl font-extrabold text-white tabular-nums mt-1">
            {unmatchedObdCodes.length}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Asked in Needs Help, not in catalog</div>
        </button>

        <button
          type="button"
          onClick={() => setGapTab('problems')}
          className={`text-left rounded-xl border p-4 transition-colors cursor-pointer ${
            gapTab === 'problems'
              ? 'bg-amber-500/15 border-amber-500/40'
              : 'bg-[#131720] border-white/10 hover:border-white/20'
          }`}
        >
          <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
            Problems w/o Guides
          </div>
          <div className="text-2xl font-extrabold text-white tabular-nums mt-1">
            {problemsWithoutGuides.length}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Zero repair guides attached yet</div>
        </button>

        <button
          type="button"
          onClick={() => setGapTab('vehicles')}
          className={`text-left rounded-xl border p-4 transition-colors cursor-pointer ${
            gapTab === 'vehicles'
              ? 'bg-sky-500/15 border-sky-500/40'
              : 'bg-[#131720] border-white/10 hover:border-white/20'
          }`}
        >
          <div className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
            Vehicles w/o Problems
          </div>
          <div className="text-2xl font-extrabold text-white tabular-nums mt-1">
            {vehiclesWithoutProblems.length}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Empty catalog entries</div>
        </button>
      </div>

      {/* Gap Detail List */}
      <div className="rounded-xl bg-[#131720] border border-white/10 overflow-hidden">
        {gapTab === 'obd' && (
          <div className="divide-y divide-white/5">
            {unmatchedObdCodes.length === 0 ? (
              <div className="p-8 text-center text-xs text-emerald-300 flex items-center justify-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                Every OBD2 code mentioned in Needs Help already exists in a catalog problem!
              </div>
            ) : (
              unmatchedObdCodes.slice(0, 30).map((item) => (
                <div key={item.code} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-extrabold text-purple-300 bg-purple-500/15 border border-purple-500/30 px-2 py-0.5 rounded">
                        {item.code}
                      </span>
                      <span className="text-slate-400">{item.count} mention{item.count === 1 ? '' : 's'}</span>
                    </div>
                    <div className="text-slate-200 truncate mt-1">{item.sampleTitle}</div>
                    <div className="text-[11px] text-slate-500">{item.sampleVehicle}</div>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenHelpTab}
                    className="px-3 py-1.5 rounded-lg bg-[#1D2432] text-slate-200 hover:text-white text-[11px] font-semibold shrink-0 cursor-pointer"
                  >
                    View in Q&amp;A
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {gapTab === 'problems' && (
          <div className="divide-y divide-white/5 max-h-80 overflow-y-auto">
            {problemsWithoutGuides.length === 0 ? (
              <div className="p-8 text-center text-xs text-emerald-300 flex items-center justify-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                Every problem in the catalog has at least one repair guide!
              </div>
            ) : (
              problemsWithoutGuides.slice(0, 40).map((p) => {
                const v = vehicleMap.get(p.vehicleId);
                return (
                  <div key={p.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-bold text-white truncate">{p.title}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {v ? `${v.year} ${v.make} ${v.model}` : 'Unknown vehicle'} · {p.category} · {p.severity}
                        {p.dtcCodes.length > 0 ? ` · ${p.dtcCodes.join(', ')}` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onOpenProblemsTab}
                      className="px-3 py-1.5 rounded-lg bg-[#1D2432] text-slate-200 hover:text-white text-[11px] font-semibold shrink-0 cursor-pointer"
                    >
                      Edit Problem
                    </button>
                  </div>
                );
              })
            )}
          </div>
        )}

        {gapTab === 'vehicles' && (
          <div className="divide-y divide-white/5 max-h-80 overflow-y-auto">
            {vehiclesWithoutProblems.length === 0 ? (
              <div className="p-8 text-center text-xs text-emerald-300 flex items-center justify-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                Every catalog vehicle has at least one documented problem!
              </div>
            ) : (
              vehiclesWithoutProblems.slice(0, 40).map((v) => (
                <div key={v.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-bold text-white">
                      {v.year} {v.make} {v.model}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {v.engine || v.bodyStyle} · 0 problems · {v.guideCount} guides
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenVehiclesTab}
                    className="px-3 py-1.5 rounded-lg bg-[#1D2432] text-slate-200 hover:text-white text-[11px] font-semibold shrink-0 cursor-pointer"
                  >
                    Open Vehicles
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Bulk CSV Importer */}
      <div className="rounded-xl bg-[#131720] border border-white/10 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
              Bulk CSV Import
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Upload a CSV file or paste rows below to preview, validate, and import up to 200 records at once.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg bg-[#0B0D10] border border-white/10 p-0.5">
              <button
                type="button"
                onClick={() => {
                  setImportMode('vehicles');
                  setImportSummary(null);
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                  importMode === 'vehicles' ? 'bg-orange-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Car className="w-3.5 h-3.5" /> Vehicles
              </button>
              <button
                type="button"
                onClick={() => {
                  setImportMode('problems');
                  setImportSummary(null);
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                  importMode === 'problems' ? 'bg-orange-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Wrench className="w-3.5 h-3.5" /> Problems
              </button>
            </div>

            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="px-3 py-1.5 rounded-lg bg-[#1D2432] hover:bg-[#273145] text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Template
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#0B0D10] border border-white/15 hover:border-orange-500/40 text-xs font-bold text-white cursor-pointer">
            <Upload className="w-3.5 h-3.5 text-orange-400" />
            Choose .CSV File
            <input type="file" accept=".csv,text/csv" onChange={handleFileUpload} className="hidden" />
          </label>
          <span className="text-[11px] text-slate-500">
            Required headers:{' '}
            <span className="font-mono text-slate-300">
              {importMode === 'vehicles'
                ? 'year,make,model,engine,trim,bodyStyle'
                : 'vehicleId (or year,make,model),category,title,symptoms,dtcCodes,severity'}
            </span>
          </span>
        </div>

        <textarea
          rows={5}
          value={csvText}
          onChange={(e) => {
            setCsvText(e.target.value);
            setImportSummary(null);
          }}
          placeholder={
            importMode === 'vehicles'
              ? 'year,make,model,engine,trim,bodyStyle\n2021,Audi,S4,3.0T V6,Premium Plus,Sedan'
              : 'vehicleId,year,make,model,category,title,symptoms,dtcCodes,severity\n,2020,Audi,A4,Engine,"Oil Leak at Valve Cover","Oil smell near hood",P0171,Moderate'
          }
          className="w-full p-3 rounded-lg bg-[#0B0D10] border border-white/10 text-xs font-mono text-white placeholder:text-slate-600 focus:outline-none focus:border-orange-500/50"
        />

        {importSummary && (
          <div className="px-3.5 py-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs font-semibold text-emerald-200">
            {importSummary}
          </div>
        )}

        {/* Preview Table */}
        {importMode === 'vehicles' && vehiclePreview.length > 0 && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-300">
                Preview: <strong className="text-emerald-300">{validVehicles.length} ready</strong> ·{' '}
                <strong className="text-amber-300">{vehiclePreview.length - validVehicles.length} skipped/invalid</strong>
              </span>
              <button
                type="button"
                disabled={importing || validVehicles.length === 0}
                onClick={handleRunImport}
                className="px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 disabled:opacity-50 text-slate-950 text-xs font-bold flex items-center gap-2 cursor-pointer"
              >
                {importing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                Import {validVehicles.length} Vehicle{validVehicles.length === 1 ? '' : 's'}
              </button>
            </div>
            <div className="rounded-lg border border-white/10 overflow-x-auto max-h-60">
              <table className="w-full text-left text-xs">
                <thead className="bg-black/40 text-slate-400 text-[10px] uppercase border-b border-white/10 sticky top-0">
                  <tr>
                    <th className="py-2 px-3">Line</th>
                    <th className="py-2 px-3">Vehicle</th>
                    <th className="py-2 px-3">Engine / Trim</th>
                    <th className="py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {vehiclePreview.map((r) => (
                    <tr key={r.line}>
                      <td className="py-2 px-3 text-slate-500 tabular-nums">{r.line}</td>
                      <td className="py-2 px-3 text-white font-semibold">
                        {r.year} {r.make} {r.model}
                      </td>
                      <td className="py-2 px-3 text-slate-400">
                        {[r.engine, r.trim, r.bodyStyle].filter(Boolean).join(' · ')}
                      </td>
                      <td className="py-2 px-3">
                        {r.error ? (
                          <span className="text-amber-300 font-semibold">{r.error}</span>
                        ) : (
                          <span className="text-emerald-300 font-semibold">Ready</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {importMode === 'problems' && problemPreview.length > 0 && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-300">
                Preview: <strong className="text-emerald-300">{validProblems.length} ready</strong> ·{' '}
                <strong className="text-amber-300">{problemPreview.length - validProblems.length} skipped/invalid</strong>
              </span>
              <button
                type="button"
                disabled={importing || validProblems.length === 0}
                onClick={handleRunImport}
                className="px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 disabled:opacity-50 text-slate-950 text-xs font-bold flex items-center gap-2 cursor-pointer"
              >
                {importing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                Import {validProblems.length} Problem{validProblems.length === 1 ? '' : 's'}
              </button>
            </div>
            <div className="rounded-lg border border-white/10 overflow-x-auto max-h-60">
              <table className="w-full text-left text-xs">
                <thead className="bg-black/40 text-slate-400 text-[10px] uppercase border-b border-white/10 sticky top-0">
                  <tr>
                    <th className="py-2 px-3">Line</th>
                    <th className="py-2 px-3">Problem</th>
                    <th className="py-2 px-3">Matched Vehicle</th>
                    <th className="py-2 px-3">Codes</th>
                    <th className="py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {problemPreview.map((r) => (
                    <tr key={r.line}>
                      <td className="py-2 px-3 text-slate-500 tabular-nums">{r.line}</td>
                      <td className="py-2 px-3 text-white font-semibold max-w-[200px] truncate">
                        {r.title || '—'}
                      </td>
                      <td className="py-2 px-3 text-slate-400">
                        {r.vehicleMatch
                          ? `${r.vehicleMatch.year} ${r.vehicleMatch.make} ${r.vehicleMatch.model}`
                          : r.vehicleHint}
                      </td>
                      <td className="py-2 px-3 font-mono text-slate-300">
                        {r.dtcCodes.join(', ') || '—'}
                      </td>
                      <td className="py-2 px-3">
                        {r.error ? (
                          <span className="text-amber-300 font-semibold">{r.error}</span>
                        ) : (
                          <span className="text-emerald-300 font-semibold">Ready</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
