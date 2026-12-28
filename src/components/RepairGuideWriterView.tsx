import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  FileText,
  FolderOpen,
  Globe,
  Image as ImageIcon,
  Loader2,
  Lock,
  Printer,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Wrench,
} from 'lucide-react';
import {
  AUTOMOTIVE_REPAIR_CATEGORIES,
  DESCRIPTION_PLACEHOLDER,
  GENERAL_REPAIR_CATEGORIES,
  type GeneratedRepairGuide,
  GUIDE_WRITER_STYLES,
  type GuideInstructionStep,
  type GuideWriterOutputStyle,
  type GuideWriterPhotoStage,
  type GuideWriterSectionKey,
  INITIAL_REPAIR_WRITER_INPUT,
  PHOTO_STAGE_LABELS,
  type RepairGuideCategory,
  type RepairGuideFormInput,
  type RepairGuidePhotoItem,
  type SavedGuideWriterDraft,
} from '../types/guideWriter';
import {
  deleteGuideWriterDraft,
  exportGuideAsDocx,
  exportGuideAsPdf,
  exportGuideAsTxt,
  formatGuideAsText,
  generateRepairGuide,
  loadGuideWriterDrafts,
  rewriteRepairGuide,
  saveGuideWriterDraft,
} from '../services/guideWriterService';
import {
  adminUpdateGuideFromAiEditor,
  type AiGuidePartialPatch,
} from '../services/firestoreService';
import {
  ESTIMATED_TIMES,
  type EstimatedTime,
  GUIDE_DIFFICULTIES,
  type GuideDifficulty,
  type GuideStep,
  type ProblemCategory,
  type RepairGuide,
} from '../types/repair';
import type { GuideWriterLaunchContext } from '../types/expansion';

export interface GuideWriterPublishPayload {
  title: string;
  summary: string;
  difficulty: GuideDifficulty;
  category: ProblemCategory;
  tools: string[];
  parts: string[];
  steps: Array<{ stepNumber: number; title: string; instruction: string }>;
  photos: Array<{ dataUrl: string; caption: string }>;
}

interface RepairGuideWriterViewProps {
  onNavigatePath?: (path: string) => void;
  onPublishToCommunity?: (payload: GuideWriterPublishPayload) => void;
  editingGuide?: RepairGuide | null;
  loadingExistingGuide?: boolean;
  onExitEditMode?: () => void;
  onSwitchToCreateMode?: () => void;
  onSavedExistingGuide?: (guideId: string, updatedFields: string[]) => Promise<void> | void;
  launchContext?: GuideWriterLaunchContext | null;
}

interface LoadedGuideBaseline {
  guideId: string;
  title: string;
  summary: string;
  difficulty: GuideDifficulty;
  estimatedTime: EstimatedTime;
  category: ProblemCategory;
  writerCategory: RepairGuideCategory;
  vehicleLabel: string;
  year: string;
  make: string;
  model: string;
  engine: string;
  tools: string[];
  parts: string[];
  steps: GuideStep[];
  safetyPrecautions: string[];
  commonMistakes: string[];
  faqs: Array<{ question: string; answer: string }>;
}

const EXAMPLE_INPUT: RepairGuideFormInput = {
  description:
    'I worked on a 2016 Chevrolet Malibu that had a P0455 check engine code. After diagnosing the issue, I discovered that the EVAP canister underneath the vehicle was damaged. I raised the vehicle, removed the old canister, installed a replacement, reconnected the lines, and cleared the trouble code.',
  title: '2016 Chevrolet Malibu EVAP Canister Replacement (P0455)',
  year: '2016',
  make: 'Chevrolet',
  model: 'Malibu',
  engine: '',
  category: 'EVAP system repairs',
  symptoms: 'Check engine light on with P0455 large EVAP leak code',
  troubleCodes: 'P0455',
  partsReplaced: 'Replacement EVAP vapor canister',
  toolsUsed: 'Floor jack, jack stands, OBD-II scanner',
  additionalNotes: 'Check engine light stayed off after clearing the code.',
  outputStyle: 'detailed',
  seoMode: false,
};

function mapCategoryToPlatform(cat: string): ProblemCategory {
  const lower = cat.toLowerCase();
  if (lower.includes('brake')) return 'Brakes';
  if (lower.includes('suspension')) return 'Suspension';
  if (lower.includes('electrical') || lower.includes('sensor')) return 'Electrical';
  if (lower.includes('cooling')) return 'Cooling Systems';
  if (lower.includes('transmission')) return 'Transmission';
  if (lower.includes('hvac')) return 'AC/Heating';
  if (lower.includes('exhaust') || lower.includes('engine') || lower.includes('fuel') || lower.includes('evap')) return 'Engine';
  return 'Maintenance';
}

function mapPlatformCategoryToWriter(cat: ProblemCategory): RepairGuideCategory {
  switch (cat) {
    case 'Engine':
      return 'Engine repairs';
    case 'Transmission':
      return 'Transmission repairs';
    case 'Electrical':
      return 'Electrical repairs';
    case 'Brakes':
      return 'Brake repairs';
    case 'Suspension':
      return 'Suspension repairs';
    case 'Cooling Systems':
      return 'Cooling system repairs';
    case 'AC/Heating':
      return 'HVAC repairs';
    case 'Maintenance':
    default:
      return 'Routine maintenance';
  }
}

function parseVehicleLabel(label: string): {
  year: string;
  make: string;
  model: string;
  engine: string;
} {
  const clean = (label || '').trim();
  if (!clean) return { year: '', make: '', model: '', engine: '' };
  const tokens = clean.split(/\s+/);
  let year = '';
  let idx = 0;
  if (/^\d{4}(-\d{4})?$/.test(tokens[0])) {
    year = tokens[0];
    idx = 1;
  }
  const make = tokens[idx] || '';
  const remainder = tokens.slice(idx + 1);
  const engineIdx = remainder.findIndex((t) => /^\d+\.\d+[lL]$|^[vViI]\d+$|turbo|tdi|hybrid|ev$/i.test(t));
  const model = (engineIdx >= 0 ? remainder.slice(0, engineIdx) : remainder).join(' ');
  const engine = engineIdx >= 0 ? remainder.slice(engineIdx).join(' ') : '';
  return { year, make, model, engine };
}

function extractTroubleCodes(text: string): string {
  const matches = text.match(/\b[PBCU]\d{4}\b/gi) || [];
  return Array.from(new Set(matches.map((m) => m.toUpperCase()))).join(', ');
}

function composeVehicleLabel(
  input: RepairGuideFormInput,
  fallback: string,
): string {
  const built = [input.year, input.make, input.model, input.engine]
    .map((s) => s.trim())
    .filter(Boolean)
    .join(' ');
  return built.length >= 3 ? built : fallback;
}

function normalizeStepsForDiff(steps: GuideStep[]): GuideStep[] {
  return steps.map((s, idx) => ({
    stepNumber: idx + 1,
    title: (s.title || `Step ${idx + 1}`).trim(),
    instruction: (s.instruction || '').trim(),
    torqueSpec: (s.torqueSpec || '').trim(),
  }));
}

function convertEditorStepToGuideStep(
  step: GuideInstructionStep,
  idx: number,
  originalStep?: GuideStep,
): GuideStep {
  const rawDetail = (step.installationDetails || '').trim();
  const torqueMatch = rawDetail.match(/torque(?:\s*spec)?\s*:\s*([^\n;|]+)/i);
  let torqueSpec = torqueMatch ? torqueMatch[1].trim() : '';
  let remainingDetail = torqueMatch
    ? rawDetail.replace(torqueMatch[0], '').replace(/^[\s;|,-]+|[\s;|,-]+$/g, '').trim()
    : rawDetail;

  if (!torqueSpec && originalStep?.torqueSpec?.trim()) {
    torqueSpec = originalStep.torqueSpec.trim();
  }

  const baseExplanation = (step.explanation || '').trim();
  const precautions = (step.precautions || '').trim();
  const parts: string[] = [];
  if (baseExplanation) parts.push(baseExplanation);
  if (precautions && !baseExplanation.toLowerCase().includes(precautions.toLowerCase())) {
    parts.push(/^precaution\s*:/i.test(precautions) ? precautions : `Precaution: ${precautions}`);
  }
  if (
    remainingDetail &&
    !baseExplanation.toLowerCase().includes(remainingDetail.toLowerCase())
  ) {
    parts.push(/^detail\s*:/i.test(remainingDetail) ? remainingDetail : `Detail: ${remainingDetail}`);
  }

  return {
    stepNumber: idx + 1,
    title: (step.heading || `Step ${idx + 1}`).trim().slice(0, 120),
    instruction: parts.join('\n\n').slice(0, 1500),
    torqueSpec: torqueSpec.slice(0, 120),
  };
}

function buildEditorStateFromPublishedGuide(existing: RepairGuide): {
  input: RepairGuideFormInput;
  guide: GeneratedRepairGuide;
  baseline: LoadedGuideBaseline;
} {
  const parsedVehicle = parseVehicleLabel(existing.vehicleLabel);
  const writerCategory = mapPlatformCategoryToWriter(existing.category);
  const combinedText = [
    existing.title,
    existing.problemTitle,
    existing.summary,
    ...existing.steps.map((s) => `${s.title} ${s.instruction}`),
  ].join(' ');
  const troubleCodes = extractTroubleCodes(combinedText);

  const normalizedSteps = normalizeStepsForDiff(existing.steps || []);
  const editorSteps: GuideInstructionStep[] = normalizedSteps.map((s, idx) => ({
    stepNumber: idx + 1,
    heading: s.title || `Step ${idx + 1}`,
    explanation: s.instruction,
    precautions: '',
    installationDetails: s.torqueSpec ? `Torque spec: ${s.torqueSpec}` : '',
  }));

  const parts = (existing.parts || []).map((p) => p.trim()).filter(Boolean);
  const tools = (existing.tools || []).map((t) => t.trim()).filter(Boolean);
  const safetyPrecautions = (existing.safetyPrecautions || []).map((s) => s.trim()).filter(Boolean);
  const commonMistakes = (existing.commonMistakes || []).map((s) => s.trim()).filter(Boolean);
  const faqs = (existing.faqs || [])
    .map((f) => ({ question: (f.question || '').trim(), answer: (f.answer || '').trim() }))
    .filter((f) => f.question && f.answer);

  const descriptionLines = [
    existing.summary,
    '',
    'Existing steps:',
    ...normalizedSteps.map(
      (s) =>
        `${s.stepNumber}. ${s.title}: ${s.instruction}${s.torqueSpec ? ` (Torque spec: ${s.torqueSpec})` : ''}`,
    ),
  ];

  const input: RepairGuideFormInput = {
    description: descriptionLines.join('\n').trim(),
    title: existing.title,
    year: parsedVehicle.year,
    make: parsedVehicle.make,
    model: parsedVehicle.model,
    engine: parsedVehicle.engine,
    category: writerCategory,
    symptoms: existing.problemTitle || '',
    troubleCodes,
    partsReplaced: parts.join(', '),
    toolsUsed: tools.join(', '),
    additionalNotes: '',
    outputStyle: 'detailed',
    seoMode: false,
  };

  const guide: GeneratedRepairGuide = {
    selectedTitle: existing.title,
    titleSuggestions: [existing.title],
    difficultyRating: existing.difficulty,
    difficultyReason: `Loaded from published guide (${existing.difficulty}).`,
    estimatedTime: existing.estimatedTime,
    estimatedTimeNote: `Loaded from published guide (${existing.estimatedTime}).`,
    metaDescription: existing.summary.slice(0, 160),
    seoKeywords: [existing.vehicleLabel, existing.category, ...troubleCodes.split(',').map((c) => c.trim())]
      .filter(Boolean),
    perspective: 'third-person',
    outputStyle: 'detailed',
    category: writerCategory,
    analysis: {
      whatWasWrong: existing.problemTitle || existing.summary,
      symptomsReported: existing.problemTitle ? [existing.problemTitle] : [],
      diagnosticProcess: 'Loaded from published Firestore document.',
      suspectedOrConfirmedCause: existing.problemTitle || 'See published guide details.',
      partsIdentified: parts,
      toolsMentioned: tools,
      proceduresDescribed: normalizedSteps.map((s) => `${s.stepNumber}. ${s.title}`),
      finalOutcome: 'Published on WrenchItGuide.',
      whatUserActuallyDid: normalizedSteps.map((s) => s.title),
      believedCauses: existing.problemTitle ? [existing.problemTitle] : [],
      additionalStepsSuggested: [],
      missingInformation: [],
    },
    safetyReminders:
      safetyPrecautions.length > 0
        ? safetyPrecautions
        : ['Verify torque specs and safety procedures against the factory service manual.'],
    serviceManualNotice:
      'Editing an existing published guide. Existing photos, author metadata, ratings, and unedited fields are protected.',
    repairOverview: existing.summary,
    equipmentInfo: {
      label: existing.vehicleLabel,
      year: parsedVehicle.year,
      make: parsedVehicle.make,
      model: parsedVehicle.model,
      engine: parsedVehicle.engine,
      category: existing.category,
      troubleCodes,
      additionalDetails: existing.problemTitle || '',
    },
    symptomsSummary: existing.problemTitle || '',
    diagnosisSummary: existing.problemTitle
      ? `Addressed issue: ${existing.problemTitle}.`
      : 'See published guide overview and repair steps.',
    partsAndMaterials: parts,
    toolsRequired: tools.map((name) => ({ name, status: 'confirmed' as const, notes: '' })),
    steps: editorSteps,
    finalChecks: [],
    repairResults: '',
    helpfulTips: commonMistakes,
    faqs,
  };

  const baseline: LoadedGuideBaseline = {
    guideId: existing.id,
    title: existing.title.trim(),
    summary: existing.summary.trim(),
    difficulty: existing.difficulty,
    estimatedTime: existing.estimatedTime,
    category: existing.category,
    writerCategory,
    vehicleLabel: existing.vehicleLabel.trim(),
    year: parsedVehicle.year,
    make: parsedVehicle.make,
    model: parsedVehicle.model,
    engine: parsedVehicle.engine,
    tools,
    parts,
    steps: normalizedSteps,
    safetyPrecautions,
    commonMistakes,
    faqs,
  };

  return { input, guide, baseline };
}

function buildAiGuidePartialPatch(
  baseline: LoadedGuideBaseline,
  input: RepairGuideFormInput,
  guide: GeneratedRepairGuide,
): { patch: AiGuidePartialPatch; changedFields: string[] } {
  const patch: AiGuidePartialPatch = {};
  const changedFields: string[] = [];

  const nextTitle = guide.selectedTitle.trim();
  if (nextTitle !== baseline.title) {
    patch.title = nextTitle;
    changedFields.push('Title');
  }

  const nextSummary = guide.repairOverview.trim();
  if (nextSummary !== baseline.summary) {
    patch.summary = nextSummary;
    changedFields.push('Description');
  }

  if (
    GUIDE_DIFFICULTIES.includes(guide.difficultyRating as GuideDifficulty) &&
    guide.difficultyRating !== baseline.difficulty
  ) {
    patch.difficulty = guide.difficultyRating as GuideDifficulty;
    changedFields.push('Difficulty');
  }

  if (
    ESTIMATED_TIMES.includes(guide.estimatedTime as EstimatedTime) &&
    guide.estimatedTime !== baseline.estimatedTime
  ) {
    patch.estimatedTime = guide.estimatedTime as EstimatedTime;
    changedFields.push('Estimated Time');
  }

  if (input.category !== baseline.writerCategory) {
    const nextCat = mapCategoryToPlatform(input.category);
    if (nextCat !== baseline.category) {
      patch.category = nextCat;
      changedFields.push('Category');
    }
  }

  const vehicleInputsChanged =
    input.year.trim() !== baseline.year ||
    input.make.trim() !== baseline.make ||
    input.model.trim() !== baseline.model ||
    input.engine.trim() !== baseline.engine;
  if (vehicleInputsChanged) {
    const nextVehicleLabel = composeVehicleLabel(input, baseline.vehicleLabel);
    if (nextVehicleLabel !== baseline.vehicleLabel) {
      patch.vehicleLabel = nextVehicleLabel;
      changedFields.push('Vehicle Info');
    }
  }

  const nextTools = guide.toolsRequired.map((t) => t.name.trim()).filter(Boolean);
  if (JSON.stringify(nextTools) !== JSON.stringify(baseline.tools)) {
    patch.tools = nextTools;
    changedFields.push('Tools');
  }

  const nextParts = guide.partsAndMaterials.map((p) => p.trim()).filter(Boolean);
  if (JSON.stringify(nextParts) !== JSON.stringify(baseline.parts)) {
    patch.parts = nextParts;
    changedFields.push('Parts');
  }

  const nextSteps = guide.steps.map((s, idx) =>
    convertEditorStepToGuideStep(s, idx, baseline.steps[idx]),
  );
  if (JSON.stringify(normalizeStepsForDiff(nextSteps)) !== JSON.stringify(baseline.steps)) {
    patch.steps = nextSteps;
    changedFields.push('Repair Steps');
  }

  const nextSafety = guide.safetyReminders.map((s) => s.trim()).filter(Boolean);
  const loadedDefaultSafety =
    baseline.safetyPrecautions.length === 0 &&
    nextSafety.length === 1 &&
    nextSafety[0] === 'Verify torque specs and safety procedures against the factory service manual.';
  if (!loadedDefaultSafety && JSON.stringify(nextSafety) !== JSON.stringify(baseline.safetyPrecautions)) {
    patch.safetyPrecautions = nextSafety;
    changedFields.push('Safety Precautions');
  }

  const nextTips = guide.helpfulTips.map((s) => s.trim()).filter(Boolean);
  if (JSON.stringify(nextTips) !== JSON.stringify(baseline.commonMistakes)) {
    patch.commonMistakes = nextTips;
    changedFields.push('Helpful Tips');
  }

  const nextFaqs = guide.faqs
    .map((f) => ({ question: f.question.trim(), answer: f.answer.trim() }))
    .filter((f) => f.question && f.answer);
  if (JSON.stringify(nextFaqs) !== JSON.stringify(baseline.faqs)) {
    patch.faqs = nextFaqs;
    changedFields.push('FAQs');
  }

  return { patch, changedFields };
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.readAsDataURL(file);
  });
}

export function RepairGuideWriterView({
  onNavigatePath,
  onPublishToCommunity,
  editingGuide = null,
  loadingExistingGuide = false,
  onExitEditMode,
  onSwitchToCreateMode,
  onSavedExistingGuide,
  launchContext = null,
}: RepairGuideWriterViewProps) {
  const [input, setInput] = useState<RepairGuideFormInput>(INITIAL_REPAIR_WRITER_INPUT);
  const [showOptionalDetails, setShowOptionalDetails] = useState(true);
  const [guide, setGuide] = useState<GeneratedRepairGuide | null>(null);
  const [photos, setPhotos] = useState<RepairGuidePhotoItem[]>([]);
  const [drafts, setDrafts] = useState<SavedGuideWriterDraft[]>(() => loadGuideWriterDrafts());
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [showDrafts, setShowDrafts] = useState(false);

  const [generating, setGenerating] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [editMode, setEditMode] = useState(false);
  const [showAnalysis, setShowAnalysis] = useState(true);
  const [customRewrite, setCustomRewrite] = useState('');
  const [showCustomRewrite, setShowCustomRewrite] = useState(false);
  const [copied, setCopied] = useState(false);
  const [exportingDocx, setExportingDocx] = useState(false);

  const [checkedParts, setCheckedParts] = useState<string[]>([]);
  const [checkedTools, setCheckedTools] = useState<string[]>([]);
  const [checkedSteps, setCheckedSteps] = useState<number[]>([]);

  // Published guide Edit Mode state
  const [activeGuideDoc, setActiveGuideDoc] = useState<RepairGuide | null>(null);
  const [loadedBaseline, setLoadedBaseline] = useState<LoadedGuideBaseline | null>(null);
  const [expectedUpdatedAt, setExpectedUpdatedAt] = useState('');
  const [showSaveConfirm, setShowSaveConfirm] = useState(false);
  const [savingPublished, setSavingPublished] = useState(false);
  const [conflictGuide, setConflictGuide] = useState<RepairGuide | null>(null);
  const [confirmSwitchCreate, setConfirmSwitchCreate] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const outputRef = useRef<HTMLDivElement | null>(null);
  const loadedGuideIdRef = useRef<string | null>(null);

  const isEditingPublished = Boolean(activeGuideDoc && loadedBaseline);

  function hydratePublishedGuide(target: RepairGuide, shouldScroll = false) {
    const { input: hydratedInput, guide: hydratedGuide, baseline } =
      buildEditorStateFromPublishedGuide(target);
    setActiveGuideDoc(target);
    setLoadedBaseline(baseline);
    setExpectedUpdatedAt(target.updatedAt || '');
    setInput(hydratedInput);
    setGuide(hydratedGuide);
    setPhotos([]);
    setCheckedParts([]);
    setCheckedTools([]);
    setCheckedSteps([]);
    setActiveDraftId(null);
    setEditMode(false);
    setShowAnalysis(false);
    setShowSaveConfirm(false);
    setConflictGuide(null);
    setConfirmSwitchCreate(false);
    setErrorMsg(null);
    loadedGuideIdRef.current = target.id;
    if (shouldScroll) {
      setTimeout(() => {
        outputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 150);
    }
  }

  function resetToCreateMode() {
    setActiveGuideDoc(null);
    setLoadedBaseline(null);
    setExpectedUpdatedAt('');
    setInput(INITIAL_REPAIR_WRITER_INPUT);
    setGuide(null);
    setPhotos([]);
    setCheckedParts([]);
    setCheckedTools([]);
    setCheckedSteps([]);
    setEditMode(false);
    setShowAnalysis(true);
    setShowSaveConfirm(false);
    setConflictGuide(null);
    setConfirmSwitchCreate(false);
    setActiveDraftId(null);
    setErrorMsg(null);
    loadedGuideIdRef.current = null;
  }

  useEffect(() => {
    if (editingGuide) {
      if (loadedGuideIdRef.current !== editingGuide.id) {
        hydratePublishedGuide(editingGuide, false);
        flashStatus(`Loaded published guide "${editingGuide.title}" in Edit Mode.`);
      }
    } else if (loadedGuideIdRef.current !== null) {
      resetToCreateMode();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingGuide?.id]);

  const lastLaunchNonceRef = useRef<number>(0);
  useEffect(() => {
    if (!launchContext || launchContext.nonce === lastLaunchNonceRef.current) return;
    lastLaunchNonceRef.current = launchContext.nonce;
    if (launchContext.feedbackSummary || launchContext.customInstruction) {
      const instruction =
        launchContext.customInstruction ||
        `Address the following reader feedback to make instructions clearer and more complete (do not invent torque specs or part numbers):\n${launchContext.feedbackSummary}`;
      setCustomRewrite(instruction);
      setShowCustomRewrite(true);
      flashStatus('Loaded reader feedback into AI Custom Rewrite instructions for review.');
    } else if (launchContext.topic && !editingGuide) {
      setInput((prev) => ({
        ...prev,
        title: launchContext.topic || prev.title,
        description: prev.description.trim()
          ? prev.description
          : `Create a step-by-step repair guide covering: ${launchContext.topic}.`,
      }));
      flashStatus(`Prefilled AI Repair Guide Writer with search gap topic "${launchContext.topic}".`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [launchContext?.nonce]);

  const pendingPatchInfo = useMemo(() => {
    if (!loadedBaseline || !guide) {
      return { patch: {} as AiGuidePartialPatch, changedFields: [] as string[] };
    }
    return buildAiGuidePartialPatch(loadedBaseline, input, guide);
  }, [loadedBaseline, input, guide]);

  const photoPlacementOptions = useMemo(() => {
    const opts: Array<{ value: string; label: string }> = [
      { value: 'before-steps', label: 'Before repair steps' },
    ];
    const stepCount = guide?.steps.length ?? 0;
    for (let i = 1; i <= stepCount; i++) {
      opts.push({ value: `after-step-${i}`, label: `After Step ${i}` });
    }
    opts.push({ value: 'after-steps', label: 'After all steps' });
    return opts;
  }, [guide?.steps.length]);

  const checklistProgress = useMemo(() => {
    if (!guide) return { done: 0, total: 0 };
    const total = guide.partsAndMaterials.length + guide.toolsRequired.length + guide.steps.length;
    const done = checkedParts.length + checkedTools.length + checkedSteps.length;
    return { done, total };
  }, [guide, checkedParts, checkedTools, checkedSteps]);

  function flashStatus(msg: string) {
    setStatusMsg(msg);
    setTimeout(() => {
      setStatusMsg((curr) => (curr === msg ? null : curr));
    }, 4500);
  }

  async function handleGenerate(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);

    if (isEditingPublished && guide) {
      const instruction =
        input.additionalNotes.trim() ||
        'Improve readability, remove repetitive phrasing, polish instructions, and preserve all verified facts, part numbers, torque specs, existing details, and safety notes from the current guide.';
      await runRewriteAction(
        'rewrite-entire',
        {
          action: 'custom',
          guide,
          originalDescription: input.description,
          customInstruction: instruction,
          isEditMode: true,
        },
        'Updated existing guide content with AI. Review changes before saving.',
      );
      setTimeout(() => {
        outputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
      return;
    }

    if (input.description.trim().length < 15) {
      setErrorMsg('Please describe your repair (at least a sentence or two) before generating a guide.');
      return;
    }

    setGenerating(true);
    try {
      const generated = await generateRepairGuide(input);
      setGuide(generated);
      setCheckedParts([]);
      setCheckedTools([]);
      setCheckedSteps([]);
      setEditMode(false);
      setActiveDraftId(null);
      flashStatus('Repair guide generated. Review details carefully and save or export when ready.');
      setTimeout(() => {
        outputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to generate repair guide right now.');
    } finally {
      setGenerating(false);
    }
  }

  async function runRewriteAction(
    actionKey: string,
    params: Parameters<typeof rewriteRepairGuide>[0],
    successMessage: string,
  ) {
    if (!guide) return;
    setErrorMsg(null);
    setBusyAction(actionKey);
    try {
      const result = await rewriteRepairGuide({
        ...params,
        isEditMode: params.isEditMode ?? isEditingPublished,
      });
      setGuide((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          ...result,
          analysis: (result.analysis as GeneratedRepairGuide['analysis']) || prev.analysis,
          equipmentInfo: (result.equipmentInfo as GeneratedRepairGuide['equipmentInfo']) || prev.equipmentInfo,
          seoPack: result.seoPack !== undefined ? result.seoPack : prev.seoPack,
        };
      });
      if (params.action === 'change-style' && params.targetStyle) {
        setInput((prev) => ({ ...prev, outputStyle: params.targetStyle! }));
      }
      if (params.action === 'generate-seo') {
        setInput((prev) => ({ ...prev, seoMode: true }));
      }
      flashStatus(successMessage);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to rewrite this section right now.');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleConfirmSavePublished(forceOverwriteConflict = false) {
    if (!activeGuideDoc || !loadedBaseline || !guide) return;
    const { patch, changedFields } = pendingPatchInfo;
    if (changedFields.length === 0) {
      setShowSaveConfirm(false);
      flashStatus('No changes detected — original Firestore document was not modified.');
      return;
    }

    setErrorMsg(null);
    setSavingPublished(true);
    try {
      const result = await adminUpdateGuideFromAiEditor(activeGuideDoc.id, patch, {
        expectedUpdatedAt,
        forceOverwriteConflict,
      });

      if (result.status === 'conflict') {
        setConflictGuide(result.latestGuide);
        setShowSaveConfirm(true);
        return;
      }

      if (result.status === 'no_changes') {
        setShowSaveConfirm(false);
        flashStatus('No changes needed saving.');
        return;
      }

      const updatedDoc: RepairGuide = {
        ...activeGuideDoc,
        ...(patch.title !== undefined ? { title: patch.title } : {}),
        ...(patch.summary !== undefined ? { summary: patch.summary } : {}),
        ...(patch.difficulty !== undefined ? { difficulty: patch.difficulty } : {}),
        ...(patch.estimatedTime !== undefined ? { estimatedTime: patch.estimatedTime } : {}),
        ...(patch.category !== undefined ? { category: patch.category } : {}),
        ...(patch.vehicleLabel !== undefined ? { vehicleLabel: patch.vehicleLabel } : {}),
        ...(patch.tools !== undefined ? { tools: patch.tools } : {}),
        ...(patch.parts !== undefined ? { parts: patch.parts } : {}),
        ...(patch.steps !== undefined ? { steps: patch.steps } : {}),
        ...(patch.safetyPrecautions !== undefined ? { safetyPrecautions: patch.safetyPrecautions } : {}),
        ...(patch.commonMistakes !== undefined ? { commonMistakes: patch.commonMistakes } : {}),
        ...(patch.faqs !== undefined ? { faqs: patch.faqs } : {}),
        updatedAt: result.updatedAt,
      };

      const refreshed = buildEditorStateFromPublishedGuide(updatedDoc);
      setActiveGuideDoc(updatedDoc);
      setLoadedBaseline(refreshed.baseline);
      setExpectedUpdatedAt(result.updatedAt);
      setConflictGuide(null);
      setShowSaveConfirm(false);

      await onSavedExistingGuide?.(activeGuideDoc.id, result.updatedFields);
      flashStatus(
        `Saved updates to "${updatedDoc.title}" (${result.updatedFields.join(', ')}). Original ID preserved.`,
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to save changes to the published guide.',
      );
    } finally {
      setSavingPublished(false);
    }
  }

  function handleRegenerateSection(section: GuideWriterSectionKey, label: string) {
    if (!guide) return;
    void runRewriteAction(
      `section-${section}`,
      {
        action: 'regenerate-section',
        guide,
        originalDescription: input.description,
        section,
        isEditMode: isEditingPublished,
      },
      `Regenerated ${label}.`,
    );
  }

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setErrorMsg(null);

    const added: RepairGuidePhotoItem[] = [];
    for (const file of files) {
      if (!file.type.startsWith('image/')) continue;
      if (file.size > 6 * 1024 * 1024) {
        setErrorMsg(`"${file.name}" is larger than 6 MB. Please pick a smaller image.`);
        continue;
      }
      try {
        const dataUrl = await readFileAsDataUrl(file);
        added.push({
          id: `ph_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          dataUrl,
          fileName: file.name,
          stage: 'original-problem',
          caption: '',
          altText: '',
          placement: guide?.steps.length ? 'after-step-1' : 'after-steps',
        });
      } catch {
        setErrorMsg(`Could not load "${file.name}".`);
      }
    }
    if (added.length > 0) {
      setPhotos((prev) => [...prev, ...added].slice(0, 16));
      flashStatus(`Added ${added.length} repair photo${added.length > 1 ? 's' : ''}.`);
    }
    e.target.value = '';
  }

  function handleSaveDraft() {
    if (!guide) return;
    const id = activeDraftId || `draft_${Date.now()}`;
    const draft: SavedGuideWriterDraft = {
      id,
      savedAt: new Date().toISOString(),
      input,
      guide,
      photos,
      checkedParts,
      checkedTools,
      checkedSteps,
    };
    const next = saveGuideWriterDraft(draft);
    setDrafts(next);
    setActiveDraftId(id);
    flashStatus('Draft saved locally in this browser.');
  }

  function handleLoadDraft(draft: SavedGuideWriterDraft) {
    setInput(draft.input);
    setGuide(draft.guide);
    setPhotos(draft.photos || []);
    setCheckedParts(draft.checkedParts || []);
    setCheckedTools(draft.checkedTools || []);
    setCheckedSteps(draft.checkedSteps || []);
    setActiveDraftId(draft.id);
    setShowDrafts(false);
    setEditMode(false);
    flashStatus(`Loaded draft "${draft.guide.selectedTitle}".`);
  }

  function handleDeleteDraft(id: string) {
    const next = deleteGuideWriterDraft(id);
    setDrafts(next);
    if (activeDraftId === id) setActiveDraftId(null);
  }

  async function handleCopyGuide() {
    if (!guide) return;
    try {
      await navigator.clipboard.writeText(formatGuideAsText(guide, photos, true));
      setCopied(true);
      flashStatus('Copied complete repair guide to clipboard.');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setErrorMsg('Clipboard access was denied. Use the TXT export instead.');
    }
  }

  async function handleExportDocx() {
    if (!guide) return;
    setExportingDocx(true);
    try {
      await exportGuideAsDocx(guide, photos);
      flashStatus('Downloaded repair guide as DOCX.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to export DOCX file.');
    } finally {
      setExportingDocx(false);
    }
  }

  function handleExportPdf() {
    if (!guide) return;
    try {
      exportGuideAsPdf(guide, photos);
      flashStatus('Downloaded repair guide as PDF.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to export PDF file.');
    }
  }

  function handlePublish() {
    if (!guide || !onPublishToCommunity) return;
    const difficulty: GuideDifficulty =
      guide.difficultyRating === 'Beginner' ||
      guide.difficultyRating === 'Intermediate' ||
      guide.difficultyRating === 'Advanced'
        ? guide.difficultyRating
        : 'Intermediate';

    onPublishToCommunity({
      title: guide.selectedTitle.slice(0, 140),
      summary: (guide.metaDescription || guide.repairOverview).slice(0, 500),
      difficulty,
      category: mapCategoryToPlatform(guide.category),
      tools: guide.toolsRequired.map((t) => t.name).slice(0, 25),
      parts: guide.partsAndMaterials.slice(0, 25),
      steps: guide.steps.slice(0, 30).map((s) => ({
        stepNumber: s.stepNumber,
        title: s.heading.slice(0, 100),
        instruction: [
          s.explanation,
          s.precautions ? `Precaution: ${s.precautions}` : '',
          s.installationDetails ? `Detail: ${s.installationDetails}` : '',
        ]
          .filter(Boolean)
          .join('\n\n')
          .slice(0, 1800),
      })),
      photos: photos.slice(0, 10).map((p) => ({
        dataUrl: p.dataUrl,
        caption: p.caption || PHOTO_STAGE_LABELS[p.stage],
      })),
    });
  }

  function toggleItem<T>(list: T[], item: T, setter: (next: T[]) => void) {
    setter(list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  }

  function renderPlacedPhotos(placement: string) {
    const matching = photos.filter((p) => p.placement === placement);
    if (matching.length === 0) return null;
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 my-3">
        {matching.map((ph) => (
          <figure
            key={ph.id}
            className="rounded-xl overflow-hidden border border-white/10 bg-[#0B0D10]"
          >
            <img
              src={ph.dataUrl}
              alt={ph.altText || ph.caption || `${PHOTO_STAGE_LABELS[ph.stage]} repair photo`}
              referrerPolicy="no-referrer"
              className="w-full h-48 object-cover"
            />
            <figcaption className="p-2.5 text-xs text-slate-300 space-y-0.5">
              <div className="font-semibold text-white">{PHOTO_STAGE_LABELS[ph.stage]}</div>
              <div>{ph.caption || ph.fileName}</div>
            </figcaption>
          </figure>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-16">
      {/* Header Section */}
      <section className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-8 print:hidden space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="max-w-3xl space-y-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-semibold tracking-wider uppercase ${
                  isEditingPublished
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-[#F97316]/15 border-[#F97316]/40 text-[#FDBA74]'
                }`}
              >
                {isEditingPublished ? (
                  <>
                    <Lock className="w-3 h-3" />
                    EDIT MODE
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3 h-3" />
                    CREATE MODE
                  </>
                )}
              </span>
              <span className="text-xs font-medium text-slate-400">
                WrenchItGuide Admin Tool · {isEditingPublished ? 'Editing Existing Published Guide' : 'New Repair Guide Draft'}
              </span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-bold text-white tracking-tight leading-tight">
              {isEditingPublished
                ? 'Edit Published Repair Guide'
                : 'Turn Your Repairs Into Easy-to-Follow Guides'}
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
              {isEditingPublished
                ? 'Refine sections with AI or edit inline. Saving updates only modified fields on the original Firestore document and keeps images, author metadata, and unedited fields untouched.'
                : "Describe a repair you've completed, and let AI turn it into a clear, organized, step-by-step guide."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {isEditingPublished ? (
              <>
                {onExitEditMode && (
                  <button
                    type="button"
                    onClick={onExitEditMode}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-[#1D2432] hover:bg-[#273145] border border-white/10 text-xs font-medium text-slate-200 whitespace-nowrap transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4 text-slate-300" />
                    Back to Repair Guides
                  </button>
                )}
                {confirmSwitchCreate ? (
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        resetToCreateMode();
                        if (onSwitchToCreateMode) {
                          onSwitchToCreateMode();
                        } else {
                          onExitEditMode?.();
                        }
                        flashStatus('Switched to Create Mode.');
                      }}
                      className="min-h-[40px] px-3 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-xs font-semibold text-slate-950 whitespace-nowrap cursor-pointer"
                    >
                      Discard &amp; Switch
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmSwitchCreate(false)}
                      className="min-h-[40px] px-3 rounded-xl bg-[#1D2432] border border-white/10 text-xs font-medium text-slate-300 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (pendingPatchInfo.changedFields.length > 0) {
                        setConfirmSwitchCreate(true);
                      } else {
                        resetToCreateMode();
                        if (onSwitchToCreateMode) {
                          onSwitchToCreateMode();
                        } else {
                          onExitEditMode?.();
                        }
                        flashStatus('Switched to Create Mode.');
                      }
                    }}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-[#0B0D10] hover:bg-[#1D2432] border border-white/10 text-xs font-medium text-slate-200 whitespace-nowrap transition-colors cursor-pointer"
                  >
                    Switch to Create Mode
                  </button>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setInput(EXAMPLE_INPUT);
                    setErrorMsg(null);
                    flashStatus('Loaded example: 2016 Chevrolet Malibu EVAP canister replacement.');
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-[#1D2432] hover:bg-[#273145] border border-white/10 text-xs font-medium text-slate-200 whitespace-nowrap transition-colors cursor-pointer"
                >
                  <BookOpen className="w-4 h-4 text-[#F97316]" />
                  Load Example
                </button>
                <button
                  type="button"
                  onClick={() => setShowDrafts((v) => !v)}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-[#1D2432] hover:bg-[#273145] border border-white/10 text-xs font-medium text-slate-200 whitespace-nowrap transition-colors cursor-pointer"
                >
                  <FolderOpen className="w-4 h-4 text-blue-400" />
                  Saved Drafts ({drafts.length})
                </button>
              </>
            )}
          </div>
        </div>

        {/* Loading state while fetching live Firestore guide */}
        {loadingExistingGuide && (
          <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-blue-500/10 border border-blue-500/30 text-sm text-blue-200">
            <Loader2 className="w-4 h-4 animate-spin text-blue-400 shrink-0" />
            Loading live Firestore document for editing...
          </div>
        )}

        {/* Locked Firestore Record Info in Edit Mode */}
        {isEditingPublished && activeGuideDoc && (
          <div className="rounded-xl bg-[#0B0D10] border border-white/10 p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
              <div>
                <div className="text-slate-400">Document ID (Locked)</div>
                <div className="font-mono text-white font-medium truncate mt-0.5" title={activeGuideDoc.id}>
                  {activeGuideDoc.id}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Status</div>
                <div className="text-emerald-300 font-medium mt-0.5">
                  {activeGuideDoc.isVerifiedGuide ? 'Published · Verified Fix' : 'Published'}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Original Author (Protected)</div>
                <div className="text-white font-medium truncate mt-0.5">
                  {activeGuideDoc.authorName || 'Admin'}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Vehicle</div>
                <div className="text-white font-medium truncate mt-0.5">
                  {activeGuideDoc.vehicleLabel}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Created / Last Modified</div>
                <div className="text-slate-200 tabular-nums mt-0.5">
                  {activeGuideDoc.createdAt
                    ? new Date(activeGuideDoc.createdAt).toLocaleDateString()
                    : '—'}{' '}
                  / {expectedUpdatedAt ? new Date(expectedUpdatedAt).toLocaleDateString() : '—'}
                </div>
              </div>
            </div>

            {activeGuideDoc.photos && activeGuideDoc.photos.length > 0 && (
              <div className="pt-3 border-t border-white/10 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-300">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  Existing Published Photos ({activeGuideDoc.photos.length}) — Protected &amp; Never Overwritten
                </div>
                <div className="flex flex-wrap gap-2.5">
                  {activeGuideDoc.photos.map((ph, idx) => (
                    <figure
                      key={`${ph.url}-${idx}`}
                      className="w-24 rounded-lg overflow-hidden border border-white/10 bg-[#131720]"
                    >
                      <img
                        src={ph.thumbnailUrl || ph.url}
                        alt={ph.caption || `Published photo ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-24 h-16 object-cover"
                      />
                      {ph.caption && (
                        <figcaption className="px-1.5 py-1 text-[10px] text-slate-300 truncate">
                          {ph.caption}
                        </figcaption>
                      )}
                    </figure>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {showDrafts && (
          <div className="mt-5 pt-5 border-t border-white/10 space-y-3">
            <div className="text-sm font-semibold text-white">Saved Drafts in This Browser</div>
            {drafts.length === 0 ? (
              <p className="text-xs text-slate-400">
                No drafts saved yet. Generate a guide and click Save Draft to keep it here.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {drafts.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#0B0D10] border border-white/10"
                  >
                    <button
                      type="button"
                      onClick={() => handleLoadDraft(d)}
                      className="text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <div className="text-sm font-semibold text-white truncate">
                        {d.guide.selectedTitle}
                      </div>
                      <div className="text-xs text-slate-400 tabular-nums">
                        {d.guide.category} · {new Date(d.savedAt).toLocaleDateString()}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteDraft(d.id)}
                      aria-label={`Delete draft ${d.guide.selectedTitle}`}
                      className="p-2 rounded-lg text-slate-400 hover:text-red-400 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Alerts */}
      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-3 p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-sm text-red-200 print:hidden"
        >
          <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}
      {statusMsg && (
        <div
          role="status"
          className="flex items-center gap-2.5 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-sm text-emerald-200 print:hidden"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* Input Form */}
      <form onSubmit={handleGenerate} className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-6 print:hidden">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="repair-description" className="text-sm font-semibold text-white">
              Describe Your Repair
            </label>
            <span className="text-xs text-slate-400 tabular-nums">
              {input.description.length} characters
            </span>
          </div>
          <textarea
            id="repair-description"
            rows={6}
            value={input.description}
            onChange={(e) => setInput((p) => ({ ...p, description: e.target.value }))}
            placeholder={DESCRIPTION_PLACEHOLDER}
            className="w-full rounded-xl bg-[#0B0D10] border border-white/10 focus:border-[#F97316] focus:outline-none p-4 text-sm text-white placeholder:text-slate-500 leading-relaxed resize-y"
          />
          <p className="text-xs text-slate-400">
            Include only what you know. The AI will never invent torque specs, part numbers, fluid capacities, or steps you did not mention.
          </p>
        </div>

        {/* Optional Fields Toggle */}
        <div className="border-t border-white/10 pt-4 space-y-4">
          <button
            type="button"
            onClick={() => setShowOptionalDetails((v) => !v)}
            className="w-full flex items-center justify-between text-left cursor-pointer"
          >
            <div>
              <div className="text-sm font-semibold text-white">
                Optional Vehicle, Equipment &amp; Repair Details
              </div>
              <div className="text-xs text-slate-400">
                All fields below are optional — fill in only what applies.
              </div>
            </div>
            {showOptionalDetails ? (
              <ChevronUp className="w-5 h-5 text-slate-400" />
            ) : (
              <ChevronDown className="w-5 h-5 text-slate-400" />
            )}
          </button>

          {showOptionalDetails && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <div className="sm:col-span-2 lg:col-span-2 space-y-1">
                <label htmlFor="gw-title" className="text-xs font-medium text-slate-300">
                  Repair Title (optional)
                </label>
                <input
                  id="gw-title"
                  type="text"
                  value={input.title}
                  onChange={(e) => setInput((p) => ({ ...p, title: e.target.value }))}
                  placeholder="e.g., How I Replaced the EVAP Canister"
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white placeholder:text-slate-500"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="gw-category" className="text-xs font-medium text-slate-300">
                  Repair Category
                </label>
                <select
                  id="gw-category"
                  value={input.category}
                  onChange={(e) =>
                    setInput((p) => ({ ...p, category: e.target.value as RepairGuideCategory }))
                  }
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white"
                >
                  <optgroup label="Automotive Repairs">
                    {AUTOMOTIVE_REPAIR_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Home, Equipment & DIY">
                    {GENERAL_REPAIR_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="gw-year" className="text-xs font-medium text-slate-300">
                  Year (optional)
                </label>
                <input
                  id="gw-year"
                  type="text"
                  value={input.year}
                  onChange={(e) => setInput((p) => ({ ...p, year: e.target.value }))}
                  placeholder="e.g., 2016"
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white placeholder:text-slate-500 tabular-nums"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="gw-make" className="text-xs font-medium text-slate-300">
                  Make / Brand (optional)
                </label>
                <input
                  id="gw-make"
                  type="text"
                  value={input.make}
                  onChange={(e) => setInput((p) => ({ ...p, make: e.target.value }))}
                  placeholder="e.g., Chevrolet, Whirlpool"
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white placeholder:text-slate-500"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="gw-model" className="text-xs font-medium text-slate-300">
                  Model (optional)
                </label>
                <input
                  id="gw-model"
                  type="text"
                  value={input.model}
                  onChange={(e) => setInput((p) => ({ ...p, model: e.target.value }))}
                  placeholder="e.g., Malibu, F-150"
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white placeholder:text-slate-500"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="gw-engine" className="text-xs font-medium text-slate-300">
                  Engine Size / Specs (optional)
                </label>
                <input
                  id="gw-engine"
                  type="text"
                  value={input.engine}
                  onChange={(e) => setInput((p) => ({ ...p, engine: e.target.value }))}
                  placeholder="e.g., 1.5L Turbo, 200cc"
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white placeholder:text-slate-500"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="gw-dtc" className="text-xs font-medium text-slate-300">
                  Diagnostic Trouble Codes (optional)
                </label>
                <input
                  id="gw-dtc"
                  type="text"
                  value={input.troubleCodes}
                  onChange={(e) => setInput((p) => ({ ...p, troubleCodes: e.target.value }))}
                  placeholder="e.g., P0455, P0300"
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white placeholder:text-slate-500 font-mono"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="gw-symptoms" className="text-xs font-medium text-slate-300">
                  Problem or Symptoms (optional)
                </label>
                <input
                  id="gw-symptoms"
                  type="text"
                  value={input.symptoms}
                  onChange={(e) => setInput((p) => ({ ...p, symptoms: e.target.value }))}
                  placeholder="e.g., Check engine light, rough idle"
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white placeholder:text-slate-500"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="gw-parts" className="text-xs font-medium text-slate-300">
                  Parts Replaced (optional)
                </label>
                <input
                  id="gw-parts"
                  type="text"
                  value={input.partsReplaced}
                  onChange={(e) => setInput((p) => ({ ...p, partsReplaced: e.target.value }))}
                  placeholder="e.g., EVAP canister, gasket"
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white placeholder:text-slate-500"
                />
              </div>

              <div className="sm:col-span-2 space-y-1">
                <label htmlFor="gw-tools" className="text-xs font-medium text-slate-300">
                  Tools Used (optional)
                </label>
                <input
                  id="gw-tools"
                  type="text"
                  value={input.toolsUsed}
                  onChange={(e) => setInput((p) => ({ ...p, toolsUsed: e.target.value }))}
                  placeholder="e.g., Floor jack, jack stands, 10mm socket, OBD-II scanner"
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white placeholder:text-slate-500"
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-3 space-y-1">
                <label htmlFor="gw-notes" className="text-xs font-medium text-slate-300">
                  Additional Repair Notes (optional)
                </label>
                <textarea
                  id="gw-notes"
                  rows={2}
                  value={input.additionalNotes}
                  onChange={(e) => setInput((p) => ({ ...p, additionalNotes: e.target.value }))}
                  placeholder="Any extra context, tight spaces, stubborn clips, or outcome notes..."
                  className="w-full p-3 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white placeholder:text-slate-500 resize-y"
                />
              </div>
            </div>
          )}
        </div>

        {/* Output Style Selector */}
        <div className="border-t border-white/10 pt-4 space-y-3">
          <div className="text-sm font-semibold text-white">Writing Style</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            {GUIDE_WRITER_STYLES.map((style) => {
              const selected = input.outputStyle === style.id;
              return (
                <button
                  key={style.id}
                  type="button"
                  onClick={() => setInput((p) => ({ ...p, outputStyle: style.id }))}
                  className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#F97316]/15 border-[#F97316] text-white'
                      : 'bg-[#0B0D10] border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                >
                  <div className="text-xs font-semibold leading-snug">{style.label}</div>
                  <div className="text-[11px] text-slate-400 leading-snug mt-1">
                    {style.description}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Photo Upload & SEO Mode Row */}
        <div className="border-t border-white/10 pt-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-sm font-semibold text-white">Upload Repair Photos</div>
                <div className="text-xs text-slate-400">
                  Add your real photos and place them between repair steps. No synthetic repair images are generated.
                </div>
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-[#1D2432] hover:bg-[#273145] border border-white/10 text-xs font-medium text-white whitespace-nowrap cursor-pointer shrink-0"
              >
                <Upload className="w-3.5 h-3.5 text-[#F97316]" />
                Add Photos
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handlePhotoUpload}
                className="hidden"
              />
            </div>

            {photos.length > 0 && (
              <div className="space-y-2">
                {photos.map((ph) => (
                  <div
                    key={ph.id}
                    className="flex flex-col sm:flex-row gap-3 p-2.5 rounded-xl bg-[#0B0D10] border border-white/10"
                  >
                    <img
                      src={ph.dataUrl}
                      alt={ph.altText || ph.caption || ph.fileName}
                      referrerPolicy="no-referrer"
                      className="w-full sm:w-20 h-20 rounded-lg object-cover shrink-0"
                    />
                    <div className="flex-1 min-w-0 grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <select
                        value={ph.stage}
                        onChange={(e) =>
                          setPhotos((prev) =>
                            prev.map((item) =>
                              item.id === ph.id
                                ? { ...item, stage: e.target.value as GuideWriterPhotoStage }
                                : item,
                            ),
                          )
                        }
                        aria-label="Photo stage"
                        className="min-h-[34px] px-2 rounded-lg bg-[#131720] border border-white/10 text-xs text-white"
                      >
                        {Object.entries(PHOTO_STAGE_LABELS).map(([k, lbl]) => (
                          <option key={k} value={k}>
                            {lbl}
                          </option>
                        ))}
                      </select>

                      <select
                        value={ph.placement}
                        onChange={(e) =>
                          setPhotos((prev) =>
                            prev.map((item) =>
                              item.id === ph.id ? { ...item, placement: e.target.value } : item,
                            ),
                          )
                        }
                        aria-label="Photo placement"
                        className="min-h-[34px] px-2 rounded-lg bg-[#131720] border border-white/10 text-xs text-white"
                      >
                        {photoPlacementOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>

                      <input
                        type="text"
                        value={ph.caption}
                        onChange={(e) =>
                          setPhotos((prev) =>
                            prev.map((item) =>
                              item.id === ph.id ? { ...item, caption: e.target.value } : item,
                            ),
                          )
                        }
                        placeholder="Caption (shown below photo)"
                        className="min-h-[34px] px-2.5 rounded-lg bg-[#131720] border border-white/10 text-xs text-white placeholder:text-slate-500"
                      />

                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={ph.altText}
                          onChange={(e) =>
                            setPhotos((prev) =>
                              prev.map((item) =>
                                item.id === ph.id ? { ...item, altText: e.target.value } : item,
                              ),
                            )
                          }
                          placeholder="Alt text (SEO)"
                          className="flex-1 min-w-0 min-h-[34px] px-2.5 rounded-lg bg-[#131720] border border-white/10 text-xs text-white placeholder:text-slate-500"
                        />
                        <button
                          type="button"
                          onClick={() => setPhotos((prev) => prev.filter((item) => item.id !== ph.id))}
                          aria-label={`Remove ${ph.fileName}`}
                          className="px-2 rounded-lg text-slate-400 hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col justify-between gap-4 p-4 rounded-xl bg-[#0B0D10] border border-white/10">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={input.seoMode}
                onChange={(e) => setInput((p) => ({ ...p, seoMode: e.target.checked }))}
                className="w-4 h-4 mt-1 accent-[#F97316] shrink-0"
              />
              <div className="space-y-1">
                <div className="text-sm font-semibold text-white">
                  Prepare for Website Publishing
                </div>
                <div className="text-xs text-slate-400 leading-relaxed">
                  Also generate an SEO title, meta description, suggested URL slug, H1/H2/H3 outline,
                  natural keywords, internal-link suggestions, article excerpt, and image alt-text ideas.
                </div>
              </div>
            </label>

            <button
              type="submit"
              disabled={generating || Boolean(busyAction) || loadingExistingGuide}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-6 rounded-xl bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-60 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
            >
              {generating || busyAction === 'rewrite-entire' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {isEditingPublished
                    ? 'Rewriting Existing Guide with AI...'
                    : 'Analyzing & Generating Repair Guide...'}
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  {isEditingPublished ? 'Rewrite Entire Guide with AI' : 'Generate Repair Guide'}
                </>
              )}
            </button>
          </div>
        </div>
      </form>

      {/* Generated Repair Guide Workspace */}
      {guide && (
        <div ref={outputRef} className="space-y-5">
          {/* Action Toolbar */}
          <div className="bg-[#131720] border border-white/10 rounded-2xl p-4 space-y-3 print:hidden">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-semibold text-white">
                Refine, Edit &amp; Export
                {busyAction && (
                  <span className="ml-2 inline-flex items-center gap-1 text-xs font-normal text-[#F97316]">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Updating with AI...
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditMode((v) => !v)}
                  className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg border text-xs font-medium cursor-pointer ${
                    editMode
                      ? 'bg-[#F97316]/15 border-[#F97316] text-[#FDBA74]'
                      : 'bg-[#0B0D10] border-white/10 text-slate-200 hover:border-white/25'
                  }`}
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  {editMode ? 'Done Editing' : 'Edit Guide'}
                </button>
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-[#0B0D10] border border-white/10 hover:border-white/25 text-xs font-medium text-slate-200 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5 text-emerald-400" />
                  Save Draft
                </button>
                <button
                  type="button"
                  onClick={handleCopyGuide}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-[#0B0D10] border border-white/10 hover:border-white/25 text-xs font-medium text-slate-200 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={() => exportGuideAsTxt(guide, photos)}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-[#0B0D10] border border-white/10 hover:border-white/25 text-xs font-medium text-slate-200 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  TXT
                </button>
                <button
                  type="button"
                  disabled={exportingDocx}
                  onClick={handleExportDocx}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-[#0B0D10] border border-white/10 hover:border-white/25 text-xs font-medium text-slate-200 disabled:opacity-50 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-blue-400" />
                  {exportingDocx ? 'DOCX...' : 'DOCX'}
                </button>
                <button
                  type="button"
                  onClick={handleExportPdf}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-[#0B0D10] border border-white/10 hover:border-white/25 text-xs font-medium text-slate-200 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#F97316]" />
                  PDF
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-[#0B0D10] border border-white/10 hover:border-white/25 text-xs font-medium text-slate-200 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print Checklist
                </button>
                {!isEditingPublished && onPublishToCommunity && (
                  <button
                    type="button"
                    onClick={handlePublish}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Send to Post Fix
                  </button>
                )}
                {isEditingPublished && (
                  <button
                    type="button"
                    disabled={savingPublished}
                    onClick={() => {
                      setConflictGuide(null);
                      setShowSaveConfirm((v) => !v);
                    }}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-xs font-semibold text-white cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    Save Changes to Published Guide
                    {pendingPatchInfo.changedFields.length > 0
                      ? ` (${pendingPatchInfo.changedFields.length})`
                      : ''}
                  </button>
                )}
              </div>
            </div>

            {/* Review & Confirm Save Panel (Edit Mode only) */}
            {isEditingPublished && activeGuideDoc && showSaveConfirm && (
              <div className="rounded-xl bg-[#0B0D10] border border-emerald-500/35 p-4 space-y-3">
                {conflictGuide ? (
                  <div className="space-y-3">
                    <div className="flex items-start gap-2.5 text-sm text-amber-200">
                      <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        <div className="font-semibold text-white">
                          Document Changed in Firestore Since You Opened It
                        </div>
                        <p className="text-xs text-slate-300 leading-relaxed">
                          Another update modified guide{' '}
                          <span className="font-mono text-white">{activeGuideDoc.id}</span> (
                          &ldquo;{conflictGuide.title}&rdquo;) at{' '}
                          <span className="tabular-nums text-white">
                            {conflictGuide.updatedAt
                              ? new Date(conflictGuide.updatedAt).toLocaleString()
                              : 'unknown time'}
                          </span>
                          . You opened version from{' '}
                          <span className="tabular-nums text-white">
                            {expectedUpdatedAt
                              ? new Date(expectedUpdatedAt).toLocaleString()
                              : 'initial load'}
                          </span>
                          .
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          hydratePublishedGuide(conflictGuide, false);
                          flashStatus('Reloaded latest version from Firestore.');
                        }}
                        className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Reload Latest Version
                      </button>
                      <button
                        type="button"
                        disabled={savingPublished}
                        onClick={() => void handleConfirmSavePublished(true)}
                        className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-60 text-xs font-semibold text-slate-950 cursor-pointer"
                      >
                        {savingPublished ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Save className="w-3.5 h-3.5" />
                        )}
                        Save Anyway (Modified Fields Only)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConflictGuide(null);
                          setShowSaveConfirm(false);
                        }}
                        className="min-h-[36px] px-3 rounded-lg border border-white/10 text-xs text-slate-300 hover:text-white cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="text-sm font-semibold text-white">
                          Review &amp; Confirm Partial Update
                        </div>
                        <div className="text-xs text-slate-400">
                          Updating original document{' '}
                          <span className="font-mono text-slate-200">{activeGuideDoc.id}</span> in
                          place. No duplicate document will be created.
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      <div className="p-3 rounded-lg bg-[#131720] border border-white/10 space-y-1">
                        <div className="font-semibold text-emerald-300">
                          Fields That Will Be Updated ({pendingPatchInfo.changedFields.length})
                        </div>
                        {pendingPatchInfo.changedFields.length === 0 ? (
                          <p className="text-slate-400">
                            No modifications detected yet. Edit content or run an AI rewrite first.
                          </p>
                        ) : (
                          <p className="text-slate-200">
                            {pendingPatchInfo.changedFields.join(', ')}
                          </p>
                        )}
                      </div>
                      <div className="p-3 rounded-lg bg-[#131720] border border-white/10 space-y-1">
                        <div className="font-semibold text-blue-300">
                          Protected Fields (Untouched)
                        </div>
                        <p className="text-slate-300 leading-relaxed">
                          Document ID, existing photos &amp; URLs ({activeGuideDoc.photos.length}),
                          author info, creation date, verified/published status, ratings, comments,
                          cost estimates, linked tools, and any unedited sections.
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={savingPublished || pendingPatchInfo.changedFields.length === 0}
                        onClick={() => void handleConfirmSavePublished(false)}
                        className="inline-flex items-center gap-1.5 min-h-[38px] px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-semibold text-white cursor-pointer"
                      >
                        {savingPublished ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            Saving to Firestore...
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Confirm &amp; Save Update
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={savingPublished}
                        onClick={() => setShowSaveConfirm(false)}
                        className="min-h-[38px] px-3.5 rounded-lg border border-white/10 text-xs text-slate-300 hover:text-white cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* AI Rewriting Controls */}
            <div className="pt-3 border-t border-white/10 flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={() =>
                  void runRewriteAction(
                    'shorten-steps',
                    { action: 'shorten-steps', guide, originalDescription: input.description },
                    'Shortened repair instructions.',
                  )
                }
                className="min-h-[34px] px-3 rounded-lg bg-[#1D2432] hover:bg-[#273145] disabled:opacity-50 text-xs font-medium text-slate-200 cursor-pointer"
              >
                Shorten Steps
              </button>
              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={() =>
                  void runRewriteAction(
                    'expand-steps',
                    { action: 'expand-steps', guide, originalDescription: input.description },
                    'Expanded repair instructions with clearer context.',
                  )
                }
                className="min-h-[34px] px-3 rounded-lg bg-[#1D2432] hover:bg-[#273145] disabled:opacity-50 text-xs font-medium text-slate-200 cursor-pointer"
              >
                Expand Steps
              </button>
              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={() =>
                  void runRewriteAction(
                    'convert-first-person',
                    { action: 'convert-first-person', guide, originalDescription: input.description },
                    'Converted guide to first-person writing.',
                  )
                }
                className="min-h-[34px] px-3 rounded-lg bg-[#1D2432] hover:bg-[#273145] disabled:opacity-50 text-xs font-medium text-slate-200 cursor-pointer"
              >
                First-Person
              </button>
              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={() =>
                  void runRewriteAction(
                    'convert-third-person',
                    { action: 'convert-third-person', guide, originalDescription: input.description },
                    'Converted guide to third-person writing.',
                  )
                }
                className="min-h-[34px] px-3 rounded-lg bg-[#1D2432] hover:bg-[#273145] disabled:opacity-50 text-xs font-medium text-slate-200 cursor-pointer"
              >
                Third-Person
              </button>

              <select
                value={guide.outputStyle}
                disabled={Boolean(busyAction)}
                onChange={(e) => {
                  const targetStyle = e.target.value as GuideWriterOutputStyle;
                  void runRewriteAction(
                    'change-style',
                    {
                      action: 'change-style',
                      guide,
                      originalDescription: input.description,
                      targetStyle,
                    },
                    `Rewrote guide in ${GUIDE_WRITER_STYLES.find((s) => s.id === targetStyle)?.label || targetStyle} style.`,
                  );
                }}
                aria-label="Rewrite in output style"
                className="min-h-[34px] px-2.5 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-white"
              >
                {GUIDE_WRITER_STYLES.map((s) => (
                  <option key={s.id} value={s.id}>
                    Style: {s.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={() =>
                  void runRewriteAction(
                    'generate-seo',
                    { action: 'generate-seo', guide, originalDescription: input.description },
                    'Generated SEO Publishing Pack.',
                  )
                }
                className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-lg bg-blue-500/15 hover:bg-blue-500/25 border border-blue-500/30 disabled:opacity-50 text-xs font-medium text-blue-300 cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5" />
                {guide.seoPack ? 'Refresh SEO Pack' : 'Prepare for Website Publishing'}
              </button>

              <button
                type="button"
                onClick={() => setShowCustomRewrite((v) => !v)}
                className="min-h-[34px] px-3 rounded-lg border border-white/10 text-xs text-slate-300 hover:text-white cursor-pointer"
              >
                Custom Rewrite
              </button>
            </div>

            {showCustomRewrite && (
              <div className="flex flex-col sm:flex-row gap-2 pt-2">
                <input
                  type="text"
                  value={customRewrite}
                  onChange={(e) => setCustomRewrite(e.target.value)}
                  placeholder="e.g., Make the tone friendlier and explain EVAP terms more simply..."
                  className="flex-1 min-h-[38px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white placeholder:text-slate-500"
                />
                <button
                  type="button"
                  disabled={Boolean(busyAction) || !customRewrite.trim()}
                  onClick={() =>
                    void runRewriteAction(
                      'custom',
                      {
                        action: 'custom',
                        guide,
                        originalDescription: input.description,
                        customInstruction: customRewrite.trim(),
                      },
                      'Applied custom rewrite.',
                    )
                  }
                  className="min-h-[38px] px-4 rounded-xl bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-50 text-xs font-semibold text-slate-950 cursor-pointer shrink-0"
                >
                  Apply Rewrite
                </button>
              </div>
            )}
          </div>

          {/* Printable Repair Guide Document */}
          <article className="print-sheet bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-8 space-y-8">
            {/* Title & Metadata */}
            <header className="space-y-4 pb-6 border-b border-white/10">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs text-slate-400">
                <span>{guide.category}</span>
                <span aria-hidden="true">·</span>
                {editMode && isEditingPublished ? (
                  <select
                    value={
                      GUIDE_DIFFICULTIES.includes(guide.difficultyRating as GuideDifficulty)
                        ? guide.difficultyRating
                        : loadedBaseline?.difficulty || 'Intermediate'
                    }
                    onChange={(e) =>
                      setGuide({ ...guide, difficultyRating: e.target.value as GuideDifficulty })
                    }
                    aria-label="Guide difficulty"
                    className="px-2 py-0.5 rounded-md bg-[#0B0D10] border border-white/15 text-xs text-white"
                  >
                    {GUIDE_DIFFICULTIES.map((d) => (
                      <option key={d} value={d}>
                        Difficulty: {d}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span>Difficulty: {guide.difficultyRating}</span>
                )}
                <span aria-hidden="true">·</span>
                {editMode && isEditingPublished ? (
                  <select
                    value={
                      ESTIMATED_TIMES.includes(guide.estimatedTime as EstimatedTime)
                        ? guide.estimatedTime
                        : loadedBaseline?.estimatedTime || '1-2 hours'
                    }
                    onChange={(e) =>
                      setGuide({ ...guide, estimatedTime: e.target.value as EstimatedTime })
                    }
                    aria-label="Estimated repair time"
                    className="px-2 py-0.5 rounded-md bg-[#0B0D10] border border-white/15 text-xs text-white tabular-nums"
                  >
                    {ESTIMATED_TIMES.map((t) => (
                      <option key={t} value={t}>
                        Time: {t}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="tabular-nums">Time: {guide.estimatedTime}</span>
                )}
                <span aria-hidden="true">·</span>
                <span>
                  {guide.perspective === 'first-person' ? 'First-person' : 'Third-person'}
                </span>
              </div>

              {editMode ? (
                <input
                  type="text"
                  value={guide.selectedTitle}
                  onChange={(e) => setGuide({ ...guide, selectedTitle: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-[#0B0D10] border border-white/15 text-xl sm:text-3xl font-bold text-white"
                />
              ) : (
                <h2 className="text-2xl sm:text-3xl font-bold text-white leading-tight">
                  {guide.selectedTitle}
                </h2>
              )}

              {(guide.difficultyReason || guide.estimatedTimeNote) && (
                <p className="text-xs text-slate-400 leading-relaxed">
                  {[guide.difficultyReason, guide.estimatedTimeNote].filter(Boolean).join(' ')}
                </p>
              )}

              {/* Title Suggestions */}
              <div className="space-y-2 print:hidden">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-300">Title Suggestions</span>
                  <button
                    type="button"
                    disabled={Boolean(busyAction)}
                    onClick={() =>
                      void runRewriteAction(
                        'more-titles',
                        { action: 'more-titles', guide, originalDescription: input.description },
                        'Generated fresh title suggestions.',
                      )
                    }
                    className="inline-flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    More Titles
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {guide.titleSuggestions.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setGuide({ ...guide, selectedTitle: t })}
                      className={`px-3 py-1.5 rounded-lg border text-xs text-left transition-colors cursor-pointer ${
                        guide.selectedTitle === t
                          ? 'bg-[#F97316]/15 border-[#F97316] text-white'
                          : 'bg-[#0B0D10] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              {/* Meta Description & Keywords */}
              <div className="pt-2 space-y-1.5 text-xs text-slate-400 print:hidden">
                <div>
                  <span className="font-semibold text-slate-300">Meta Description:</span>{' '}
                  {guide.metaDescription}
                </div>
                {guide.seoKeywords.length > 0 && (
                  <div>
                    <span className="font-semibold text-slate-300">Suggested Keywords:</span>{' '}
                    {guide.seoKeywords.join(', ')}
                  </div>
                )}
              </div>

              {/* Interactive Checklist Progress */}
              {checklistProgress.total > 0 && (
                <div className="pt-2 flex items-center gap-3 text-xs text-slate-300 print:hidden">
                  <span className="tabular-nums font-medium">
                    Checklist progress: {checklistProgress.done} / {checklistProgress.total} completed
                  </span>
                  <div className="flex-1 max-w-xs h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-[#F97316] transition-transform origin-left duration-200"
                      style={{
                        transform: `scaleX(${checklistProgress.done / Math.max(1, checklistProgress.total)})`,
                      }}
                    />
                  </div>
                </div>
              )}
            </header>

            {/* Repair Description Analysis */}
            <section className="rounded-xl border border-white/10 bg-[#0B0D10] p-4 sm:p-5 space-y-4 print:hidden">
              <button
                type="button"
                onClick={() => setShowAnalysis((v) => !v)}
                className="w-full flex items-center justify-between text-left cursor-pointer"
              >
                <div>
                  <h3 className="text-sm font-semibold text-white">Repair Description Analysis</h3>
                  <p className="text-xs text-slate-400">
                    Clear breakdown of confirmed actions vs. beliefs, suggestions, and missing details.
                  </p>
                </div>
                {showAnalysis ? (
                  <ChevronUp className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
              </button>

              {showAnalysis && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-white/10 text-xs">
                  <div className="space-y-1">
                    <div className="font-semibold text-emerald-300">What You Actually Did</div>
                    <ul className="list-disc pl-4 space-y-1 text-slate-300">
                      {guide.analysis.whatUserActuallyDid.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="space-y-1">
                    <div className="font-semibold text-blue-300">Believed / Confirmed Causes</div>
                    <ul className="list-disc pl-4 space-y-1 text-slate-300">
                      {guide.analysis.believedCauses.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="space-y-1">
                    <div className="font-semibold text-amber-300">Additional Suggested Steps</div>
                    <ul className="list-disc pl-4 space-y-1 text-slate-300">
                      {guide.analysis.additionalStepsSuggested.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="space-y-1">
                    <div className="font-semibold text-orange-300">Missing Technical Information</div>
                    <ul className="list-disc pl-4 space-y-1 text-slate-300">
                      {guide.analysis.missingInformation.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </section>

            {/* Safety Reminders */}
            <section className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 sm:p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-amber-200">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                Safety Reminders &amp; Accuracy Notice
              </div>
              {editMode ? (
                <textarea
                  rows={3}
                  value={guide.safetyReminders.join('\n')}
                  onChange={(e) =>
                    setGuide({
                      ...guide,
                      safetyReminders: e.target.value
                        .split('\n')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                  placeholder="One safety precaution per line"
                  className="w-full p-3 rounded-xl bg-[#0B0D10] border border-amber-500/30 text-sm text-amber-100 leading-relaxed"
                />
              ) : (
                <ul className="list-disc pl-5 space-y-1 text-sm text-amber-100/90 leading-relaxed">
                  {guide.safetyReminders.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ul>
              )}
              {guide.serviceManualNotice && (
                <p className="text-xs text-amber-200/90 pt-2 border-t border-amber-500/20">
                  {guide.serviceManualNotice}
                </p>
              )}
            </section>

            {/* 1. Repair Overview */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-lg font-semibold text-white">1. Repair Overview</h3>
                <button
                  type="button"
                  disabled={Boolean(busyAction)}
                  onClick={() => handleRegenerateSection('overview', 'Repair Overview')}
                  className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-[#F97316] disabled:opacity-50 print:hidden cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  Regenerate
                </button>
              </div>
              {editMode ? (
                <textarea
                  rows={4}
                  value={guide.repairOverview}
                  onChange={(e) => setGuide({ ...guide, repairOverview: e.target.value })}
                  className="w-full p-3 rounded-xl bg-[#0B0D10] border border-white/15 text-sm text-white leading-relaxed"
                />
              ) : (
                <p className="text-sm sm:text-[15px] text-slate-300 leading-relaxed whitespace-pre-line max-w-3xl">
                  {guide.repairOverview}
                </p>
              )}
            </section>

            {/* 2. Vehicle or Equipment Information */}
            <section className="space-y-2.5 pt-6 border-t border-white/10">
              <h3 className="text-lg font-semibold text-white">2. Vehicle or Equipment Information</h3>
              <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
                {[
                  ['Label', guide.equipmentInfo.label],
                  ['Year', guide.equipmentInfo.year],
                  ['Make / Brand', guide.equipmentInfo.make],
                  ['Model', guide.equipmentInfo.model],
                  ['Engine / Size', guide.equipmentInfo.engine],
                  ['Category', guide.equipmentInfo.category],
                  ['Trouble Codes', guide.equipmentInfo.troubleCodes],
                  ['Other Details', guide.equipmentInfo.additionalDetails],
                ]
                  .filter(([, val]) => Boolean(val))
                  .map(([lbl, val]) => (
                    <div key={lbl} className="p-3 rounded-xl bg-[#0B0D10] border border-white/10">
                      <dt className="text-xs text-slate-400">{lbl}</dt>
                      <dd className="text-sm font-medium text-white mt-0.5 tabular-nums">{val}</dd>
                    </div>
                  ))}
              </dl>
            </section>

            {/* 3. Symptoms and Initial Problems */}
            <section className="space-y-2.5 pt-6 border-t border-white/10">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-lg font-semibold text-white">3. Symptoms and Initial Problems</h3>
                <button
                  type="button"
                  disabled={Boolean(busyAction)}
                  onClick={() => handleRegenerateSection('symptoms', 'Symptoms')}
                  className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-[#F97316] disabled:opacity-50 print:hidden cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  Regenerate
                </button>
              </div>
              {editMode ? (
                <textarea
                  rows={3}
                  value={guide.symptomsSummary}
                  onChange={(e) => setGuide({ ...guide, symptomsSummary: e.target.value })}
                  className="w-full p-3 rounded-xl bg-[#0B0D10] border border-white/15 text-sm text-white leading-relaxed"
                />
              ) : (
                <p className="text-sm sm:text-[15px] text-slate-300 leading-relaxed whitespace-pre-line max-w-3xl">
                  {guide.symptomsSummary}
                </p>
              )}
            </section>

            {/* 4. Diagnosis */}
            <section className="space-y-2.5 pt-6 border-t border-white/10">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-lg font-semibold text-white">4. Diagnosis</h3>
                <button
                  type="button"
                  disabled={Boolean(busyAction)}
                  onClick={() => handleRegenerateSection('diagnosis', 'Diagnosis')}
                  className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-[#F97316] disabled:opacity-50 print:hidden cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  Regenerate
                </button>
              </div>
              {editMode ? (
                <textarea
                  rows={3}
                  value={guide.diagnosisSummary}
                  onChange={(e) => setGuide({ ...guide, diagnosisSummary: e.target.value })}
                  className="w-full p-3 rounded-xl bg-[#0B0D10] border border-white/15 text-sm text-white leading-relaxed"
                />
              ) : (
                <p className="text-sm sm:text-[15px] text-slate-300 leading-relaxed whitespace-pre-line max-w-3xl">
                  {guide.diagnosisSummary}
                </p>
              )}
            </section>

            {/* 5 & 6: Parts & Tools Checklists */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-6 border-t border-white/10">
              <section className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-lg font-semibold text-white">5. Parts and Materials Needed</h3>
                  <button
                    type="button"
                    disabled={Boolean(busyAction)}
                    onClick={() => handleRegenerateSection('parts', 'Parts & Materials')}
                    className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-[#F97316] disabled:opacity-50 print:hidden cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Regenerate
                  </button>
                </div>
                {editMode ? (
                  <textarea
                    rows={4}
                    value={guide.partsAndMaterials.join('\n')}
                    onChange={(e) =>
                      setGuide({
                        ...guide,
                        partsAndMaterials: e.target.value
                          .split('\n')
                          .map((s) => s.trim())
                          .filter(Boolean),
                      })
                    }
                    className="w-full p-3 rounded-xl bg-[#0B0D10] border border-white/15 text-sm text-white"
                  />
                ) : (
                  <ul className="space-y-2">
                    {guide.partsAndMaterials.map((part) => {
                      const checked = checkedParts.includes(part);
                      return (
                        <li key={part}>
                          <label className="flex items-start gap-2.5 text-sm text-slate-200 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleItem(checkedParts, part, setCheckedParts)}
                              className="w-4 h-4 mt-0.5 accent-[#F97316] shrink-0"
                            />
                            <span className={checked ? 'line-through text-slate-500' : ''}>
                              {part}
                            </span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              <section className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-lg font-semibold text-white">6. Tools Required</h3>
                  <button
                    type="button"
                    disabled={Boolean(busyAction)}
                    onClick={() => handleRegenerateSection('tools', 'Tools Required')}
                    className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-[#F97316] disabled:opacity-50 print:hidden cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Regenerate
                  </button>
                </div>
                {editMode ? (
                  <textarea
                    rows={4}
                    value={guide.toolsRequired.map((t) => t.name).join('\n')}
                    onChange={(e) =>
                      setGuide({
                        ...guide,
                        toolsRequired: e.target.value
                          .split('\n')
                          .map((s) => s.trim())
                          .filter(Boolean)
                          .map((name) => ({ name, status: 'confirmed' as const, notes: '' })),
                      })
                    }
                    placeholder="One tool per line"
                    className="w-full p-3 rounded-xl bg-[#0B0D10] border border-white/15 text-sm text-white"
                  />
                ) : (
                  <ul className="space-y-2">
                    {guide.toolsRequired.map((tool, idx) => {
                      const checked = checkedTools.includes(tool.name);
                      return (
                        <li key={`${tool.name}-${idx}`}>
                          <label className="flex items-start gap-2.5 text-sm text-slate-200 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleItem(checkedTools, tool.name, setCheckedTools)}
                              className="w-4 h-4 mt-0.5 accent-[#F97316] shrink-0"
                            />
                            <div className="space-y-0.5">
                              <div className={checked ? 'line-through text-slate-500' : ''}>
                                <span className="font-medium text-white">{tool.name}</span>{' '}
                                <span className="text-xs text-slate-400">
                                  · {tool.status === 'confirmed' ? 'Confirmed used' : 'Suggested'}
                                </span>
                              </div>
                              {tool.notes && (
                                <div className="text-xs text-slate-400">{tool.notes}</div>
                              )}
                            </div>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </div>

            {/* 7. Step-by-Step Repair Instructions */}
            <section className="space-y-4 pt-6 border-t border-white/10">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-lg font-semibold text-white">
                  7. Step-by-Step Repair Instructions
                </h3>
                <button
                  type="button"
                  disabled={Boolean(busyAction)}
                  onClick={() => handleRegenerateSection('steps', 'Repair Steps')}
                  className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-[#F97316] disabled:opacity-50 print:hidden cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  Regenerate
                </button>
              </div>

              {renderPlacedPhotos('before-steps')}

              <ol className="space-y-4">
                {guide.steps.map((step, idx) => {
                  const done = checkedSteps.includes(step.stepNumber);
                  return (
                    <li
                      key={step.stepNumber}
                      className="rounded-xl bg-[#0B0D10] border border-white/10 p-4 sm:p-5 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <label className="flex items-start gap-3 cursor-pointer flex-1">
                          <input
                            type="checkbox"
                            checked={done}
                            onChange={() =>
                              toggleItem(checkedSteps, step.stepNumber, setCheckedSteps)
                            }
                            className="w-4 h-4 mt-1 accent-[#F97316] shrink-0"
                          />
                          {editMode ? (
                            <input
                              type="text"
                              value={step.heading}
                              onChange={(e) => {
                                const next = [...guide.steps];
                                next[idx] = { ...step, heading: e.target.value };
                                setGuide({ ...guide, steps: next });
                              }}
                              className="flex-1 p-1.5 rounded-lg bg-[#131720] border border-white/15 text-sm font-semibold text-white"
                            />
                          ) : (
                            <h4
                              className={`text-base font-semibold ${
                                done ? 'line-through text-slate-500' : 'text-white'
                              }`}
                            >
                              <span className="tabular-nums text-[#F97316] mr-1.5">
                                Step {step.stepNumber}.
                              </span>
                              {step.heading}
                            </h4>
                          )}
                        </label>
                      </div>

                      {editMode ? (
                        <div className="space-y-2 pl-7">
                          <textarea
                            rows={3}
                            value={step.explanation}
                            onChange={(e) => {
                              const next = [...guide.steps];
                              next[idx] = { ...step, explanation: e.target.value };
                              setGuide({ ...guide, steps: next });
                            }}
                            className="w-full p-2.5 rounded-lg bg-[#131720] border border-white/15 text-sm text-white"
                          />
                          <input
                            type="text"
                            value={step.precautions}
                            onChange={(e) => {
                              const next = [...guide.steps];
                              next[idx] = { ...step, precautions: e.target.value };
                              setGuide({ ...guide, steps: next });
                            }}
                            placeholder="Precautions (optional)"
                            className="w-full p-2 rounded-lg bg-[#131720] border border-white/15 text-xs text-amber-200"
                          />
                          <input
                            type="text"
                            value={step.installationDetails}
                            onChange={(e) => {
                              const next = [...guide.steps];
                              next[idx] = { ...step, installationDetails: e.target.value };
                              setGuide({ ...guide, steps: next });
                            }}
                            placeholder="Installation details (optional)"
                            className="w-full p-2 rounded-lg bg-[#131720] border border-white/15 text-xs text-slate-200"
                          />
                        </div>
                      ) : (
                        <div className="pl-7 space-y-2">
                          <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-line">
                            {step.explanation}
                          </p>
                          {step.precautions && (
                            <p className="text-xs text-amber-200/90 leading-relaxed">
                              <span className="font-semibold">Precaution:</span> {step.precautions}
                            </p>
                          )}
                          {step.installationDetails && (
                            <p className="text-xs text-slate-400 leading-relaxed">
                              <span className="font-semibold text-slate-300">
                                Installation detail:
                              </span>{' '}
                              {step.installationDetails}
                            </p>
                          )}
                        </div>
                      )}

                      {renderPlacedPhotos(`after-step-${step.stepNumber}`)}
                    </li>
                  );
                })}
              </ol>

              {renderPlacedPhotos('after-steps')}

              {photos.length === 0 && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 text-xs text-blue-400 hover:text-blue-300 print:hidden cursor-pointer"
                >
                  <ImageIcon className="w-4 h-4" />
                  Add your repair photos between steps
                </button>
              )}
            </section>

            {/* 8. Final Checks */}
            <section className="space-y-3 pt-6 border-t border-white/10">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-lg font-semibold text-white">8. Final Checks</h3>
                <button
                  type="button"
                  disabled={Boolean(busyAction)}
                  onClick={() => handleRegenerateSection('finalChecks', 'Final Checks')}
                  className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-[#F97316] disabled:opacity-50 print:hidden cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  Regenerate
                </button>
              </div>
              <ul className="space-y-2">
                {guide.finalChecks.map((chk, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-300">
                    <CheckCircle2
                      className={`w-4 h-4 mt-0.5 shrink-0 ${
                        chk.status === 'confirmed' ? 'text-emerald-400' : 'text-slate-500'
                      }`}
                    />
                    <div>
                      <span>{chk.text}</span>{' '}
                      <span className="text-xs text-slate-400">
                        · {chk.status === 'confirmed' ? 'Confirmed performed' : 'Recommended check'}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            {/* 9. Repair Results */}
            <section className="space-y-2.5 pt-6 border-t border-white/10">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-lg font-semibold text-white">9. Repair Results</h3>
                <button
                  type="button"
                  disabled={Boolean(busyAction)}
                  onClick={() => handleRegenerateSection('results', 'Repair Results')}
                  className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-[#F97316] disabled:opacity-50 print:hidden cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  Regenerate
                </button>
              </div>
              {editMode ? (
                <textarea
                  rows={3}
                  value={guide.repairResults}
                  onChange={(e) => setGuide({ ...guide, repairResults: e.target.value })}
                  className="w-full p-3 rounded-xl bg-[#0B0D10] border border-white/15 text-sm text-white leading-relaxed"
                />
              ) : (
                <p className="text-sm sm:text-[15px] text-slate-300 leading-relaxed whitespace-pre-line max-w-3xl">
                  {guide.repairResults}
                </p>
              )}
            </section>

            {/* 10. Helpful Tips */}
            <section className="space-y-2.5 pt-6 border-t border-white/10">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-lg font-semibold text-white">10. Helpful Tips</h3>
                <button
                  type="button"
                  disabled={Boolean(busyAction)}
                  onClick={() => handleRegenerateSection('tips', 'Helpful Tips')}
                  className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-[#F97316] disabled:opacity-50 print:hidden cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  Regenerate
                </button>
              </div>
              {editMode ? (
                <textarea
                  rows={4}
                  value={guide.helpfulTips.join('\n')}
                  onChange={(e) =>
                    setGuide({
                      ...guide,
                      helpfulTips: e.target.value
                        .split('\n')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                  placeholder="One helpful tip per line"
                  className="w-full p-3 rounded-xl bg-[#0B0D10] border border-white/15 text-sm text-white leading-relaxed"
                />
              ) : (
                <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-300 leading-relaxed">
                  {guide.helpfulTips.map((tip, idx) => (
                    <li key={idx}>{tip}</li>
                  ))}
                </ul>
              )}
            </section>

            {/* 11. Frequently Asked Questions */}
            <section className="space-y-3 pt-6 border-t border-white/10">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-lg font-semibold text-white">11. Frequently Asked Questions</h3>
                <button
                  type="button"
                  disabled={Boolean(busyAction)}
                  onClick={() => handleRegenerateSection('faqs', 'FAQs')}
                  className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-[#F97316] disabled:opacity-50 print:hidden cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  Regenerate
                </button>
              </div>
              <div className="space-y-3">
                {guide.faqs.map((faq, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl bg-[#0B0D10] border border-white/10 p-4 space-y-1.5"
                  >
                    {editMode ? (
                      <>
                        <input
                          type="text"
                          value={faq.question}
                          onChange={(e) => {
                            const next = [...guide.faqs];
                            next[idx] = { ...faq, question: e.target.value };
                            setGuide({ ...guide, faqs: next });
                          }}
                          className="w-full p-2 rounded-lg bg-[#131720] border border-white/15 text-sm font-semibold text-white"
                        />
                        <textarea
                          rows={2}
                          value={faq.answer}
                          onChange={(e) => {
                            const next = [...guide.faqs];
                            next[idx] = { ...faq, answer: e.target.value };
                            setGuide({ ...guide, faqs: next });
                          }}
                          className="w-full p-2 rounded-lg bg-[#131720] border border-white/15 text-sm text-slate-200"
                        />
                      </>
                    ) : (
                      <>
                        <h4 className="text-sm font-semibold text-white">{faq.question}</h4>
                        <p className="text-sm text-slate-300 leading-relaxed">{faq.answer}</p>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </section>

            {/* SEO Publishing Pack */}
            {guide.seoPack && (
              <section className="space-y-4 pt-6 border-t border-white/10 print:hidden">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Globe className="w-5 h-5 text-blue-400" />
                    <h3 className="text-lg font-semibold text-white">
                      Website Publishing &amp; SEO Pack
                    </h3>
                  </div>
                  <button
                    type="button"
                    disabled={Boolean(busyAction)}
                    onClick={() =>
                      void runRewriteAction(
                        'generate-seo',
                        { action: 'generate-seo', guide, originalDescription: input.description },
                        'Refreshed SEO Publishing Pack.',
                      )
                    }
                    className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-[#F97316] disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Regenerate
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="p-3.5 rounded-xl bg-[#0B0D10] border border-white/10 space-y-1">
                    <div className="text-slate-400">SEO Title</div>
                    <div className="text-sm font-semibold text-white">{guide.seoPack.seoTitle}</div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#0B0D10] border border-white/10 space-y-1">
                    <div className="text-slate-400">Suggested URL Slug</div>
                    <div className="text-sm font-mono text-blue-300">
                      /guides/{guide.seoPack.urlSlug}
                    </div>
                  </div>
                  <div className="md:col-span-2 p-3.5 rounded-xl bg-[#0B0D10] border border-white/10 space-y-1">
                    <div className="text-slate-400">Meta Description</div>
                    <div className="text-sm text-slate-200">{guide.seoPack.metaDescription}</div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#0B0D10] border border-white/10 space-y-1">
                    <div className="text-slate-400">H1 Heading</div>
                    <div className="text-sm font-medium text-white">{guide.seoPack.h1Heading}</div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#0B0D10] border border-white/10 space-y-1">
                    <div className="text-slate-400">Article Excerpt</div>
                    <div className="text-sm text-slate-300">{guide.seoPack.articleExcerpt}</div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#0B0D10] border border-white/10 space-y-1.5">
                    <div className="text-slate-400">H2 / H3 Heading Outline</div>
                    <ul className="list-disc pl-4 space-y-1 text-slate-300">
                      {guide.seoPack.outlineHeadings.map((h, i) => (
                        <li key={i}>{h}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#0B0D10] border border-white/10 space-y-1.5">
                    <div className="text-slate-400">Natural Keywords &amp; Alt-Text Ideas</div>
                    <div className="text-slate-200">
                      {guide.seoPack.naturalKeywords.join(', ')}
                    </div>
                    <ul className="list-disc pl-4 space-y-1 text-slate-400 pt-1">
                      {guide.seoPack.imageAltSuggestions.map((alt, i) => (
                        <li key={i}>{alt}</li>
                      ))}
                    </ul>
                  </div>

                  {guide.seoPack.internalLinks.length > 0 && (
                    <div className="md:col-span-2 p-3.5 rounded-xl bg-[#0B0D10] border border-white/10 space-y-2">
                      <div className="text-slate-400">Relevant Internal Link Suggestions</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {guide.seoPack.internalLinks.map((lnk, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => onNavigatePath?.(lnk.path)}
                            className="flex items-start justify-between gap-2 p-2.5 rounded-lg bg-[#131720] hover:bg-[#1D2432] border border-white/10 text-left cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-blue-300 truncate">
                                {lnk.anchorText}
                              </div>
                              <div className="text-[11px] text-slate-400 truncate">
                                {lnk.path} · {lnk.reason}
                              </div>
                            </div>
                            <ExternalLink className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </section>
            )}
          </article>
        </div>
      )}

      {/* Empty Hint State */}
      {!guide && !generating && (
        <div className="bg-[#131720] border border-white/10 rounded-2xl p-6 text-center space-y-2 print:hidden">
          <Wrench className="w-8 h-8 text-[#F97316] mx-auto" />
          <h2 className="text-base font-semibold text-white">Ready to Document a Repair?</h2>
          <p className="text-xs sm:text-sm text-slate-400 max-w-xl mx-auto">
            Paste a quick summary of what went wrong and what you replaced — or click{' '}
            <button
              type="button"
              onClick={() => setInput(EXAMPLE_INPUT)}
              className="text-[#F97316] hover:underline font-medium cursor-pointer"
            >
              Load Example
            </button>{' '}
            to test the 2016 Chevrolet Malibu P0455 EVAP canister guide.
          </p>
        </div>
      )}
    </div>
  );
}
