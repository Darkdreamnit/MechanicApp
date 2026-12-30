import part1 from './obdCodeGuidesPart1.json';
import part2 from './obdCodeGuidesPart2.json';
import type { ProblemSeverity } from '../types/repair';

export interface ObdCodeFaq {
  question: string;
  answer: string;
}

export interface ObdCodeGuide {
  code: string;
  title: string;
  system: string;
  severity: ProblemSeverity;
  canDrive: string;
  summary: string;
  symptoms: string[];
  causes: string[];
  nextSteps: string[];
  tools: string[];
  safetyNote?: string;
  relatedCodes: string[];
  relatedTopics: string[];
  relatedTips: string[];
  faqs: ObdCodeFaq[];
}

export const OBD_CODE_GUIDES: Record<string, ObdCodeGuide> = {
  ...(part1 as Record<string, ObdCodeGuide>),
  ...(part2 as Record<string, ObdCodeGuide>),
};

export function getBundledObdGuide(code: string | null | undefined): ObdCodeGuide | null {
  if (!code) return null;
  return OBD_CODE_GUIDES[code.trim().toUpperCase()] || null;
}
