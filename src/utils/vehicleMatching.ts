import type { GarageCar, Vehicle } from '../types/repair';

export function cleanVehicleField(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

export function normalizeVehicleToken(value: string): string {
  return cleanVehicleField(value).toLowerCase();
}

export function normalizeEngineToken(value: string): string {
  return normalizeVehicleToken(value)
    .replace(/\bliters?\b/g, 'l')
    .replace(/\bturbocharged\b/g, 'turbo')
    .replace(/[^a-z0-9.]/g, '');
}

export function formatVehicleTitle(v: Pick<Vehicle, 'year' | 'make' | 'model' | 'engine'>): string {
  return `${v.year} ${v.make} ${v.model}${v.engine ? ` · ${v.engine}` : ''}`;
}

export interface VehicleMatchResult {
  exactMatch: Vehicle | null;
  sameModelMatches: Vehicle[];
}

/**
 * Checks whether a candidate year/make/model/engine already exists in the catalog.
 * - `sameModelMatches`: all catalog vehicles with the same year, make, and model.
 * - `exactMatch`: a catalog vehicle with identical normalized year/make/model AND
 *   compatible/identical engine (or when either side omits the engine).
 */
export function findMatchingCatalogVehicles(
  vehicles: Vehicle[],
  candidate: {
    year: number;
    make: string;
    model: string;
    engine?: string;
  },
): VehicleMatchResult {
  const year = Math.round(Number(candidate.year) || 0);
  const makeNorm = normalizeVehicleToken(candidate.make);
  const modelNorm = normalizeVehicleToken(candidate.model);
  const engineNorm = normalizeEngineToken(candidate.engine || '');

  if (!year || !makeNorm || !modelNorm) {
    return { exactMatch: null, sameModelMatches: [] };
  }

  const sameModelMatches = vehicles.filter(
    (v) =>
      v.year === year &&
      normalizeVehicleToken(v.make) === makeNorm &&
      normalizeVehicleToken(v.model) === modelNorm,
  );

  if (sameModelMatches.length === 0) {
    return { exactMatch: null, sameModelMatches: [] };
  }

  if (!engineNorm) {
    return {
      exactMatch: sameModelMatches[0],
      sameModelMatches,
    };
  }

  const exactByEngine = sameModelMatches.find((v) => {
    const existingEngine = normalizeEngineToken(v.engine);
    if (!existingEngine) return true;
    return (
      existingEngine === engineNorm ||
      existingEngine.includes(engineNorm) ||
      engineNorm.includes(existingEngine)
    );
  });

  return {
    exactMatch: exactByEngine || null,
    sameModelMatches,
  };
}

/**
 * Resolves the best matching catalog vehicle for a My Garage car entry.
 */
export function resolveCatalogVehicleForGarageCar(
  car: GarageCar,
  catalogVehicles: Vehicle[],
): Vehicle | null {
  const byId = catalogVehicles.find((v) => v.id === car.vehicleId);
  if (byId) return byId;
  const { exactMatch } = findMatchingCatalogVehicles(catalogVehicles, {
    year: car.year,
    make: car.make,
    model: car.model,
    engine: car.engine,
  });
  return exactMatch;
}
