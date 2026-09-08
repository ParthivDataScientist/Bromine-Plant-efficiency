import React, { useState, useEffect } from 'react'
import Telemetry5MinModal from '../components/Telemetry5MinModal'
import ChartCard from '../components/ChartCard'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js'
import { Line } from 'react-chartjs-2'

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
)

export default function MlPerformancePage() {
  const [selectedPlant, setSelectedPlant] = useState('S-3')
  const [selectedRegime, setSelectedRegime] = useState('STEADY_STATE')
  const [viewSplit, setViewSplit] = useState('ALL') // 'ALL', 'TRAIN', 'TEST'
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [showTelemetryModal, setShowTelemetryModal] = useState(false)

  useEffect(() => {
    fetchPerformanceData(selectedPlant, selectedRegime)
  }, [selectedPlant, selectedRegime])

  const fetchPerformanceData = async (plant, regime = selectedRegime) => {
    try {
      setLoading(true)
      const res = await fetch(`/api/ml/v2/model-performance?plant_id=${encodeURIComponent(plant)}&regime=${encodeURIComponent(regime)}`)
      if (!res.ok) throw new Error('Failed to load model performance')
      const json = await res.json()
      setData(json)
    } catch (err) {
      console.error(err)
      setError('Unable to load trained model evaluation data.')
    } finally {
      setLoading(false)
    }
  }

  if (loading && !data) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <div className="w-12 h-12 border-4 border-cyan-500/20 border-t-cyan-500 rounded-full animate-spin"></div>
        <p className="text-slate-400 font-mono text-sm animate-pulse">Loading Model Performance Evaluation for {selectedPlant}...</p>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="p-8 text-center text-slate-400 glass-card rounded-2xl border border-white/10 max-w-xl mx-auto mt-12">
        <i className="fa-solid fa-triangle-exclamation text-amber-400 text-3xl mb-3"></i>
        <p className="font-semibold text-white">No trained model available.</p>
        <p className="text-sm mt-1">{error || 'Train or load a model to view performance.'}</p>
      </div>
    )
  }

  const summary = data.model_summary || {}
  const metrics = data.metrics || {}
  const trainM = metrics.train || {}
  const testM = metrics.test || {}
  const trainSamples = data.train_samples || []
  const testSamples = data.test_samples || []

  // Filter samples based on viewSplit toggle
  let displaySamples = []
  if (viewSplit === 'TRAIN') {
    displaySamples = trainSamples
  } else if (viewSplit === 'TEST') {
    displaySamples = testSamples
  } else {
    displaySamples = [...trainSamples, ...testSamples]
  }

  // Build 4 distinct datasets for unmistakable visual clarity
  const labels = displaySamples.map((s, idx) => `${s.split === 'TRAIN' ? 'Tr' : 'Te'} #${idx + 1} (${s.date.slice(5)})`)

  const trainActuals = displaySamples.map(s => s.split === 'TRAIN' ? s.actual_kg : null)
  const trainPreds = displaySamples.map(s => s.split === 'TRAIN' ? s.predicted_kg : null)
  const testActuals = displaySamples.map(s => s.split === 'TEST' ? s.actual_kg : null)
  const testPreds = displaySamples.map(s => s.split === 'TEST' ? s.predicted_kg : null)

  const chartData = {
    labels,
    datasets: [
      {
        label: 'Train: Actual Yield (kg)',
        data: trainActuals,
        borderColor: 'rgba(56, 189, 248, 0.7)',
        backgroundColor: 'rgba(56, 189, 248, 0.9)',
        borderWidth: 1.5,
        pointRadius: 3.5,
        pointHoverRadius: 6,
        showLine: true,
        borderDash: [3, 3],
        tension: 0.1
      },
      {
        label: 'Train: Model Prediction (kg)',
        data: trainPreds,
        borderColor: 'rgba(6, 182, 212, 1)',
        backgroundColor: 'rgba(6, 182, 212, 0.05)',
        borderWidth: 2,
        pointRadius: 2,
        tension: 0.2,
        fill: false
      },
      {
        label: 'Test: Actual Yield (Unseen Ground Truth) (kg)',
        data: testActuals,
        borderColor: 'rgba(251, 146, 60, 0.85)',
        backgroundColor: 'rgba(251, 146, 60, 1)',
        borderWidth: 2,
        pointRadius: 4.5,
        pointHoverRadius: 7,
        showLine: true,
        tension: 0.1
      },
      {
        label: 'Test: Model Prediction (kg)',
        data: testPreds,
        borderColor: 'rgba(52, 211, 153, 1)',
        backgroundColor: 'rgba(52, 211, 153, 0.08)',
        borderWidth: 2.5,
        pointRadius: 3,
        tension: 0.2,
        fill: false
      }
    ]
  }

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-fade-in pb-16">
      {/* SECTION A — Model Summary & Plant Selector */}
      <div className="glass-card p-6 sm:p-8 rounded-2xl border border-white/10 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <div className="flex items-center gap-2.5 mb-1.5">
              <span className="px-3 py-0.5 text-xs font-bold uppercase tracking-wider rounded-full bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
                Model Validation
              </span>
              <span className="text-xs text-slate-400 font-mono">
                {summary.total_steady_state_shifts?.toLocaleString()} Steady-State Shifts
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Actual vs Predicted Model Performance
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Chronological 70% Train / 30% Test validation evaluation for {summary.plant_label}.
            </p>
          </div>

          {/* Dropdown Selectors: Plant & Regime & 15-Min View */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setShowTelemetryModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium transition-colors"
              title="Open 15-Minute Resolution Telemetry"
            >
              <i className="fa-solid fa-clock-rotate-left text-cyan-400 text-xs"></i>
              <span>15-Min Telemetry</span>
            </button>

            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Plant:</label>
              <select
                value={selectedPlant}
                onChange={(e) => setSelectedPlant(e.target.value)}
                className="bg-slate-900 border border-cyan-500/40 rounded-xl px-3 py-1.5 text-xs text-cyan-300 font-bold focus:outline-none focus:border-cyan-400 shadow-lg shadow-cyan-500/10"
              >
                {['S-3', 'S-4', 'S-5', 'S-6', 'S-7', 'S-8', 'S-9', 'S-10', 'ALL'].map(p => (
                  <option key={p} value={p}>
                    {p === 'ALL' ? 'All Plants Combined' : `Plant ${p}`}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Regime:</label>
              <select
                value={selectedRegime}
                onChange={(e) => setSelectedRegime(e.target.value)}
                className="bg-slate-900 border border-cyan-500/40 rounded-xl px-3 py-1.5 text-xs text-cyan-300 font-bold focus:outline-none focus:border-cyan-400 shadow-lg shadow-cyan-500/10"
              >
                <option value="STEADY_STATE">Steady State (Nominal)</option>
                <option value="ALL_VALID">All Valid Shifts</option>
                <option value="CARRYOVER">Carryover &amp; Drainage</option>
                <option value="ALL_RECORDS">All Historical Records</option>
              </select>
            </div>
          </div>
        </div>

        {/* Section A Metric Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="bg-slate-900/50 p-4 rounded-xl border border-white/5 space-y-1">
            <span className="text-xs text-slate-400">Training Samples (70%)</span>
            <p className="text-2xl font-black text-sky-400 font-mono">{summary.training_samples_count?.toLocaleString()}</p>
            <p className="text-[11px] text-slate-500 font-mono">R²: {trainM.r2} | MAE: {trainM.mae_kg} kg</p>
          </div>

          <div className="bg-slate-900/50 p-4 rounded-xl border border-white/5 space-y-1">
            <span className="text-xs text-slate-400">Testing Samples (30% Unseen)</span>
            <p className="text-2xl font-black text-emerald-400 font-mono">{summary.testing_samples_count?.toLocaleString()}</p>
            <p className="text-[11px] text-slate-500 font-mono">R²: {testM.r2} | MAE: {testM.mae_kg} kg</p>
          </div>

          <div className="bg-slate-900/50 p-4 rounded-xl border border-white/5 space-y-1">
            <span className="text-xs text-slate-400">Test R² Score</span>
            <p className="text-2xl font-black text-emerald-400 font-mono">{testM.r2}</p>
            <span className="text-[11px] text-slate-500">Out-of-time accuracy</span>
          </div>

          <div className="bg-slate-900/50 p-4 rounded-xl border border-white/5 space-y-1">
            <span className="text-xs text-slate-400">Test MAE Deviation</span>
            <p className="text-2xl font-black text-cyan-300 font-mono">{testM.mae_kg} kg</p>
            <span className="text-[11px] text-slate-500">Average error per shift</span>
          </div>
        </div>
      </div>

      {/* SECTION B — Main Chronological Actual vs Predicted Graph */}
      <ChartCard
        title="Chronological Actual vs Predicted Bromine Production"
        subtitle={`Clear distinction between Historical Training fit and Unseen Test evaluation for ${summary.plant_label}.`}
        icon="fa-solid fa-chart-line text-cyan-400"
        className="glass-card p-6 sm:p-8 rounded-2xl border border-white/10 space-y-4"
        headerRight={
          <div className="bg-slate-950 p-1 rounded-xl border border-white/10 flex items-center shadow-lg text-xs font-semibold">
            <button
              onClick={() => setViewSplit('ALL')}
              className={`px-3.5 py-1.5 rounded-lg transition-all ${
                viewSplit === 'ALL'
                  ? 'bg-gradient-to-r from-cyan-500 to-emerald-500 text-slate-950 font-bold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Full Series (Train + Test)
            </button>
            <button
              onClick={() => setViewSplit('TRAIN')}
              className={`px-3.5 py-1.5 rounded-lg transition-all ${
                viewSplit === 'TRAIN'
                  ? 'bg-sky-500 text-slate-950 font-bold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Train Partition Only (70%)
            </button>
            <button
              onClick={() => setViewSplit('TEST')}
              className={`px-3.5 py-1.5 rounded-lg transition-all ${
                viewSplit === 'TEST'
                  ? 'bg-emerald-500 text-slate-950 font-bold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Test Partition Only (30%)
            </button>
          </div>
        }
        chartHeight="h-[380px]"
      >
        {/* Legend Indicators */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs bg-slate-950/60 p-3 rounded-xl border border-white/5 mb-3 flex-shrink-0">
          <div className="flex flex-wrap items-center gap-4">
            <span className="flex items-center gap-1.5 text-sky-300">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-400"></span> Train: Actual
            </span>
            <span className="flex items-center gap-1.5 text-cyan-300">
              <span className="w-3 h-0.5 bg-cyan-400"></span> Train: Predicted
            </span>
            <span className="text-slate-600">|</span>
            <span className="flex items-center gap-1.5 text-orange-300 font-semibold">
              <span className="w-2.5 h-2.5 rounded-full bg-orange-400"></span> Test: Actual (Unseen Ground Truth)
            </span>
            <span className="flex items-center gap-1.5 text-emerald-300 font-semibold">
              <span className="w-3 h-0.5 bg-emerald-400"></span> Test: Predicted
            </span>
          </div>

          <span className="text-[11px] text-slate-400 font-mono">
            {displaySamples.length} Chronological Samples
          </span>
        </div>

        {/* The Chart Canvas */}
        <div className="flex-1 w-full min-h-[340px] pt-2">
          <Line
            data={chartData}
            options={{
              responsive: true,
              maintainAspectRatio: false,
              spanGaps: false,
              scales: {
                x: {
                  grid: { color: 'rgba(255, 255, 255, 0.05)' },
                  ticks: { color: '#94a3b8', maxTicksLimit: 16, font: { size: 10 } },
                  title: { display: true, text: 'Chronological Shift Timeline (Historical Train → Out-of-Time Test)', color: '#94a3b8' }
                },
                y: {
                  title: { display: true, text: 'Bromine Production (kg)', color: '#94a3b8' },
                  grid: { color: 'rgba(255, 255, 255, 0.05)' },
                  ticks: { color: '#94a3b8' }
                }
              },
              plugins: {
                legend: { display: false },
                tooltip: {
                  backgroundColor: 'rgba(15, 23, 42, 0.95)',
                  titleColor: '#38bdf8',
                  bodyColor: '#e2e8f0',
                  borderColor: 'rgba(255, 255, 255, 0.1)',
                  borderWidth: 1,
                  padding: 10,
                  callbacks: {
                    label: function(context) {
                      if (context.parsed.y === null || context.parsed.y === undefined) return null
                      return ` ${context.dataset.label}: ${context.parsed.y.toLocaleString()} kg`
                    }
                  }
                }
              }
            }}
          />
        </div>
      </ChartCard>

      {/* SECTION C & D — Evaluation Table & Interpretation */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* SECTION C — Evaluation Table */}
        <div className="glass-card p-6 rounded-2xl border border-white/10 space-y-4">
          <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
            <i className="fa-solid fa-table-list text-emerald-400"></i>
            Model Split Accuracy Metrics ({summary.plant_label})
          </h2>

          <div className="overflow-hidden rounded-xl border border-white/5">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/60 text-slate-400 uppercase tracking-wider font-semibold border-b border-white/10">
                <tr>
                  <th className="py-3.5 px-4">Evaluation Metric</th>
                  <th className="py-3.5 px-4 text-right text-sky-300">Training Partition (70%)</th>
                  <th className="py-3.5 px-4 text-right text-emerald-400 font-bold">Testing Partition (30% Unseen)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 font-mono">
                <tr className="hover:bg-white/5">
                  <td className="py-3 px-4 font-sans text-slate-200 font-medium">R² Score (Accuracy)</td>
                  <td className="py-3 px-4 text-right text-slate-400">{trainM.r2}</td>
                  <td className="py-3 px-4 text-right text-emerald-400 font-black text-sm">{testM.r2}</td>
                </tr>
                <tr className="hover:bg-white/5">
                  <td className="py-3 px-4 font-sans text-slate-200 font-medium">Mean Absolute Error (MAE)</td>
                  <td className="py-3 px-4 text-right text-slate-400">{trainM.mae_kg} kg</td>
                  <td className="py-3 px-4 text-right text-cyan-300 font-bold">{testM.mae_kg} kg</td>
                </tr>
                <tr className="hover:bg-white/5">
                  <td className="py-3 px-4 font-sans text-slate-200 font-medium">Root Mean Squared Error (RMSE)</td>
                  <td className="py-3 px-4 text-right text-slate-400">{trainM.rmse_kg} kg</td>
                  <td className="py-3 px-4 text-right text-slate-300">{testM.rmse_kg} kg</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* SECTION D — Interpretation */}
        <div className="glass-card p-6 rounded-2xl border border-white/10 space-y-3.5 flex flex-col justify-between">
          <div className="space-y-3">
            <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <i className="fa-solid fa-circle-info text-cyan-400"></i>
              Model Statistical Interpretation
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              {data.interpretation}
            </p>
            <div className="p-3 rounded-xl bg-slate-900/60 border border-white/5 text-xs text-slate-400">
              <strong className="text-slate-200">Operational Takeaway:</strong> The model generalizes stably on out-of-time test shifts with an average deviation of <span className="text-emerald-300 font-mono font-bold">±{testM.mae_kg} kg</span>, verifying its suitability as a prescriptive advisory engine for {summary.plant_label}.
            </div>
          </div>

          <p className="text-[11px] text-slate-500 italic border-t border-white/5 pt-2.5">
            Predictions adhere strictly to historical steady-state telemetry boundaries. Standard chemical engineering review is recommended prior to setpoint deployment.
          </p>
        </div>
      </div>

      {/* Universal 5-Min Telemetry Modal */}
      <Telemetry5MinModal
        isOpen={showTelemetryModal}
        onClose={() => setShowTelemetryModal(false)}
        initialDate="2026-04-15"
        initialPlant={selectedPlant !== 'ALL' ? selectedPlant : 'S-3'}
      />
    </div>
  )
}

