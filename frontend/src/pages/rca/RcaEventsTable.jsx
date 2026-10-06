import React from 'react'

export default function RcaEventsTable({
  eventsData,
  cohortSummary,
  thresholds,
  selectedTableCohort,
  selectedEvent,
  onTableCohortChange,
  onSelectEvent,
}) {
  return (
    <div className="glass-card p-5 border-white/10">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <div>
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <i className={`fa-solid ${
              selectedTableCohort === 'WORST'
                ? 'fa-triangle-exclamation text-rose-400'
                : (selectedTableCohort === 'BEST'
                    ? 'fa-trophy text-emerald-400'
                    : (selectedTableCohort === 'BASELINE'
                        ? 'fa-bullseye text-cyan-400'
                        : 'fa-list-check text-cyan-400'))
            }`}></i>
            {selectedTableCohort === 'ALL'
              ? 'All Operational Batches & Events'
              : (selectedTableCohort === 'WORST'
                  ? 'Abnormal & Low-Recovery Events'
                  : (selectedTableCohort === 'BASELINE'
                      ? 'Baseline Benchmark Operations'
                      : 'High-Performance & Best Batches'))} ({eventsData?.events?.length || 0})
          </h3>
          <p className="text-xs text-slate-400">
            {selectedTableCohort === 'ALL'
              ? `Displaying all ${cohortSummary?.total_observations || 0} historical shift operations across Worst, Baseline, and Best cohorts (MT mass quantities)`
              : (selectedTableCohort === 'WORST'
                  ? `Historical operations falling into the WORST performance cohort (≤ ${thresholds?.worst_threshold_pct}% recovery)`
                  : (selectedTableCohort === 'BASELINE'
                      ? `Historical operations in the BASELINE cohort (${thresholds?.baseline_lower_pct}% – ${thresholds?.baseline_upper_pct}% recovery)`
                      : `Top-tier high recovery operations in the BEST cohort (≥ ${thresholds?.best_threshold_pct}% recovery)`))}
          </p>
        </div>

        {/* Table Cohort Segmented Control */}
        <div className="flex flex-wrap items-center gap-1.5 bg-slate-900/90 p-1 rounded-xl border border-white/10 text-xs">
          <button
            type="button"
            onClick={() => onTableCohortChange('ALL')}
            className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              selectedTableCohort === 'ALL'
                ? 'bg-gradient-to-r from-cyan-500 to-indigo-500 text-slate-950 shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <i className="fa-solid fa-list text-[10px]"></i>
            <span>All Data</span>
            <span className="text-[10px] opacity-80">({eventsData?.counts?.all || cohortSummary?.total_observations || 0})</span>
          </button>

          <button
            type="button"
            onClick={() => onTableCohortChange('WORST')}
            className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              selectedTableCohort === 'WORST'
                ? 'bg-rose-500 text-slate-950 shadow-sm'
                : 'text-slate-400 hover:text-rose-300'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-rose-400"></span>
            <span>Worst</span>
            <span className="text-[10px] opacity-80">({eventsData?.counts?.worst || cohortSummary?.worst_count || 0})</span>
          </button>

          <button
            type="button"
            onClick={() => onTableCohortChange('BASELINE')}
            className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              selectedTableCohort === 'BASELINE'
                ? 'bg-cyan-500 text-slate-950 shadow-sm'
                : 'text-slate-400 hover:text-cyan-300'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-cyan-400"></span>
            <span>Baseline</span>
            <span className="text-[10px] opacity-80">({eventsData?.counts?.baseline || cohortSummary?.baseline_count || 0})</span>
          </button>

          <button
            type="button"
            onClick={() => onTableCohortChange('BEST')}
            className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              selectedTableCohort === 'BEST'
                ? 'bg-emerald-500 text-slate-950 shadow-sm'
                : 'text-slate-400 hover:text-emerald-300'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
            <span>Good / Best</span>
            <span className="text-[10px] opacity-80">({eventsData?.counts?.best || cohortSummary?.best_count || 0})</span>
          </button>
        </div>
      </div>

      <div className="overflow-x-auto max-h-[380px] custom-scrollbar border border-white/5 rounded-xl">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-slate-900/90 sticky top-0 z-10 text-slate-400 font-semibold border-b border-white/10">
            <tr>
              <th className="p-3">Date</th>
              <th className="p-3">Plant</th>
              <th className="p-3">Shift</th>
              <th className="p-3 text-center">Cohort</th>
              <th className="p-3 text-right">Available Br₂ (MT)</th>
              <th className="p-3 text-right">Produced Br₂ (MT)</th>
              <th className="p-3 text-right">Recovery %</th>
              <th className="p-3 text-right">Baseline %</th>
              <th className="p-3 text-right">Deviation</th>
              <th className="p-3 text-right">Bromine Loss (MT)</th>
              <th className="p-3 text-right">Effluent Loss (MT)</th>
              <th className="p-3">Operational Status</th>
              <th className="p-3">Supervisor</th>
              <th className="p-3 text-center">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {(eventsData?.events || []).map((ev) => {
              const isSelected = selectedEvent && selectedEvent.plant_id === ev.plant_id && selectedEvent.date === ev.date && selectedEvent.shift === ev.shift
              return (
                <tr
                  key={`${ev.plant_id}-${ev.date}-${ev.shift}`}
                  onClick={() => onSelectEvent(ev)}
                  className={`cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-cyan-500/15 border-l-4 border-l-cyan-400 font-medium'
                      : 'hover:bg-white/5 text-slate-300'
                  }`}
                >
                  <td className="p-3 font-semibold text-white">{ev.date}</td>
                  <td className="p-3 font-bold text-cyan-400">{ev.plant_id}</td>
                  <td className="p-3">{ev.shift}</td>
                  <td className="p-3 text-center">
                    <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md border ${
                      ev.classification === 'WORST'
                        ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                        : (ev.classification === 'BEST'
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                            : (ev.classification === 'BASELINE'
                                ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                                : 'bg-slate-800 text-slate-400 border-white/10'))
                    }`}>
                      {ev.classification === 'BEST' ? 'GOOD/BEST' : ev.classification}
                    </span>
                  </td>
                  <td className="p-3 text-right font-semibold text-sky-300">{Number(ev.available_bromine_mt).toFixed(2)} MT</td>
                  <td className="p-3 text-right font-semibold text-emerald-300">{Number(ev.bromine_produced_mt).toFixed(2)} MT</td>
                  <td className={`p-3 text-right font-extrabold ${
                    ev.classification === 'WORST' ? 'text-rose-400' : (ev.classification === 'BEST' ? 'text-emerald-400' : 'text-cyan-300')
                  }`}>
                    {ev.recovery_pct}%
                  </td>
                  <td className="p-3 text-right text-slate-400">{ev.baseline_recovery_pct}%</td>
                  <td className={`p-3 text-right font-bold ${
                    ev.deviation_pct < 0 ? 'text-rose-400' : (ev.deviation_pct > 0 ? 'text-emerald-400' : 'text-slate-300')
                  }`}>
                    {ev.deviation_pct > 0 ? `+${ev.deviation_pct}` : ev.deviation_pct}%
                  </td>
                  <td className="p-3 text-right text-amber-300 font-medium">{Number(ev.production_loss_mt).toFixed(2)} MT</td>
                  <td className="p-3 text-right text-rose-300 font-medium">{Number(ev.effluent_loss_mt || 0).toFixed(2)} MT</td>
                  <td className="p-3">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                      ev.has_incident_logs
                        ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                        : (ev.classification === 'BEST'
                            ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                            : 'bg-amber-500/10 text-amber-300 border-amber-500/30')
                    }`}>
                      {ev.operational_status}
                    </span>
                  </td>
                  <td className="p-3 text-slate-400">{ev.supervisor}</td>
                  <td className="p-3 text-center">
                    <button
                      type="button"
                      className={`px-3 py-1 rounded text-[11px] font-bold transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20'
                          : 'bg-slate-800 hover:bg-cyan-600 text-white'
                      }`}
                    >
                      {isSelected ? 'Investigating' : 'Analyze RCA'}
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
