import {
  OBD_CODE_DICTIONARY,
  type Problem,
  type ProblemCategory,
  type RepairGuide,
  type Vehicle,
} from '../types/repair';

export type RelatedMatchType =
  | 'same-problem'
  | 'direct-code'
  | 'same-vehicle'
  | 'same-engine'
  | 'shared-code'
  | 'same-category';

export interface RelatedGuideMatch {
  guide: RepairGuide;
  reason: string;
  matchType: RelatedMatchType;
  score: number;
  dtcCodes: string[];
  vehicleLabel: string;
  compatibilityLabel?: string;
}

const GENERIC_ENGINE_TOKENS = new Set([
  'turbo',
  'turbocharged',
  'supercharged',
  'liter',
  'litre',
  'inline',
  'cylinder',
  'engine',
  'dohc',
  'sohc',
  'valve',
  'direct',
  'injection',
  'fuel',
  'flex',
  'hybrid',
  'gas',
  'gasoline',
  'auto',
  'automatic',
  'manual',
  'awd',
  'fwd',
  'rwd',
  '4wd',
  'quattro',
]);

function normalizeText(value: string): string {
  return value.trim().toLowerCase();
}

export function extractEngineTokens(engine: string | undefined): {
  displacement: string | null;
  codes: string[];
} {
  if (!engine) return { displacement: null, codes: [] };
  const lower = engine.toLowerCase();

  // Displacement e.g. 2.0l, 3.5l, 1.5l, 2.0t
  const dispMatch = lower.match(/\b(\d\.\d)\s*(?:l|t)?\b/);
  const displacement = dispMatch ? dispMatch[1] : null;

  // Specific engine family codes e.g. CAEB, EA888, L15B7, 2AR-FE, N20, EJ25
  const rawTokens = lower
    .replace(/[()/,·]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);

  const codes = rawTokens.filter((token) => {
    if (token.length < 3 || token.length > 10) return false;
    if (GENERIC_ENGINE_TOKENS.has(token)) return false;
    if (/^\d\.\d[lt]?$/.test(token)) return false;
    // Likely an engine code if it contains a digit or matches short family codes
    return /\d/.test(token) || /^(tfsi|fsi|tsi|tdi|vr6|hemi|ecoboost|vtec|boxer|b48|b58|n20|n54|n55)$/.test(token);
  });

  return { displacement, codes };
}

function getEngineAffinity(
  vehicleA: Vehicle | undefined,
  vehicleB: Vehicle | undefined,
): 'exact' | 'family' | 'displacement' | 'none' {
  if (!vehicleA || !vehicleB) return 'none';
  const engA = normalizeText(vehicleA.engine);
  const engB = normalizeText(vehicleB.engine);
  if (engA && engB && engA === engB) return 'exact';

  const tokensA = extractEngineTokens(vehicleA.engine);
  const tokensB = extractEngineTokens(vehicleB.engine);

  if (tokensA.codes.some((c) => tokensB.codes.includes(c))) {
    return 'family';
  }
  if (
    tokensA.displacement &&
    tokensB.displacement &&
    tokensA.displacement === tokensB.displacement
  ) {
    return 'displacement';
  }
  return 'none';
}

function inferCategoryFromCode(code: string): ProblemCategory | null {
  const upper = code.trim().toUpperCase();
  if (/^P0[0-6]/.test(upper) || /^P2/.test(upper)) return 'Engine';
  if (/^P0[7-9]/.test(upper)) return 'Transmission';
  if (/^C/.test(upper)) return 'Brakes';
  if (/^B/.test(upper) || /^U/.test(upper)) return 'Electrical';
  return null;
}

function qualityBonus(guide: RepairGuide): number {
  return (
    (guide.isVerifiedGuide ? 8 : 0) +
    Math.min(8, (guide.helpfulCount || 0) * 2) +
    Math.min(6, guide.averageRating || 0)
  );
}

function formatShortVehicle(vehicle: Vehicle | undefined, fallbackLabel: string): string {
  if (!vehicle) return fallbackLabel;
  return `${vehicle.year} ${vehicle.make} ${vehicle.model}`;
}

export function getRelatedGuidesForGuide(
  activeGuide: RepairGuide,
  guides: RepairGuide[],
  vehicles: Vehicle[],
  problems: Problem[],
  limit = 3,
): RelatedGuideMatch[] {
  if (guides.length <= 1) return [];

  const vehicleMap = new Map(vehicles.map((v) => [v.id, v]));
  const problemMap = new Map(problems.map((p) => [p.id, p]));

  const activeVehicle = vehicleMap.get(activeGuide.vehicleId);
  const activeProblem = problemMap.get(activeGuide.problemId);
  const activeCodes = new Set(
    (activeProblem?.dtcCodes || []).map((c) => c.trim().toUpperCase()).filter(Boolean),
  );

  const candidates: RelatedGuideMatch[] = [];

  for (const candidate of guides) {
    if (candidate.id === activeGuide.id) continue;
    if (candidate.moderationStatus === 'rejected') continue;

    const candVehicle = vehicleMap.get(candidate.vehicleId);
    const candProblem = problemMap.get(candidate.problemId);
    const candCodes = (candProblem?.dtcCodes || [])
      .map((c) => c.trim().toUpperCase())
      .filter(Boolean);
    const sharedCode = candCodes.find((c) => activeCodes.has(c)) || null;

    let score = 0;
    let reason = '';
    let matchType: RelatedMatchType = 'same-category';

    const sameProblem = candidate.problemId === activeGuide.problemId;
    const sameVehicle = candidate.vehicleId === activeGuide.vehicleId;
    const sameMake =
      Boolean(activeVehicle && candVehicle) &&
      normalizeText(activeVehicle!.make) === normalizeText(candVehicle!.make);
    const sameModel =
      sameMake &&
      normalizeText(activeVehicle!.model) === normalizeText(candVehicle!.model);
    const engineAffinity = getEngineAffinity(activeVehicle, candVehicle);
    const sameCategory = candidate.category === activeGuide.category;

    if (sameProblem) {
      score += 110;
      matchType = 'same-problem';
      reason = 'Alternative fix · Same issue';
    } else if (sameVehicle) {
      score += 78;
      matchType = 'same-vehicle';
      reason = sameCategory
        ? `Same vehicle · ${candidate.category}`
        : `Same vehicle · ${formatShortVehicle(candVehicle, candidate.vehicleLabel)}`;
    } else if (sameModel) {
      score += 56;
      matchType = 'same-vehicle';
      reason = `Same model · ${candVehicle!.make} ${candVehicle!.model}`;
    } else if (sameMake && (engineAffinity === 'exact' || engineAffinity === 'family')) {
      score += 48;
      matchType = 'same-engine';
      reason = `Same engine family · ${candVehicle!.make}`;
    } else if (sharedCode) {
      score += 40;
      matchType = 'shared-code';
      reason = `Shared code · ${sharedCode}`;
    } else if (sameMake && engineAffinity === 'displacement') {
      score += 32;
      matchType = 'same-engine';
      reason = `Similar engine · ${candVehicle!.make}`;
    } else if (engineAffinity === 'exact' || engineAffinity === 'family') {
      score += 24;
      matchType = 'same-engine';
      reason = `Matching engine spec`;
    } else if (sameCategory) {
      score += 16;
      matchType = 'same-category';
      reason = `Related ${candidate.category} fix`;
    }

    if (sharedCode && !sameProblem) {
      score += 20;
    }
    if (sameCategory && !sameProblem && !sameVehicle) {
      score += 8;
    }

    if (score === 0) continue;

    score += qualityBonus(candidate);

    candidates.push({
      guide: candidate,
      reason,
      matchType,
      score,
      dtcCodes: candCodes.slice(0, 3),
      vehicleLabel: formatShortVehicle(candVehicle, candidate.vehicleLabel),
    });
  }

  return candidates
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return b.guide.helpfulCount - a.guide.helpfulCount;
    })
    .slice(0, limit);
}

export function getRelatedGuidesForObdCode(
  activeCode: string | null,
  matchedProblems: Problem[],
  guides: RepairGuide[],
  vehicles: Vehicle[],
  problems: Problem[],
  anchorVehicle: Vehicle | null,
  limit = 3,
): RelatedGuideMatch[] {
  if (guides.length === 0) return [];

  const vehicleMap = new Map(vehicles.map((v) => [v.id, v]));
  const problemMap = new Map(problems.map((p) => [p.id, p]));
  const normalizedCode = (activeCode || '').trim().toUpperCase();
  const codeFamilyPrefix =
    normalizedCode.length >= 4 ? normalizedCode.slice(0, 4) : '';

  const directProblemIds = new Set(matchedProblems.map((p) => p.id));
  const targetVehicleIds = new Set(matchedProblems.map((p) => p.vehicleId));
  if (anchorVehicle) {
    targetVehicleIds.add(anchorVehicle.id);
  }
  const targetVehicles = Array.from(targetVehicleIds)
    .map((id) => vehicleMap.get(id))
    .filter((v): v is Vehicle => Boolean(v));

  const targetCategories = new Set(matchedProblems.map((p) => p.category));
  if (targetCategories.size === 0 && normalizedCode) {
    const inferred = inferCategoryFromCode(normalizedCode);
    if (inferred) targetCategories.add(inferred);
  }

  const candidates: RelatedGuideMatch[] = [];

  for (const guide of guides) {
    if (guide.moderationStatus === 'rejected') continue;
    const candVehicle = vehicleMap.get(guide.vehicleId);
    const candProblem = problemMap.get(guide.problemId);
    const candCodes = (candProblem?.dtcCodes || [])
      .map((c) => c.trim().toUpperCase())
      .filter(Boolean);

    let score = 0;
    let reason = '';
    let matchType: RelatedMatchType = 'same-category';

    const isDirect = directProblemIds.has(guide.problemId) || (
      Boolean(normalizedCode) && candCodes.includes(normalizedCode)
    );
    const sameVehicle = targetVehicleIds.has(guide.vehicleId);
    const familyCodeMatch =
      Boolean(codeFamilyPrefix) &&
      candCodes.some((c) => c.startsWith(codeFamilyPrefix) && c !== normalizedCode);

    let bestEngineAffinity: 'exact' | 'family' | 'displacement' | 'none' = 'none';
    let sameMake = false;
    let sameModel = false;

    for (const tv of targetVehicles) {
      if (!candVehicle) break;
      const affinity = getEngineAffinity(tv, candVehicle);
      if (
        affinity === 'exact' ||
        (affinity === 'family' && bestEngineAffinity !== 'exact') ||
        (affinity === 'displacement' && bestEngineAffinity === 'none')
      ) {
        bestEngineAffinity = affinity;
      }
      if (normalizeText(tv.make) === normalizeText(candVehicle.make)) {
        sameMake = true;
        if (normalizeText(tv.model) === normalizeText(candVehicle.model)) {
          sameModel = true;
        }
      }
    }

    if (isDirect) {
      score += 125;
      matchType = 'direct-code';
      reason = normalizedCode ? `Direct fix · ${normalizedCode}` : 'Direct match';
    } else if (sameVehicle) {
      score += 78;
      matchType = 'same-vehicle';
      reason = `Same vehicle · ${formatShortVehicle(candVehicle, guide.vehicleLabel)}`;
    } else if (sameModel) {
      score += 56;
      matchType = 'same-vehicle';
      reason = `Same model · ${candVehicle!.make} ${candVehicle!.model}`;
    } else if (sameMake && (bestEngineAffinity === 'exact' || bestEngineAffinity === 'family')) {
      score += 48;
      matchType = 'same-engine';
      reason = `Same engine family · ${candVehicle!.make}`;
    } else if (familyCodeMatch) {
      score += 38;
      matchType = 'shared-code';
      reason = `Related code family · ${codeFamilyPrefix}x`;
    } else if (targetCategories.has(guide.category)) {
      score += 22;
      matchType = 'same-category';
      reason = normalizedCode
        ? `Related ${guide.category} fix`
        : `Popular ${guide.category} fix`;
    } else if (!normalizedCode && targetVehicles.length === 0) {
      // Directory view with no active vehicle/code: surface highest-quality community guides
      score += 10;
      matchType = 'same-category';
      reason = `${guide.category} fix`;
    }

    if (score === 0) continue;

    score += qualityBonus(guide);

    candidates.push({
      guide,
      reason,
      matchType,
      score,
      dtcCodes: candCodes.slice(0, 3),
      vehicleLabel: formatShortVehicle(candVehicle, guide.vehicleLabel),
    });
  }

  return candidates
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return b.guide.helpfulCount - a.guide.helpfulCount;
    })
    .slice(0, limit);
}

export function getRelatedObdCodes(
  activeCode: string,
  matchedProblems: Problem[],
  problems: Problem[],
  limit = 4,
): Array<{ code: string; description: string; source: 'paired' | 'family' }> {
  const upper = activeCode.trim().toUpperCase();
  if (!upper) return [];

  const result = new Map<string, { code: string; description: string; source: 'paired' | 'family' }>();

  // 1. Codes that co-occur on the same problem(s)
  for (const prob of matchedProblems) {
    for (const raw of prob.dtcCodes) {
      const c = raw.trim().toUpperCase();
      if (!c || c === upper || result.has(c)) continue;
      result.set(c, {
        code: c,
        description: OBD_CODE_DICTIONARY[c] || prob.title,
        source: 'paired',
      });
    }
  }

  // 2. Same vehicle / same category problems in catalog
  const targetVehicles = new Set(matchedProblems.map((p) => p.vehicleId));
  for (const prob of problems) {
    if (result.size >= limit) break;
    if (!targetVehicles.has(prob.vehicleId)) continue;
    for (const raw of prob.dtcCodes) {
      const c = raw.trim().toUpperCase();
      if (!c || c === upper || result.has(c)) continue;
      result.set(c, {
        code: c,
        description: OBD_CODE_DICTIONARY[c] || prob.title,
        source: 'paired',
      });
      if (result.size >= limit) break;
    }
  }

  // 3. Same OBD2 code family prefix (e.g. P030x misfires)
  if (result.size < limit && upper.length >= 4) {
    const prefix = upper.slice(0, 4);
    for (const [dictCode, desc] of Object.entries(OBD_CODE_DICTIONARY)) {
      if (result.size >= limit) break;
      const c = dictCode.toUpperCase();
      if (c === upper || result.has(c)) continue;
      if (c.startsWith(prefix)) {
        result.set(c, {
          code: c,
          description: desc,
          source: 'family',
        });
      }
    }
  }

  return Array.from(result.values()).slice(0, limit);
}

/**
 * Context-aware recommendation engine prioritizing:
 * 1. Exact vehicle & engine match
 * 2. Exact vehicle model match
 * 3. Same make + compatible engine family
 * 4. Problem / DTC / keyword / category match (labeled "General guide" when uncertain)
 */
export function getRelatedGuidesForContext(params: {
  guides: RepairGuide[];
  vehicles: Vehicle[];
  problems: Problem[];
  targetVehicle?: Vehicle | null;
  keywords?: string[];
  dtcCodes?: string[];
  category?: string;
  excludeGuideId?: string;
  limit?: number;
}): RelatedGuideMatch[] {
  const {
    guides,
    vehicles,
    problems,
    targetVehicle = null,
    keywords = [],
    dtcCodes = [],
    category = '',
    excludeGuideId,
    limit = 4,
  } = params;

  const vehicleMap = new Map(vehicles.map((v) => [v.id, v]));
  const problemMap = new Map(problems.map((p) => [p.id, p]));
  const targetCodes = new Set(dtcCodes.map((c) => c.trim().toUpperCase()).filter(Boolean));
  const cleanKeywords = keywords
    .join(' ')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3);
  const keywordSet = new Set(cleanKeywords);
  const seenIds = new Set<string>();
  const matches: RelatedGuideMatch[] = [];

  for (const guide of guides) {
    if (guide.id === excludeGuideId || seenIds.has(guide.id)) continue;
    if (guide.moderationStatus === 'rejected') continue;
    seenIds.add(guide.id);

    const candVehicle = vehicleMap.get(guide.vehicleId);
    const candProblem = problemMap.get(guide.problemId);
    const candCodes = (candProblem?.dtcCodes || [])
      .map((c) => c.trim().toUpperCase())
      .filter(Boolean);
    const haystack = `${guide.title} ${guide.summary} ${guide.problemTitle} ${guide.category} ${guide.vehicleLabel} ${candCodes.join(' ')}`.toLowerCase();

    let score = 0;
    let reason = '';
    let matchType: RelatedMatchType = 'same-category';
    let compatibilityLabel = 'General guide';

    if (targetVehicle && candVehicle) {
      const sameMake = normalizeText(targetVehicle.make) === normalizeText(candVehicle.make);
      const sameModel = sameMake && normalizeText(targetVehicle.model) === normalizeText(candVehicle.model);
      const engAff = getEngineAffinity(targetVehicle, candVehicle);

      if (candVehicle.id === targetVehicle.id || (sameModel && engAff === 'exact')) {
        score += 95;
        matchType = 'same-vehicle';
        reason = 'Exact vehicle & engine match';
        compatibilityLabel = formatShortVehicle(candVehicle, guide.vehicleLabel);
      } else if (sameModel) {
        score += 70;
        matchType = 'same-vehicle';
        reason = `Matches ${candVehicle.make} ${candVehicle.model}`;
        compatibilityLabel = `${candVehicle.make} ${candVehicle.model}`;
      } else if (sameMake && (engAff === 'exact' || engAff === 'family')) {
        score += 48;
        matchType = 'same-engine';
        reason = `Same make & engine family`;
        compatibilityLabel = `${candVehicle.make} engine family`;
      }
    }

    const matchedCode = candCodes.find((c) => targetCodes.has(c));
    if (matchedCode) {
      score += 65;
      if (matchType === 'same-category') {
        matchType = 'direct-code';
        reason = `Matches code ${matchedCode}`;
      }
    }

    let kwHits = 0;
    for (const kw of keywordSet) {
      if (haystack.includes(kw)) kwHits += 1;
    }
    if (kwHits > 0) {
      score += Math.min(48, kwHits * 14);
      if (!reason) {
        reason = kwHits >= 2 ? 'Strong symptom & topic match' : 'Related repair topic';
      }
    }

    if (category && guide.category.toLowerCase() === category.toLowerCase()) {
      score += 18;
      if (!reason) reason = `Related ${guide.category} guide`;
    }

    if (score < 16) continue;
    score += qualityBonus(guide);

    matches.push({
      guide,
      reason: reason || `Related ${guide.category} guide`,
      matchType,
      score,
      dtcCodes: candCodes.slice(0, 3),
      vehicleLabel: formatShortVehicle(candVehicle, guide.vehicleLabel),
      compatibilityLabel,
    });
  }

  return matches
    .sort((a, b) => b.score - a.score || (b.guide.helpfulCount || 0) - (a.guide.helpfulCount || 0))
    .slice(0, limit);
}
