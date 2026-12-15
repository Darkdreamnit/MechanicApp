import React, { useState } from 'react';
import { ArrowRight, Car, Plus, Trash2, X } from 'lucide-react';
import type { GarageCar, Vehicle } from '../types/repair';

interface MyGarageViewProps {
  garageCars: GarageCar[];
  catalogVehicles: Vehicle[];
  isSignedIn: boolean;
  onRequireAuth: () => void;
  onOpenVehicleProblems: (vehicleId: string) => void;
  onAddCar: (input: {
    vehicleId: string;
    year: number;
    make: string;
    model: string;
    engine: string;
    nickname: string;
    mileage: number;
  }) => Promise<void>;
  onRemoveCar: (garageCarId: string) => Promise<void>;
}

export function MyGarageView({
  garageCars,
  catalogVehicles,
  isSignedIn,
  onRequireAuth,
  onOpenVehicleProblems,
  onAddCar,
  onRemoveCar,
}: MyGarageViewProps) {
  const [showAdd, setShowAdd] = useState(false);
  const [selectedCatalogId, setSelectedCatalogId] = useState<string>(
    catalogVehicles[0]?.id || 'custom',
  );
  const [customYear, setCustomYear] = useState('2020');
  const [customMake, setCustomMake] = useState('');
  const [customModel, setCustomModel] = useState('');
  const [customEngine, setCustomEngine] = useState('');
  const [nickname, setNickname] = useState('');
  const [mileage, setMileage] = useState('65000');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isSignedIn) {
    return (
      <div className="max-w-xl mx-auto py-12">
        <div className="bg-[#131720] border border-white/10 rounded-2xl p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center mx-auto text-blue-400">
            <Car className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold text-white">Your Personal Garage</h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            Sign in to save your daily drivers and project cars for one-click access to common failures, OBD-II fixes, and part numbers.
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="min-h-[48px] px-6 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-slate-950 font-semibold text-sm transition-colors"
          >
            Sign In to Open My Garage
          </button>
        </div>
      </div>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const catVeh = catalogVehicles.find((v) => v.id === selectedCatalogId);
      if (catVeh && selectedCatalogId !== 'custom') {
        await onAddCar({
          vehicleId: catVeh.id,
          year: catVeh.year,
          make: catVeh.make,
          model: catVeh.model,
          engine: catVeh.engine,
          nickname: nickname.trim(),
          mileage: Number(mileage) || 0,
        });
      } else {
        if (!customMake.trim() || !customModel.trim()) {
          throw new Error('Make and Model are required.');
        }
        await onAddCar({
          vehicleId: 'custom',
          year: Number(customYear) || 2020,
          make: customMake.trim(),
          model: customModel.trim(),
          engine: customEngine.trim(),
          nickname: nickname.trim(),
          mileage: Number(mileage) || 0,
        });
      }
      setNickname('');
      setCustomMake('');
      setCustomModel('');
      setCustomEngine('');
      setShowAdd(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save car.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6 pb-12">
      <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">My Garage</h1>
          <p className="text-sm text-slate-400 mt-1">
            Save your vehicles for one-click access to known problems and top-rated fixes.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-slate-950 font-semibold text-sm whitespace-nowrap shrink-0 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Vehicle to Garage
        </button>
      </div>

      {garageCars.length === 0 ? (
        <div className="bg-[#131720] border border-white/10 rounded-2xl p-8 text-center space-y-4">
          <p className="text-base font-medium text-white">Your garage bay is empty.</p>
          <p className="text-sm text-slate-400">
            Add your car so you can jump straight to its common repairs anytime.
          </p>
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add First Vehicle
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {garageCars.map((car) => {
            const matchedCatalog = catalogVehicles.find(
              (v) =>
                v.id === car.vehicleId ||
                (v.year === car.year &&
                  v.make.toLowerCase() === car.make.toLowerCase() &&
                  v.model.toLowerCase() === car.model.toLowerCase()),
            );

            return (
              <div
                key={car.id}
                className="bg-[#131720] border border-white/10 rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      {car.nickname && (
                        <div className="text-xs font-medium text-[#F97316] mb-0.5">
                          {car.nickname}
                        </div>
                      )}
                      <h2 className="text-lg font-semibold text-white">
                        {car.year} {car.make} {car.model}
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveCar(car.id)}
                      aria-label={`Remove ${car.year} ${car.make} ${car.model}`}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="text-xs text-slate-400 space-y-1">
                    {car.engine && <div className="font-mono text-slate-300">{car.engine}</div>}
                    <div className="tabular-nums">
                      Odometer: {car.mileage.toLocaleString()} mi
                    </div>
                  </div>
                </div>

                {matchedCatalog ? (
                  <button
                    type="button"
                    onClick={() => onOpenVehicleProblems(matchedCatalog.id)}
                    className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors"
                  >
                    <span>
                      Inspect Common Problems ({matchedCatalog.problemCount})
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <div className="text-xs text-slate-500 pt-2 border-t border-white/10">
                    Custom vehicle (not linked to catalog problems yet)
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {showAdd && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Add car to My Garage"
        >
          <div className="w-full max-w-md bg-[#131720] border border-white/10 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-white">Add Car to My Garage</h3>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                aria-label="Close modal"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {error && (
              <p className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-200">
                {error}
              </p>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-300">Select Vehicle</span>
                <select
                  value={selectedCatalogId}
                  onChange={(e) => setSelectedCatalogId(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white"
                >
                  {catalogVehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.year} {v.make} {v.model} ({v.engine})
                    </option>
                  ))}
                  <option value="custom">Enter a different vehicle...</option>
                </select>
              </label>

              {selectedCatalogId === 'custom' && (
                <div className="space-y-3 p-3.5 rounded-xl bg-[#0B0D10] border border-white/10">
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="number"
                      min={1950}
                      max={2030}
                      value={customYear}
                      onChange={(e) => setCustomYear(e.target.value)}
                      placeholder="Year"
                      className="min-h-[42px] px-3 rounded-lg bg-[#131720] border border-white/10 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={customMake}
                      onChange={(e) => setCustomMake(e.target.value)}
                      placeholder="Make"
                      className="min-h-[42px] px-3 rounded-lg bg-[#131720] border border-white/10 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={customModel}
                      onChange={(e) => setCustomModel(e.target.value)}
                      placeholder="Model"
                      className="min-h-[42px] px-3 rounded-lg bg-[#131720] border border-white/10 text-xs text-white"
                    />
                  </div>
                  <input
                    type="text"
                    value={customEngine}
                    onChange={(e) => setCustomEngine(e.target.value)}
                    placeholder="Engine (optional, e.g. 2.0L Turbo)"
                    className="w-full min-h-[42px] px-3 rounded-lg bg-[#131720] border border-white/10 text-xs text-white"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-300">Nickname (optional)</span>
                  <input
                    type="text"
                    maxLength={60}
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder="e.g. Daily Civic"
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-300">Current Mileage</span>
                  <input
                    type="number"
                    min={0}
                    max={2000000}
                    value={mileage}
                    onChange={(e) => setMileage(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white tabular-nums"
                  />
                </label>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="min-h-[44px] px-4 rounded-xl bg-[#1D2432] text-slate-200 text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-[44px] px-5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-slate-950 text-sm font-semibold disabled:opacity-50"
                >
                  {busy ? 'Saving...' : 'Save to Garage'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
