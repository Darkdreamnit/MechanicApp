import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Camera, Film, Plus, RefreshCw, Trash2, Upload, X } from 'lucide-react';
import { uploadRepairPhoto, uploadRepairVideo } from '../services/uploadService';
import { MediaImage } from './MediaImage';
import {
  ESTIMATED_TIMES,
  type EstimatedTime,
  GUIDE_DIFFICULTIES,
  type GuideDifficulty,
  type GuidePhoto,
  type GuideStep,
  type GuideVideo,
  type Problem,
  PROBLEM_CATEGORIES,
  PROBLEM_SEVERITIES,
  type ProblemCategory,
  type ProblemSeverity,
  type RepairGuide,
  type Vehicle,
} from '../types/repair';
import { formatVehicleTitle, normalizeVehicleToken } from '../utils/vehicleMatching';

interface PostGuideModalProps {
  open: boolean;
  onClose: () => void;
  vehicles: Vehicle[];
  problems: Problem[];
  initialVehicle?: Vehicle | null;
  initialProblem?: Problem | null;
  editingGuide?: RepairGuide | null;
  isAdmin?: boolean;
  onCreateProblem?: (
    vehicle: Vehicle,
    input: {
      category: ProblemCategory;
      title: string;
      symptoms: string;
      dtcCodes: string[];
      severity: ProblemSeverity;
    },
  ) => Promise<Problem>;
  onSubmitNew: (
    vehicle: Vehicle,
    problem: Problem,
    payload: {
      title: string;
      summary: string;
      difficulty: GuideDifficulty;
      estimatedTime: EstimatedTime;
      tools: string[];
      parts: string[];
      steps: GuideStep[];
      photos: GuidePhoto[];
      videos: GuideVideo[];
    },
  ) => Promise<void>;
  onSubmitEdit: (
    guideId: string,
    payload: {
      title: string;
      summary: string;
      difficulty: GuideDifficulty;
      estimatedTime: EstimatedTime;
      tools: string[];
      parts: string[];
      steps: GuideStep[];
      photos: GuidePhoto[];
      videos: GuideVideo[];
      category?: ProblemCategory;
      isVerifiedGuide?: boolean;
    },
  ) => Promise<void>;
}

export function PostGuideModal({
  open,
  onClose,
  vehicles,
  problems,
  initialVehicle,
  initialProblem,
  editingGuide,
  isAdmin = false,
  onCreateProblem,
  onSubmitNew,
  onSubmitEdit,
}: PostGuideModalProps) {
  const defaultVehicleId =
    editingGuide?.vehicleId || initialVehicle?.id || vehicles[0]?.id || '';
  const [vehicleId, setVehicleId] = useState<string>(defaultVehicleId);

  const matchingProblems = useMemo(
    () => problems.filter((p) => p.vehicleId === vehicleId),
    [problems, vehicleId],
  );

  const defaultProblemId =
    editingGuide?.problemId ||
    initialProblem?.id ||
    matchingProblems[0]?.id ||
    '';

  const [problemId, setProblemId] = useState<string>(defaultProblemId);
  const [inlineProblemMode, setInlineProblemMode] = useState<boolean>(
    !editingGuide && matchingProblems.length === 0,
  );
  const [newProbCategory, setNewProbCategory] = useState<ProblemCategory>('Engine');
  const [newProbSeverity, setNewProbSeverity] = useState<ProblemSeverity>('Medium');
  const [newProbTitle, setNewProbTitle] = useState('');
  const [newProbCodes, setNewProbCodes] = useState('');
  const [newProbSymptoms, setNewProbSymptoms] = useState('');
  const [title, setTitle] = useState(editingGuide?.title || '');
  const [summary, setSummary] = useState(editingGuide?.summary || '');
  const [difficulty, setDifficulty] = useState<GuideDifficulty>(
    editingGuide?.difficulty || 'Beginner',
  );
  const [estimatedTime, setEstimatedTime] = useState<EstimatedTime>(
    editingGuide?.estimatedTime || '30-60 mins',
  );
  const [category, setCategory] = useState<ProblemCategory>(
    editingGuide?.category || initialProblem?.category || 'Engine',
  );
  const [isVerifiedGuide, setIsVerifiedGuide] = useState<boolean>(
    editingGuide?.isVerifiedGuide ?? false,
  );

  const [tools, setTools] = useState<string[]>(editingGuide?.tools || []);
  const [toolInput, setToolInput] = useState('');

  const [parts, setParts] = useState<string[]>(editingGuide?.parts || []);
  const [partInput, setPartInput] = useState('');

  const [steps, setSteps] = useState<GuideStep[]>(
    editingGuide?.steps.length
      ? editingGuide.steps
      : [
          { stepNumber: 1, title: '', instruction: '' },
          { stepNumber: 2, title: '', instruction: '' },
        ],
  );

  const [photos, setPhotos] = useState<GuidePhoto[]>(editingGuide?.photos || []);
  const [videos, setVideos] = useState<GuideVideo[]>(editingGuide?.videos || []);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  function addTool() {
    const val = toolInput.trim();
    if (!val) return;
    if (tools.length >= 25) return;
    setTools((prev) => [...prev, val]);
    setToolInput('');
  }

  function addPart() {
    const val = partInput.trim();
    if (!val) return;
    if (parts.length >= 25) return;
    setParts((prev) => [...prev, val]);
    setPartInput('');
  }

  function addStep() {
    if (steps.length >= 30) return;
    setSteps((prev) => [
      ...prev,
      { stepNumber: prev.length + 1, title: '', instruction: '', torqueSpec: '' },
    ]);
  }

  function moveStep(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= steps.length) return;
    const copy = [...steps];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    setSteps(copy.map((s, i) => ({ ...s, stepNumber: i + 1 })));
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    if (files.length === 0 || uploadingPhoto || submitting) return;
    setError(null);
    setUploadingPhoto(true);
    try {
      const remaining = 10 - photos.length;
      const toUpload = files.slice(0, remaining);
      for (const file of toUpload) {
        const url = await uploadRepairPhoto(file);
        setPhotos((prev) => [...prev, { url, caption: '' }]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Photo upload failed.');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  }

  async function handleReplacePhoto(idx: number, e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || uploadingPhoto || submitting) return;
    setError(null);
    setUploadingPhoto(true);
    try {
      const url = await uploadRepairPhoto(file);
      setPhotos((prev) => prev.map((p, i) => (i === idx ? { ...p, url } : p)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Photo replace failed.');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  }

  async function handleVideoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || uploadingVideo || submitting) return;
    if (videos.length >= 4) return;
    setError(null);
    setUploadingVideo(true);
    try {
      const { url, durationSec } = await uploadRepairVideo(file);
      setVideos((prev) => [...prev, { url, caption: '', durationSec }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Video clip upload failed.');
    } finally {
      setUploadingVideo(false);
      e.target.value = '';
    }
  }

  async function handleReplaceVideo(idx: number, e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || uploadingVideo || submitting) return;
    setError(null);
    setUploadingVideo(true);
    try {
      const { url, durationSec } = await uploadRepairVideo(file);
      setVideos((prev) => prev.map((v, i) => (i === idx ? { ...v, url, durationSec } : v)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Video clip replace failed.');
    } finally {
      setUploadingVideo(false);
      e.target.value = '';
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const payload = {
      title,
      summary,
      difficulty,
      estimatedTime,
      tools,
      parts,
      steps: steps.map((s, idx) => ({
        stepNumber: idx + 1,
        title: s.title.trim() || `Step ${idx + 1}`,
        instruction: s.instruction.trim(),
        torqueSpec: (s.torqueSpec || '').trim(),
      })),
      photos,
      videos,
    };

    if (payload.title.trim().length < 5) {
      setError('Please enter a descriptive guide title (at least 5 characters).');
      return;
    }
    if (payload.steps.filter((s) => s.instruction.length > 0).length === 0) {
      setError('Please write at least one step-by-step instruction.');
      return;
    }

    const useInlineProblem =
      !editingGuide && (inlineProblemMode || matchingProblems.length === 0);

    if (useInlineProblem && newProbTitle.trim().length < 4) {
      setError('Please enter a problem title (at least 4 characters) for this vehicle.');
      return;
    }

    setSubmitting(true);
    try {
      if (editingGuide) {
        await onSubmitEdit(editingGuide.id, {
          ...payload,
          ...(isAdmin ? { category, isVerifiedGuide } : {}),
        });
      } else {
        const veh = vehicles.find((v) => v.id === vehicleId);
        if (!veh) {
          throw new Error('Select a valid vehicle first.');
        }

        let prob = matchingProblems.find((p) => p.id === problemId);
        if (useInlineProblem) {
          const duplicateExisting = matchingProblems.find(
            (p) => normalizeVehicleToken(p.title) === normalizeVehicleToken(newProbTitle),
          );
          if (duplicateExisting) {
            prob = duplicateExisting;
          } else if (onCreateProblem) {
            const codes = newProbCodes
              .split(/[\s,]+/)
              .map((c) => c.trim().toUpperCase())
              .filter(Boolean);
            prob = await onCreateProblem(veh, {
              category: newProbCategory,
              title: newProbTitle.trim(),
              symptoms: newProbSymptoms.trim(),
              dtcCodes: codes,
              severity: newProbSeverity,
            });
          } else {
            throw new Error('Select an existing problem for this vehicle.');
          }
        }

        if (!prob) {
          throw new Error('Select or log a problem for this vehicle first.');
        }
        await onSubmitNew(veh, prob, payload);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not publish repair guide.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={editingGuide ? 'Edit repair guide' : 'Post your fix'}
    >
      <div className="w-full max-w-2xl max-h-[92vh] bg-[#131720] border border-white/10 rounded-t-3xl sm:rounded-2xl flex flex-col overflow-hidden">
        {/* Sticky Modal Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 className="text-lg font-semibold text-white">
              {editingGuide ? 'Edit Repair Guide' : 'Post Your Fix'}
            </h2>
            <p className="text-xs text-slate-400">
              Share exact tools, part numbers, numbered steps, and captioned photos.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close repair guide builder"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-5 flex-1">
          {error && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-200">
              {error}
            </div>
          )}

          {/* Vehicle & Problem Selection (locked when editing) */}
          {editingGuide ? (
            <div className="p-3.5 rounded-xl bg-[#0B0D10] border border-white/10 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-blue-400">
                  {editingGuide.vehicleLabel}
                </span>
                <span className="text-xs text-slate-400">
                  Original Author:{' '}
                  <strong className="text-slate-200">{editingGuide.authorName}</strong>
                </span>
              </div>
              <div className="text-xs text-slate-300">
                Problem: <span className="text-white font-medium">{editingGuide.problemTitle}</span>
              </div>
              {isAdmin && (
                <div className="pt-2 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-slate-300">Category (Admin)</span>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as ProblemCategory)}
                      className="w-full min-h-[40px] px-3 rounded-xl bg-[#131720] border border-white/10 text-xs text-white"
                    >
                      {PROBLEM_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex items-center gap-2.5 min-h-[40px] px-3 rounded-xl bg-[#131720] border border-white/10 text-xs text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isVerifiedGuide}
                      onChange={(e) => setIsVerifiedGuide(e.target.checked)}
                      className="rounded border-white/20 bg-[#0B0D10]"
                    />
                    <span>Mark as Verified Fix</span>
                  </label>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-300">Vehicle</span>
                  <select
                    value={vehicleId}
                    onChange={(e) => {
                      const nextV = e.target.value;
                      setVehicleId(nextV);
                      const nextProbs = problems.filter((p) => p.vehicleId === nextV);
                      setProblemId(nextProbs[0]?.id || '');
                      setInlineProblemMode(nextProbs.length === 0);
                    }}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white"
                  >
                    {vehicles.length === 0 ? (
                      <option value="">No catalog vehicles available</option>
                    ) : (
                      vehicles.map((v) => (
                        <option key={v.id} value={v.id}>
                          {formatVehicleTitle(v)}
                        </option>
                      ))
                    )}
                  </select>
                </label>

                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-300">Problem</span>
                    {onCreateProblem && matchingProblems.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setInlineProblemMode((prev) => !prev)}
                        className="text-[11px] font-medium text-blue-300 hover:text-blue-200 whitespace-nowrap cursor-pointer"
                      >
                        {inlineProblemMode ? 'Pick Existing Problem' : '+ New Problem'}
                      </button>
                    )}
                  </div>
                  {inlineProblemMode || matchingProblems.length === 0 ? (
                    <div className="min-h-[44px] px-3 rounded-xl bg-blue-500/10 border border-blue-500/30 flex items-center text-xs text-blue-200">
                      Logging a new catalog problem below
                    </div>
                  ) : (
                    <select
                      value={problemId}
                      onChange={(e) => setProblemId(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white"
                    >
                      {matchingProblems.map((p) => (
                        <option key={p.id} value={p.id}>
                          [{p.category}] {p.title}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              {(inlineProblemMode || matchingProblems.length === 0) && onCreateProblem && (
                <div className="p-3.5 rounded-xl bg-[#0B0D10] border border-blue-500/30 space-y-2.5">
                  <div className="text-xs font-semibold text-blue-200">
                    New Problem Details (linked to this vehicle)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <select
                      value={newProbCategory}
                      onChange={(e) => setNewProbCategory(e.target.value as ProblemCategory)}
                      className="min-h-[40px] px-3 rounded-lg bg-[#131720] border border-white/10 text-xs text-white"
                    >
                      {PROBLEM_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <select
                      value={newProbSeverity}
                      onChange={(e) => setNewProbSeverity(e.target.value as ProblemSeverity)}
                      className="min-h-[40px] px-3 rounded-lg bg-[#131720] border border-white/10 text-xs text-white"
                    >
                      {PROBLEM_SEVERITIES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <input
                    type="text"
                    maxLength={140}
                    value={newProbTitle}
                    onChange={(e) => setNewProbTitle(e.target.value)}
                    placeholder="Problem title (e.g. Water Pump Coolant Leak)"
                    className="w-full min-h-[40px] px-3 rounded-lg bg-[#131720] border border-white/10 text-xs text-white placeholder:text-slate-500"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={newProbCodes}
                      onChange={(e) => setNewProbCodes(e.target.value.toUpperCase())}
                      placeholder="OBD-II code(s) optional (e.g. P0128)"
                      className="min-h-[38px] px-3 rounded-lg bg-[#131720] border border-white/10 font-mono text-xs text-white placeholder:text-slate-500"
                    />
                    <input
                      type="text"
                      maxLength={400}
                      value={newProbSymptoms}
                      onChange={(e) => setNewProbSymptoms(e.target.value)}
                      placeholder="Short symptoms note (optional)"
                      className="min-h-[38px] px-3 rounded-lg bg-[#131720] border border-white/10 text-xs text-white placeholder:text-slate-500"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Title & Summary */}
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-300">Guide Title</span>
            <input
              type="text"
              required
              minLength={5}
              maxLength={140}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder='e.g. "Replaced broken clock spring and cleared airbag light"'
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white placeholder:text-slate-500"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-300">Quick Summary</span>
            <textarea
              rows={2}
              maxLength={500}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="What fixed the issue and any gotchas to watch out for..."
              className="w-full p-3.5 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white placeholder:text-slate-500"
            />
          </label>

          {/* Difficulty & Estimated Time */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-300">Difficulty</span>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as GuideDifficulty)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white"
              >
                {GUIDE_DIFFICULTIES.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-300">Time Required</span>
              <select
                value={estimatedTime}
                onChange={(e) => setEstimatedTime(e.target.value as EstimatedTime)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white"
              >
                {ESTIMATED_TIMES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Tools & Parts Lists */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-300 block">Tools Needed</span>
                {tools.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setTools([])}
                    className="text-[11px] text-red-300 hover:text-red-200 whitespace-nowrap cursor-pointer"
                  >
                    Clear All
                  </button>
                )}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={toolInput}
                  onChange={(e) => setToolInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addTool();
                    }
                  }}
                  placeholder="e.g. 10mm Deep Socket"
                  className="flex-1 min-h-[42px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={addTool}
                  className="min-h-[42px] px-3 rounded-xl bg-[#1D2432] hover:bg-[#273145] text-xs font-medium text-white shrink-0"
                >
                  Add
                </button>
              </div>
              {tools.length > 0 && (
                <ul className="space-y-1.5">
                  {tools.map((t, idx) => (
                    <li
                      key={`${t}-${idx}`}
                      className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-slate-200"
                    >
                      <span className="truncate">{t}</span>
                      <button
                        type="button"
                        onClick={() => setTools((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label={`Remove ${t}`}
                        className="text-slate-400 hover:text-red-400"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-300 block">
                  Parts &amp; Part Numbers
                </span>
                {parts.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setParts([])}
                    className="text-[11px] text-red-300 hover:text-red-200 whitespace-nowrap cursor-pointer"
                  >
                    Clear All
                  </button>
                )}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={partInput}
                  onChange={(e) => setPartInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addPart();
                    }
                  }}
                  placeholder="e.g. OEM #77900-TBA-A11"
                  className="flex-1 min-h-[42px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 font-mono text-xs text-white"
                />
                <button
                  type="button"
                  onClick={addPart}
                  className="min-h-[42px] px-3 rounded-xl bg-[#1D2432] hover:bg-[#273145] text-xs font-medium text-white shrink-0"
                >
                  Add
                </button>
              </div>
              {parts.length > 0 && (
                <ul className="space-y-1.5">
                  {parts.map((p, idx) => (
                    <li
                      key={`${p}-${idx}`}
                      className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#0B0D10] border border-white/10 font-mono text-xs text-slate-200"
                    >
                      <span className="truncate">{p}</span>
                      <button
                        type="button"
                        onClick={() => setParts((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label={`Remove ${p}`}
                        className="text-slate-400 hover:text-red-400"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Numbered Steps */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-300">
                Step-by-Step Instructions
              </span>
              <div className="flex items-center gap-2">
                {steps.some((s) => s.title.trim() || s.instruction.trim()) && (
                  <button
                    type="button"
                    onClick={() =>
                      setSteps([{ stepNumber: 1, title: '', instruction: '', torqueSpec: '' }])
                    }
                    className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 text-xs font-medium text-red-300 whitespace-nowrap cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Clear &amp; Rewrite
                  </button>
                )}
                <button
                  type="button"
                  onClick={addStep}
                  className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-lg bg-[#1D2432] hover:bg-[#273145] text-xs font-medium text-white whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-[#F97316]" />
                  Add Step
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {steps.map((step, idx) => (
                <div
                  key={`edit-step-${idx}`}
                  className="p-3.5 rounded-xl bg-[#0B0D10] border border-white/10 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono font-semibold text-[#F97316]">
                      Step {idx + 1}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveStep(idx, -1)}
                        aria-label="Move step up"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-white disabled:opacity-30"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === steps.length - 1}
                        onClick={() => moveStep(idx, 1)}
                        aria-label="Move step down"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-white disabled:opacity-30"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      {steps.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setSteps((prev) =>
                              prev
                                .filter((_, i) => i !== idx)
                                .map((s, newIdx) => ({ ...s, stepNumber: newIdx + 1 })),
                            )
                          }
                          aria-label="Remove step"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <input
                    type="text"
                    maxLength={120}
                    value={step.title}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSteps((prev) =>
                        prev.map((s, i) => (i === idx ? { ...s, title: val } : s)),
                      );
                    }}
                    placeholder="Short step title (e.g. Disconnect negative terminal)"
                    className="w-full min-h-[40px] px-3 rounded-lg bg-[#131720] border border-white/10 text-xs text-white placeholder:text-slate-500"
                  />
                  <textarea
                    rows={2}
                    maxLength={1500}
                    value={step.instruction}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSteps((prev) =>
                        prev.map((s, i) => (i === idx ? { ...s, instruction: val } : s)),
                      );
                    }}
                    placeholder="Detailed instructions, fastener sizes, or clearance tips..."
                    className="w-full p-3 rounded-lg bg-[#131720] border border-white/10 text-xs sm:text-sm text-white placeholder:text-slate-500"
                  />
                  <input
                    type="text"
                    maxLength={80}
                    value={step.torqueSpec || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSteps((prev) =>
                        prev.map((s, i) => (i === idx ? { ...s, torqueSpec: val } : s)),
                      );
                    }}
                    placeholder="Torque spec callout (optional, e.g. Caliper bolts: 25 ft-lbs)"
                    className="w-full min-h-[38px] px-3 rounded-lg bg-[#131720] border border-white/10 font-mono text-xs text-amber-200 placeholder:text-slate-500"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Multi-Photo Uploader with Captions */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-xs font-medium text-slate-300 block">
                  Repair Photos ({photos.length}/10)
                </span>
                <span className="text-[11px] text-slate-400">
                  Max 10 MB per photo (JPEG/PNG/WebP). Automatically optimized &amp; EXIF/GPS stripped.
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {photos.length > 0 && (
                  <button
                    type="button"
                    disabled={uploadingPhoto || submitting}
                    onClick={() => setPhotos([])}
                    className="inline-flex items-center gap-1 min-h-[42px] px-3 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 text-xs font-medium text-red-300 whitespace-nowrap disabled:opacity-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Clear All
                  </button>
                )}
                <label className="inline-flex items-center gap-2 min-h-[42px] px-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer shrink-0 transition-colors">
                  {uploadingPhoto ? (
                    <>
                      <Upload className="w-4 h-4" />
                      Uploading...
                    </>
                  ) : (
                    <>
                      <Camera className="w-4 h-4" />
                      Add Photos
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    disabled={uploadingPhoto || submitting || photos.length >= 10}
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {photos.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {photos.map((photo, idx) => (
                  <div
                    key={`${photo.url}-${idx}`}
                    className="bg-[#0B0D10] border border-white/10 rounded-xl overflow-hidden"
                  >
                    <div className="relative aspect-[4/3]">
                      <MediaImage
                        src={photo.url}
                        alt={photo.caption || `Uploaded photo ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-2 right-2 flex items-center gap-1.5">
                        <label
                          className="h-8 px-2.5 rounded-lg bg-black/80 hover:bg-blue-600 text-white text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors"
                          aria-label={`Replace photo ${idx + 1}`}
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Replace
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            disabled={uploadingPhoto || submitting}
                            onChange={(e) => handleReplacePhoto(idx, e)}
                            className="hidden"
                          />
                        </label>
                        <button
                          type="button"
                          disabled={uploadingPhoto || submitting}
                          onClick={() =>
                            setPhotos((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label="Remove photo"
                          className="w-8 h-8 rounded-lg bg-black/80 text-white flex items-center justify-center hover:bg-red-600 transition-colors disabled:opacity-50"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <div className="p-2.5 border-t border-white/10">
                      <input
                        type="text"
                        maxLength={200}
                        value={photo.caption}
                        onChange={(e) => {
                          const cap = e.target.value;
                          setPhotos((prev) =>
                            prev.map((p, i) => (i === idx ? { ...p, caption: cap } : p)),
                          );
                        }}
                        placeholder="Add caption under photo..."
                        className="w-full min-h-[38px] px-2.5 rounded-lg bg-[#131720] border border-white/10 text-xs text-white placeholder:text-slate-500"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Quick Video Clips Uploader (15–30s MP4/WebM/MOV) */}
          <div className="space-y-3 pt-2 border-t border-white/10">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-xs font-medium text-slate-300 block">
                  Quick Video Clips ({videos.length}/4)
                </span>
                <span className="text-[11px] text-slate-400">
                  Short 15–30s clips for engine noises, misfires, or tricky harness latches (MP4/WebM/MOV, max 25 MB / 35s).
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {videos.length > 0 && (
                  <button
                    type="button"
                    disabled={uploadingVideo || submitting}
                    onClick={() => setVideos([])}
                    className="inline-flex items-center gap-1 min-h-[42px] px-3 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 text-xs font-medium text-red-300 whitespace-nowrap disabled:opacity-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Clear All
                  </button>
                )}
                <label className="inline-flex items-center gap-2 min-h-[42px] px-3.5 rounded-xl bg-[#1D2432] hover:bg-[#273145] border border-white/10 text-white text-xs font-semibold cursor-pointer shrink-0 transition-colors">
                  {uploadingVideo ? (
                    <>
                      <Upload className="w-4 h-4 text-[#F97316]" />
                      Uploading clip...
                    </>
                  ) : (
                    <>
                      <Film className="w-4 h-4 text-[#F97316]" />
                      Add Clip
                    </>
                  )}
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime"
                    disabled={uploadingVideo || submitting || videos.length >= 4}
                    onChange={handleVideoUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {videos.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {videos.map((clip, idx) => (
                  <div
                    key={`${clip.url}-${idx}`}
                    className="bg-[#0B0D10] border border-white/10 rounded-xl overflow-hidden"
                  >
                    <div className="relative aspect-video bg-black">
                      <video
                        src={clip.url}
                        controls
                        playsInline
                        preload="metadata"
                        className="w-full h-full object-contain"
                      />
                      <div className="absolute top-2 right-2 flex items-center gap-1.5">
                        <label
                          className="h-8 px-2.5 rounded-lg bg-black/80 hover:bg-blue-600 text-white text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors"
                          aria-label={`Replace video clip ${idx + 1}`}
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Replace
                          <input
                            type="file"
                            accept="video/mp4,video/webm,video/quicktime"
                            disabled={uploadingVideo || submitting}
                            onChange={(e) => handleReplaceVideo(idx, e)}
                            className="hidden"
                          />
                        </label>
                        <button
                          type="button"
                          disabled={uploadingVideo || submitting}
                          onClick={() =>
                            setVideos((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label="Remove video clip"
                          className="w-8 h-8 rounded-lg bg-black/80 text-white flex items-center justify-center hover:bg-red-600 transition-colors disabled:opacity-50"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <div className="p-2.5 border-t border-white/10 space-y-1.5">
                      {clip.durationSec ? (
                        <div className="text-[11px] font-mono text-[#F97316]">
                          Duration: {clip.durationSec}s
                        </div>
                      ) : null}
                      <input
                        type="text"
                        maxLength={200}
                        value={clip.caption}
                        onChange={(e) => {
                          const cap = e.target.value;
                          setVideos((prev) =>
                            prev.map((v, i) => (i === idx ? { ...v, caption: cap } : v)),
                          );
                        }}
                        placeholder="Describe what to listen or look for..."
                        className="w-full min-h-[38px] px-2.5 rounded-lg bg-[#131720] border border-white/10 text-xs text-white placeholder:text-slate-500"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-2 flex justify-end gap-3 border-t border-white/10">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[46px] px-4 rounded-xl bg-[#1D2432] text-slate-200 text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || uploadingPhoto || uploadingVideo || (!editingGuide && !vehicleId)}
              className="min-h-[46px] px-6 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-slate-950 text-sm font-semibold disabled:opacity-50"
            >
              {submitting
                ? 'Publishing...'
                : editingGuide
                  ? 'Save Changes'
                  : 'Publish Repair Guide'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
