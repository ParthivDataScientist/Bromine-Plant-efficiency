import React, { useState } from 'react'

export default function MlOperationsPage() {
  const [loading, setLoading] = useState(false)

  // 1. Plant & Feed Context (Fixed Conditions)
  const [plantId, setPlantId] = useState('S-3')
  const [bitternGpl, setBitternGpl] = useState(0.30)
  const [availableBromine, setAvailableBromine] = useState(1800)
  const [bitternConsumption, setBitternConsumption] = useState(6000)
  const [prevShiftProd, setPrevShiftProd] = useState(850)

  // 2. Current Controllable Operating Parameters
  const [chlorineFlow, setChlorineFlow] = useState(180)
  const [acidFlow, setAcidFlow] = useState(650)
  const [waterFlow, setWaterFlow] = useState(1400)
  const [bitternFlow, setBitternFlow] = useState(850)
  const [blowerRpm, setBlowerRpm] = useState(720)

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
              ML Digital Twin & Optimization
            </span>
            <span className="text-xs text-slate-400 font-mono">
              Plant {plantId} Real-Time Decision Support
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Bromine Yield Prediction & Parameter Advisory
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Input feed conditions and current operating setpoints to simultaneously predict expected output and optimize plant levers.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold text-slate-400 bg-slate-900/80 px-4 py-2 rounded-xl border border-white/5">
          <i className="fa-solid fa-bolt text-amber-400"></i>
          <span>Single-Click Comprehensive Advisory</span>
        </div>
      </div>

      {/* Unified Input Form */}
      <form onSubmit={handleAnalyze} className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Section 1: Plant Context & Feed Conditions */}
          <div className="glass-card p-6 rounded-2xl border border-white/10 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <i className="fa-solid fa-flask text-cyan-400"></i>
                1. Plant & Feed Conditions (Context)
              </h2>
              <span className="text-[10px] uppercase font-bold text-cyan-400">Fixed Inputs</span>
            </div>

            <div className="space-y-3.5 text-xs">
              <div>
                <label className="text-slate-400 block mb-1 font-medium">Operating Plant</label>
                <select
                  value={plantId}
                  onChange={(e) => setPlantId(e.target.value)}
                  className="w-full bg-slate-900 border border-cyan-500/30 rounded-xl px-3.5 py-2.5 text-white font-semibold focus:outline-none focus:border-cyan-400"
                >
                  {['S-3', 'S-4', 'S-5', 'S-6', 'S-7', 'S-8', 'S-9', 'S-10'].map(p => (
                    <option key={p} value={p}>Plant {p}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-400 block mb-1 font-medium">Bittern Feed Volume (m³)</label>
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
                    <label className="text-slate-400 font-medium">Available Bromine (kg)</label>
                    <span className="text-[10px] text-cyan-400 font-mono font-semibold">Auto: Vol × GPL</span>
                  </div>
                  <input
                    type="number"
                    value={availableBromine}
                    onChange={(e) => setAvailableBromine(e.target.value)}
                    className="w-full bg-slate-900/90 border border-cyan-500/50 rounded-xl px-3 py-2 text-cyan-300 font-mono font-bold focus:outline-none focus:border-cyan-400"
                    required
                  />
                </div>

                <div>
                  <label className="text-slate-400 block mb-1 font-medium">Previous Shift Yield (kg)</label>
                  <input
                    type="number"
                    value={prevShiftProd}
                    onChange={(e) => setPrevShiftProd(e.target.value)}
                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-slate-300 font-mono"
                    required
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Current Controllable Operating Parameters */}
          <div className="glass-card p-6 rounded-2xl border border-white/10 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <i className="fa-solid fa-sliders text-emerald-400"></i>
                2. Current Controllable Parameters (Operator Levers)
              </h2>
              <span className="text-[10px] uppercase font-bold text-emerald-400">Adjustable</span>
            </div>

            <div className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-400 block mb-1 font-medium">Chlorine Flow (kg/h)</label>
                  <input
                    type="number"
                    value={chlorineFlow}
                    onChange={(e) => setChlorineFlow(e.target.value)}
                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-white font-mono"
                    required
                  />
                </div>

                <div>
                  <label className="text-slate-400 block mb-1 font-medium">Acid Flow (kg/h)</label>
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

              <p className="text-[11px] text-slate-500 pt-1">
                *The optimization engine will evaluate current yield and find the optimal setpoints within safe historical operating limits.
              </p>
            </div>
          </div>
        </div>

        {/* Single Primary Action Button */}
        <button
          type="submit"
          disabled={loading}
          className="w-full py-4 rounded-2xl bg-gradient-to-r from-cyan-500 via-teal-400 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 text-slate-950 font-black text-sm uppercase tracking-wider flex items-center justify-center gap-3 transition-all shadow-xl shadow-cyan-500/20 disabled:opacity-50"
        >
          <i className={`fa-solid ${loading ? 'fa-spinner fa-spin' : 'fa-wand-magic-sparkles'}`}></i>
          {loading ? 'Running ML Prediction & Prescriptive Optimization...' : 'Predict Production & Recommend Optimal Setpoints'}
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
                Production Forecast & Optimization Results ({result.plant_id})
              </span>
              <span className="px-3 py-1 text-[11px] font-bold rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                {result.historical_support_label}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 items-center">
              {/* Current Forecast */}
              <div className="bg-slate-950/60 p-4 rounded-xl border border-white/5 space-y-1">
                <span className="text-xs text-slate-400">Current Setting Forecast</span>
                <p className="text-2xl sm:text-3xl font-bold text-slate-200 font-mono">
                  {result.current_predicted_kg?.toLocaleString()} <span className="text-sm font-sans text-slate-400">kg</span>
                </p>
                <p className="text-xs font-mono text-cyan-300">
                  Recovery: <span className="font-bold">{currentRecPct}%</span>
                </p>
              </div>

              {/* Optimized Feasible Yield */}
              <div className="bg-slate-950/60 p-4 rounded-xl border border-emerald-500/30 space-y-1 shadow-lg shadow-emerald-500/10">
                <span className="text-xs text-emerald-400 font-semibold">Optimized Maximum Yield</span>
                <p className="text-3xl sm:text-4xl font-black text-emerald-400 font-mono">
                  {result.predicted_produced_kg?.toLocaleString()} <span className="text-base font-sans text-slate-300">kg</span>
                </p>
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-emerald-300 font-bold">Recovery: {optRecPct}%</span>
                  <span className="text-slate-400 text-[10px]">90% CI: {result.expected_range_kg?.[0]}–{result.expected_range_kg?.[1]} kg</span>
                </div>
              </div>

              {/* Expected Improvement Delta */}
              <div className="bg-slate-950/60 p-4 rounded-xl border border-white/5 space-y-1">
                <span className="text-xs text-slate-400">Expected Potential Gain</span>
                <p className="text-2xl sm:text-3xl font-black text-cyan-300 font-mono">
                  {result.expected_difference_kg > 0 ? `+${result.expected_difference_kg}` : result.expected_difference_kg} kg
                  <span className="text-base ml-2 text-cyan-400 font-bold">
                    ({result.expected_difference_pct > 0 ? `+${result.expected_difference_pct}%` : `${result.expected_difference_pct}%`})
                  </span>
                </p>
                <p className="text-[11px] text-slate-400">
                  By aligning operating parameters with optimal setpoints
                </p>
              </div>
            </div>
          </div>

          {/* Section 1: Primary Operating Parameter Setpoints */}
          <div className="glass-card p-6 rounded-2xl border border-white/10 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <i className="fa-solid fa-sliders text-cyan-400"></i>
                1. Recommended Operating Flow Levers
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

          {/* Section 2: Absorption & Column Aerodynamics Advisory (AB-1, AB-2, Suction Pressure) */}
          {result.absorption_pressure_advisory && (
            <div className="glass-card p-6 rounded-2xl border border-cyan-500/20 bg-slate-900/40 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-4">
                <div>
                  <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                    <i className="fa-solid fa-gauge text-emerald-400"></i>
                    2. Absorber (AB-1 & AB-2) & Column Aerodynamic Pressure Advisory
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Target spray pressures and draft setpoints for maximum absorption mass transfer and zero bromine stack slip.
                  </p>
                </div>
                <span className="px-2.5 py-1 text-[10px] font-bold rounded-lg bg-cyan-500/10 text-cyan-300 border border-cyan-500/20">
                  Absorption Section Levers
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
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
                              <span className="font-mono font-bold text-emerald-400">
                                {pt.target_value} <span className="text-[10px] font-sans text-slate-400">{pt.unit}</span>
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                              <span>Safe Envelope:</span>
                              <span>{pt.normal_range[0]} – {pt.normal_range[1]} {pt.unit}</span>
                            </div>
                            <p className="text-[10px] text-slate-400 pt-0.5 border-t border-white/5">
                              <i className="fa-solid fa-circle-info text-cyan-400/80 mr-1"></i>
                              {pt.rationale}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* AB-2 Card */}
                {result.absorption_pressure_advisory.ab2 && (
                  <div className="bg-slate-950/70 p-4 rounded-xl border border-white/10 space-y-3 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-extrabold text-emerald-300">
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
                              <span className="font-mono font-bold text-emerald-400">
                                {pt.target_value} <span className="text-[10px] font-sans text-slate-400">{pt.unit}</span>
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                              <span>Safe Envelope:</span>
                              <span>{pt.normal_range[0]} – {pt.normal_range[1]} {pt.unit}</span>
                            </div>
                            <p className="text-[10px] text-slate-400 pt-0.5 border-t border-white/5">
                              <i className="fa-solid fa-circle-info text-emerald-400/80 mr-1"></i>
                              {pt.rationale}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Column Aerodynamics Card */}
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
                              <span className="font-mono font-bold text-amber-400">
                                {pt.target_value} <span className="text-[10px] font-sans text-slate-400">{pt.unit}</span>
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                              <span>Safe Envelope:</span>
                              <span>{pt.normal_range[0]} – {pt.normal_range[1]} {pt.unit}</span>
                            </div>
                            <p className="text-[10px] text-slate-400 pt-0.5 border-t border-white/5">
                              <i className="fa-solid fa-circle-info text-amber-400/80 mr-1"></i>
                              {pt.rationale}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Safety / Scientific Disclaimer */}
          <div className="p-4 rounded-xl bg-slate-900/60 border border-white/5 text-[11px] text-slate-400 leading-relaxed">
            <i className="fa-solid fa-shield-halved text-cyan-400 mr-2"></i>
            {result.safety_disclaimer}
          </div>
        </div>
      )}
    </div>
  )
}
