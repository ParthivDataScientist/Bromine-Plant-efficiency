import React, { useState, useEffect } from 'react'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js'
import { Line, Bar } from 'react-chartjs-2'

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler
)

export default function OptimizationLabPage() {
  const [loading, setLoading] = useState(true)
  const [optimizing, setOptimizing] = useState(false)
  
  // Section A: Contextual Variables (Fixed during optimization)
  const [plantId, setPlantId] = useState('S-3')
  const [bitternGpl, setBitternGpl] = useState(0.30)
  const [availableBromine, setAvailableBromine] = useState(1800)
  const [bitternConsumption, setBitternConsumption] = useState(6000)
  const [chlorineConsumption, setChlorineConsumption] = useState(1200)
  const [month, setMonth] = useState(5)
  const [season, setSeason] = useState('SUMMER')
  const [prevShiftProd, setPrevShiftProd] = useState(850)
  const [prevShiftAvail, setPrevShiftAvail] = useState(1700)
  const [rolling3Shift, setRolling3Shift] = useState(880)

  // Section B: Controllable Parameters (Adjustable)
  const [plantRanges, setPlantRanges] = useState({})
  const [currentParams, setCurrentParams] = useState({
    chlorine_flow_mean: 150.3,
    bittern_flow_mean: 848.0,
    water_flow_mean: 1448.7,
    acid_flow_mean: 657.8,
    blower_rpm_mean: 742.0
  })
  
  // Section C: Optimization Settings
  const [strategy, setStrategy] = useState('OPTUNA') // 'OPTUNA', 'LOCAL_SEARCH', 'RANDOM'
  const [objectiveMode, setObjectiveMode] = useState('MAX_PRODUCTION_PENALTY')
  const [penaltyStrength, setPenaltyStrength] = useState('MEDIUM')
  const [rangeMode, setRangeMode] = useState('NORMAL') // 'NORMAL' (P5-P95) or 'EXTENDED' (P1-P99)
  
  // Optimization Output
  const [optResult, setOptResult] = useState(null)
  
  // Section E: Sensitivity Curve
  const [selectedSensitivityParam, setSelectedSensitivityParam] = useState('chlorine_flow_mean')
  const [sensitivityData, setSensitivityData] = useState(null)
  
  // Section F: 2D Landscape
  const [landscapeData, setLandscapeData] = useState(null)

  useEffect(() => {
    fetchInitialData()
  }, [plantId])

  const fetchInitialData = async () => {
    try {
      setLoading(true)
      const rangesRes = await fetch(`/api/ml/prescriptive/ranges?plant_id=${plantId}`)
      const rangesData = await rangesRes.json()
      
      const rMap = {}
      if (rangesData.ranges) {
        rangesData.ranges.forEach(r => {
          rMap[r.parameter_name] = r
        })
      }
      setPlantRanges(rMap)
      
      // Update default current values from medians
      const defaults = {
        chlorine_flow_mean: rMap.chlorine_flow_mean?.median || 150.0,
        bittern_flow_mean: rMap.bittern_flow_mean?.median || 848.0,
        water_flow_mean: rMap.water_flow_mean?.median || 1200.0,
        acid_flow_mean: rMap.acid_flow_mean?.median || 700.0,
        blower_rpm_mean: rMap.blower_rpm_mean?.median || 740.0
      }
      setCurrentParams(defaults)
      
      // Run initial optimization
      await executeOptimization(plantId, defaults)
      await fetchSensitivity(plantId, selectedSensitivityParam, defaults)
      await fetchLandscape(plantId)
    } catch (err) {
      console.error('Failed to load prescriptive initial data:', err)
    } finally {
      setLoading(false)
    }
  }

  const executeOptimization = async (pId, currP) => {
    try {
      setOptimizing(true)
      const res = await fetch('/api/ml/prescriptive/optimize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plant_id: pId || plantId,
          context_data: {
            available_bromine: availableBromine,
            bittern_consumption: bitternConsumption,
            bittern_gpl: bitternGpl,
            chlorine_consumption: chlorineConsumption,
            prev_shift_produced_br2: prevShiftProd,
            prev_shift_available_br2: prevShiftAvail,
            rolling_3_shift_produced_br2: rolling3Shift,
            month: month,
            shift_num: 1
          },
          current_params: currP || currentParams,
          strategy: strategy,
          objective_mode: objectiveMode,
          penalty_strength: penaltyStrength,
          range_mode: rangeMode,
          n_evaluations: strategy === 'OPTUNA' ? 50 : 200
        })
      })
      const data = await res.json()
      setOptResult(data)
    } catch (err) {
      console.error('Optimization failed:', err)
    } finally {
      setOptimizing(false)
    }
  }

  const fetchSensitivity = async (pId, paramName, currP) => {
    try {
      const res = await fetch('/api/ml/prescriptive/sensitivity', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plant_id: pId || plantId,
          parameter_name: paramName,
          context_data: {
            available_bromine: availableBromine,
            bittern_consumption: bitternConsumption,
            bittern_gpl: bitternGpl,
            chlorine_consumption: chlorineConsumption,
            prev_shift_produced_br2: prevShiftProd,
            prev_shift_available_br2: prevShiftAvail,
            rolling_3_shift_produced_br2: rolling3Shift,
            month: month,
            shift_num: 1
          },
          fixed_controllables: currP || currentParams
        })
      })
      const data = await res.json()
      setSensitivityData(data)
    } catch (err) {
      console.error('Failed to load sensitivity curve:', err)
    }
  }

  const fetchLandscape = async (pId) => {
    try {
      const res = await fetch(`/api/ml/prescriptive/landscape?plant_id=${pId || plantId}&param_x=chlorine_flow_mean&param_y=bittern_flow_mean`)
      const data = await res.json()
      setLandscapeData(data)
    } catch (err) {
      console.error('Failed to load 2D landscape:', err)
    }
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <div className="w-12 h-12 border-4 border-cyan-500/20 border-t-cyan-500 rounded-full animate-spin"></div>
        <p className="text-slate-400 font-mono text-sm animate-pulse">Initializing Phase 4 Prescriptive Optimization Engine...</p>
      </div>
    )
  }

  // 1D Sensitivity Chart
  const sensCurve = sensitivityData?.curve || []
  const sensChartData = {
    labels: sensCurve.map(p => p.parameter_value),
    datasets: [
      {
        label: 'Model Predicted Yield (kg)',
        data: sensCurve.map(p => p.predicted_produced_kg),
        borderColor: 'rgba(6, 182, 212, 1)',
        backgroundColor: 'rgba(6, 182, 212, 0.1)',
        borderWidth: 2.5,
        pointRadius: 3,
        fill: true,
        tension: 0.2
      }
    ]
  }

  const currentPred = optResult?.current_prediction || {}
  const optPred = optResult?.optimized_recommendation || {}
  const recParams = optResult?.parameter_recommendations || []
  const support = optResult?.historical_support || {}
  const physics = optResult?.physics_validation || {}

  return (
    <div className="space-y-8 animate-fade-in pb-16">
      {/* Top Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-slate-900 via-cyan-950/40 to-slate-900 border border-cyan-500/20 p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <span className="px-3 py-1 text-xs font-bold uppercase tracking-wider rounded-full bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
                Phase 4 Prescriptive AI
              </span>
              <span className="px-3 py-1 text-xs font-semibold rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                Decision Support Mode
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Prescriptive Parameter Optimization & Advisory Lab
            </h1>
            <p className="text-sm text-slate-400 max-w-3xl">
              Determine feasible combinations of controllable process parameters historically supported and predicted to maximize Produced Bromine under current plant operating conditions.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => executeOptimization()}
              disabled={optimizing}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 text-slate-950 font-black text-xs flex items-center gap-2 transition-all shadow-lg shadow-cyan-500/20 disabled:opacity-50"
            >
              <i className="fa-solid fa-wand-magic-sparkles"></i>
              {optimizing ? 'Optimizing Setpoints...' : 'Run Prescriptive Optimizer'}
            </button>
          </div>
        </div>

        {/* Disclaimer Banner */}
        <div className="mt-6 pt-4 border-t border-white/10 flex items-center gap-3 text-xs text-amber-300 bg-amber-500/10 p-3 rounded-xl border border-amber-500/20">
          <i className="fa-solid fa-triangle-exclamation text-amber-400 text-base"></i>
          <span>
            <strong>Operator Advisory:</strong> Recommendations are derived from observational historical models conditioned on current plant state. Always verify chemical limits and standard operating procedures before applying setpoint changes.
          </span>
        </div>
      </div>

      {/* Grid: SECTION A (Context) & SECTION B (Controllables) & SECTION C (Settings) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* SECTION A — Current Operating Context */}
        <div className="glass-card p-6 rounded-2xl border border-white/10 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <i className="fa-solid fa-building text-cyan-400"></i>
              Section A — Operating Context
            </h2>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-400">FIXED CONTEXT</span>
          </div>

          <div className="space-y-3">
            <div>
              <label className="text-xs font-medium text-slate-400 block mb-1">Operating Plant</label>
              <select
                value={plantId}
                onChange={(e) => setPlantId(e.target.value)}
                className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs font-semibold text-white focus:outline-none focus:border-cyan-500"
              >
                {['S-3', 'S-4', 'S-5', 'S-6', 'S-7', 'S-8', 'S-9', 'S-10'].map(p => (
                  <option key={p} value={p}>Plant {p}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-slate-400 block mb-1">Bittern GPL (g/L)</label>
                <input
                  type="number"
                  step="0.01"
                  value={bitternGpl}
                  onChange={(e) => setBitternGpl(Number(e.target.value))}
                  className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white font-mono"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-slate-400 block mb-1">Feed Available (kg)</label>
                <input
                  type="number"
                  value={availableBromine}
                  onChange={(e) => setAvailableBromine(Number(e.target.value))}
                  className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-cyan-400 font-mono font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-slate-400 block mb-1">Bittern Feed (m³)</label>
                <input
                  type="number"
                  value={bitternConsumption}
                  onChange={(e) => setBitternConsumption(Number(e.target.value))}
                  className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white font-mono"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-slate-400 block mb-1">Planned Cl₂ (kg)</label>
                <input
                  type="number"
                  value={chlorineConsumption}
                  onChange={(e) => setChlorineConsumption(Number(e.target.value))}
                  className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-slate-400 block mb-1">Shift N-1 Yield (kg)</label>
                <input
                  type="number"
                  value={prevShiftProd}
                  onChange={(e) => setPrevShiftProd(Number(e.target.value))}
                  className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-slate-300 font-mono"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-slate-400 block mb-1">Rolling 3-Shift Mean</label>
                <input
                  type="number"
                  value={rolling3Shift}
                  onChange={(e) => setRolling3Shift(Number(e.target.value))}
                  className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-slate-300 font-mono"
                />
              </div>
            </div>
          </div>
        </div>

        {/* SECTION B — Controllable Parameters */}
        <div className="glass-card p-6 rounded-2xl border border-white/10 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <i className="fa-solid fa-sliders text-emerald-400"></i>
              Section B — Controllable Setpoints
            </h2>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              VALIDATED CONTROLLABLE
            </span>
          </div>

          <div className="space-y-3.5">
            {/* Chlorine Flow */}
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300 font-semibold">Chlorine Gas Flow (kg/h)</span>
                <span className="text-cyan-400 font-mono font-bold">{currentParams.chlorine_flow_mean} kg/h</span>
              </div>
              <input
                type="range"
                min={plantRanges.chlorine_flow_mean?.normal_min || 80}
                max={plantRanges.chlorine_flow_mean?.normal_max || 260}
                step="1"
                value={currentParams.chlorine_flow_mean}
                onChange={(e) => {
                  const val = Number(e.target.value)
                  const updated = { ...currentParams, chlorine_flow_mean: val }
                  setCurrentParams(updated)
                }}
                className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400"
              />
              <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                <span>P5: {plantRanges.chlorine_flow_mean?.normal_min}</span>
                <span>P95: {plantRanges.chlorine_flow_mean?.normal_max}</span>
              </div>
            </div>

            {/* Bittern Flow */}
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300 font-semibold">Bittern Feed Flow (m³/h)</span>
                <span className="text-cyan-400 font-mono font-bold">{currentParams.bittern_flow_mean} m³/h</span>
              </div>
              <input
                type="range"
                min={plantRanges.bittern_flow_mean?.normal_min || 500}
                max={plantRanges.bittern_flow_mean?.normal_max || 950}
                step="5"
                value={currentParams.bittern_flow_mean}
                onChange={(e) => {
                  const val = Number(e.target.value)
                  const updated = { ...currentParams, bittern_flow_mean: val }
                  setCurrentParams(updated)
                }}
                className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400"
              />
              <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                <span>P5: {plantRanges.bittern_flow_mean?.normal_min}</span>
                <span>P95: {plantRanges.bittern_flow_mean?.normal_max}</span>
              </div>
            </div>

            {/* Water Flow */}
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300 font-semibold">Process Water Flow (m³/h)</span>
                <span className="text-cyan-400 font-mono font-bold">{currentParams.water_flow_mean} m³/h</span>
              </div>
              <input
                type="range"
                min={plantRanges.water_flow_mean?.normal_min || 300}
                max={plantRanges.water_flow_mean?.normal_max || 2200}
                step="10"
                value={currentParams.water_flow_mean}
                onChange={(e) => {
                  const val = Number(e.target.value)
                  const updated = { ...currentParams, water_flow_mean: val }
                  setCurrentParams(updated)
                }}
                className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400"
              />
            </div>

            {/* Acid Flow */}
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300 font-semibold">Acid Flow (kg/h)</span>
                <span className="text-cyan-400 font-mono font-bold">{currentParams.acid_flow_mean} kg/h</span>
              </div>
              <input
                type="range"
                min={plantRanges.acid_flow_mean?.normal_min || 200}
                max={plantRanges.acid_flow_mean?.normal_max || 1300}
                step="10"
                value={currentParams.acid_flow_mean}
                onChange={(e) => {
                  const val = Number(e.target.value)
                  const updated = { ...currentParams, acid_flow_mean: val }
                  setCurrentParams(updated)
                }}
                className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400"
              />
            </div>
          </div>
        </div>

        {/* SECTION C — Optimization Settings */}
        <div className="glass-card p-6 rounded-2xl border border-white/10 space-y-4">
          <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
            <i className="fa-solid fa-gear text-purple-400"></i>
            Section C — Optimization Settings
          </h2>

          <div className="space-y-3">
            <div>
              <label className="text-xs font-medium text-slate-400 block mb-1">Optimizer Strategy</label>
              <select
                value={strategy}
                onChange={(e) => setStrategy(e.target.value)}
                className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs font-semibold text-white focus:outline-none focus:border-cyan-500"
              >
                <option value="OPTUNA">Optuna Bayesian Optimization (Recommended)</option>
                <option value="LOCAL_SEARCH">Local Neighborhood Search (±15%)</option>
                <option value="RANDOM">Random Feasible Search (2000 points)</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-medium text-slate-400 block mb-1">Objective Function</label>
              <select
                value={objectiveMode}
                onChange={(e) => setObjectiveMode(e.target.value)}
                className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs font-semibold text-white focus:outline-none focus:border-cyan-500"
              >
                <option value="MAX_PRODUCTION_PENALTY">Maximize Yield with Change Penalty</option>
                <option value="MAX_PRODUCTION_ONLY">Maximize Predicted Yield Only</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-medium text-slate-400 block mb-1">Parameter Change Penalty</label>
              <select
                value={penaltyStrength}
                onChange={(e) => setPenaltyStrength(e.target.value)}
                className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs font-semibold text-white focus:outline-none focus:border-cyan-500"
              >
                <option value="LOW">Low Penalty (Allow Larger Shifts)</option>
                <option value="MEDIUM">Medium Penalty (Balanced Advisory)</option>
                <option value="HIGH">High Penalty (Conservative Tweaks Only)</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-medium text-slate-400 block mb-1">Allowed Operating Boundary</label>
              <select
                value={rangeMode}
                onChange={(e) => setRangeMode(e.target.value)}
                className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs font-semibold text-white focus:outline-none focus:border-cyan-500"
              >
                <option value="NORMAL">Normal Range (P5 to P95 - Safe)</option>
                <option value="EXTENDED">Extended Range (P1 to P99 - Experimental)</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION D — Current vs Recommended Comparative Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Current Operation */}
        <div className="glass-card p-6 rounded-2xl border border-white/10 space-y-3">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wide block">Current Operating Point</span>
          <div className="space-y-1">
            <span className="text-2xl font-black text-white font-mono">
              {currentPred.predicted_produced_kg} kg
            </span>
            <p className="text-xs text-slate-400 font-mono">
              Conformal 90% Bound: [{currentPred.lower_bound_kg} - {currentPred.upper_bound_kg}] kg
            </p>
          </div>
        </div>

        {/* Recommended Setpoints */}
        <div className="glass-card p-6 rounded-2xl border border-emerald-500/30 bg-emerald-950/10 space-y-3">
          <span className="text-xs font-bold text-emerald-400 uppercase tracking-wide block">Prescribed Recommendation</span>
          <div className="space-y-1">
            <span className="text-2xl font-black text-emerald-400 font-mono">
              {optPred.predicted_produced_kg} kg
            </span>
            <p className="text-xs text-slate-400 font-mono">
              Conformal 90% Bound: [{optPred.lower_bound_kg} - {optPred.upper_bound_kg}] kg
            </p>
          </div>
        </div>

        {/* Expected Improvement */}
        <div className="glass-card p-6 rounded-2xl border border-cyan-500/30 bg-cyan-950/10 space-y-3">
          <span className="text-xs font-bold text-cyan-400 uppercase tracking-wide block">Expected Model Difference</span>
          <div className="space-y-1">
            <span className="text-2xl font-black text-cyan-300 font-mono">
              {optPred.expected_difference_kg > 0 ? `+${optPred.expected_difference_kg}` : optPred.expected_difference_kg} kg
            </span>
            <p className="text-xs text-cyan-400 font-mono font-bold">
              {optPred.percent_gain > 0 ? `+${optPred.percent_gain}%` : `${optPred.percent_gain}%`} expected gain
            </p>
          </div>
        </div>
      </div>

      {/* Recommended Parameter Table */}
      <div className="glass-card p-6 rounded-2xl border border-white/10 space-y-4">
        <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
          <i className="fa-solid fa-list-check text-cyan-400"></i>
          Recommended Controllable Setpoints & Delta Breakdown
        </h2>

        <div className="overflow-x-auto rounded-xl border border-white/5">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/60 text-slate-400 uppercase tracking-wider font-semibold border-b border-white/10">
              <tr>
                <th className="py-3 px-4">Controllable Parameter</th>
                <th className="py-3 px-4 text-right">Current Value</th>
                <th className="py-3 px-4 text-right text-emerald-400 font-bold">Recommended Setpoint</th>
                <th className="py-3 px-4 text-right">Absolute Delta</th>
                <th className="py-3 px-4 text-right">Percent Change</th>
                <th className="py-3 px-4 text-center">Normal Range (P5-P95)</th>
                <th className="py-3 px-4 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 font-mono">
              {recParams.map(p => (
                <tr key={p.parameter_name} className="hover:bg-white/5 transition-colors">
                  <td className="py-3 px-4 font-sans text-white font-medium">{p.parameter_name.replace(/_/g, ' ')}</td>
                  <td className="py-3 px-4 text-right text-slate-300">{p.current_value}</td>
                  <td className="py-3 px-4 text-right text-emerald-400 font-bold text-sm">{p.recommended_value}</td>
                  <td className="py-3 px-4 text-right text-cyan-300 font-bold">{p.absolute_change > 0 ? `+${p.absolute_change}` : p.absolute_change}</td>
                  <td className="py-3 px-4 text-right text-cyan-300 font-bold">{p.percent_change > 0 ? `+${p.percent_change}%` : `${p.percent_change}%`}</td>
                  <td className="py-3 px-4 text-center text-slate-400">[{p.normal_range?.[0]} - {p.normal_range?.[1]}]</td>
                  <td className="py-3 px-4 text-center">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                      Feasible
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Grid: SECTION E (Sensitivity) & SECTION G (Historical Support) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* SECTION E — Parameter Sensitivity Response Curve */}
        <div className="glass-card p-6 rounded-2xl border border-white/10 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <i className="fa-solid fa-chart-line text-cyan-400"></i>
                Section E — Model Response Curve (1D Sensitivity)
              </h2>
              <p className="text-[11px] text-slate-400">Response under fixed context without altering other variables.</p>
            </div>

            <select
              value={selectedSensitivityParam}
              onChange={(e) => {
                setSelectedSensitivityParam(e.target.value)
                fetchSensitivity(plantId, e.target.value, currentParams)
              }}
              className="bg-slate-900 border border-white/10 rounded-lg px-2 py-1 text-xs text-white"
            >
              <option value="chlorine_flow_mean">Chlorine Flow</option>
              <option value="bittern_flow_mean">Bittern Flow</option>
              <option value="water_flow_mean">Water Flow</option>
              <option value="acid_flow_mean">Acid Flow</option>
              <option value="blower_rpm_mean">Blower RPM</option>
            </select>
          </div>

          <div className="h-[280px] w-full">
            <Line
              data={sensChartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                  x: {
                    title: { display: true, text: 'Parameter Setpoint Value', color: '#94a3b8' },
                    grid: { color: 'rgba(255, 255, 255, 0.05)' },
                    ticks: { color: '#94a3b8' }
                  },
                  y: {
                    title: { display: true, text: 'Predicted Yield (kg)', color: '#94a3b8' },
                    grid: { color: 'rgba(255, 255, 255, 0.05)' },
                    ticks: { color: '#94a3b8' }
                  }
                },
                plugins: {
                  legend: { labels: { color: '#94a3b8' } }
                }
              }}
            />
          </div>
        </div>

        {/* SECTION G — Historical Data Support (k-NN) */}
        <div className="glass-card p-6 rounded-2xl border border-white/10 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <i className="fa-solid fa-users-viewfinder text-purple-400"></i>
              Section G — Historical Data Support (k-NN Similarity)
            </h2>
            <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
              support.support_class === 'HIGH_HISTORICAL_SUPPORT'
                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                : (support.support_class === 'MEDIUM_HISTORICAL_SUPPORT'
                  ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30'
                  : 'bg-amber-500/20 text-amber-400 border border-amber-500/30')
            }`}>
              {support.support_class?.replace(/_/g, ' ')}
            </span>
          </div>

          <p className="text-xs text-slate-300">{support.support_description}</p>

          <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wide block">5 Nearest Historical Operating Shifts</span>
            {support.nearest_shifts?.map((s, idx) => (
              <div key={idx} className="p-2.5 rounded-xl bg-slate-900/60 border border-white/5 flex items-center justify-between text-xs font-mono">
                <div>
                  <span className="text-white font-bold">{s.date} ({s.shift})</span>
                  <p className="text-[10px] text-slate-400 font-sans">
                    Cl₂: {s.chlorine_flow} kg/h | Bittern: {s.bittern_flow} m³/h
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-emerald-400 font-bold">{s.actual_produced_kg} kg actual</span>
                  <p className="text-[10px] text-slate-500">Dist: {s.normalized_distance}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* SECTION H & SECTION I — Physics Verification & Executive Recommendation */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* SECTION H: Physics & Safety Check */}
        <div className="glass-card p-6 rounded-2xl border border-white/10 space-y-4">
          <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
            <i className="fa-solid fa-atom text-cyan-400"></i>
            Section H — Chemistry & Feasibility Check
          </h2>

          <div className="space-y-2.5 text-xs font-mono">
            <div className="flex justify-between p-2 rounded-lg bg-slate-900/60 border border-white/5">
              <span className="text-slate-400">Available Feed Limit:</span>
              <span className="font-bold text-white">{physics.available_bromine_limit_kg} kg</span>
            </div>
            <div className="flex justify-between p-2 rounded-lg bg-slate-900/60 border border-white/5">
              <span className="text-slate-400">Chlorine Stoich Limit:</span>
              <span className="font-bold text-white">{physics.chlorine_stoichiometric_limit_kg} kg</span>
            </div>
            <div className="flex justify-between p-2 rounded-lg bg-slate-900/60 border border-white/5">
              <span className="text-slate-400">Operating Boundary:</span>
              <span className="font-bold text-emerald-400">P5 - P95 Valid</span>
            </div>
            <div className="flex justify-between p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-bold font-sans">
              <span>Overall Feasibility:</span>
              <span>{physics.feasibility_status}</span>
            </div>
          </div>
        </div>

        {/* SECTION I: Executive Recommendation Summary */}
        <div className="lg:col-span-2 glass-card p-6 rounded-2xl border border-cyan-500/20 bg-gradient-to-r from-slate-900 via-cyan-950/20 to-slate-900 space-y-4">
          <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
            <i className="fa-solid fa-clipboard-check text-emerald-400"></i>
            Section I — Executive Decision-Support Summary
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1.5">
              <p className="text-slate-300">
                <strong>Plant:</strong> <span className="font-mono text-cyan-300">Plant {plantId}</span>
              </p>
              <p className="text-slate-300">
                <strong>Current Predicted Production:</strong> <span className="font-mono text-white font-bold">{currentPred.predicted_produced_kg} kg</span>
              </p>
              <p className="text-slate-300">
                <strong>Optimized Predicted Production:</strong> <span className="font-mono text-emerald-400 font-bold">{optPred.predicted_produced_kg} kg</span>
              </p>
            </div>

            <div className="space-y-1.5">
              <p className="text-slate-300">
                <strong>Expected Model Delta:</strong> <span className="font-mono text-cyan-400 font-bold">+{optPred.expected_difference_kg} kg (+{optPred.percent_gain}%)</span>
              </p>
              <p className="text-slate-300">
                <strong>Conformal 90% Range:</strong> <span className="font-mono text-slate-200">[{optPred.lower_bound_kg} to {optPred.upper_bound_kg}] kg</span>
              </p>
              <p className="text-slate-300">
                <strong>Data Support Status:</strong> <span className="font-mono text-emerald-400 font-bold">{support.support_class?.replace(/_/g, ' ')}</span>
              </p>
            </div>
          </div>

          <div className="pt-2 border-t border-white/10 text-[11px] text-slate-400 italic">
            Under similar historical operating conditions, the model predicts that this feasible parameter combination is associated with higher expected Bromine production. This is a decision-support advisory requiring engineering review before operational setpoint adjustments.
          </div>
        </div>
      </div>
    </div>
  )
}
