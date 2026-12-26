import type { EstimatedTime, GuideDifficulty, ProblemCategory, ProblemSeverity } from '../types/repair';
import rawDiagnosticTopics from './diagnosticTopics.json';

export interface DiagnosticTopic {
  id: string;
  title: string;
  shortLabel: string;
  category: ProblemCategory;
  severity: ProblemSeverity;
  difficulty: GuideDifficulty;
  estimatedTime: EstimatedTime;
  warningLight?: string;
  component: string;
  keywords: string[];
  description: string;
  symptomsToLookFor: string[];
  possibleCauses: string[];
  diagnosticSteps: string[];
  possibleRepairs: string[];
  toolsRequired: string[];
  safetyWarning: string;
  whenToSeePro: string;
  sampleCodes: string[];
}

export const WARNING_LIGHTS = [
  { id: 'check-engine', label: 'Check Engine (MIL)', severity: 'Medium' as ProblemSeverity, topicId: 'check-engine-light' },
  { id: 'flashing-cel', label: 'Flashing Check Engine', severity: 'Safety Critical' as ProblemSeverity, topicId: 'engine-misfire' },
  { id: 'coolant-temp', label: 'Coolant Temp / Overheat', severity: 'Safety Critical' as ProblemSeverity, topicId: 'engine-overheating' },
  { id: 'battery-charge', label: 'Battery / Charging', severity: 'High' as ProblemSeverity, topicId: 'battery-problems' },
  { id: 'oil-pressure', label: 'Low Oil Pressure', severity: 'Safety Critical' as ProblemSeverity, topicId: 'oil-leaks' },
  { id: 'brake-abs', label: 'Brake / ABS Warning', severity: 'Safety Critical' as ProblemSeverity, topicId: 'brake-noises' },
] as const;

export const MECHANICAL_COMPONENTS = [
  'All',
  'Engine',
  'Cooling System',
  'Brakes',
  'Battery & Starting',
  'Transmission',
  'Fuel & Ignition',
  'Lubrication',
] as const;

export const DIAGNOSTIC_TOPICS: DiagnosticTopic[] = rawDiagnosticTopics as DiagnosticTopic[];
