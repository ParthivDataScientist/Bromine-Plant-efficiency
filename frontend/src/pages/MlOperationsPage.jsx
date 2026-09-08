import React, { useState } from 'react'
import Telemetry5MinModal from '../components/Telemetry5MinModal'

export default function MlOperationsPage() {
  const [loading, setLoading] = useState(false)
  const [showTelemetryModal, setShowTelemetryModal] = useState(false)

  // 1. Plant & Feed Context (Fixed Conditions)
  const [plantId, setPlantId] = useState('S-3')
  const [selectedRegime, setSelectedRegime] = useState('STEADY_STATE')
  const [bitternGpl, setBitternGpl] = useState(0.48)
  const [availableBromine, setAvailableBromine] = useState(1680)
  const [bitternConsumption, setBitternConsumption] = useState(3500)
  const [prevShiftProd, setPrevShiftProd] = useState(920)

  // 2. Timeline & Weather / Seasonal Context
  const [shift, setShift] = useState('Shift 1')
  const [weatherSeason, setWeatherSeason] = useState('Summer')

  // 3. Current Controllable Operating Parameters
  const [chlorineFlow, setChlorineFlow] = useState(165)
  const [acidFlow, setAcidFlow] = useState(550)
  const [waterFlow, setWaterFlow] = useState(1350)
  const [bitternFlow, setBitternFlow] = useState(420)
  const [blowerRpm, setBlowerRpm] = useState(1410)

  // Auto-calculate Available Bromine = Bittern Volume * Bittern GPL
  const handleGplChange = (val) => {
    setBitternGpl(val)
    const numGpl = parseFloat(val)
    const numVol = parseFloat(bitternConsumption)
    if (!isNaN(numGpl) && !isNaN(numVol)) {
      setAvailableBromine(Math.round(numGpl * numVol * 10) / 10)
    }
  }

  const handleConsumptionChange = (val) => {
    setBitternConsumption(val)
    const numVol = parseFloat(val)
    const numGpl = parseFloat(bitternGpl)
    if (!isNaN(numGpl) && !isNaN(numVol)) {
      setAvailableBromine(Math.round(numGpl * numVol * 10) / 10)
    }
  }

  // Combined Analysis Result
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)

  // Architectural distinction: S-3 & S-4 = Single Circular, S-5 to S-10 = Dual Circular
  const isSingleCircular = plantId === 'S-3' || plantId === 'S-4'

  // Handle Unified Predict + Recommend Action
  const handleAnalyze = async (e) => {
    if (e) e.preventDefault()
    try {
      setLoading(true)
      setError(null)
      const res = await fetch('/api/ml/v2/recommend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plant_id: plantId,
          bittern_gpl: Number(bitternGpl),
          available_bromine: Number(availableBromine),
          bittern_consumption: Number(bitternConsumption),
          prev_shift_produced_br2: Number(prevShiftProd),
          shift: shift,
          shift_num: shift === 'Shift 1' ? 1 : (shift === 'Shift 2' ? 2 : 3),
          weather_season: weatherSeason,
          current_chlorine_flow: Number(chlorineFlow),
          current_bittern_flow: Number(bitternFlow),
          current_water_flow: Number(waterFlow),
          current_acid_flow: Number(acidFlow),
          current_blower_rpm: Number(blowerRpm)
        })
      })
      if (!res.ok) throw new Error('Analysis failed')
      const data = await res.json()
      setResult(data)
    } catch (err) {
      console.error(err)
      setError('Unable to calculate prediction and recommendations. Please check inputs.')
    } finally {
      setLoading(false)
    }
  }

  // Derived recoveries
  const availBr = Number(availableBromine) || 1
  const currentRecPct = result ? ((result.current_predicted_kg / availBr) * 100).toFixed(1) : 0
  const optRecPct = result ? ((result.predicted_produced_kg / availBr) * 100).toFixed(1) : 0

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-fade-in pb-16">
      {/* Header Banner */}
      <div className="glass-card p-6 rounded-2xl border border-white/10 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 mb-1.5">
            <span className="px-3 py-0.5 text-xs font-bold uppercase tracking-wider rounded-full bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
              AI Chemistry + ML Data Twin
            </span>
            <span className="text-xs text-slate-400 font-mono">
              Plant {plantId} Real-Time Decision Support
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Bromine Yield Optimizer &amp; Parameter Advisory
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Synthesizes ML empirical data with chemical thermodynamics, timeline (diurnal shift), and weather conditions for maximum bromine recovery.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setShowTelemetryModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium transition-colors"
            title="Open 15-Minute Resolution Telemetry"
          >
            <i className="fa-solid fa-clock-rotate-left text-cyan-400 text-xs"></i>
            <span>15-Min Telemetry</span>
          </button>

          <div className="flex items-center gap-2 text-xs font-semibold text-slate-400 bg-slate-900/80 px-4 py-2 rounded-xl border border-white/5">
            <i className="fa-solid fa-flask text-emerald-400"></i>
            <span>Stoichiometry + Optuna ML</span>
          </div>
        </div>
      </div>

      {/* Plant Structural Architecture Banner */}
      <div className={`glass-card p-4 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
        isSingleCircular 
          ? 'bg-amber-950/20 border-amber-500/40 text-amber-200' 
          : 'bg-cyan-950/20 border-cyan-500/40 text-cyan-200'
      }`}>
        <div className="flex items-center gap-3">
          <div className={`w-9 h-9 rounded-lg flex items-center justify-center text-base font-bold ${
            isSingleCircular ? 'bg-amber-500/20 text-amber-400' : 'bg-cyan-500/20 text-cyan-400'
          }`}>
            <i className={`fa-solid ${isSingleCircular ? 'fa-circle-dot' : 'fa-arrows-split-up-and-left'}`}></i>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-white text-sm">
                Plant {plantId}: {isSingleCircular ? 'Single Circular Stripping Plant' : 'Dual Circular Stripping Plant'}
              </span>
              <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase border ${
                isSingleCircular 
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40' 
                  : 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
              }`}>
                {isSingleCircular ? 'Single Loop (AB-1)' : 'Dual Loop (AB-1 + AB-2)'}
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-0.5">
              {isSingleCircular 
                ? 'S-3 & S-4 utilize a single circular stripping tower with 1-stage AB-1 absorption. Hydraulic capacity: 320 - 420 m³/h • Column ΔP limit: 125 mmWC.'
                : 'S-5 to S-10 utilize high-throughput dual circular columns with 2-stage (AB-1 primary + AB-2 polishing) absorption. Hydraulic capacity: 440 - 560 m³/h • Column ΔP limit: 155 mmWC.'}
            </p>
          </div>
        </div>

        <div className="text-right text-xs font-mono text-slate-400">
          <span>Active Absorbers: </span>
          <strong className="text-white">{isSingleCircular ? 'AB-1 Only' : 'AB-1 + AB-2'}</strong>
        </div>
      </div>

      {/* Unified Input Form */}
      <form onSubmit={handleAnalyze} className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Section 1: Plant & Timeline / Weather Conditions */}
          <div className="glass-card p-6 rounded-2xl border border-white/10 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <i className="fa-solid fa-atom text-cyan-400"></i>
                1. Plant Context, Timeline &amp; Weather
              </h2>
              <span className="text-[10px] uppercase font-bold text-cyan-400">Environmental &amp; Feed</span>
            </div>

            <div className="space-y-3.5 text-xs">
              {/* Plant and Regime */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-400 block mb-1 font-medium">Operating Plant</label>
                  <select
                    value={plantId}
                    onChange={(e) => setPlantId(e.target.value)}
                    className="w-full bg-slate-900 border border-cyan-500/30 rounded-xl px-3.5 py-2.5 text-white font-semibold focus:outline-none focus:border-cyan-400"
                  >
                    {['S-3', 'S-4', 'S-5', 'S-6', 'S-7', 'S-8', 'S-9', 'S-10'].map(p => (
                      <option key={p} value={p}>
                        Plant {p} ({p === 'S-3' || p === 'S-4' ? 'Single Circular' : 'Dual Circular'})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-slate-400 block mb-1 font-medium">Operating Regime</label>
                  <select
                    value={selectedRegime}
                    onChange={(e) => setSelectedRegime(e.target.value)}
                    className="w-full bg-slate-900 border border-cyan-500/30 rounded-xl px-3.5 py-2.5 text-cyan-300 font-bold focus:outline-none focus:border-cyan-400"
                  >
                    <option value="STEADY_STATE">Steady State (Nominal)</option>
                    <option value="ALL_VALID">All Valid Shifts</option>
                    <option value="CARRYOVER">Carryover &amp; Drainage</option>
                    <option value="ALL_RECORDS">All Historical Records</option>
                  </select>
                </div>
              </div>

              {/* Timeline (Shift) and Weather (Season) */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-400 block mb-1 font-medium flex items-center gap-1.5">
                    <i className="fa-solid fa-clock text-amber-400"></i>
                    Timeline / Shift
                  </label>
                  <select
                    value={shift}
                    onChange={(e) => setShift(e.target.value)}
                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-white font-medium focus:border-cyan-400"
                  >
                    <option value="Shift 1">Shift 1 (Day - Solar Heat Peak / ~38°C)</option>
                    <option value="Shift 2">Shift 2 (Evening - Thermal Transition / ~30°C)</option>
                    <option value="Shift 3">Shift 3 (Night - Peak Absorption Window / ~24°C)</option>
                  </select>
                </div>

                <div>
                  <label className="text-slate-400 block mb-1 font-medium flex items-center gap-1.5">
                    <i className="fa-solid fa-cloud-sun text-cyan-400"></i>
                    Weather / Season
                  </label>
                  <select
                    value={weatherSeason}
                    onChange={(e) => setWeatherSeason(e.target.value)}
                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-white font-medium focus:border-cyan-400"
                  >
                    <option value="Summer">Summer (Hot &amp; Dry - High Solar Evaporation)</option>
                    <option value="Monsoon">Monsoon (High Humidity - Dilute Bittern GPL)</option>
                    <option value="Winter">Winter (Cool &amp; Dense - Peak Recovery)</option>
                  </select>
                </div>
              </div>

              {/* Feed Bittern & GPL */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-400 block mb-1 font-medium">Bittern Consumption (m³/shift)</label>
                  <input
                    type="number"
                    value={bitternConsumption}
                    onChange={(e) => handleConsumptionChange(e.target.value)}
                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-white font-mono"
                    required
                  />
                </div>

                <div>
                  <label className="text-slate-400 block mb-1 font-medium">Bittern GPL (g/L)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={bitternGpl}
                    onChange={(e) => handleGplChange(e.target.value)}
                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-white font-mono"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-slate-400 font-medium">Raw Available Br₂ (kg)</label>
                    <span className="text-[10px] text-cyan-400 font-mono">Vol × GPL</span>
                  </div>
                  <input
                    type="number"
                    value={availableBromine}
                    onChange={(e) => setAvailableBromine(e.target.value)}
                    className="w-full bg-slate-950 border border-cyan-500/20 rounded-xl px-3 py-2 text-cyan-300 font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="text-slate-400 block mb-1 font-medium">Previous Shift Output (kg)</label>
                  <input
                    type="number"
                    value={prevShiftProd}
                    onChange={(e) => setPrevShiftProd(e.target.value)}
                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-white font-mono"
                    required
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Current Controllable Operating Setpoints */}
          <div className="glass-card p-6 rounded-2xl border border-white/10 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <i className="fa-solid fa-sliders text-cyan-400"></i>
                2. Current Controllable Levers
              </h2>
              <span className="text-[10px] uppercase font-bold text-emerald-400">DCS Setpoints</span>
            </div>

            <div className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-400 block mb-1 font-medium">Current Chlorine Flow (kg/h)</label>
                  <input
                    type="number"
                    value={chlorineFlow}
                    onChange={(e) => setChlorineFlow(e.target.value)}
                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-white font-mono"
                    required
                  />
                </div>

                <div>
                  <label className="text-slate-400 block mb-1 font-medium">Current Acid Flow (kg/h)</label>
                  <input
                    type="number"
                    value={acidFlow}
                    onChange={(e) => setAcidFlow(e.target.value)}
                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-white font-mono"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-slate-400 block mb-1 font-medium">Water Flow (m³/h)</label>
                  <input
                    type="number"
                    value={waterFlow}
                    onChange={(e) => setWaterFlow(e.target.value)}
                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-white font-mono"
                    required
                  />
                </div>

                <div>
                  <label className="text-slate-400 block mb-1 font-medium">Bittern Flow (m³/h)</label>
                  <input
                    type="number"
                    value={bitternFlow}
                    onChange={(e) => setBitternFlow(e.target.value)}
                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-white font-mono"
                    required
                  />
                </div>

                <div>
                  <label className="text-slate-400 block mb-1 font-medium">Blower (RPM)</label>
                  <input
                    type="number"
                    value={blowerRpm}
                    onChange={(e) => setBlowerRpm(e.target.value)}
                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-white font-mono"
                    required
                  />
                </div>
              </div>

              <div className="p-3 bg-slate-950/60 rounded-xl border border-white/5 text-[11px] text-slate-400 space-y-1">
                <div className="flex items-center gap-1.5 text-cyan-300 font-semibold">
                  <i className="fa-solid fa-lightbulb"></i>
                  <span>AI Chemical Guidance:</span>
                </div>
                <p>
                  Calculates exact stoichiometric chlorine demand based on GPL, evaluates {isSingleCircular ? 'single circular' : 'dual circular'} tower hydraulics, and adjusts for {shift} temperature conditions.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Action Button */}
        <button
          type="submit"
          disabled={loading}
          className="w-full py-4 rounded-2xl bg-gradient-to-r from-cyan-500 via-teal-400 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 text-slate-950 font-black text-sm uppercase tracking-wider flex items-center justify-center gap-3 transition-all shadow-xl shadow-cyan-500/20 disabled:opacity-50"
        >
          <i className={`fa-solid ${loading ? 'fa-spinner fa-spin' : 'fa-wand-magic-sparkles'}`}></i>
          {loading ? 'Synthesizing AI Chemistry & ML Optimization...' : 'Calculate AI Chemical Metrics & Optimal Plant Levers'}
        </button>
      </form>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-center gap-2">
          <i className="fa-solid fa-circle-exclamation"></i>
          {error}
        </div>
      )}

      {/* COMBINED OUTPUT RESULTS DASHBOARD */}
      {result && (
        <div className="space-y-6 animate-fade-in">
          {/* Executive Comparison Banner */}
          <div className="glass-card p-6 sm:p-8 rounded-2xl border border-emerald-500/30 bg-gradient-to-r from-slate-900 via-emerald-950/20 to-slate-900 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-2">
                <i className="fa-solid fa-chart-pie"></i>
                Maximum Bromine Yield Projection ({result.plant_id} • {result.plant_architecture?.title || (isSingleCircular ? 'Single Circular' : 'Dual Circular')})
              </span>
              <span className="px-3 py-1 text-[11px] font-bold rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                {result.plant_architecture?.badge} • {shift}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 items-center">
              {/* Current Forecast */}
              <div className="bg-slate-950/60 p-4 rounded-xl border border-white/5 space-y-1">
                <span className="text-xs text-slate-400">Current Setting Baseline</span>
                <p className="text-2xl sm:text-3xl font-bold text-slate-200 font-mono">
                  {result.current_predicted_kg?.toLocaleString()} <span className="text-sm font-sans text-slate-400">kg</span>
                </p>
                <p className="text-xs font-mono text-cyan-300">
                  Recovery: <span className="font-bold">{currentRecPct}%</span>
                </p>
              </div>

              {/* Optimized Feasible Yield */}
              <div className="bg-slate-950/60 p-4 rounded-xl border border-emerald-500/30 space-y-1 shadow-lg shadow-emerald-500/10">
                <span className="text-xs text-emerald-400 font-semibold">AI + ML Maximum Yield</span>
                <p className="text-3xl sm:text-4xl font-black text-emerald-400 font-mono">
                  {result.predicted_produced_kg?.toLocaleString()} <span className="text-base font-sans text-slate-300">kg</span>
                </p>
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-emerald-300 font-bold">Target Recovery: {optRecPct}%</span>
                  <span className="text-slate-400 text-[10px]">90% CI: {result.expected_range_kg?.[0]}–{result.expected_range_kg?.[1]} kg</span>
                </div>
              </div>

              {/* Expected Improvement Delta */}
              <div className="bg-slate-950/60 p-4 rounded-xl border border-white/5 space-y-1">
                <span className="text-xs text-slate-400">Potential Yield Gain</span>
                <p className="text-2xl sm:text-3xl font-black text-cyan-300 font-mono">
                  {result.expected_difference_kg > 0 ? `+${result.expected_difference_kg}` : result.expected_difference_kg} kg
                  <span className="text-base ml-2 text-cyan-400 font-bold">
                    ({result.expected_difference_pct > 0 ? `+${result.expected_difference_pct}%` : `${result.expected_difference_pct}%`})
                  </span>
                </p>
                <p className="text-[11px] text-slate-400">
                  By matching stoichiometric chlorine &amp; circular hydraulics
                </p>
              </div>
            </div>
          </div>

          {/* AI Chemical Metrics Target Deck */}
          {result.chemical_metrics && (
            <div className="glass-card p-6 rounded-2xl border border-cyan-500/30 bg-slate-950/70 space-y-4">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <i className="fa-solid fa-flask-vial text-cyan-400"></i>
                  Target Chemistry Metrics for Maximum Bromine (GPL {bitternGpl} g/L • {shift} • {weatherSeason})
                </h3>
                <span className="text-[11px] text-cyan-300 font-mono">Stoichiometric Factor: {result.chemical_metrics.chlorine_excess_factor}x</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-slate-900/80 p-3.5 rounded-xl border border-white/5">
                  <span className="text-slate-400 text-[11px] block">Recommended Chlorine</span>
                  <span className="text-xl font-extrabold text-emerald-400 font-mono">{result.chemical_metrics.recommended_chlorine_flow_kgh}</span>
                  <span className="text-xs text-slate-400 ml-1">kg/h</span>
                  <p className="text-[10px] text-slate-400 mt-1">Stoich Demand: {result.chemical_metrics.theoretical_chlorine_demand_kgh} kg/h</p>
                </div>

                <div className="bg-slate-900/80 p-3.5 rounded-xl border border-white/5">
                  <span className="text-slate-400 text-[11px] block">Reaction pH Envelope</span>
                  <span className="text-xl font-extrabold text-cyan-300 font-mono">{result.chemical_metrics.target_reaction_ph1}</span>
                  <span className="text-xs text-slate-400 ml-1">pH-1</span>
                  <p className="text-[10px] text-slate-400 mt-1">Target pH-2: {result.chemical_metrics.target_reaction_ph2}</p>
                </div>

                <div className="bg-slate-900/80 p-3.5 rounded-xl border border-white/5">
                  <span className="text-slate-400 text-[11px] block">Target Bittern Inflow</span>
                  <span className="text-xl font-extrabold text-amber-300 font-mono">{result.chemical_metrics.recommended_bittern_flow_m3h}</span>
                  <span className="text-xs text-slate-400 ml-1">m³/h</span>
                  <p className="text-[10px] text-slate-400 mt-1">Cap: {result.plant_architecture?.capacity_envelope}</p>
                </div>

                <div className="bg-slate-900/80 p-3.5 rounded-xl border border-white/5">
                  <span className="text-slate-400 text-[11px] block">Recommended SO₂ Feed</span>
                  <span className="text-xl font-extrabold text-indigo-300 font-mono">{result.chemical_metrics.recommended_so2_flow_kgh}</span>
                  <span className="text-xs text-slate-400 ml-1">kg/h</span>
                  <p className="text-[10px] text-slate-400 mt-1">Blower Speed: {result.chemical_metrics.recommended_blower_rpm} RPM</p>
                </div>
              </div>
            </div>
          )}

          {/* AI Chemical Engineering Rationale Box */}
          {result.ai_chemistry_explanations && (
            <div className="glass-card p-6 rounded-2xl border border-white/10 space-y-4">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <i className="fa-solid fa-graduation-cap text-cyan-400"></i>
                Chemical Engineering &amp; Thermodynamic Rationale
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="p-4 rounded-xl bg-slate-950/80 border border-white/5 space-y-2">
                  <strong className="text-cyan-300 flex items-center gap-1.5">
                    <i className="fa-solid fa-atom"></i>
                    1. Stoichiometric Oxidation
                  </strong>
                  <p className="text-slate-400 leading-relaxed">
                    {result.ai_chemistry_explanations.stoichiometry_and_kinetics}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-950/80 border border-white/5 space-y-2">
                  <strong className="text-amber-300 flex items-center gap-1.5">
                    <i className="fa-solid fa-tower-observation"></i>
                    2. Single vs Dual Circular Hydraulics
                  </strong>
                  <p className="text-slate-400 leading-relaxed">
                    {result.ai_chemistry_explanations.tower_hydraulics_and_architecture}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-950/80 border border-white/5 space-y-2">
                  <strong className="text-emerald-300 flex items-center gap-1.5">
                    <i className="fa-solid fa-temperature-half"></i>
                    3. Shift Diurnal &amp; Climate Impact
                  </strong>
                  <p className="text-slate-400 leading-relaxed">
                    {result.ai_chemistry_explanations.timeline_and_weather_thermodynamics}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* AI Prescriptive Protocols: WHAT TO DO vs WHAT NOT TO DO */}
          {(result.what_to_do || result.what_not_to_do) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Green DOs */}
              <div className="bg-emerald-950/20 border border-emerald-500/40 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-emerald-500/20">
                  <span className="text-xs font-extrabold text-emerald-400 uppercase tracking-wider flex items-center gap-2">
                    <i className="fa-solid fa-circle-check"></i>
                    WHAT SHOULD BE DONE (DO) — Operational Prescriptions
                  </span>
                  <span className="text-[10px] text-emerald-300 font-mono font-bold">Plant {plantId} SOP</span>
                </div>
                <ul className="space-y-2 text-xs text-slate-200">
                  {(result.what_to_do || []).map((d, idx) => (
                    <li key={idx} className="flex items-start gap-2 bg-slate-900/60 p-2.5 rounded-xl border border-emerald-500/10">
                      <i className="fa-solid fa-check text-emerald-400 mt-0.5 text-xs flex-shrink-0"></i>
                      <span className="text-[11px] leading-relaxed">{d}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Red DON'Ts */}
              <div className="bg-rose-950/20 border border-rose-500/40 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-rose-500/20">
                  <span className="text-xs font-extrabold text-rose-400 uppercase tracking-wider flex items-center gap-2">
                    <i className="fa-solid fa-ban"></i>
                    WHAT NOT TO DO (DON'T) — Operational Hazards
                  </span>
                  <span className="text-[10px] text-rose-300 font-mono font-bold">Critical Limits</span>
                </div>
                <ul className="space-y-2 text-xs text-slate-200">
                  {(result.what_not_to_do || []).map((dn, idx) => (
                    <li key={idx} className="flex items-start gap-2 bg-slate-900/60 p-2.5 rounded-xl border border-rose-500/10">
                      <i className="fa-solid fa-triangle-exclamation text-rose-400 mt-0.5 text-xs flex-shrink-0"></i>
                      <span className="text-[11px] leading-relaxed">{dn}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* Section: Primary Operating Parameter Setpoints Table */}
          <div className="glass-card p-6 rounded-2xl border border-white/10 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <i className="fa-solid fa-sliders text-cyan-400"></i>
                Recommended Operating Flow Levers
              </h3>
              <span className="text-[11px] text-slate-400 font-mono">Plant {result.plant_id} Safe Envelope</span>
            </div>

            <div className="overflow-hidden rounded-xl border border-white/5">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950/60 text-slate-400 uppercase tracking-wider font-semibold border-b border-white/10">
                  <tr>
                    <th className="py-3 px-4">Parameter</th>
                    <th className="py-3 px-4 text-right">Current Setting</th>
                    <th className="py-3 px-4 text-right text-emerald-400 font-bold">Recommended Value</th>
                    <th className="py-3 px-4 text-center">Unit</th>
                    <th className="py-3 px-4 text-right">Expected Change</th>
                    <th className="py-3 px-4 text-right">Safe Range (P5–P95)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 font-mono">
                  {result.recommended_parameters?.map((p) => (
                    <tr key={p.raw_key} className="hover:bg-white/5 transition-colors">
                      <td className="py-3 px-4 font-sans text-white font-medium">{p.parameter_name}</td>
                      <td className="py-3 px-4 text-right text-slate-400">{p.current_value}</td>
                      <td className="py-3 px-4 text-right text-emerald-400 font-bold text-sm">{p.recommended_value}</td>
                      <td className="py-3 px-4 text-center text-slate-400 font-sans">{p.unit}</td>
                      <td className="py-3 px-4 text-right text-cyan-300 font-bold">
                        {p.percent_change > 0 ? `+${p.percent_change}%` : `${p.percent_change}%`}
                      </td>
                      <td className="py-3 px-4 text-right text-slate-400 text-[11px]">
                        {p.normal_range ? `${p.normal_range[0]} – ${p.normal_range[1]}` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section: Absorption & Column Aerodynamics Advisory (AB-1, AB-2, Suction Pressure) */}
          {result.absorption_pressure_advisory && (
            <div className="glass-card p-6 rounded-2xl border border-cyan-500/20 bg-slate-900/40 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-4">
                <div>
                  <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                    <i className="fa-solid fa-gauge text-emerald-400"></i>
                    Absorber ({isSingleCircular ? 'AB-1 Only' : 'AB-1 & AB-2'}) &amp; Column Aerodynamic Pressure Advisory
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Target spray pressures and draft setpoints tailored to {isSingleCircular ? 'single circular column' : 'dual circular two-stage absorption'}.
                  </p>
                </div>
                <span className={`px-2.5 py-1 text-[10px] font-bold rounded-lg border ${
                  isSingleCircular ? 'bg-amber-500/10 text-amber-300 border-amber-500/20' : 'bg-cyan-500/10 text-cyan-300 border-cyan-500/20'
                }`}>
                  {isSingleCircular ? 'Single Circular Design' : 'Dual Circular Design'}
                </span>
              </div>

              <div className={`grid grid-cols-1 ${isSingleCircular ? 'md:grid-cols-2' : 'md:grid-cols-3'} gap-6`}>
                {/* AB-1 Card */}
                {result.absorption_pressure_advisory.ab1 && (
                  <div className="bg-slate-950/70 p-4 rounded-xl border border-white/10 space-y-3 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-extrabold text-cyan-300">
                          {result.absorption_pressure_advisory.ab1.title}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mb-3">
                        {result.absorption_pressure_advisory.ab1.description}
                      </p>

                      <div className="space-y-2.5">
                        {result.absorption_pressure_advisory.ab1.points.map((pt) => (
                          <div key={pt.raw_key} className="p-2.5 rounded-lg bg-slate-900/80 border border-white/5 space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-slate-300 font-medium">{pt.label}</span>
                              <span className="text-emerald-400 font-bold font-mono text-sm">
                                {pt.target_value} {pt.unit}
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                              <span>Safe Range:</span>
                              <span>{pt.normal_range[0]} – {pt.normal_range[1]} {pt.unit}</span>
                            </div>
                            <p className="text-[10px] text-slate-400 italic pt-0.5">{pt.rationale}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* AB-2 Card (Only present if Dual Circular) */}
                {result.absorption_pressure_advisory.ab2 && (
                  <div className="bg-slate-950/70 p-4 rounded-xl border border-white/10 space-y-3 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-extrabold text-cyan-300">
                          {result.absorption_pressure_advisory.ab2.title}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mb-3">
                        {result.absorption_pressure_advisory.ab2.description}
                      </p>

                      <div className="space-y-2.5">
                        {result.absorption_pressure_advisory.ab2.points.map((pt) => (
                          <div key={pt.raw_key} className="p-2.5 rounded-lg bg-slate-900/80 border border-white/5 space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-slate-300 font-medium">{pt.label}</span>
                              <span className="text-emerald-400 font-bold font-mono text-sm">
                                {pt.target_value} {pt.unit}
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                              <span>Safe Range:</span>
                              <span>{pt.normal_range[0]} – {pt.normal_range[1]} {pt.unit}</span>
                            </div>
                            <p className="text-[10px] text-slate-400 italic pt-0.5">{pt.rationale}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Aerodynamics Card */}
                {result.absorption_pressure_advisory.aerodynamics && (
                  <div className="bg-slate-950/70 p-4 rounded-xl border border-white/10 space-y-3 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-extrabold text-amber-300">
                          {result.absorption_pressure_advisory.aerodynamics.title}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mb-3">
                        {result.absorption_pressure_advisory.aerodynamics.description}
                      </p>

                      <div className="space-y-2.5">
                        {result.absorption_pressure_advisory.aerodynamics.points.map((pt) => (
                          <div key={pt.raw_key} className="p-2.5 rounded-lg bg-slate-900/80 border border-white/5 space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-slate-300 font-medium">{pt.label}</span>
                              <span className="text-cyan-300 font-bold font-mono text-sm">
                                {pt.target_value} {pt.unit}
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                              <span>Safe Range:</span>
                              <span>{pt.normal_range[0]} – {pt.normal_range[1]} {pt.unit}</span>
                            </div>
                            <p className="text-[10px] text-slate-400 italic pt-0.5">{pt.rationale}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Universal 15-Min Telemetry Modal */}
      <Telemetry5MinModal
        isOpen={showTelemetryModal}
        onClose={() => setShowTelemetryModal(false)}
        initialDate="2026-07-15"
        initialPlant={plantId}
      />
    </div>
  )
}
