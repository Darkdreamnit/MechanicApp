import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Car,
  DollarSign,
  Loader2,
  RefreshCw,
  Wrench,
} from 'lucide-react';
import {
  adminFetchGarageInsights,
  type GarageInsightsReport,
} from '../../services/adminHealthService';
import type { RepairGuide, Vehicle } from '../../types/repair';

interface AdminGarageInsightsPanelProps {
  vehicles: Vehicle[];
  guides: RepairGuide[];
  onError: (msg: string) => void;
}

const SERVICE_LABELS: Record<string, string> = {
  oil_change: 'Oil Change',
  spark_plugs: 'Spark Plugs',
  brake_fluid: 'Brake Fluid',
  timing_service: 'Timing Service',
  dsg_service: 'DSG / Trans Service',
  other: 'Other Maintenance',
};

export function AdminGarageInsightsPanel({
  vehicles,
  guides,
  onError,
}: AdminGarageInsightsPanelProps) {
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<GarageInsightsReport | null>(null);

  const loadInsights = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminFetchGarageInsights(vehicles, guides);
      setReport(data);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to load garage insights.');
    } finally {
      setLoading(false);
    }
  }, [vehicles, guides, onError]);

  useEffect(() => {
    loadInsights();
  }, [loadInsights]);

  const maxModelCount = Math.max(1, ...(report?.topModels.map((m) => m.count) || [1]));
  const maxMakeCount = Math.max(1, ...(report?.topMakes.map((m) => m.count) || [1]));
  const maxServiceCount = Math.max(1, ...(report?.serviceBreakdown.map((s) => s.count) || [1]));

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-orange-400" />
            Garage &amp; Service Log Insights
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Anonymized aggregates from members&rsquo; saved garages and maintenance logs to spot high-demand models lacking guides.
          </p>
        </div>
        <button
          type="button"
          onClick={loadInsights}
          disabled={loading}
          className="px-4 py-2 rounded-lg bg-[#1D2432] hover:bg-[#273145] disabled:opacity-50 text-white text-xs font-bold flex items-center gap-2 shrink-0 cursor-pointer"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
          Refresh Insights
        </button>
      </div>

      {!report && loading ? (
        <div className="rounded-xl bg-[#131720] border border-white/10 p-12 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-orange-400" />
          Aggregating anonymized garage and maintenance stats...
        </div>
      ) : !report ? null : (
        <div className="space-y-5">
          {(report.truncatedGarageCars || report.truncatedServiceLogs) && (
            <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Showing the latest sampled batch (up to 500 garage cars / 1,000 service logs).
              </span>
            </div>
          )}

          {/* KPI Summary */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-xl bg-[#131720] border border-white/10 p-4">
              <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                <Car className="w-3.5 h-3.5 text-sky-400" />
                Saved Garage Cars
              </div>
              <div className="text-2xl font-extrabold text-white tabular-nums mt-1">
                {report.totalGarageCars}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {report.uniqueMakes} unique makes
              </div>
            </div>
            <div className="rounded-xl bg-[#131720] border border-white/10 p-4">
              <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                <Wrench className="w-3.5 h-3.5 text-orange-400" />
                Service Entries Logged
              </div>
              <div className="text-2xl font-extrabold text-white tabular-nums mt-1">
                {report.totalServiceLogs}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Across {report.serviceBreakdown.length} job types
              </div>
            </div>
            <div className="rounded-xl bg-[#131720] border border-white/10 p-4">
              <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
                Total Logged Spend
              </div>
              <div className="text-2xl font-extrabold text-emerald-300 tabular-nums mt-1">
                ${report.totalLoggedDollars.toLocaleString()}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">Self-reported parts &amp; oil</div>
            </div>
            <div className="rounded-xl bg-[#131720] border border-white/10 p-4">
              <div className="text-[11px] text-slate-400">Avg. Cost / Service</div>
              <div className="text-2xl font-extrabold text-white tabular-nums mt-1">
                ${report.avgServiceDollars.toLocaleString()}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Updated {new Date(report.fetchedAt).toLocaleTimeString()}
              </div>
            </div>
          </div>

          {/* Top Models vs Catalog Guide Coverage */}
          <div className="rounded-xl bg-[#131720] border border-white/10 p-5 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-white">
                Top Saved Models vs. Catalog Guide Coverage
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Models highlighted in amber have members saving them but zero repair guides published yet.
              </p>
            </div>
            {report.topModels.length === 0 ? (
              <div className="text-xs text-slate-400 py-6 text-center">
                No vehicles saved in member garages yet.
              </div>
            ) : (
              <div className="space-y-3">
                {report.topModels.map((m) => {
                  const pct = Math.max(6, Math.round((m.count / maxModelCount) * 100));
                  const needsGuides = m.catalogGuideCount === 0;
                  return (
                    <div key={m.key} className="space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-white">
                          {m.make} {m.model}
                        </span>
                        <div className="flex items-center gap-3 text-[11px]">
                          <span
                            className={`font-semibold ${
                              needsGuides ? 'text-amber-300' : 'text-emerald-300'
                            }`}
                          >
                            {m.catalogGuideCount} catalog guide{m.catalogGuideCount === 1 ? '' : 's'}
                          </span>
                          <span className="font-bold text-slate-200 tabular-nums">
                            {m.count} saved ({m.sharePct}%)
                          </span>
                        </div>
                      </div>
                      <div className="h-2 rounded-full bg-[#0B0D10] overflow-hidden border border-white/5">
                        <div
                          className={`h-full rounded-full ${needsGuides ? 'bg-amber-500' : 'bg-orange-500'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Top Makes */}
            <div className="rounded-xl bg-[#131720] border border-white/10 p-5 space-y-3">
              <h3 className="text-sm font-bold text-white">Most Popular Makes</h3>
              {report.topMakes.length === 0 ? (
                <div className="text-xs text-slate-400 py-4 text-center">No data yet.</div>
              ) : (
                <div className="space-y-2.5">
                  {report.topMakes.map((mk) => (
                    <div key={mk.make} className="flex items-center gap-3 text-xs">
                      <span className="w-28 truncate font-semibold text-slate-200">{mk.make}</span>
                      <div className="flex-1 h-2 rounded-full bg-[#0B0D10] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-sky-500/85"
                          style={{ width: `${Math.max(8, Math.round((mk.count / maxMakeCount) * 100))}%` }}
                        />
                      </div>
                      <span className="w-16 text-right font-bold text-white tabular-nums">
                        {mk.count} ({mk.sharePct}%)
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Common Years */}
            <div className="rounded-xl bg-[#131720] border border-white/10 p-5 space-y-3">
              <h3 className="text-sm font-bold text-white">Top Model Years</h3>
              {report.topYears.length === 0 ? (
                <div className="text-xs text-slate-400 py-4 text-center">No data yet.</div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {report.topYears.map((y) => (
                    <div
                      key={y.year}
                      className="rounded-lg bg-[#0B0D10] border border-white/10 p-2.5 text-center"
                    >
                      <div className="text-sm font-extrabold text-white tabular-nums">{y.year}</div>
                      <div className="text-[10px] text-slate-400">{y.count} cars</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Maintenance Breakdown */}
          <div className="rounded-xl bg-[#131720] border border-white/10 p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">Most Common Maintenance Jobs</h3>
            {report.serviceBreakdown.length === 0 ? (
              <div className="text-xs text-slate-400 py-4 text-center">
                No service log entries recorded yet.
              </div>
            ) : (
              <div className="space-y-3">
                {report.serviceBreakdown.map((s) => (
                  <div key={s.serviceType} className="space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-white">
                        {SERVICE_LABELS[s.serviceType] || s.serviceType}
                      </span>
                      <span className="text-[11px] text-slate-400 tabular-nums">
                        {s.count} logs · Avg ${s.avgDollars}
                        {s.avgMileage > 0 ? ` · Avg ${s.avgMileage.toLocaleString()} mi` : ''}
                        {' · '}Total ${s.totalDollars.toLocaleString()}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#0B0D10] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500/80"
                        style={{
                          width: `${Math.max(6, Math.round((s.count / maxServiceCount) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
