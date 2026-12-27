export type GuideWriterOutputStyle =
  | 'quick'
  | 'detailed'
  | 'professional'
  | 'first-person'
  | 'beginner';

export type GuideWriterPerspective = 'first-person' | 'third-person';

export type GuideWriterPhotoStage =
  | 'original-problem'
  | 'damaged-component'
  | 'parts-removed'
  | 'replacement-part'
  | 'installation-progress'
  | 'completed-repair';

export type GuideWriterSectionKey =
  | 'overview'
  | 'symptoms'
  | 'diagnosis'
  | 'parts'
  | 'tools'
  | 'steps'
  | 'finalChecks'
  | 'results'
  | 'tips'
  | 'faqs'
  | 'seoPack';

export type GuideWriterRewriteAction =
  | 'regenerate-section'
  | 'shorten-steps'
  | 'expand-steps'
  | 'convert-first-person'
  | 'convert-third-person'
  | 'change-style'
  | 'custom'
  | 'more-titles'
  | 'generate-seo';

export interface GuideWriterStyleOption {
  id: GuideWriterOutputStyle;
  label: string;
  description: string;
}

export const GUIDE_WRITER_STYLES: GuideWriterStyleOption[] = [
  {
    id: 'quick',
    label: 'Quick Repair Guide',
    description: 'Short, direct instructions for straightforward repairs.',
  },
  {
    id: 'detailed',
    label: 'Detailed DIY Guide',
    description: 'More explanation, practical context, and thorough steps.',
  },
  {
    id: 'professional',
    label: 'Professional Repair Article',
    description: 'Polished editorial article ready to publish on a website.',
  },
  {
    id: 'first-person',
    label: 'First-Person Repair Experience',
    description: 'Personal account describing how you completed the repair.',
  },
  {
    id: 'beginner',
    label: 'Beginner-Friendly Guide',
    description: 'Plain language that explains terms for newer DIYers.',
  },
];

export const AUTOMOTIVE_REPAIR_CATEGORIES = [
  'Engine repairs',
  'Electrical repairs',
  'Suspension repairs',
  'Brake repairs',
  'Exhaust repairs',
  'Fuel system repairs',
  'EVAP system repairs',
  'Cooling system repairs',
  'Transmission repairs',
  'HVAC repairs',
  'Diagnostic troubleshooting',
  'Sensor replacement',
  'Routine maintenance',
] as const;

export const GENERAL_REPAIR_CATEGORIES = [
  'Home plumbing',
  'Electrical projects',
  'Appliance repairs',
  'Small engine repairs',
  'Equipment maintenance',
  'General DIY repairs',
] as const;

export const ALL_REPAIR_CATEGORIES = [
  ...AUTOMOTIVE_REPAIR_CATEGORIES,
  ...GENERAL_REPAIR_CATEGORIES,
] as const;

export type RepairGuideCategory = (typeof ALL_REPAIR_CATEGORIES)[number];

export const PHOTO_STAGE_LABELS: Record<GuideWriterPhotoStage, string> = {
  'original-problem': 'Original problem',
  'damaged-component': 'Damaged component',
  'parts-removed': 'Parts being removed',
  'replacement-part': 'Replacement part',
  'installation-progress': 'Installation progress',
  'completed-repair': 'Completed repair',
};

export const DESCRIPTION_PLACEHOLDER =
  'Example: I worked on a 2016 Chevrolet Malibu that had a P0455 check engine code. After diagnosing the issue, I discovered that the EVAP canister underneath the vehicle was damaged. I raised the vehicle, removed the old canister, installed a replacement, reconnected the lines, and cleared the trouble code.';

export interface RepairGuideFormInput {
  description: string;
  title: string;
  year: string;
  make: string;
  model: string;
  engine: string;
  category: RepairGuideCategory;
  symptoms: string;
  troubleCodes: string;
  partsReplaced: string;
  toolsUsed: string;
  additionalNotes: string;
  outputStyle: GuideWriterOutputStyle;
  seoMode: boolean;
}

export interface RepairGuidePhotoItem {
  id: string;
  dataUrl: string;
  fileName: string;
  stage: GuideWriterPhotoStage;
  caption: string;
  altText: string;
  placement: string; // 'before-steps' | 'after-step-1' | ... | 'after-steps'
}

export interface GuideAnalysis {
  whatWasWrong: string;
  symptomsReported: string[];
  diagnosticProcess: string;
  suspectedOrConfirmedCause: string;
  partsIdentified: string[];
  toolsMentioned: string[];
  proceduresDescribed: string[];
  finalOutcome: string;
  whatUserActuallyDid: string[];
  believedCauses: string[];
  additionalStepsSuggested: string[];
  missingInformation: string[];
}

export interface GuideToolItem {
  name: string;
  status: 'confirmed' | 'suggested';
  notes: string;
}

export interface GuideInstructionStep {
  stepNumber: number;
  heading: string;
  explanation: string;
  precautions: string;
  installationDetails: string;
}

export interface GuideCheckItem {
  text: string;
  status: 'confirmed' | 'recommended';
}

export interface GuideFaqItem {
  question: string;
  answer: string;
}

export interface GuideInternalLinkSuggestion {
  anchorText: string;
  path: string;
  reason: string;
}

export interface GuideSeoPack {
  seoTitle: string;
  metaDescription: string;
  urlSlug: string;
  h1Heading: string;
  outlineHeadings: string[];
  naturalKeywords: string[];
  internalLinks: GuideInternalLinkSuggestion[];
  articleExcerpt: string;
  imageAltSuggestions: string[];
}

export interface GeneratedRepairGuide {
  selectedTitle: string;
  titleSuggestions: string[];
  difficultyRating: 'Beginner' | 'Intermediate' | 'Advanced' | 'Varies by vehicle/model';
  difficultyReason: string;
  estimatedTime: string;
  estimatedTimeNote: string;
  metaDescription: string;
  seoKeywords: string[];
  perspective: GuideWriterPerspective;
  outputStyle: GuideWriterOutputStyle;
  category: string;
  analysis: GuideAnalysis;
  safetyReminders: string[];
  serviceManualNotice: string;
  repairOverview: string;
  equipmentInfo: {
    label: string;
    year: string;
    make: string;
    model: string;
    engine: string;
    category: string;
    troubleCodes: string;
    additionalDetails: string;
  };
  symptomsSummary: string;
  diagnosisSummary: string;
  partsAndMaterials: string[];
  toolsRequired: GuideToolItem[];
  steps: GuideInstructionStep[];
  finalChecks: GuideCheckItem[];
  repairResults: string;
  helpfulTips: string[];
  faqs: GuideFaqItem[];
  seoPack?: GuideSeoPack;
}

export interface SavedGuideWriterDraft {
  id: string;
  savedAt: string;
  input: RepairGuideFormInput;
  guide: GeneratedRepairGuide;
  photos: RepairGuidePhotoItem[];
  checkedParts: string[];
  checkedTools: string[];
  checkedSteps: number[];
}

export const INITIAL_REPAIR_WRITER_INPUT: RepairGuideFormInput = {
  description: '',
  title: '',
  year: '',
  make: '',
  model: '',
  engine: '',
  category: 'Diagnostic troubleshooting',
  symptoms: '',
  troubleCodes: '',
  partsReplaced: '',
  toolsUsed: '',
  additionalNotes: '',
  outputStyle: 'detailed',
  seoMode: false,
};
