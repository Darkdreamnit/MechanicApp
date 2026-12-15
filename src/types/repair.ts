export type ProblemCategory =
  | 'Engine'
  | 'Transmission'
  | 'Electrical'
  | 'Brakes'
  | 'Suspension'
  | 'AC/Heating';

export const PROBLEM_CATEGORIES: ProblemCategory[] = [
  'Engine',
  'Transmission',
  'Electrical',
  'Brakes',
  'Suspension',
  'AC/Heating',
];

export type ProblemSeverity = 'Low' | 'Medium' | 'High' | 'Safety Critical';

export const PROBLEM_SEVERITIES: ProblemSeverity[] = [
  'Low',
  'Medium',
  'High',
  'Safety Critical',
];

export type GuideDifficulty = 'Beginner' | 'Intermediate' | 'Advanced';

export const GUIDE_DIFFICULTIES: GuideDifficulty[] = [
  'Beginner',
  'Intermediate',
  'Advanced',
];

export type EstimatedTime =
  | '15-30 mins'
  | '30-60 mins'
  | '1-2 hours'
  | '2-4 hours'
  | 'Half day+';

export const ESTIMATED_TIMES: EstimatedTime[] = [
  '15-30 mins',
  '30-60 mins',
  '1-2 hours',
  '2-4 hours',
  'Half day+',
];

/**
 * Synchronized validation limits matching firebase-blueprint.json & firestore.rules.
 */
export const VALIDATION_LIMITS = {
  idPattern: /^[a-zA-Z0-9_-]+$/,
  idMax: 128,
  usernameMin: 2,
  usernameMax: 40,
  bioMax: 300,
  photoUrlMax: 500,
  makeMax: 50,
  modelMax: 60,
  engineMax: 80,
  trimMax: 60,
  nicknameMax: 60,
  problemTitleMin: 4,
  problemTitleMax: 140,
  symptomsMax: 400,
  dtcCodesMax: 8,
  guideTitleMin: 5,
  guideTitleMax: 140,
  summaryMax: 500,
  toolsMax: 25,
  partsMax: 25,
  stepsMax: 30,
  photosMax: 10,
  commentMin: 2,
  commentMax: 600,
  announcementMax: 240,
} as const;

export interface UserPublicProfile {
  uid: string;
  username: string;
  photoUrl: string;
  bio: string;
  reputationScore: number;
  guidesCount: number;
  isVerifiedMechanic: boolean;
  isSuspended: boolean;
  joinedAt: string;
  updatedAt: string;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  emailVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminRole {
  uid: string;
  email: string;
  grantedBy: string;
  createdAt: string;
}

export interface ModeratorRole {
  uid: string;
  username: string;
  grantedBy: string;
  createdAt: string;
}

export interface GarageCar {
  id: string;
  ownerId: string;
  vehicleId: string;
  year: number;
  make: string;
  model: string;
  engine: string;
  nickname: string;
  mileage: number;
  createdAt: string;
  updatedAt: string;
}

export interface Vehicle {
  id: string;
  year: number;
  make: string;
  model: string;
  engine: string;
  trim: string;
  bodyStyle: string;
  problemCount: number;
  guideCount: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface Problem {
  id: string;
  vehicleId: string;
  category: ProblemCategory;
  title: string;
  symptoms: string;
  dtcCodes: string[];
  severity: ProblemSeverity;
  fixCount: number;
  createdBy: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface GuideStep {
  stepNumber: number;
  title: string;
  instruction: string;
}

export interface GuidePhoto {
  url: string;
  caption: string;
}

export interface RepairGuide {
  id: string;
  vehicleId: string;
  problemId: string;
  vehicleLabel: string;
  problemTitle: string;
  category: ProblemCategory;
  authorId: string;
  authorName: string;
  authorPhotoUrl: string;
  authorReputation: number;
  authorVerified: boolean;
  title: string;
  summary: string;
  difficulty: GuideDifficulty;
  estimatedTime: EstimatedTime;
  tools: string[];
  parts: string[];
  steps: GuideStep[];
  photos: GuidePhoto[];
  ratingSum: number;
  ratingCount: number;
  averageRating: number;
  helpfulCount: number;
  commentCount: number;
  isVerifiedGuide: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface GuideVote {
  id: string;
  guideId: string;
  voterId: string;
  stars: number;
  helpful: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface GuideComment {
  id: string;
  guideId: string;
  authorId: string;
  authorName: string;
  authorVerified: boolean;
  body: string;
  isQuestion: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SiteSettings {
  announcement: string;
  allowCommunityVehicles: boolean;
  maintenanceNotice: boolean;
  updatedBy: string;
  updatedAt: string;
}
