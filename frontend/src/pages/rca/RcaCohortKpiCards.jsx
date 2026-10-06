import React from 'react'

export default function RcaCohortKpiCards({
  thresholds,
  cohortSummary,
  selectedCohorts,
  onToggleCohort,
}) {
  const isWorstActive = selectedCohorts.includes('WORST')
  const isBaselineActive = selectedCohorts.includes('BASELINE')
  const isBestActive = selectedCohorts.includes('BEST')

  return (
    <div className="relative z-10 grid grid-cols-1 md:grid-cols-3 gap-4">
      {/* WORST COHORT */}
      <button
        type="button"
        onClick={() => onToggleCohort('WORST')}
        className={`glass-card p-5 text-left transition-all relative overflow-hidden border ${
          isWorstActive
            ? 'border-rose-500 ring-2 ring-rose-500/40 bg-rose-950/30 shadow-lg shadow-rose-950/50'
            : 'border-white/10 opacity-60 hover:opacity-100 hover:border-rose-500/40'
        }`}
      >
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-extrabold px-2.5 py-1 rounded-md bg-rose-500/20 text-rose-300 border border-rose-500/40 uppercase tracking-wider flex items-center gap-1.5">
            <i className={`fa-solid ${isWorstActive ? 'fa-square-check' : 'fa-square'}`}></i>
            WORST COHORT
          </span>
          <span className="text-[11px] font-bold text-slate-400">Bottom 10%</span>
        </div>
        <div className="text-2xl font-black text-rose-400 tracking-tight">
          ≤ {thresholds?.worst_threshold_pct}% <span className="text-xs font-medium text-slate-400">Recovery</span>
        </div>
        <div className="flex items-center justify-between text-xs text-slate-400 mt-2 pt-2 border-t border-white/5">
          <span>Avg Yield: <strong className="text-rose-300">{cohortSummary?.worst_avg_recovery || 0}%</strong></span>
          <span><strong>{cohortSummary?.worst_count || 0}</strong> Observations</span>
        </div>
      </button>

      {/* BASELINE COHORT */}
      <button
        type="button"
        onClick={() => onToggleCohort('BASELINE')}
        className={`glass-card p-5 text-left transition-all relative overflow-hidden border ${
          isBaselineActive
            ? 'border-cyan-500 ring-2 ring-cyan-500/40 bg-cyan-950/30 shadow-lg shadow-cyan-950/50'
            : 'border-white/10 opacity-60 hover:opacity-100 hover:border-cyan-500/40'
        }`}
      >
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-extrabold px-2.5 py-1 rounded-md bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 uppercase tracking-wider flex items-center gap-1.5">
            <i className={`fa-solid ${isBaselineActive ? 'fa-square-check' : 'fa-square'}`}></i>
            BASELINE COHORT
          </span>
          <span className="text-[11px] font-bold text-slate-400">40th – 60th %ile</span>
        </div>
        <div className="text-2xl font-black text-cyan-300 tracking-tight">
          {thresholds?.baseline_lower_pct}% – {thresholds?.baseline_upper_pct}% <span className="text-xs font-medium text-slate-400">Recovery</span>
        </div>
        <div className="flex items-center justify-between text-xs text-slate-400 mt-2 pt-2 border-t border-white/5">
          <span>Avg Yield: <strong className="text-cyan-300">{cohortSummary?.baseline_avg_recovery || 0}%</strong></span>
          <span><strong>{cohortSummary?.baseline_count || 0}</strong> Observations</span>
        </div>
      </button>

      {/* BEST COHORT */}
      <button
        type="button"
        onClick={() => onToggleCohort('BEST')}
        className={`glass-card p-5 text-left transition-all relative overflow-hidden border ${
          isBestActive
            ? 'border-emerald-500 ring-2 ring-emerald-500/40 bg-emerald-950/30 shadow-lg shadow-emerald-950/50'
            : 'border-white/10 opacity-60 hover:opacity-100 hover:border-emerald-500/40'
        }`}
      >
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-extrabold px-2.5 py-1 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 uppercase tracking-wider flex items-center gap-1.5">
            <i className={`fa-solid ${isBestActive ? 'fa-square-check' : 'fa-square'}`}></i>
            BEST COHORT
          </span>
          <span className="text-[11px] font-bold text-slate-400">Top 10%</span>
        </div>
        <div className="text-2xl font-black text-emerald-400 tracking-tight">
          ≥ {thresholds?.best_threshold_pct}% <span className="text-xs font-medium text-slate-400">Recovery</span>
        </div>
        <div className="flex items-center justify-between text-xs text-slate-400 mt-2 pt-2 border-t border-white/5">
          <span>Avg Yield: <strong className="text-emerald-300">{cohortSummary?.best_avg_recovery || 0}%</strong></span>
          <span><strong>{cohortSummary?.best_count || 0}</strong> Observations</span>
        </div>
      </button>
    </div>
  )
}
