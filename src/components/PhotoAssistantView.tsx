import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Cpu,
  History,
  ImagePlus,
  Loader2,
  RotateCcw,
  Save,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  analyzeVehiclePartPhoto,
  compressImageForAnalysis,
  deletePhotoAnalysis,
  fetchPhotoAssistantConfig,
  fetchUserPhotoAnalyses,
  savePhotoAnalysisToHistory,
  validatePhotoFile,
} from '../services/photoAssistantService';
import {
  DEFAULT_PHOTO_ASSISTANT_CONFIG,
  type PhotoAnalysisRecord,
  type PhotoAssistantConfig,
  type PhotoIdentificationResult,
} from '../types/expansion';
import type { GarageCar, RepairGuide, Vehicle } from '../types/repair';
import { formatVehicleTitle } from '../utils/vehicleMatching';
import { buildGuidePath, buildObdCodePath } from '../utils/seoRouting';

interface PhotoAssistantViewProps {
  vehicles: Vehicle[];
  garageCars: GarageCar[];
  guides: RepairGuide[];
  initialVehicleId?: string | null;
  initialContextNote?: string;
  onOpenGuide: (guide: RepairGuide) => void;
  onOpenObdCode: (code: string) => void;
  onOpenSearch?: () => void;
  onRequireAuth: () => void;
}

export function PhotoAssistantView({
  vehicles,
  garageCars,
  guides,
  initialVehicleId = null,
  initialContextNote = '',
  onOpenGuide,
  onOpenObdCode,
  onOpenSearch,
  onRequireAuth,
}: PhotoAssistantViewProps) {
  const { firebaseUser, isAdmin } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const [tab, setTab] = useState<'identify' | 'history'>('identify');
  const [config, setConfig] = useState<PhotoAssistantConfig>(DEFAULT_PHOTO_ASSISTANT_CONFIG);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string>('');
  const [compressedMime, setCompressedMime] = useState<string>('image/jpeg');
  const [selectedVehicleKey, setSelectedVehicleKey] = useState<string>(
    initialVehicleId ? `cat:${initialVehicleId}` : garageCars[0] ? `gar:${garageCars[0].id}` : '',
  );
  const [notes, setNotes] = useState<string>(initialContextNote);

  const [analyzing, setAnalyzing] = useState(false);
  const [progressStage, setProgressStage] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PhotoIdentificationResult | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedRecordId, setSavedRecordId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [history, setHistory] = useState<PhotoAnalysisRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    fetchPhotoAssistantConfig().then(setConfig).catch(() => {});
  }, []);

  useEffect(() => {
    if (tab !== 'history' || !firebaseUser) return;
    setHistoryLoading(true);
    fetchUserPhotoAnalyses(firebaseUser.uid)
      .then(setHistory)
      .finally(() => setHistoryLoading(false));
  }, [tab, firebaseUser]);

  const vehicleOptions = useMemo(() => {
    const out: Array<{ key: string; label: string; id: string; year: number; make: string; model: string; engine: string; trim: string; group: string }> = [];
    for (const gc of garageCars) {
      out.push({
        key: `gar:${gc.id}`,
        label: `${gc.year} ${gc.make} ${gc.model}${gc.engine ? ` (${gc.engine})` : ''}`,
        id: gc.vehicleId || gc.id,
        year: gc.year,
        make: gc.make,
        model: gc.model,
        engine: gc.engine || '',
        trim: '',
        group: 'My Garage',
      });
    }
    for (const v of vehicles) {
      out.push({
        key: `cat:${v.id}`,
        label: formatVehicleTitle(v),
        id: v.id,
        year: v.year,
        make: v.make,
        model: v.model,
        engine: v.engine || '',
        trim: v.trim || '',
        group: 'Catalog Vehicles',
      });
    }
    return out;
  }, [garageCars, vehicles]);

  const selectedVehicle = useMemo(
    () => vehicleOptions.find((v) => v.key === selectedVehicleKey) || null,
    [vehicleOptions, selectedVehicleKey],
  );

  const matchedGuides = useMemo(() => {
    if (!result) return [];
    const tokens = new Set(
      [
        result.identifiedComponent,
        result.commonName,
        result.automotiveSystem,
        ...(result.suggestedSearchKeywords || []),
        ...(result.relatedDtcCodes || []),
      ]
        .join(' ')
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((t) => t.length >= 3),
    );
    if (tokens.size === 0) return [];

    const scored = guides
      .filter((g) => g.moderationStatus !== 'rejected')
      .map((g) => {
        const hay = `${g.title} ${g.summary} ${g.category} ${g.problemTitle} ${g.vehicleLabel}`.toLowerCase();
        let score = 0;
        for (const t of tokens) {
          if (hay.includes(t)) score += t.length >= 5 ? 3 : 2;
        }
        if (selectedVehicle && g.vehicleLabel.toLowerCase().includes(selectedVehicle.model.toLowerCase())) {
          score += 4;
        }
        if (selectedVehicle && g.vehicleLabel.toLowerCase().includes(selectedVehicle.make.toLowerCase())) {
          score += 2;
        }
        return { guide: g, score };
      })
      .filter((item) => item.score >= 3)
      .sort((a, b) => b.score - a.score)
      .slice(0, 4);

    return scored.map((s) => s.guide);
  }, [result, guides, selectedVehicle]);

  const handleFileChosen = async (file: File | null | undefined) => {
    if (!file) return;
    setError(null);
    setResult(null);
    setSavedRecordId(null);

    const validationError = validatePhotoFile(file, config.maxImageSizeMb || 5);
    if (validationError) {
      setError(validationError);
      return;
    }

    try {
      setProgressStage('Preparing image preview...');
      const compressed = await compressImageForAnalysis(file, 1400);
      setSelectedFile(file);
      setPreviewDataUrl(compressed.dataUrl);
      setCompressedMime(compressed.mimeType);
      setProgressStage('');
    } catch (err) {
      setProgressStage('');
      setError(err instanceof Error ? err.message : 'Unable to read this image.');
    }
  };

  const resetForm = () => {
    setSelectedFile(null);
    setPreviewDataUrl('');
    setResult(null);
    setSavedRecordId(null);
    setError(null);
    setProgressStage('');
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (cameraInputRef.current) cameraInputRef.current.value = '';
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!config.enabled && !isAdmin) {
      setError('The AI Photo Assistant is currently paused by the administrator.');
      return;
    }
    if (config.accessMode === 'registered' && !firebaseUser && !isAdmin) {
      setError('Please sign in to analyze vehicle part photos.');
      onRequireAuth();
      return;
    }
    if (config.accessMode === 'premium' && !isAdmin) {
      setError('AI Photo Assistant is currently restricted to premium members.');
      return;
    }
    if (!previewDataUrl) {
      setError('Please upload or capture a clear photo of the vehicle component first.');
      return;
    }
    if (config.requireVehicle && !selectedVehicle) {
      setError('Please select the vehicle associated with this photo.');
      return;
    }

    setAnalyzing(true);
    setResult(null);
    setSavedRecordId(null);
    setProgressStage('Uploading image securely for visual inspection...');

    try {
      const stageTimer = setTimeout(() => {
        setProgressStage('Identifying component and checking safety guidance...');
      }, 1400);

      const analysis = await analyzeVehiclePartPhoto({
        imageBase64: previewDataUrl,
        mimeType: compressedMime,
        vehicleLabel: selectedVehicle?.label,
        vehicleDetails: selectedVehicle
          ? {
              year: selectedVehicle.year,
              make: selectedVehicle.make,
              model: selectedVehicle.model,
              engine: selectedVehicle.engine,
              trim: selectedVehicle.trim,
            }
          : undefined,
        notes: notes.trim(),
        isSignedIn: Boolean(firebaseUser),
      });

      clearTimeout(stageTimer);
      setResult(analysis);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze this image right now.');
    } finally {
      setAnalyzing(false);
      setProgressStage('');
    }
  };

  const handleSaveResult = async () => {
    if (!result || !selectedFile) return;
    if (!firebaseUser) {
      onRequireAuth();
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const saved = await savePhotoAnalysisToHistory({
        userId: firebaseUser.uid,
        file: selectedFile,
        vehicleId: selectedVehicle?.id || '',
        vehicleLabel: selectedVehicle?.label || 'Unspecified vehicle',
        userNotes: notes.trim(),
        result,
      });
      setSavedRecordId(saved.id);
      setHistory((prev) => [saved, ...prev.filter((r) => r.id !== saved.id)]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save this analysis right now.');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyReport = async () => {
    if (!result) return;
    const text = [
      `Identified Component: ${result.identifiedComponent} (${result.commonName})`,
      `System: ${result.automotiveSystem}`,
      `Visual Match: ${result.confidenceLevel}`,
      selectedVehicle ? `Vehicle: ${selectedVehicle.label}` : '',
      '',
      `Explanation: ${result.identificationExplanation}`,
      `What This Part Does: ${result.whatPartDoes}`,
      `Condition Note (${result.damageAssessmentType}): ${result.visibleWearOrDamage}`,
      '',
      `What to Inspect:\n${result.whatToInspect.map((s) => `- ${s}`).join('\n')}`,
      '',
      `Recommended Next Steps:\n${result.recommendedNextSteps.map((s) => `- ${s}`).join('\n')}`,
      '',
      `Note: ${result.limitationsNote}`,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Unable to copy to clipboard on this browser.');
    }
  };

  const handleDeleteHistory = async (id: string) => {
    setDeletingId(id);
    try {
      await deletePhotoAnalysis(id);
      setHistory((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete saved analysis.');
    } finally {
      setDeletingId(null);
    }
  };

  const confidenceBadgeClass =
    result?.confidenceLevel === 'High visual match'
      ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
      : result?.confidenceLevel === 'Moderate visual match'
        ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
        : 'bg-rose-500/15 border-rose-500/35 text-rose-300';

  return (
    <div className="space-y-6 pb-12 max-w-5xl mx-auto">
      {/* Header */}
      <section className="rounded-2xl border border-white/10 bg-[#131720] p-5 sm:p-8 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#F97316]">
              <Sparkles className="w-4 h-4" />
              <span>AI Photo Assistant</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Identify Vehicle Parts From a Photo
            </h1>
            <p className="text-sm text-slate-400 max-w-2xl leading-relaxed">
              Upload a photo or snap a picture of an engine bay component, sensor, leak, or suspension part to get a structured visual identification, inspection tips, and related WrenchItGuide tutorials.
            </p>
          </div>

          <div className="inline-flex rounded-xl bg-[#0B0D10] border border-white/10 p-1 shrink-0 self-start">
            <button
              type="button"
              onClick={() => setTab('identify')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                tab === 'identify' ? 'bg-[#F97316] text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              Identify Part
            </button>
            <button
              type="button"
              onClick={() => setTab('history')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                tab === 'history' ? 'bg-[#F97316] text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>History</span>
            </button>
          </div>
        </div>

        {!config.enabled && (
          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              AI Photo Assistant is currently paused for visitors{isAdmin ? ' (admin override active for testing).' : '. Please check back shortly.'}
            </span>
          </div>
        )}
      </section>

      {tab === 'history' ? (
        <section className="space-y-4">
          {!firebaseUser ? (
            <div className="rounded-2xl border border-white/10 bg-[#131720] p-8 text-center space-y-3">
              <History className="w-8 h-8 text-slate-500 mx-auto" />
              <h2 className="text-base font-semibold text-white">Sign in to view your saved analyses</h2>
              <p className="text-sm text-slate-400 max-w-md mx-auto">
                Registered members can save vehicle part photos and visual identification reports to review anytime.
              </p>
              <button
                type="button"
                onClick={onRequireAuth}
                className="min-h-[42px] px-5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-slate-950 text-xs font-semibold cursor-pointer"
              >
                Sign In / Register
              </button>
            </div>
          ) : historyLoading ? (
            <div className="rounded-2xl border border-white/10 bg-[#131720] p-8 text-center text-sm text-slate-400">
              <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-[#F97316]" />
              Loading analysis history...
            </div>
          ) : history.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#131720] p-8 text-center space-y-2">
              <p className="text-sm font-medium text-white">No saved part analyses yet.</p>
              <p className="text-xs text-slate-400">
                Upload a photo and click &ldquo;Save Result&rdquo; to keep it in your account history.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {history.map((rec) => (
                <article
                  key={rec.id}
                  className="rounded-2xl border border-white/10 bg-[#131720] overflow-hidden flex flex-col"
                >
                  <div className="p-4 flex items-start gap-3.5">
                    {rec.imageUrl ? (
                      <img
                        src={rec.imageUrl}
                        alt={rec.result.identifiedComponent}
                        referrerPolicy="no-referrer"
                        className="w-20 h-20 rounded-xl object-cover border border-white/10 shrink-0"
                      />
                    ) : (
                      <div className="w-20 h-20 rounded-xl bg-[#0B0D10] border border-white/10 flex items-center justify-center shrink-0">
                        <Wrench className="w-5 h-5 text-slate-500" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      <h3 className="text-sm font-semibold text-white truncate">
                        {rec.result.identifiedComponent}
                      </h3>
                      <p className="text-xs text-slate-400 truncate">
                        {rec.vehicleLabel || 'No vehicle specified'} · {rec.result.automotiveSystem}
                      </p>
                      <p className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(rec.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <div className="px-4 pb-4 mt-auto flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                    <button
                      type="button"
                      onClick={() => {
                        setResult(rec.result);
                        setPreviewDataUrl(rec.imageUrl || '');
                        setNotes(rec.userNotes || '');
                        setSavedRecordId(rec.id);
                        setTab('identify');
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F97316] hover:text-amber-300 cursor-pointer"
                    >
                      <span>Open Report</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === rec.id}
                      onClick={() => handleDeleteHistory(rec.id)}
                      className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-rose-400 cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{deletingId === rec.id ? 'Removing...' : 'Delete'}</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      ) : (
        <div className="space-y-6">
          {/* Upload & Form */}
          <form
            onSubmit={handleAnalyze}
            className="rounded-2xl border border-white/10 bg-[#131720] p-5 sm:p-6 space-y-5"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left: Photo Drop/Preview */}
              <div className="lg:col-span-6 space-y-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/jpg,image/png,image/webp"
                  onChange={(e) => handleFileChosen(e.target.files?.[0])}
                  className="hidden"
                />
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/jpeg,image/jpg,image/png,image/webp"
                  capture="environment"
                  onChange={(e) => handleFileChosen(e.target.files?.[0])}
                  className="hidden"
                />

                {previewDataUrl ? (
                  <div className="relative rounded-2xl overflow-hidden border border-white/15 bg-[#0B0D10]">
                    <img
                      src={previewDataUrl}
                      alt="Selected vehicle component preview"
                      referrerPolicy="no-referrer"
                      className="w-full max-h-80 object-contain mx-auto"
                    />
                    <div className="p-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 bg-[#0B0D10]">
                      <span className="text-xs text-slate-400 truncate max-w-[200px]">
                        {selectedFile?.name || 'Saved analysis image'}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="px-2.5 py-1.5 rounded-lg bg-[#1D2432] hover:bg-[#273145] text-xs font-medium text-white cursor-pointer"
                        >
                          Replace
                        </button>
                        <button
                          type="button"
                          onClick={resetForm}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-xs font-medium text-rose-300 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-2xl border-2 border-dashed border-white/15 hover:border-[#F97316]/50 bg-[#0B0D10] p-6 sm:p-8 text-center space-y-4 transition-colors">
                    <div className="w-12 h-12 rounded-2xl bg-orange-500/15 border border-orange-500/30 flex items-center justify-center text-[#F97316] mx-auto">
                      <ImagePlus className="w-6 h-6" />
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-white">
                        Upload a clear photo of the part
                      </p>
                      <p className="text-xs text-slate-400">
                        JPG, JPEG, PNG, or WEBP · Max {config.maxImageSizeMb} MB
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-slate-950 text-xs font-semibold cursor-pointer"
                      >
                        <Upload className="w-4 h-4" />
                        <span>Choose Image</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => cameraInputRef.current?.click()}
                        className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl bg-[#1D2432] hover:bg-[#273145] border border-white/10 text-white text-xs font-semibold cursor-pointer"
                      >
                        <Camera className="w-4 h-4" />
                        <span>Take Photo</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Right: Context inputs */}
              <div className="lg:col-span-6 space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="pa-vehicle" className="text-xs font-semibold text-slate-200">
                    Vehicle {config.requireVehicle ? '(required)' : '(optional — improves accuracy)'}
                  </label>
                  <select
                    id="pa-vehicle"
                    value={selectedVehicleKey}
                    onChange={(e) => setSelectedVehicleKey(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0D10] border border-white/15 text-sm text-white focus:outline-none focus:border-[#F97316]"
                  >
                    <option value="">No specific vehicle selected</option>
                    {garageCars.length > 0 && (
                      <optgroup label="My Garage">
                        {vehicleOptions
                          .filter((v) => v.group === 'My Garage')
                          .map((v) => (
                            <option key={v.key} value={v.key}>
                              {v.label}
                            </option>
                          ))}
                      </optgroup>
                    )}
                    <optgroup label="WrenchItGuide Catalog">
                      {vehicleOptions
                        .filter((v) => v.group === 'Catalog Vehicles')
                        .map((v) => (
                          <option key={v.key} value={v.key}>
                            {v.label}
                          </option>
                        ))}
                    </optgroup>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="pa-notes" className="text-xs font-semibold text-slate-200">
                    Additional context or symptoms (optional)
                  </label>
                  <textarea
                    id="pa-notes"
                    rows={4}
                    maxLength={800}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Example: Located near the driver side valve cover. Car has a rough idle and P0301 code."
                    className="w-full p-3 rounded-xl bg-[#0B0D10] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#F97316]"
                  />
                </div>

                <div className="text-[11px] text-slate-400 leading-relaxed bg-[#0B0D10] border border-white/10 rounded-xl p-3">
                  Visual identification is a diagnostic starting point—never proof of mechanical failure. Always verify part numbers, compatibility, and torque specs in your factory service manual.
                </div>

                <button
                  type="submit"
                  disabled={analyzing || !previewDataUrl}
                  className="w-full inline-flex items-center justify-center gap-2 min-h-[46px] px-5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-50 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
                >
                  {analyzing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{progressStage || 'Analyzing photo...'}</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Analyze Part Photo</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/35 text-xs text-rose-200 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </form>

          {/* Identification Report */}
          {result && (
            <section className="rounded-2xl border border-white/10 bg-[#131720] p-5 sm:p-7 space-y-6">
              {/* Top Action Bar */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-white/10">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`px-2.5 py-1 rounded-lg border text-xs font-semibold ${confidenceBadgeClass}`}>
                      {result.confidenceLevel}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-slate-300">
                      {result.automotiveSystem}
                    </span>
                    {result.isSafetyCritical && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/35 text-xs font-semibold text-rose-300">
                        <ShieldAlert className="w-3.5 h-3.5" />
                        Safety-Critical System
                      </span>
                    )}
                  </div>
                  <h2 className="text-xl sm:text-2xl font-bold text-white">
                    {result.identifiedComponent}
                  </h2>
                  {result.commonName && result.commonName !== result.identifiedComponent && (
                    <p className="text-sm text-slate-400">Commonly called: {result.commonName}</p>
                  )}
                  <p className="text-xs text-slate-400">{result.confidenceExplanation}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopyReport}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl bg-[#1D2432] hover:bg-[#273145] text-xs font-medium text-white cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy Results'}</span>
                  </button>
                  {selectedFile && (
                    <button
                      type="button"
                      disabled={saving || Boolean(savedRecordId)}
                      onClick={handleSaveResult}
                      className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-xs font-semibold text-white cursor-pointer"
                    >
                      {savedRecordId ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Saved</span>
                        </>
                      ) : saving ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Saving...</span>
                        </>
                      ) : (
                        <>
                          <Save className="w-3.5 h-3.5" />
                          <span>Save Result</span>
                        </>
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={resetForm}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl bg-[#0B0D10] hover:bg-[#1D2432] border border-white/10 text-xs font-medium text-slate-200 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Analyze Another Image</span>
                  </button>
                </div>
              </div>

              {/* Safety Warning Banner */}
              {result.isSafetyCritical && result.safetyWarnings.length > 0 && (
                <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/35 space-y-2">
                  <div className="inline-flex items-center gap-2 text-xs font-bold text-rose-300">
                    <ShieldAlert className="w-4 h-4" />
                    <span>Safety-Critical Component Warning</span>
                  </div>
                  <ul className="list-disc pl-5 space-y-1 text-xs text-rose-100/90 leading-relaxed">
                    {result.safetyWarnings.map((w, idx) => (
                      <li key={idx}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* 8 Structured Sections */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-[#0B0D10] border border-white/10 space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#F97316]">
                    1. Identified Component
                  </h3>
                  <p className="text-sm text-white font-semibold">{result.identifiedComponent}</p>
                  {result.alternativeIdentifications.length > 0 && (
                    <div className="pt-1">
                      <span className="text-[11px] text-slate-400">Alternative possibilities:</span>
                      <p className="text-xs text-slate-300 mt-0.5">
                        {result.alternativeIdentifications.join(' · ')}
                      </p>
                    </div>
                  )}
                </div>

                <div className="p-4 rounded-xl bg-[#0B0D10] border border-white/10 space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#F97316]">
                    2. Identification Explanation
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                    {result.identificationExplanation}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#0B0D10] border border-white/10 space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#F97316]">
                    3. Vehicle Compatibility Notes
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                    {result.vehicleCompatibilityNotes}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#0B0D10] border border-white/10 space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#F97316]">
                    4. What This Part Does
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                    {result.whatPartDoes}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#0B0D10] border border-white/10 space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#F97316]">
                    5. Possible Problems
                  </h3>
                  <p className="text-[11px] font-medium text-amber-300">
                    {result.damageAssessmentType}
                  </p>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {result.visibleWearOrDamage}
                  </p>
                  {result.commonFailureSymptoms.length > 0 && (
                    <ul className="list-disc pl-4 space-y-1 text-xs text-slate-300">
                      {result.commonFailureSymptoms.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="p-4 rounded-xl bg-[#0B0D10] border border-white/10 space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#F97316]">
                    6. What to Inspect
                  </h3>
                  <ul className="list-disc pl-4 space-y-1 text-xs sm:text-sm text-slate-300 leading-relaxed">
                    {result.whatToInspect.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 rounded-xl bg-[#0B0D10] border border-white/10 space-y-2 md:col-span-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#F97316]">
                    7. Recommended Next Steps
                  </h3>
                  <ol className="list-decimal pl-5 space-y-1 text-xs sm:text-sm text-slate-300 leading-relaxed">
                    {result.recommendedNextSteps.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ol>
                  {result.relatedDtcCodes.length > 0 && (
                    <div className="pt-2 flex flex-wrap items-center gap-2">
                      <span className="text-xs text-slate-400">Related OBD-II codes:</span>
                      {result.relatedDtcCodes.map((code) => (
                        <a
                          key={code}
                          href={buildObdCodePath(code)}
                          onClick={(e) => {
                            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                            e.preventDefault();
                            onOpenObdCode(code.toUpperCase());
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#131720] hover:bg-[#1D2432] border border-white/10 font-mono text-xs text-blue-400"
                        >
                          <Cpu className="w-3 h-3" />
                          {code.toUpperCase()}
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* 8. Related Repair Guides */}
              <div className="space-y-3 pt-2 border-t border-white/10">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-white inline-flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-[#F97316]" />
                    <span>8. Related Repair Guides</span>
                  </h3>
                  {onOpenSearch && (
                    <button
                      type="button"
                      onClick={onOpenSearch}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-400 hover:text-blue-300 cursor-pointer"
                    >
                      <Search className="w-3.5 h-3.5" />
                      <span>Find Related Repair Guides</span>
                    </button>
                  )}
                </div>

                {matchedGuides.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No exact catalog guide matched this part yet. Use Smart Search to explore similar repairs or symptoms.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {matchedGuides.map((g) => (
                      <a
                        key={g.id}
                        href={buildGuidePath(g.id)}
                        onClick={(e) => {
                          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                          e.preventDefault();
                          onOpenGuide(g);
                        }}
                        className="p-3.5 rounded-xl bg-[#0B0D10] hover:bg-[#1A202C] border border-white/10 transition-colors flex flex-col justify-between gap-2"
                      >
                        <div className="space-y-1">
                          <div className="text-sm font-semibold text-white line-clamp-2">{g.title}</div>
                          <div className="text-xs text-slate-400">
                            {g.vehicleLabel} · {g.difficulty} · {g.estimatedTime}
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#F97316]">
                          Read Guide <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </a>
                    ))}
                  </div>
                )}
              </div>

              {result.limitationsNote && (
                <p className="text-[11px] text-slate-400 border-t border-white/10 pt-3">
                  {result.limitationsNote} {result.missingDetailsNote}
                </p>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
