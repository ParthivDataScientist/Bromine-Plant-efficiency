import React from 'react'
import { Chart } from 'react-chartjs-2'
import ChartCard from '../../components/ChartCard'
import { PARAM_CATEGORIES, FLOW_SUBGROUPS } from './constants'

export default function RcaParameterBenchmarkSection({
  cohortParamCategory,
  setCohortParamCategory,
  batchFocusParam,
  setBatchFocusParam,
  cohortFlowSubGroup,
  setCohortFlowSubGroup,
  cohortCompareMode,
  setCohortCompareMode,
  selectedWorstBatchLimit,
  setSelectedWorstBatchLimit,
  selectedCohortFilter,
  setSelectedCohortFilter,
  cohortDistLoading,
  cohortBarChartData,
  cohortBarChartOptions,
  activeWorstBatches,
  activeCohortCategoryObj,
  activeCohortMetrics,
}) {
  return (
    <div className="glass-card p-6 sm:p-8 rounded-2xl border border-white/10 space-y-6">
      {/* Card Header with Title */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/10">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 uppercase tracking-wider">
              Section 2
            </span>
            <span className="text-xs text-slate-400 font-mono">
              {activeWorstBatches.length} Worst Shifts Loaded
            </span>
          </div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <i className="fa-solid fa-chart-column text-cyan-400"></i>
            Process Parameter Benchmark &amp; Cohort Distribution
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Compare actual operating parameters and consumption envelopes across worst batches side-by-side against baseline benchmarks.
          </p>
        </div>
      </div>

      {/* Structured Filter Controls */}
      <div className="bg-slate-950/70 p-3.5 rounded-xl border border-white/10 space-y-3">
        {/* Row 1: Parameter Category Buttons (ALL ON ONE LINE) + Individual Focus Dropdown */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1 whitespace-nowrap">
              <i className="fa-solid fa-filter text-cyan-400 text-[10px]"></i>
              Category:
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              {PARAM_CATEGORIES.map(cat => {
                const isActive = cohortParamCategory === cat.id
                return (
                  <button
                    key={`cohort-cat-${cat.id}`}
                    type="button"
                    onClick={() => {
                      setCohortParamCategory(cat.id)
                      setBatchFocusParam('ALL')
                      if (cat.id !== 'Flows & Consumptions') setCohortFlowSubGroup('ALL')
                    }}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer border ${
                      isActive
                        ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-bold shadow-sm'
                        : 'bg-slate-900/90 text-slate-300 border-slate-700/80 hover:bg-slate-800 hover:text-white hover:border-slate-500'
                    }`}
                    title={cat.name}
                  >
                    <i className={`fa-solid ${cat.icon} text-[10px] ${isActive ? 'text-slate-950' : 'text-slate-400'}`}></i>
                    <span>{cat.name}</span>
                    <span className={`text-[10px] px-1 py-0.2 rounded font-bold ${
                      isActive ? 'bg-slate-950/20 text-slate-950' : 'bg-slate-800 text-slate-400'
                    }`}>
                      {cat.metrics.length}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Individual Parameter Focus Filter */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1 whitespace-nowrap">
              <i className="fa-solid fa-bullseye text-amber-400 text-[10px]"></i>
              Focus:
            </span>
            <select
              value={batchFocusParam}
              onChange={(e) => setBatchFocusParam(e.target.value)}
              className="bg-slate-900 border border-slate-700 hover:border-cyan-500 focus:border-cyan-400 rounded-md px-2.5 py-1 text-xs text-white font-medium focus:outline-none transition-colors cursor-pointer max-w-[240px]"
            >
              <option value="ALL">All {activeCohortCategoryObj.name} ({activeCohortMetrics.length})</option>
              {activeCohortMetrics.map(m => (
                <option key={`focus-opt-${m.id}`} value={m.id}>
                  {m.name} ({m.unit})
                </option>
              ))}
            </select>

            {batchFocusParam !== 'ALL' && (
              <button
                type="button"
                onClick={() => setBatchFocusParam('ALL')}
                className="px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-600 text-xs font-semibold transition-colors cursor-pointer"
                title="Reset to all metrics in category"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Sub-Filters for Flows */}
        {cohortParamCategory === 'Flows & Consumptions' && batchFocusParam === 'ALL' && (
          <div className="flex items-center gap-2 pt-2 border-t border-white/5 flex-wrap">
            <span className="text-[11px] font-semibold text-slate-400 flex items-center gap-1 mr-1">
              <i className="fa-solid fa-sliders text-cyan-400 text-[10px]"></i> Flow Group:
            </span>
            <div className="inline-flex items-center gap-1.5 flex-wrap">
              {FLOW_SUBGROUPS.map(sub => {
                const isSubActive = cohortFlowSubGroup === sub.id
                return (
                  <button
                    key={`cohort-flow-sub-${sub.id}`}
                    type="button"
                    onClick={() => setCohortFlowSubGroup(sub.id)}
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-all flex items-center gap-1 cursor-pointer border ${
                      isSubActive
                        ? 'bg-cyan-500/25 text-cyan-200 border-cyan-400 shadow-sm font-bold'
                        : 'bg-slate-900/80 text-slate-400 border-slate-700 hover:bg-slate-800 hover:text-slate-200'
                    }`}
                  >
                    <i className={`fa-solid ${sub.icon} text-[9px]`}></i>
                    <span>{sub.name}</span>
                    <span className="text-[9px] opacity-75">({sub.count})</span>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* Row 2: Comparison Mode & Shift Count */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/5">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1 whitespace-nowrap mr-1">
              <i className="fa-solid fa-code-compare text-indigo-400 text-[10px]"></i>
              Mode:
            </span>
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCohortCompareMode('INDIVIDUAL_BATCHES')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer border ${
                  cohortCompareMode === 'INDIVIDUAL_BATCHES'
                    ? 'bg-rose-500 text-white border-rose-400 shadow-sm font-bold'
                    : 'bg-slate-900/90 text-slate-300 border-slate-700 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <i className="fa-solid fa-chart-simple text-[10px]"></i>
                <span>Individual Batches</span>
                <span className={`text-[10px] px-1 rounded font-bold ${
                  cohortCompareMode === 'INDIVIDUAL_BATCHES' ? 'bg-black/30 text-white' : 'bg-slate-800 text-slate-400'
                }`}>
                  {activeWorstBatches.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setCohortCompareMode('COHORT_AVERAGES')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer border ${
                  cohortCompareMode === 'COHORT_AVERAGES'
                    ? 'bg-cyan-500 text-slate-950 border-cyan-400 shadow-sm font-bold'
                    : 'bg-slate-900/90 text-slate-300 border-slate-700 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <i className="fa-solid fa-chart-bar text-[10px]"></i>
                <span>Cohort Averages</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider whitespace-nowrap">
              {cohortCompareMode === 'INDIVIDUAL_BATCHES' ? 'Batches to Display:' : 'Cohort Filter:'}
            </span>
            {cohortCompareMode === 'INDIVIDUAL_BATCHES' ? (
              <div className="inline-flex items-center gap-1">
                {[5, 9, 15, 'ALL'].map(count => (
                  <button
                    key={`batch-count-${count}`}
                    type="button"
                    onClick={() => setSelectedWorstBatchLimit(count)}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer border ${
                      selectedWorstBatchLimit === count
                        ? 'bg-rose-500 text-white border-rose-400 shadow-sm font-bold'
                        : 'bg-slate-900/90 text-slate-300 border-slate-700 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    {count === 'ALL' ? 'All' : `${count}`}
                  </button>
                ))}
              </div>
            ) : (
              <div className="inline-flex items-center gap-1">
                {[
                  { id: 'ALL', label: 'All' },
                  { id: 'WORST', label: 'Worst' },
                  { id: 'BASELINE', label: 'Baseline' },
                  { id: 'BEST', label: 'Best' }
                ].map(c => (
                  <button
                    key={`cohort-filt-${c.id}`}
                    type="button"
                    onClick={() => setSelectedCohortFilter(c.id)}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer border ${
                      selectedCohortFilter === c.id
                        ? 'bg-cyan-500 text-slate-950 border-cyan-400 shadow-sm font-bold'
                        : 'bg-slate-900/90 text-slate-300 border-slate-700 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Benchmark Chart */}
      <div className="space-y-6">
        <ChartCard
          title="Cohort Benchmark Parameter Distribution"
          icon="fa-solid fa-chart-column text-rose-400"
          className="w-full relative bg-slate-950/40 p-4 rounded-2xl border border-white/5"
          chartHeight="h-[440px]"
        >
          {cohortDistLoading ? (
            <div className="h-full flex items-center justify-center gap-3 text-cyan-400">
              <div className="w-6 h-6 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin"></div>
              <span className="text-sm font-semibold animate-pulse">Calculating Multi-Batch Parameter Distributions...</span>
            </div>
          ) : (
            <Chart type="bar" data={cohortBarChartData} options={cohortBarChartOptions} />
          )}
        </ChartCard>
      </div>
    </div>
  )
}
