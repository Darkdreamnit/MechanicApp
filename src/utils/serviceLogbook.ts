import {
  type GarageCar,
  type Problem,
  type RepairGuide,
  SERVICE_INTERVAL_PRESETS,
  type ServiceLog,
  type ServicePreset,
  type ServiceType,
  type Vehicle,
} from '../types/repair';
import { resolveCatalogVehicleForGarageCar } from './vehicleMatching';

export type IntervalStatusKind = 'overdue' | 'due_soon' | 'ok' | 'untracked';

export interface GuideMatchResult {
  guide: RepairGuide | null;
  problem: Problem | null;
  matchScope: 'exact_vehicle' | 'similar_vehicle' | 'vehicle_problem' | 'none';
}

export interface ServiceIntervalStatus {
  preset: ServicePreset;
  latestLog: ServiceLog | null;
  intervalMiles: number;
  intervalMonths: number;
  nextDueMileage: number | null;
  milesRemaining: number | null;
  nextDueDateIso: string | null;
  daysRemaining: number | null;
  status: IntervalStatusKind;
  statusSummary: string;
  guideMatch: GuideMatchResult;
}

export interface CarDueAlert {
  car: GarageCar;
  matchedVehicle: Vehicle | null;
  interval: ServiceIntervalStatus;
}

const SERVICE_KEYWORDS: Record<
  Exclude<ServiceType, 'other'>,
  { keywords: string[]; preferredCategories: string[] }
> = {
  oil_change: {
    keywords: ['oil change', 'engine oil', 'oil dilution', 'oil separator', 'oil leak', 'oil'],
    preferredCategories: ['Engine', 'Maintenance'],
  },
  oil_filter: {
    keywords: ['oil filter', 'oil change', 'filter housing', 'engine oil'],
    preferredCategories: ['Engine', 'Maintenance'],
  },
  air_filter: {
    keywords: ['air filter', 'intake filter', 'air box', 'intake'],
    preferredCategories: ['Engine', 'Maintenance'],
  },
  cabin_filter: {
    keywords: ['cabin filter', 'cabin air', 'pollen filter', 'hvac filter', 'ac odor'],
    preferredCategories: ['Maintenance', 'Interior'],
  },
  spark_plugs: {
    keywords: ['spark plug', 'ignition coil', 'coil pack', 'misfire', 'ngk', 'plugs'],
    preferredCategories: ['Engine', 'Maintenance'],
  },
  brake_pads: {
    keywords: ['brake pad', 'rotor', 'brake squeal', 'brake grinding', 'caliper'],
    preferredCategories: ['Brakes', 'Maintenance'],
  },
  brake_fluid: {
    keywords: ['brake fluid', 'brake bleed', 'bleed brake', 'brake booster', 'caliper', 'brake'],
    preferredCategories: ['Brakes', 'Maintenance'],
  },
  coolant: {
    keywords: ['coolant', 'thermostat', 'water pump', 'radiator', 'overheat', 'antifreeze'],
    preferredCategories: ['Cooling Systems', 'Engine', 'Maintenance'],
  },
  dsg_service: {
    keywords: ['dsg', 'transmission fluid', 'atf', 'mechatronic', 'gearbox', 'transmission', 'cvt'],
    preferredCategories: ['Transmission', 'Maintenance'],
  },
  tires: {
    keywords: ['tire', 'rotation', 'tread', 'alignment', 'wheel balance', 'tpms'],
    preferredCategories: ['Suspension', 'Maintenance'],
  },
  battery: {
    keywords: ['battery', 'alternator', 'charging', 'voltage', 'no start', 'parasitic'],
    preferredCategories: ['Electrical', 'Maintenance'],
  },
  belts_hoses: {
    keywords: ['serpentine belt', 'drive belt', 'tensioner', 'coolant hose', 'belt', 'hose'],
    preferredCategories: ['Engine', 'Cooling Systems', 'Maintenance'],
  },
  timing_service: {
    keywords: ['timing chain', 'timing belt', 'tensioner', 'timing', 'cam phase', 'p0016'],
    preferredCategories: ['Engine'],
  },
};

function addMonthsToDateIso(dateIso: string, months: number): string | null {
  if (!dateIso || months <= 0) return null;
  const parsed = new Date(`${dateIso}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return null;
  parsed.setUTCMonth(parsed.getUTCMonth() + months);
  return parsed.toISOString().slice(0, 10);
}

function diffDaysFromToday(targetIso: string): number | null {
  const target = new Date(`${targetIso}T12:00:00Z`);
  if (Number.isNaN(target.getTime())) return null;
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 12, 0, 0);
  return Math.round((target.getTime() - todayUtc) / (1000 * 60 * 60 * 24));
}

function scoreTextForService(
  text: string,
  category: string,
  serviceType: Exclude<ServiceType, 'other'>,
): number {
  const lower = text.toLowerCase();
  const spec = SERVICE_KEYWORDS[serviceType];
  let score = 0;

  spec.keywords.forEach((kw, idx) => {
    if (lower.includes(kw)) {
      score += idx === 0 ? 12 : idx <= 2 ? 8 : 4;
    }
  });

  if (score > 0 && spec.preferredCategories.includes(category)) {
    score += 3;
  }
  return score;
}

export function findMatchingGuideForService(
  car: GarageCar,
  serviceType: ServiceType,
  catalogVehicles: Vehicle[],
  problems: Problem[],
  guides: RepairGuide[],
): GuideMatchResult {
  const matchedVehicle = resolveCatalogVehicleForGarageCar(car, catalogVehicles);
  if (serviceType === 'other') {
    const vehicleGuide = matchedVehicle
      ? guides.find((g) => g.vehicleId === matchedVehicle.id) || null
      : null;
    return {
      guide: vehicleGuide,
      problem: null,
      matchScope: vehicleGuide ? 'exact_vehicle' : 'none',
    };
  }

  // 1. Exact vehicle guide match
  if (matchedVehicle) {
    const vehicleGuides = guides.filter((g) => g.vehicleId === matchedVehicle.id);
    let bestGuide: RepairGuide | null = null;
    let bestScore = 0;
    for (const g of vehicleGuides) {
      const text = `${g.title} ${g.problemTitle} ${g.summary} ${g.parts.join(' ')} ${g.tools.join(' ')}`;
      const score = scoreTextForService(text, g.category, serviceType);
      if (score > bestScore) {
        bestScore = score;
        bestGuide = g;
      }
    }
    if (bestGuide && bestScore >= 4) {
      return { guide: bestGuide, problem: null, matchScope: 'exact_vehicle' };
    }
  }

  // 2. Similar vehicle guide match across WrenchItGuide
  let bestSimilar: RepairGuide | null = null;
  let bestSimilarScore = 0;
  for (const g of guides) {
    const text = `${g.title} ${g.problemTitle} ${g.summary} ${g.parts.join(' ')}`;
    let score = scoreTextForService(text, g.category, serviceType);
    if (score >= 8) {
      if (g.vehicleLabel.toLowerCase().includes(car.make.toLowerCase())) {
        score += 4;
      }
      if (score > bestSimilarScore) {
        bestSimilarScore = score;
        bestSimilar = g;
      }
    }
  }
  if (bestSimilar) {
    return { guide: bestSimilar, problem: null, matchScope: 'similar_vehicle' };
  }

  // 3. Matching catalog problem on the exact vehicle (even if no guide posted yet)
  if (matchedVehicle) {
    const vehicleProblems = problems.filter((p) => p.vehicleId === matchedVehicle.id);
    let bestProb: Problem | null = null;
    let bestProbScore = 0;
    for (const p of vehicleProblems) {
      const text = `${p.title} ${p.symptoms} ${p.dtcCodes.join(' ')}`;
      const score = scoreTextForService(text, p.category, serviceType);
      if (score > bestProbScore) {
        bestProbScore = score;
        bestProb = p;
      }
    }
    if (bestProb && bestProbScore >= 4) {
      return { guide: null, problem: bestProb, matchScope: 'vehicle_problem' };
    }
  }

  return { guide: null, problem: null, matchScope: 'none' };
}

export function sortServiceLogsNewestFirst(logs: ServiceLog[]): ServiceLog[] {
  return [...logs].sort((a, b) => {
    const dateDiff = b.serviceDate.localeCompare(a.serviceDate);
    if (dateDiff !== 0) return dateDiff;
    const mileDiff = b.mileage - a.mileage;
    if (mileDiff !== 0) return mileDiff;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

export function computeCarServiceIntervals(
  car: GarageCar,
  carLogs: ServiceLog[],
  catalogVehicles: Vehicle[],
  problems: Problem[],
  guides: RepairGuide[],
): ServiceIntervalStatus[] {
  const orderedLogs = sortServiceLogsNewestFirst(carLogs);

  return SERVICE_INTERVAL_PRESETS.map((preset) => {
    const latestLog = orderedLogs.find((l) => l.serviceType === preset.type) || null;
    const intervalMiles =
      latestLog && latestLog.intervalMiles > 0
        ? latestLog.intervalMiles
        : preset.defaultIntervalMiles;
    const intervalMonths =
      latestLog && latestLog.intervalMonths > 0
        ? latestLog.intervalMonths
        : preset.defaultIntervalMonths;

    const guideMatch = findMatchingGuideForService(
      car,
      preset.type,
      catalogVehicles,
      problems,
      guides,
    );

    if (!latestLog) {
      return {
        preset,
        latestLog: null,
        intervalMiles,
        intervalMonths,
        nextDueMileage: null,
        milesRemaining: null,
        nextDueDateIso: null,
        daysRemaining: null,
        status: 'untracked',
        statusSummary: `Every ${intervalMiles.toLocaleString()} mi`,
        guideMatch,
      };
    }

    const nextDueMileage =
      intervalMiles > 0 ? latestLog.mileage + intervalMiles : null;
    const milesRemaining =
      nextDueMileage !== null ? nextDueMileage - car.mileage : null;
    const nextDueDateIso =
      intervalMonths > 0 ? addMonthsToDateIso(latestLog.serviceDate, intervalMonths) : null;
    const daysRemaining = nextDueDateIso ? diffDaysFromToday(nextDueDateIso) : null;

    const dueSoonWindow = Math.min(
      preset.dueSoonMilesWindow,
      Math.max(400, Math.round(intervalMiles * 0.15)),
    );

    let status: IntervalStatusKind = 'ok';
    let statusSummary = '';

    const isMileageOverdue = milesRemaining !== null && milesRemaining <= 0;
    const isDateOverdue = daysRemaining !== null && daysRemaining <= 0;
    const isMileageDueSoon =
      milesRemaining !== null && milesRemaining > 0 && milesRemaining <= dueSoonWindow;
    const isDateDueSoon =
      daysRemaining !== null && daysRemaining > 0 && daysRemaining <= 30;

    if (isMileageOverdue || isDateOverdue) {
      status = 'overdue';
      if (isMileageOverdue && milesRemaining !== null) {
        statusSummary =
          milesRemaining === 0
            ? 'Due now'
            : `Overdue ${Math.abs(milesRemaining).toLocaleString()} mi`;
      } else {
        statusSummary = 'Overdue by date';
      }
    } else if (isMileageDueSoon || isDateDueSoon) {
      status = 'due_soon';
      if (isMileageDueSoon && milesRemaining !== null) {
        statusSummary = `Due in ${milesRemaining.toLocaleString()} mi`;
      } else if (daysRemaining !== null) {
        statusSummary = `Due in ${daysRemaining}d`;
      } else {
        statusSummary = 'Due soon';
      }
    } else if (milesRemaining !== null) {
      status = 'ok';
      statusSummary = `${milesRemaining.toLocaleString()} mi left`;
    } else {
      status = 'ok';
      statusSummary = 'Up to date';
    }

    return {
      preset,
      latestLog,
      intervalMiles,
      intervalMonths,
      nextDueMileage,
      milesRemaining,
      nextDueDateIso,
      daysRemaining,
      status,
      statusSummary,
      guideMatch,
    };
  });
}

export function collectDueGarageAlerts(
  garageCars: GarageCar[],
  allLogs: ServiceLog[],
  catalogVehicles: Vehicle[],
  problems: Problem[],
  guides: RepairGuide[],
): CarDueAlert[] {
  const alerts: CarDueAlert[] = [];

  for (const car of garageCars) {
    const matchedVehicle = resolveCatalogVehicleForGarageCar(car, catalogVehicles);
    const carLogs = allLogs.filter((l) => l.garageCarId === car.id);
    const intervals = computeCarServiceIntervals(
      car,
      carLogs,
      catalogVehicles,
      problems,
      guides,
    );
    for (const interval of intervals) {
      if (interval.status === 'overdue' || interval.status === 'due_soon') {
        alerts.push({ car, matchedVehicle, interval });
      }
    }
  }

  return alerts.sort((a, b) => {
    const rank = (s: IntervalStatusKind) => (s === 'overdue' ? 0 : s === 'due_soon' ? 1 : 2);
    const rankDiff = rank(a.interval.status) - rank(b.interval.status);
    if (rankDiff !== 0) return rankDiff;
    const aMiles = a.interval.milesRemaining ?? 999999;
    const bMiles = b.interval.milesRemaining ?? 999999;
    return aMiles - bMiles;
  });
}
