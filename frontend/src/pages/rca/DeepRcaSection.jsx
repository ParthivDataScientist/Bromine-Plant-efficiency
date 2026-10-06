import React from 'react'
import { Chart, Scatter } from 'react-chartjs-2'
import ChartCard from '../../components/ChartCard'

export default function DeepRcaSection({
  selectedEvent,
  analysisData,
  overviewData,
  analysisLoading,
  isDeepRcaExpanded,
  setIsDeepRcaExpanded,
  selectedParamId,
  onSelectParam,
  currentParamObj,
  scatterLoading,
  scatterYearFilter,
  setScatterYearFilter,
  activeScatterRange,
  scatterChartData,
  scatterChartOptions,
  contextChartData,
  contextChartOptions,
  onOpenTraceability,
}) {
  if (!selectedEvent) return null

  return (
    <div className="pt-2 space-y-4">
      {/* Collapsible Accordion Header */}
      <div className="glass-card p-4 border border-cyan-500/30 flex flex-wrap items-center justify-between gap-4 shadow-lg">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-rose-500/20 text-rose-400 border border-rose-500/30 flex items-center justify-center text-sm font-bold shadow-sm">
            <i className="fa-solid fa-microscope"></i>
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30 uppercase tracking-wider">
                Deep Root Cause Analysis
              </span>
              <span className="text-xs font-bold text-white">
                Plant {selectedEvent.plant_id} • {selectedEvent.date} ({selectedEvent.shift})
              </span>
              <span className="text-xs font-mono font-black text-rose-400">
                {selectedEvent.recovery_pct}% Recovery
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Detailed single-event telemetry audit, process deviations, AI diagnostics, and parameter scatter correlations
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onOpenTraceability('WORST')}
            className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-cyan-300 border border-slate-700 text-xs font-semibold transition-colors cursor-pointer shadow-sm"
          >
            <i className="fa-solid fa-database mr-1.5 text-cyan-400"></i>
            Underlying Records
          </button>

          <button
            type="button"
            onClick={() => setIsDeepRcaExpanded(!isDeepRcaExpanded)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-2 cursor-pointer border shadow-sm ${
              isDeepRcaExpanded
                ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-bold'
                : 'bg-slate-900 text-cyan-300 border-cyan-500/40 hover:bg-cyan-500/10'
            }`}
          >
            <span>{isDeepRcaExpanded ? 'Hide Deep RCA' : 'Show Deep Root Cause Analysis'}</span>
            <i className={`fa-solid fa-chevron-${isDeepRcaExpanded ? 'up' : 'down'} text-[11px]`}></i>
          </button>
        </div>
      </div>

      {/* Deep RCA Content - Toggled via isDeepRcaExpanded */}
      {isDeepRcaExpanded && (
        <div className="space-y-6">
          {/* Event Comparison KPI Metric Cards */}
          <div className="glass-card p-6 border-cyan-500/30">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-slate-900/70 border border-rose-500/30">
                <div className="text-xs text-slate-400 mb-1">Event Bromine Recovery</div>
                <div className="text-2xl font-black text-rose-400">{selectedEvent.recovery_pct}%</div>
                <div className="text-[11px] text-slate-400 mt-1">
                  Yield: <strong className="text-emerald-300">{Number(selectedEvent.bromine_produced_mt).toFixed(2)} MT</strong> / Available: <strong className="text-sky-300">{Number(selectedEvent.available_bromine_mt).toFixed(2)} MT</strong>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-900/70 border border-cyan-500/30">
                <div className="text-xs text-slate-400 mb-1">Loss vs Baseline Benchmark</div>
                <div className="text-2xl font-black text-rose-400">
                  {selectedEvent.deviation_pct}% <span className="text-xs font-normal text-slate-400">pts</span>
                </div>
                <div className="text-[11px] text-cyan-300 mt-1">
                  Baseline Target: {analysisData?.event_summary?.baseline_recovery_pct || overviewData?.cohort_summary?.baseline_avg_recovery || 0}%
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-900/70 border border-amber-500/30">
                <div className="text-xs text-slate-400 mb-1">Bromine Production Deficit</div>
                <div className="text-2xl font-black text-amber-400">
                  {Number(selectedEvent.production_loss_mt).toFixed(2)} MT
                </div>
                <div className="text-[11px] text-slate-400 mt-1">
                  Unrecovered bromine lost in effluent/vent
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-900/70 border border-emerald-500/30">
                <div className="text-xs text-slate-400 mb-1">Loss vs Best Historical</div>
                <div className="text-2xl font-black text-rose-400">
                  {analysisData?.event_summary?.loss_vs_best_pct ?? '—'}% <span className="text-xs font-normal text-slate-400">pts</span>
                </div>
                <div className="text-[11px] text-emerald-300 mt-1">
                  Best Benchmark: {analysisData?.event_summary?.best_recovery_pct || overviewData?.cohort_summary?.best_avg_recovery || 0}%
                </div>
              </div>
            </div>
          </div>

          {/* Parameter Deviation Ranking Table */}
          <div className="glass-card p-5 border-white/10">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <i className="fa-solid fa-ranking-star text-amber-400"></i>
                  Process Parameters with Largest Historical Deviation
                </h3>
                <p className="text-xs text-slate-400">
                  Ranked by magnitude of percentage deviation from normal baseline operation. Click any parameter row to inspect correlation &amp; operating window.
                </p>
              </div>
              <span className="text-xs text-slate-400">
                {analysisData?.parameter_ranking?.length || 0} process parameters analyzed
              </span>
            </div>

            {analysisLoading ? (
              <div className="flex items-center justify-center py-12">
                <div className="w-6 h-6 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin"></div>
              </div>
            ) : (
              <div className="overflow-x-auto max-h-[420px] custom-scrollbar border border-white/5 rounded-xl">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-900/90 sticky top-0 z-10 text-slate-400 font-semibold border-b border-white/10">
                    <tr>
                      <th className="p-3">Parameter Name</th>
                      <th className="p-3">Subsystem</th>
                      <th className="p-3 text-right">Event Value</th>
                      <th className="p-3 text-right">Baseline Mean</th>
                      <th className="p-3 text-right">Best Mean</th>
                      <th className="p-3 text-right">Deviation Δ</th>
                      <th className="p-3 text-right">Deviation %</th>
                      <th className="p-3">Correlation with Recovery</th>
                      <th className="p-3">Evidence Strength</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {(analysisData?.parameter_ranking || []).map((param) => {
                      const isSelected = selectedParamId === param.id
                      const isDevPos = param.deviation_pct >= 0
                      return (
                        <tr
                          key={param.id}
                          onClick={() => onSelectParam(param.id)}
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-cyan-500/15 border-l-4 border-l-cyan-400 font-medium'
                              : 'hover:bg-white/5 text-slate-300'
                          }`}
                        >
                          <td className="p-3 font-bold text-white flex items-center gap-2">
                            {isSelected && <i className="fa-solid fa-arrow-right text-cyan-400 text-[10px]"></i>}
                            {param.name}
                          </td>
                          <td className="p-3">
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-white/5">
                              {param.category}
                            </span>
                          </td>
                          <td className="p-3 text-right font-extrabold text-white">
                            {param.event_value} <span className="text-[10px] text-slate-400 font-normal">{param.unit}</span>
                          </td>
                          <td className="p-3 text-right text-slate-300">
                            {param.baseline_mean} <span className="text-[10px] text-slate-500">{param.unit}</span>
                          </td>
                          <td className="p-3 text-right text-emerald-400">
                            {param.best_mean} <span className="text-[10px] text-slate-500">{param.unit}</span>
                          </td>
                          <td className={`p-3 text-right font-bold ${isDevPos ? 'text-amber-400' : 'text-rose-400'}`}>
                            {isDevPos ? `+${param.deviation_abs}` : param.deviation_abs}
                          </td>
                          <td className={`p-3 text-right font-black ${isDevPos ? 'text-amber-400' : 'text-rose-400'}`}>
                            {isDevPos ? `+${param.deviation_pct}%` : `${param.deviation_pct}%`}
                          </td>
                          <td className="p-3">
                            <span className="text-xs font-semibold text-slate-300">
                              r = {param.correlation_with_recovery > 0 ? `+${param.correlation_with_recovery}` : param.correlation_with_recovery}
                            </span>
                          </td>
                          <td className="p-3">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                              param.evidence_strength === 'Strong Historical Evidence'
                                ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                                : (param.evidence_strength === 'Moderate Evidence'
                                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                                    : 'bg-slate-800 text-slate-400 border-white/10')
                            }`}>
                              {param.evidence_strength}
                            </span>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Parameter Drilldown Studio */}
          {currentParamObj && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Column: Historical Operating Window Envelope */}
              <div className="lg:col-span-5 glass-card p-5 border-white/10 space-y-5">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-300 border border-cyan-500/20 uppercase">
                      Operating Envelope
                    </span>
                    <span className="text-xs text-slate-400">Parameter: <strong>{currentParamObj.name}</strong></span>
                  </div>
                  <h4 className="text-base font-bold text-white mt-1">Historical Operating Window</h4>
                  <p className="text-xs text-slate-400">
                    Interquartile ranges (P25 – P75) of {currentParamObj.name} across historical performance cohorts
                  </p>
                </div>

                <div className="space-y-4 pt-2">
                  {/* BEST RANGE */}
                  <div className="p-3.5 rounded-xl bg-slate-900/70 border border-emerald-500/20">
                    <div className="flex items-center justify-between text-xs font-semibold text-emerald-400 mb-1.5">
                      <span className="flex items-center gap-1.5">
                        <i className="fa-solid fa-circle-check"></i>
                        Best Performance Range
                      </span>
                      <span>
                        {currentParamObj.operating_envelope.best.p25} – {currentParamObj.operating_envelope.best.p75} {currentParamObj.unit}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 flex justify-between">
                      <span>Median: {currentParamObj.operating_envelope.best.median} {currentParamObj.unit}</span>
                      <span>Mean: {currentParamObj.operating_envelope.best.mean} {currentParamObj.unit}</span>
                    </div>
                  </div>

                  {/* BASELINE RANGE */}
                  <div className="p-3.5 rounded-xl bg-slate-900/70 border border-cyan-500/20">
                    <div className="flex items-center justify-between text-xs font-semibold text-cyan-300 mb-1.5">
                      <span className="flex items-center gap-1.5">
                        <i className="fa-solid fa-gauge"></i>
                        Normal Baseline Range
                      </span>
                      <span>
                        {currentParamObj.operating_envelope.baseline.p25} – {currentParamObj.operating_envelope.baseline.p75} {currentParamObj.unit}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 flex justify-between">
                      <span>Median: {currentParamObj.operating_envelope.baseline.median} {currentParamObj.unit}</span>
                      <span>Mean: {currentParamObj.operating_envelope.baseline.mean} {currentParamObj.unit}</span>
                    </div>
                  </div>

                  {/* WORST RANGE */}
                  <div className="p-3.5 rounded-xl bg-slate-900/70 border border-rose-500/20">
                    <div className="flex items-center justify-between text-xs font-semibold text-rose-400 mb-1.5">
                      <span className="flex items-center gap-1.5">
                        <i className="fa-solid fa-triangle-exclamation"></i>
                        Worst Performance Range
                      </span>
                      <span>
                        {currentParamObj.operating_envelope.worst.p25} – {currentParamObj.operating_envelope.worst.p75} {currentParamObj.unit}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 flex justify-between">
                      <span>Median: {currentParamObj.operating_envelope.worst.median} {currentParamObj.unit}</span>
                      <span>Mean: {currentParamObj.operating_envelope.worst.mean} {currentParamObj.unit}</span>
                    </div>
                  </div>

                  {/* SELECTED EVENT VALUE */}
                  <div className="p-3.5 rounded-xl bg-slate-900/90 border border-rose-500/50 shadow-md shadow-rose-950/40">
                    <div className="flex items-center justify-between text-xs font-bold text-white mb-1">
                      <span className="text-rose-400 font-bold">Selected Event Observation:</span>
                      <span className="text-lg font-black text-rose-400">
                        {currentParamObj.event_value} {currentParamObj.unit}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Deviation: <strong className="text-rose-400">{currentParamObj.deviation_pct > 0 ? `+${currentParamObj.deviation_pct}%` : `${currentParamObj.deviation_pct}%`}</strong> compared to Baseline
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-300">
                  <i className="fa-solid fa-circle-info mr-1.5"></i>
                  <strong>Engineering Note:</strong> Historical operating windows depict actual past operation and are not automated process setpoint commands.
                </div>
              </div>

              {/* Right Column: Historical Scatter Plot & Correlation */}
              <ChartCard
                title={`Historical Relationship: ${currentParamObj.name} vs. Recovery`}
                icon="fa-solid fa-chart-simple text-cyan-400"
                className="lg:col-span-7 glass-card p-5 border-white/10 flex flex-col justify-between"
                headerRight={
                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900/90 border border-cyan-500/30 text-xs shadow-sm">
                      <i className="fa-solid fa-calendar-days text-cyan-400 text-xs"></i>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] text-slate-400 font-semibold">Date Range:</span>
                        <span className="font-bold text-cyan-300">{activeScatterRange?.label}</span>
                        <span className="text-[10px] text-slate-400">({activeScatterRange?.full})</span>
                      </div>
                    </div>

                    <div className="flex items-center bg-slate-900/90 rounded-lg p-0.5 border border-white/10 text-xs">
                      <button
                        type="button"
                        onClick={() => setScatterYearFilter('ALL')}
                        className={`px-2.5 py-1 rounded-md font-bold transition-all cursor-pointer ${
                          scatterYearFilter === 'ALL'
                            ? 'bg-cyan-500 text-slate-950 shadow-sm'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        All Data
                      </button>
                      <button
                        type="button"
                        onClick={() => setScatterYearFilter('2025')}
                        className={`px-2.5 py-1 rounded-md font-bold transition-all cursor-pointer ${
                          scatterYearFilter === '2025'
                            ? 'bg-cyan-500 text-slate-950 shadow-sm'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        2025
                      </button>
                      <button
                        type="button"
                        onClick={() => setScatterYearFilter('2026')}
                        className={`px-2.5 py-1 rounded-md font-bold transition-all cursor-pointer ${
                          scatterYearFilter === '2026'
                            ? 'bg-cyan-500 text-slate-950 shadow-sm'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        2026
                      </button>
                    </div>

                    <span className="text-[11px] font-semibold text-rose-300 bg-rose-500/10 px-2.5 py-1 rounded border border-rose-500/20">
                      ● Event Value
                    </span>
                  </div>
                }
                chartHeight="h-[320px]"
              >
                <div className="flex-1 w-full min-h-0 flex flex-col justify-between">
                  <div className="flex-1 w-full min-h-[280px]">
                    {scatterLoading ? (
                      <div className="flex items-center justify-center h-full">
                        <div className="w-6 h-6 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin"></div>
                      </div>
                    ) : (
                      <Scatter data={scatterChartData} options={scatterChartOptions} />
                    )}
                  </div>
                  <div className="text-center pt-2 text-[11px] text-slate-500 italic flex-shrink-0">
                    "Correlation does not establish causation. Process parameters must be verified with physical reaction chemistry."
                  </div>
                </div>
              </ChartCard>
            </div>
          )}

          {/* Context Window: Timeline (±7 Days around Event) */}
          <ChartCard
            title="Event Context Timeline (±7 Days Window)"
            icon="fa-solid fa-clock-rotate-left text-emerald-400"
            className="glass-card p-5 border-white/10"
            headerRight={
              <span className="text-xs text-slate-400 font-semibold">
                Selected Event: <strong className="text-rose-400">{selectedEvent.date} ({selectedEvent.shift})</strong>
              </span>
            }
            chartHeight="h-[340px]"
          >
            <Chart type="line" data={contextChartData} options={contextChartOptions} />
          </ChartCard>
        </div>
      )}
    </div>
  )
}
