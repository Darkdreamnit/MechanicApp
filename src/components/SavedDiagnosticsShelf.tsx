import React, { useEffect, useState } from 'react';
import { Activity, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  deleteSavedDiagnostic,
  fetchMySavedDiagnostics,
} from '../services/platformService';
import type { SavedDiagnostic } from '../types/repair';

export function SavedDiagnosticsShelf() {
  const { firebaseUser } = useAuth();
  const [items, setItems] = useState<SavedDiagnostic[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!firebaseUser) {
      setItems([]);
      return;
    }
    let active = true;
    setLoading(true);
    fetchMySavedDiagnostics(firebaseUser.uid)
      .then((list) => {
        if (active) setItems(list);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [firebaseUser]);

  if (!firebaseUser) return null;

  const handleRemove = async (id: string) => {
    try {
      await deleteSavedDiagnostic(id);
      setItems((prev) => prev.filter((item) => item.id !== id));
    } catch {
      // Ignore error cleanly
    }
  };

  return (
    <section className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-white inline-flex items-center gap-2">
          <Activity className="w-4 h-4 text-orange-400" />
          Saved Diagnostics ({items.length})
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Troubleshooting checks you saved from the Diagnostic Center for reference.
        </p>
      </div>

      {loading ? (
        <p className="text-xs text-slate-400">Loading saved diagnostics...</p>
      ) : items.length === 0 ? (
        <div className="p-4 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-slate-400">
          No diagnostics saved yet. Open the <span className="text-white font-medium">Diagnostic Center</span> to look up a symptom or warning light and save possible causes directly to your garage.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {items.map((diag) => (
            <div
              key={diag.id}
              className="p-4 rounded-xl bg-[#0B0D10] border border-white/10 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] text-orange-400 font-medium">
                    {diag.vehicleLabel || 'General Vehicle'}
                    {diag.dtcCode ? ` · ${diag.dtcCode}` : ''}
                    {` · ${diag.severity}`}
                  </p>
                  <h3 className="text-sm font-semibold text-white truncate">{diag.title}</h3>
                </div>
                <button
                  type="button"
                  aria-label={`Remove ${diag.title}`}
                  onClick={() => handleRemove(diag.id)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed line-clamp-2">
                {diag.summary}
              </p>
              {diag.possibleCauses.length > 0 && (
                <p className="text-[11px] text-slate-400">
                  Possible causes: {diag.possibleCauses.slice(0, 3).join(', ')}
                </p>
              )}
              <p className="text-[10px] text-slate-500 tabular-nums">
                Saved {new Date(diag.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
