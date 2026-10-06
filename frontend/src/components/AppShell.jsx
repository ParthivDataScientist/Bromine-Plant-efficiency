import React, { useState, useRef, useEffect, useMemo } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { useFilters, DEFAULT_FILTERS } from '../context/FilterContext'

/* ─────────────────────────────────────────────────────────────
   Navigation Items
───────────────────────────────────────────────────────────── */
const NAV_ITEMS = [
  { path: '/',                label: 'Executive Dashboard',  icon: 'fa-gauge-high' },
  { path: '/graphs',          label: '15-Min Telemetry',     icon: 'fa-chart-line' },
  { path: '/compare',         label: 'Timeline Comparison',  icon: 'fa-code-compare' },
  { path: '/shift-patterns',  label: 'Shift Transitions',    icon: 'fa-arrows-split-up-and-left' },
  { path: '/rca',             label: 'Root Cause Analysis',  icon: 'fa-magnifying-glass-chart' },
  { path: '/ml',              label: 'AI & ML Optimizer',    icon: 'fa-wand-magic-sparkles' },
  { path: '/ml/performance',  label: 'Model Performance',    icon: 'fa-chart-pie' },
  { path: '/diagnostics',     label: 'AI Diagnostics',       icon: 'fa-stethoscope' },
]

const ALL_PLANTS = ['S-3', 'S-4', 'S-5', 'S-6', 'S-7', 'S-8', 'S-9', 'S-10']
const ALL_SHIFTS = ['Shift 1', 'Shift 2', 'Shift 3']

const REGIME_OPTIONS = [
  { value: 'STEADY_STATE', label: 'Steady State (Nominal)' },
  { value: 'ALL_VALID',    label: 'All Valid Shifts' },
  { value: 'CARRYOVER',    label: 'Carryover & Drainage' },
  { value: 'ALL_RECORDS',  label: 'All Historical Records' },
]

const DIAG_DOMAINS = [
  { id: 'ALL', label: 'All Failure Domains' },
  { id: 'Plant Recovery & Efficiency Deficit', label: 'RCA Low Recovery' },
  { id: 'Reaction Stoichiometry & Oxidation', label: 'Stoichiometry & pH' },
  { id: 'Stripping Tower Hydraulics', label: 'Tower Hydraulics (ΔP)' },
  { id: 'Absorber Reduction Chemistry', label: 'Absorber SO₂ Chemistry' },
  { id: 'Rotating Machinery Health', label: 'Machinery & Vibration' },
]

const SHIFT_PATTERNS = [
  { value: 'ALL', label: 'All Patterns' },
  { value: 'SIGNIFICANT_ANY', label: 'Any Significant (≥ threshold)' },
  { value: 'DROP_RECOVERY', label: 'Drop → Recovery (Key RCA)' },
  { value: 'SPIKE_DROP', label: 'Spike → Drop' },
  { value: 'CONTINUOUS_IMPROVEMENT', label: 'Continuous Improvement' },
  { value: 'CONTINUOUS_DECLINE', label: 'Continuous Decline' },
]

/* ─────────────────────────────────────────────────────────────
   Click Outside Hook
───────────────────────────────────────────────────────────── */
function useClickOutside(ref, onClose) {
  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onClose()
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [ref, onClose])
}

/* ─────────────────────────────────────────────────────────────
   Adaptive Universal Filter Bar
   Changes dynamically according to the current active page!
───────────────────────────────────────────────────────────── */
function GlobalFilterBar() {
  const location = useLocation()
  const path = location.pathname
  const { filters, pendingFilters, setPendingFilters, applyFilters, resetFilters } = useFilters()

  const pf = pendingFilters || DEFAULT_FILTERS
  const setField = (key, val) => setPendingFilters(prev => ({ ...prev, [key]: val }))
  const setMultipleFields = (obj) => setPendingFilters(prev => ({ ...prev, ...obj }))

  // Multi-select Plants state
  const selectedPlants = pf.plants ? pf.plants.split(',').filter(Boolean) : ALL_PLANTS
  const selectedShifts = pf.shifts ? pf.shifts.split(',').filter(Boolean) : ALL_SHIFTS

  const [plantOpen, setPlantOpen] = useState(false)
  const [shiftOpen, setShiftOpen] = useState(false)
  const plantRef = useRef(null)
  const shiftRef = useRef(null)

  useClickOutside(plantRef, () => setPlantOpen(false))
  useClickOutside(shiftRef, () => setShiftOpen(false))

  const togglePlant = (p) => {
    const cur = selectedPlants.includes(p)
      ? selectedPlants.filter(x => x !== p)
      : [...selectedPlants, p]
    setField('plants', cur.join(','))
  }

  const toggleShift = (s) => {
    const cur = selectedShifts.includes(s)
      ? selectedShifts.filter(x => x !== s)
      : [...selectedShifts, s]
    setField('shifts', cur.join(','))
  }

  const getPlantLabel = () => {
    if (selectedPlants.length === 0) return 'No Plants'
    if (selectedPlants.length === ALL_PLANTS.length) return 'All Plants (8)'
    if (selectedPlants.length <= 2) return selectedPlants.join(', ')
    return `${selectedPlants.length} Plants Selected`
  }

  const getShiftLabel = () => {
    if (selectedShifts.length === 0) return 'No Shifts'
    if (selectedShifts.length === ALL_SHIFTS.length) return 'All Shifts (3)'
    return selectedShifts.join(', ')
  }

  // Detect differences between pending draft and committed applied filters
  const hasChanges = useMemo(() => {
    return JSON.stringify(pf) !== JSON.stringify(filters)
  }, [pf, filters])

  // Contextual page route tags
  const isCompare = path === '/compare'
  const isGraphs = path === '/graphs'
  const isShift = path === '/shift-patterns'
  const isRca = path === '/rca'
  const isMl = path === '/ml'
  const isMlPerf = path === '/ml/performance'
  const isDiag = path === '/diagnostics'
  const isDashboard = path === '/'

  // Quick Preset Handlers for Timeline Comparison
  const applyComparePreset = (type) => {
    if (type === 'yoy') {
      setMultipleFields({
        compare_preset: 'yoy',
        period_a_from: '2025-05-01',
        period_a_to: '2025-05-31',
        period_b_from: '2026-05-01',
        period_b_to: '2026-05-31',
      })
    } else if (type === 'mom') {
      setMultipleFields({
        compare_preset: 'mom',
        period_a_from: '2026-04-01',
        period_a_to: '2026-04-30',
        period_b_from: '2026-05-01',
        period_b_to: '2026-05-31',
      })
    } else if (type === 'q1_vs_q1') {
      setMultipleFields({
        compare_preset: 'q1_vs_q1',
        period_a_from: '2025-04-01',
        period_a_to: '2025-06-30',
        period_b_from: '2026-04-01',
        period_b_to: '2026-06-30',
      })
    }
  }

  // Quick Preset Handlers for Shift Transitions
  const applyShiftPreset = (preset) => {
    if (preset === 'Q1_2025') {
      setMultipleFields({ date_from: '2025-04-01', date_to: '2025-06-30' })
    } else if (preset === 'Q2_2025') {
      setMultipleFields({ date_from: '2025-07-01', date_to: '2025-09-30' })
    } else if (preset === 'FULL_YEAR') {
      setMultipleFields({ date_from: '2025-04-01', date_to: '2026-03-31' })
    }
  }

  return (
    <div className="bg-[#0b1224]/95 border-b border-slate-800/80 backdrop-blur-md px-4 sm:px-6 py-2 shadow-sm transition-all duration-300">
      <div className="max-w-[1700px] mx-auto flex flex-wrap items-center justify-between gap-2.5 text-xs">
        
        {/* ─────────────────────────────────────────────────────────────
           LEFT CONTROLS: ADAPTED DYNAMICALLY BY PAGE
        ───────────────────────────────────────────────────────────── */}
        <div className="flex flex-wrap items-center gap-2 lg:gap-2.5">
          
          {/* =========================================================
              PAGE 1: TIMELINE COMPARISON (/compare)
              ========================================================= */}
          {isCompare && (
            <>
              {/* Quick Presets */}
              <div className="flex items-center gap-1.5 bg-slate-900/90 p-1 rounded-lg border border-slate-800 shadow-inner">
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider px-1">Presets:</span>
                {[
                  { id: 'yoy', label: "YoY (May '25 vs '26)" },
                  { id: 'mom', label: "MoM (Apr '26 vs May '26)" },
                  { id: 'q1_vs_q1', label: 'FY25 Q1 vs FY26 Q1' },
                ].map(({ id, label }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => applyComparePreset(id)}
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-all ${
                      pf.compare_preset === id
                        ? 'bg-purple-500/25 text-purple-300 border border-purple-500/40'
                        : 'text-slate-400 hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Period A Date Picker */}
              <div className="flex items-center gap-1.5 bg-slate-900/90 px-2.5 py-1 rounded-lg border border-cyan-500/30 shadow-inner">
                <span className="px-1.5 py-0.5 rounded text-[10px] font-black bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">
                  Period A
                </span>
                <input
                  type="date"
                  value={pf.period_a_from || '2025-05-01'}
                  onChange={e => setField('period_a_from', e.target.value)}
                  className="bg-transparent text-slate-100 font-semibold focus:outline-none text-xs cursor-pointer"
                />
                <span className="text-slate-500 font-bold">→</span>
                <input
                  type="date"
                  value={pf.period_a_to || '2025-05-31'}
                  onChange={e => setField('period_a_to', e.target.value)}
                  className="bg-transparent text-slate-100 font-semibold focus:outline-none text-xs cursor-pointer"
                />
              </div>

              {/* Period B Date Picker */}
              <div className="flex items-center gap-1.5 bg-slate-900/90 px-2.5 py-1 rounded-lg border border-purple-500/30 shadow-inner">
                <span className="px-1.5 py-0.5 rounded text-[10px] font-black bg-purple-500/20 text-purple-300 border border-purple-500/40">
                  Period B
                </span>
                <input
                  type="date"
                  value={pf.period_b_from || '2026-05-01'}
                  onChange={e => setField('period_b_from', e.target.value)}
                  className="bg-transparent text-slate-100 font-semibold focus:outline-none text-xs cursor-pointer"
                />
                <span className="text-slate-500 font-bold">→</span>
                <input
                  type="date"
                  value={pf.period_b_to || '2026-05-31'}
                  onChange={e => setField('period_b_to', e.target.value)}
                  className="bg-transparent text-slate-100 font-semibold focus:outline-none text-xs cursor-pointer"
                />
              </div>

              {/* Dedicated Bittern GPL Selection / Range Filter */}
              <div className="flex items-center gap-1.5 bg-slate-900/90 px-2.5 py-1 rounded-lg border border-amber-500/30 shadow-inner">
                <span className="px-1.5 py-0.5 rounded text-[10px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center gap-1">
                  <i className="fa-solid fa-droplet text-amber-400 text-[9px]"></i>
                  GPL Range
                </span>
                <select
                  value={pf.compare_gpl_preset || 'ALL'}
                  onChange={e => {
                    const val = e.target.value
                    if (val === 'CUSTOM') {
                      setMultipleFields({ compare_gpl_preset: 'CUSTOM' })
                    } else if (val === 'LEAN') {
                      setMultipleFields({ compare_gpl_preset: 'LEAN', compare_gpl_min: '', compare_gpl_max: '0.40' })
                    } else if (val === 'NOMINAL') {
                      setMultipleFields({ compare_gpl_preset: 'NOMINAL', compare_gpl_min: '0.40', compare_gpl_max: '0.50' })
                    } else if (val === 'OPTIMAL') {
                      setMultipleFields({ compare_gpl_preset: 'OPTIMAL', compare_gpl_min: '0.45', compare_gpl_max: '0.55' })
                    } else if (val === 'RICH') {
                      setMultipleFields({ compare_gpl_preset: 'RICH', compare_gpl_min: '0.55', compare_gpl_max: '' })
                    } else {
                      setMultipleFields({ compare_gpl_preset: 'ALL', compare_gpl_min: '', compare_gpl_max: '' })
                    }
                  }}
                  className="bg-transparent text-slate-100 font-semibold focus:outline-none text-xs cursor-pointer"
                  title="Filter both periods to shifts matching this dedicated Bittern GPL feed quality"
                >
                  <option value="ALL" className="bg-slate-900 text-slate-200">All Feed GPL</option>
                  <option value="LEAN" className="bg-slate-900 text-slate-200">Lean (&lt; 0.40 g/L)</option>
                  <option value="NOMINAL" className="bg-slate-900 text-slate-200">Nominal (0.40 - 0.50 g/L)</option>
                  <option value="OPTIMAL" className="bg-slate-900 text-slate-200">Optimal (0.45 - 0.55 g/L)</option>
                  <option value="RICH" className="bg-slate-900 text-slate-200">Rich (&gt; 0.55 g/L)</option>
                  <option value="CUSTOM" className="bg-slate-900 text-slate-200">Custom GPL Range...</option>
                </select>

                {/* Numerical Min / Max inputs when CUSTOM */}
                {pf.compare_gpl_preset === 'CUSTOM' && (
                  <div className="flex items-center gap-1 pl-1 border-l border-slate-700">
                    <input
                      type="number"
                      step="0.01"
                      placeholder="Min"
                      value={pf.compare_gpl_min || ''}
                      onChange={e => setField('compare_gpl_min', e.target.value)}
                      className="w-14 px-1 py-0.5 rounded bg-slate-950 border border-slate-700 text-slate-100 text-[11px] focus:outline-none focus:border-amber-400 font-mono"
                      title="Minimum Bittern GPL (g/L)"
                    />
                    <span className="text-slate-500 font-bold">-</span>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="Max"
                      value={pf.compare_gpl_max || ''}
                      onChange={e => setField('compare_gpl_max', e.target.value)}
                      className="w-14 px-1 py-0.5 rounded bg-slate-950 border border-slate-700 text-slate-100 text-[11px] focus:outline-none focus:border-amber-400 font-mono"
                      title="Maximum Bittern GPL (g/L)"
                    />
                  </div>
                )}
              </div>
            </>
          )}

          {/* =========================================================
              PAGE 2: 15-MIN TELEMETRY (/graphs)
              ========================================================= */}
          {isGraphs && (
            <>
              {/* Date Mode Toggle */}
              <div className="flex items-center bg-slate-900/90 p-0.5 rounded-lg border border-slate-800 shadow-inner">
                {[
                  { v: 'single', l: 'Single Day' },
                  { v: 'range', l: 'Date Range' }
                ].map(({ v, l }) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setField('telemetry_mode', v)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
                      (pf.telemetry_mode || 'single') === v
                        ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                        : 'text-slate-400 hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    {l}
                  </button>
                ))}
              </div>

              {/* Single or Range Date Input */}
              {(pf.telemetry_mode || 'single') === 'single' ? (
                <div className="flex items-center gap-1.5 bg-slate-900/90 px-2.5 py-1 rounded-lg border border-slate-800 shadow-inner">
                  <i className="fa-regular fa-calendar text-cyan-400 text-[11px]"></i>
                  <span className="text-slate-400 font-medium text-[11px]">Date:</span>
                  <input
                    type="date"
                    value={pf.telemetry_date || '2026-04-15'}
                    onChange={e => setField('telemetry_date', e.target.value)}
                    className="bg-transparent text-slate-100 font-semibold focus:outline-none text-xs cursor-pointer"
                  />
                </div>
              ) : (
                <div className="flex items-center gap-1.5 bg-slate-900/90 px-2.5 py-1 rounded-lg border border-slate-800 shadow-inner">
                  <i className="fa-regular fa-calendar text-cyan-400 text-[11px]"></i>
                  <span className="text-slate-400 font-medium text-[11px]">From</span>
                  <input
                    type="date"
                    value={pf.telemetry_date_from || '2026-04-10'}
                    onChange={e => setField('telemetry_date_from', e.target.value)}
                    className="bg-transparent text-slate-100 font-semibold focus:outline-none text-xs cursor-pointer"
                  />
                  <span className="text-slate-600 font-bold px-0.5">→</span>
                  <span className="text-slate-400 font-medium text-[11px]">To</span>
                  <input
                    type="date"
                    value={pf.telemetry_date_to || '2026-04-15'}
                    onChange={e => setField('telemetry_date_to', e.target.value)}
                    className="bg-transparent text-slate-100 font-semibold focus:outline-none text-xs cursor-pointer"
                  />
                </div>
              )}

              {/* Single Plant Select */}
              <div className="flex items-center gap-1.5 bg-slate-900/90 px-2.5 py-1 rounded-lg border border-slate-800 shadow-inner">
                <i className="fa-solid fa-industry text-slate-400 text-[11px]"></i>
                <span className="text-slate-400 font-medium text-[11px]">Plant:</span>
                <select
                  value={pf.telemetry_plant || 'S-3'}
                  onChange={e => setField('telemetry_plant', e.target.value)}
                  className="bg-transparent text-slate-100 font-semibold focus:outline-none cursor-pointer text-xs"
                >
                  {ALL_PLANTS.map(p => (
                    <option key={p} value={p} className="bg-slate-900 text-slate-200">Plant {p}</option>
                  ))}
                </select>
              </div>

              {/* Shift Select */}
              <div className="flex items-center gap-1.5 bg-slate-900/90 px-2.5 py-1 rounded-lg border border-slate-800 shadow-inner">
                <i className="fa-solid fa-clock text-slate-400 text-[11px]"></i>
                <span className="text-slate-400 font-medium text-[11px]">Shift:</span>
                <select
                  value={pf.telemetry_shift || 'All'}
                  onChange={e => setField('telemetry_shift', e.target.value)}
                  className="bg-transparent text-slate-100 font-semibold focus:outline-none cursor-pointer text-xs"
                >
                  <option value="All" className="bg-slate-900 text-slate-200">All Shifts</option>
                  {ALL_SHIFTS.map(s => (
                    <option key={s} value={s} className="bg-slate-900 text-slate-200">{s}</option>
                  ))}
                </select>
              </div>
            </>
          )}

          {/* =========================================================
              PAGE 3: SHIFT TRANSITIONS (/shift-patterns)
              ========================================================= */}
          {isShift && (
            <>
              {/* Date Range */}
              <div className="flex items-center gap-1.5 bg-slate-900/90 px-2.5 py-1 rounded-lg border border-slate-800 shadow-inner">
                <i className="fa-regular fa-calendar text-cyan-400 text-[11px]"></i>
                <span className="text-slate-400 font-medium text-[11px]">From</span>
                <input
                  type="date"
                  value={pf.date_from || '2026-04-01'}
                  onChange={e => setField('date_from', e.target.value)}
                  className="bg-transparent text-slate-100 font-semibold focus:outline-none text-xs cursor-pointer"
                />
                <span className="text-slate-600 font-bold px-0.5">→</span>
                <span className="text-slate-400 font-medium text-[11px]">To</span>
                <input
                  type="date"
                  value={pf.date_to || '2026-04-30'}
                  onChange={e => setField('date_to', e.target.value)}
                  className="bg-transparent text-slate-100 font-semibold focus:outline-none text-xs cursor-pointer"
                />
              </div>

              {/* Quick Presets */}
              <div className="flex items-center bg-slate-900/90 p-0.5 rounded-lg border border-slate-800 shadow-inner">
                {['Q1_2025', 'Q2_2025', 'FULL_YEAR'].map(pr => (
                  <button
                    key={pr}
                    type="button"
                    onClick={() => applyShiftPreset(pr)}
                    className="px-2 py-0.5 rounded text-[11px] font-medium text-slate-400 hover:text-cyan-300 transition-colors"
                  >
                    {pr === 'FULL_YEAR' ? 'FY 25-26' : pr.replace('_', ' ')}
                  </button>
                ))}
              </div>

              {/* Plant Select */}
              <div className="flex items-center gap-1.5 bg-slate-900/90 px-2.5 py-1 rounded-lg border border-slate-800 shadow-inner">
                <i className="fa-solid fa-industry text-slate-400 text-[11px]"></i>
                <span className="text-slate-400 font-medium text-[11px]">Plant:</span>
                <select
                  value={pf.shift_plant || 'S-3'}
                  onChange={e => setField('shift_plant', e.target.value)}
                  className="bg-transparent text-slate-100 font-semibold focus:outline-none cursor-pointer text-xs"
                >
                  {ALL_PLANTS.map(p => (
                    <option key={p} value={p} className="bg-slate-900 text-slate-200">Plant {p}</option>
                  ))}
                </select>
              </div>

              {/* Threshold */}
              <div className="flex items-center gap-1.5 bg-slate-900/90 px-2.5 py-1 rounded-lg border border-slate-800 shadow-inner">
                <span className="text-slate-400 font-medium text-[11px]">Threshold:</span>
                <input
                  type="number"
                  step="0.5"
                  min="1"
                  max="30"
                  value={pf.shift_threshold ?? 5.0}
                  onChange={e => setField('shift_threshold', parseFloat(e.target.value) || 5.0)}
                  className="w-10 bg-slate-950 border border-slate-700 px-1 py-0.5 rounded text-center text-cyan-300 font-bold text-xs"
                />
                <span className="text-slate-500 text-[10px]">% pts</span>
              </div>

              {/* Pattern Filter */}
              <div className="flex items-center gap-1.5 bg-slate-900/90 px-2.5 py-1 rounded-lg border border-slate-800 shadow-inner">
                <span className="text-slate-400 font-medium text-[11px]">Pattern:</span>
                <select
                  value={pf.shift_pattern_filter || 'ALL'}
                  onChange={e => setField('shift_pattern_filter', e.target.value)}
                  className="bg-transparent text-slate-100 font-semibold focus:outline-none cursor-pointer text-xs"
                >
                  {SHIFT_PATTERNS.map(sp => (
                    <option key={sp.value} value={sp.value} className="bg-slate-900 text-slate-200">{sp.label}</option>
                  ))}
                </select>
              </div>
            </>
          )}

          {/* =========================================================
              PAGE 4: AI DIAGNOSTICS (/diagnostics)
              ========================================================= */}
          {isDiag && (
            <>
              {/* Date Range */}
              <div className="flex items-center gap-1.5 bg-slate-900/90 px-2.5 py-1 rounded-lg border border-slate-800 shadow-inner">
                <i className="fa-regular fa-calendar text-cyan-400 text-[11px]"></i>
                <span className="text-slate-400 font-medium text-[11px]">From</span>
                <input
                  type="date"
                  value={pf.date_from || '2026-06-01'}
                  onChange={e => setField('date_from', e.target.value)}
                  className="bg-transparent text-slate-100 font-semibold focus:outline-none text-xs cursor-pointer"
                />
                <span className="text-slate-600 font-bold px-0.5">→</span>
                <span className="text-slate-400 font-medium text-[11px]">To</span>
                <input
                  type="date"
                  value={pf.date_to || '2026-07-31'}
                  onChange={e => setField('date_to', e.target.value)}
                  className="bg-transparent text-slate-100 font-semibold focus:outline-none text-xs cursor-pointer"
                />
              </div>

              {/* Plant Select */}
              <div className="flex items-center gap-1.5 bg-slate-900/90 px-2.5 py-1 rounded-lg border border-slate-800 shadow-inner">
                <i className="fa-solid fa-industry text-slate-400 text-[11px]"></i>
                <span className="text-slate-400 font-medium text-[11px]">Plant:</span>
                <select
                  value={pf.diag_plant || 'All'}
                  onChange={e => setField('diag_plant', e.target.value)}
                  className="bg-transparent text-slate-100 font-semibold focus:outline-none cursor-pointer text-xs"
                >
                  <option value="All" className="bg-slate-900 text-slate-200">All Plants</option>
                  {ALL_PLANTS.map(p => (
                    <option key={p} value={p} className="bg-slate-900 text-slate-200">Plant {p}</option>
                  ))}
                </select>
              </div>

              {/* Failure Domain */}
              <div className="flex items-center gap-1.5 bg-slate-900/90 px-2.5 py-1 rounded-lg border border-slate-800 shadow-inner">
                <i className="fa-solid fa-layer-group text-slate-400 text-[11px]"></i>
                <span className="text-slate-400 font-medium text-[11px]">Domain:</span>
                <select
                  value={pf.diag_domain || 'ALL'}
                  onChange={e => setField('diag_domain', e.target.value)}
                  className="bg-transparent text-slate-100 font-semibold focus:outline-none cursor-pointer text-xs"
                >
                  {DIAG_DOMAINS.map(d => (
                    <option key={d.id} value={d.id} className="bg-slate-900 text-slate-200">{d.label}</option>
                  ))}
                </select>
              </div>

              {/* Cohort View Mode */}
              <div className="flex items-center bg-slate-900/90 p-0.5 rounded-lg border border-slate-800 shadow-inner">
                {[
                  { v: 'WORST', l: 'Bottom P10 (Worst)' },
                  { v: 'BEST', l: 'Top P90 (Best)' }
                ].map(({ v, l }) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setField('diag_cohort', v)}
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-all ${
                      (pf.diag_cohort || 'WORST') === v
                        ? 'bg-rose-500/25 text-rose-300 border border-rose-500/40'
                        : 'text-slate-400 hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </>
          )}

          {/* =========================================================
              PAGE 5: AI & ML OPTIMIZER (/ml) & PERFORMANCE (/ml/performance)
              ========================================================= */}
          {(isMl || isMlPerf) && (
            <>
              {/* Plant Select */}
              <div className="flex items-center gap-1.5 bg-slate-900/90 px-2.5 py-1 rounded-lg border border-slate-800 shadow-inner">
                <i className="fa-solid fa-industry text-slate-400 text-[11px]"></i>
                <span className="text-slate-400 font-medium text-[11px]">Plant:</span>
                <select
                  value={pf.ml_plant || 'S-3'}
                  onChange={e => setField('ml_plant', e.target.value)}
                  className="bg-transparent text-slate-100 font-semibold focus:outline-none cursor-pointer text-xs"
                >
                  {ALL_PLANTS.map(p => (
                    <option key={p} value={p} className="bg-slate-900 text-slate-200">Plant {p}</option>
                  ))}
                </select>
              </div>

              {/* Shift or Split */}
              {isMl && (
                <div className="flex items-center gap-1.5 bg-slate-900/90 px-2.5 py-1 rounded-lg border border-slate-800 shadow-inner">
                  <i className="fa-solid fa-clock text-slate-400 text-[11px]"></i>
                  <span className="text-slate-400 font-medium text-[11px]">Shift:</span>
                  <select
                    value={pf.ml_shift || 'Shift 1'}
                    onChange={e => setField('ml_shift', e.target.value)}
                    className="bg-transparent text-slate-100 font-semibold focus:outline-none cursor-pointer text-xs"
                  >
                    {ALL_SHIFTS.map(s => (
                      <option key={s} value={s} className="bg-slate-900 text-slate-200">{s}</option>
                    ))}
                  </select>
                </div>
              )}

              {isMlPerf && (
                <div className="flex items-center bg-slate-900/90 p-0.5 rounded-lg border border-slate-800 shadow-inner">
                  {[
                    { v: 'ALL', l: 'All Splits' },
                    { v: 'TRAIN', l: 'Train Set' },
                    { v: 'TEST', l: 'Test (Unseen)' }
                  ].map(({ v, l }) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setField('ml_split', v)}
                      className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-all ${
                        (pf.ml_split || 'ALL') === v
                          ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                          : 'text-slate-400 hover:text-slate-200 border border-transparent'
                      }`}
                    >
                      {l}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}

          {/* =========================================================
              DEFAULT / GLOBAL: DASHBOARD (/) & RCA (/rca)
              ========================================================= */}
          {(isDashboard || isRca) && (
            <>
              {/* Date Range */}
              <div className="flex items-center gap-1.5 bg-slate-900/90 px-2.5 py-1 rounded-lg border border-slate-800 shadow-inner">
                <i className="fa-regular fa-calendar text-cyan-400 text-[11px]"></i>
                <span className="text-slate-400 font-medium text-[11px]">From</span>
                <input
                  type="date"
                  value={pf.date_from || '2026-04-01'}
                  onChange={e => setField('date_from', e.target.value)}
                  className="bg-transparent text-slate-100 font-semibold focus:outline-none text-xs cursor-pointer"
                />
                <span className="text-slate-600 font-bold px-0.5">→</span>
                <span className="text-slate-400 font-medium text-[11px]">To</span>
                <input
                  type="date"
                  value={pf.date_to || '2026-04-30'}
                  onChange={e => setField('date_to', e.target.value)}
                  className="bg-transparent text-slate-100 font-semibold focus:outline-none text-xs cursor-pointer"
                />
              </div>

              {/* Granularity Toggle (Dashboard only) */}
              {isDashboard && (
                <div className="flex items-center bg-slate-900/90 p-0.5 rounded-lg border border-slate-800 shadow-inner">
                  {[
                    { v: 'day', l: 'Daily' },
                    { v: 'month', l: 'Monthly' }
                  ].map(({ v, l }) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setField('granularity', v)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
                        pf.granularity === v
                          ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 shadow-sm'
                          : 'text-slate-400 hover:text-slate-200 border border-transparent'
                      }`}
                    >
                      {l}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}

          {/* =========================================================
              MULTI-SELECT DROPDOWNS: Used on Dashboard, Compare, RCA
              ========================================================= */}
          {(isDashboard || isCompare || isRca) && (
            <>
              {/* Separator */}
              <div className="w-px h-5 bg-slate-800 hidden md:block"></div>

              {/* Plant Dropdown */}
              <div className="relative" ref={plantRef}>
                <button
                  type="button"
                  onClick={() => { setPlantOpen(v => !v); setShiftOpen(false) }}
                  className="flex items-center gap-2 bg-slate-900/90 px-3 py-1.5 rounded-lg border border-slate-800 hover:border-slate-700 text-slate-200 font-medium transition-colors shadow-inner"
                >
                  <i className="fa-solid fa-industry text-slate-400 text-[11px]"></i>
                  <span className="font-semibold text-slate-100">{getPlantLabel()}</span>
                  <i className={`fa-solid fa-chevron-down text-slate-500 text-[9px] transition-transform ${plantOpen ? 'rotate-180' : ''}`}></i>
                </button>

                {plantOpen && (
                  <div className="absolute left-0 top-full mt-1.5 w-56 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl p-2.5 z-[100] ring-1 ring-black/60 backdrop-blur-xl">
                    <div className="flex items-center justify-between px-2 py-1.5 border-b border-slate-800 mb-1.5">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Select Plants</span>
                      <button
                        type="button"
                        onClick={() => setField('plants', selectedPlants.length === ALL_PLANTS.length ? '' : ALL_PLANTS.join(','))}
                        className="text-[11px] font-medium text-cyan-400 hover:text-cyan-300 transition-colors"
                      >
                        {selectedPlants.length === ALL_PLANTS.length ? 'Deselect All' : 'Select All'}
                      </button>
                    </div>
                    <div className="space-y-0.5 max-h-56 overflow-y-auto custom-scrollbar">
                      {ALL_PLANTS.map(p => {
                        const checked = selectedPlants.includes(p)
                        return (
                          <label
                            key={p}
                            className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg cursor-pointer text-xs transition-colors ${
                              checked ? 'bg-slate-800 text-slate-100 font-semibold' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
                            }`}
                          >
                            <span className="flex items-center gap-2">
                              <i className={`fa-solid ${checked ? 'fa-square-check text-cyan-400' : 'fa-square text-slate-600'}`}></i>
                              <span>Plant {p}</span>
                            </span>
                            <input type="checkbox" checked={checked} onChange={() => togglePlant(p)} className="sr-only" />
                          </label>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Shift Dropdown */}
              <div className="relative" ref={shiftRef}>
                <button
                  type="button"
                  onClick={() => { setShiftOpen(v => !v); setPlantOpen(false) }}
                  className="flex items-center gap-2 bg-slate-900/90 px-3 py-1.5 rounded-lg border border-slate-800 hover:border-slate-700 text-slate-200 font-medium transition-colors shadow-inner"
                >
                  <i className="fa-solid fa-clock text-slate-400 text-[11px]"></i>
                  <span className="font-semibold text-slate-100">{getShiftLabel()}</span>
                  <i className={`fa-solid fa-chevron-down text-slate-500 text-[9px] transition-transform ${shiftOpen ? 'rotate-180' : ''}`}></i>
                </button>

                {shiftOpen && (
                  <div className="absolute left-0 top-full mt-1.5 w-48 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl p-2.5 z-[100] ring-1 ring-black/60 backdrop-blur-xl">
                    <div className="flex items-center justify-between px-2 py-1.5 border-b border-slate-800 mb-1.5">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Select Shifts</span>
                      <button
                        type="button"
                        onClick={() => setField('shifts', selectedShifts.length === ALL_SHIFTS.length ? '' : ALL_SHIFTS.join(','))}
                        className="text-[11px] font-medium text-cyan-400 hover:text-cyan-300 transition-colors"
                      >
                        {selectedShifts.length === ALL_SHIFTS.length ? 'Deselect All' : 'Select All'}
                      </button>
                    </div>
                    <div className="space-y-0.5">
                      {ALL_SHIFTS.map(s => {
                        const checked = selectedShifts.includes(s)
                        return (
                          <label
                            key={s}
                            className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg cursor-pointer text-xs transition-colors ${
                              checked ? 'bg-slate-800 text-slate-100 font-semibold' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
                            }`}
                          >
                            <span className="flex items-center gap-2">
                              <i className={`fa-solid ${checked ? 'fa-square-check text-cyan-400' : 'fa-square text-slate-600'}`}></i>
                              <span>{s}</span>
                            </span>
                            <input type="checkbox" checked={checked} onChange={() => toggleShift(s)} className="sr-only" />
                          </label>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {/* =========================================================
              OPERATING REGIME (Applicable across all analytical pages)
              ========================================================= */}
          <div className="flex items-center gap-2 bg-slate-900/90 px-3 py-1.5 rounded-lg border border-slate-800 hover:border-slate-700 transition-colors shadow-inner">
            <i className="fa-solid fa-layer-group text-slate-400 text-[11px]"></i>
            <span className="text-slate-400 font-medium text-[11px] hidden xl:inline">Regime:</span>
            <select
              value={pf.regime || 'STEADY_STATE'}
              onChange={e => setField('regime', e.target.value)}
              className="bg-transparent text-slate-100 font-semibold focus:outline-none cursor-pointer text-xs"
            >
              {REGIME_OPTIONS.map(r => (
                <option key={r.value} value={r.value} className="bg-slate-900 text-slate-200">
                  {r.label}
                </option>
              ))}
            </select>
          </div>

        </div>

        {/* ─────────────────────────────────────────────────────────────
           RIGHT CONTROLS: ACTION BUTTONS & STATUS
        ───────────────────────────────────────────────────────────── */}
        <div className="flex items-center gap-2 self-center shrink-0">
          
          {/* Subtle Reset Button if modified */}
          <button
            type="button"
            onClick={resetFilters}
            className="px-2.5 py-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-800 text-xs font-medium transition-colors flex items-center gap-1.5"
            title="Reset filters to default"
          >
            <i className="fa-solid fa-rotate-left text-[10px]"></i>
            <span className="hidden sm:inline">Reset</span>
          </button>

          {/* High-visibility Apply Button */}
          <button
            type="button"
            onClick={() => applyFilters()}
            className={`px-4 py-1.5 rounded-lg font-bold text-xs transition-all flex items-center gap-1.5 shadow-sm ${
              hasChanges
                ? 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 ring-2 ring-cyan-400/50 shadow-cyan-500/25 scale-[1.02]'
                : 'bg-cyan-600/90 hover:bg-cyan-500 text-slate-950'
            }`}
          >
            <i className="fa-solid fa-check text-[10px]"></i>
            <span>{hasChanges ? 'Apply Filters' : 'Apply'}</span>
            {hasChanges && (
              <span className="w-1.5 h-1.5 rounded-full bg-slate-950 animate-ping"></span>
            )}
          </button>

          {/* Active Page Indicator Pill */}
          <div className="hidden xl:flex items-center gap-1.5 pl-2 border-l border-slate-800 text-[11px] text-slate-400 font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-500/80 shadow-[0_0_8px_rgba(16,185,129,0.5)]"></span>
            <span className="text-slate-300">
              {isCompare ? 'Timeline Comparison' :
               isGraphs ? '15-Min Telemetry' :
               isShift ? 'Shift Transitions' :
               isRca ? 'Root Cause Analysis' :
               isDiag ? 'Fleet Diagnostics' :
               isMl ? 'ML Optimizer' :
               isMlPerf ? 'Model Performance' : 'Universal Filter'}
            </span>
          </div>

        </div>

      </div>
    </div>
  )
}

/* ─────────────────────────────────────────────────────────────
   Top Header with Horizontal Navigation (Visible, Clean)
───────────────────────────────────────────────────────────── */
function TopHeader() {
  return (
    <header className="bg-[#090e1c] border-b border-slate-800/80 px-4 sm:px-6 py-2.5 shadow-sm">
      <div className="max-w-[1700px] mx-auto flex flex-wrap items-center justify-between gap-4">
        
        {/* Brand */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 flex items-center justify-center font-bold text-sm shadow-inner">
            <i className="fa-solid fa-flask text-cyan-400 text-xs"></i>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-slate-100 tracking-tight">
                Bromine Process Analytics
              </span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-800/90 text-cyan-400/90 border border-slate-700/80">
                Enterprise Suite
              </span>
            </div>
          </div>
        </div>

        {/* Horizontal Navigation Menu — Always visible, cleanly styled */}
        <nav className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5 max-w-full">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/ml'}
              className={({ isActive }) =>
                `flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
                  isActive
                    ? 'bg-cyan-500/15 text-cyan-300 font-semibold border border-cyan-500/30 shadow-sm shadow-cyan-950/40'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border border-transparent'
                }`
              }
            >
              <i className={`fa-solid ${item.icon} text-[11px]`}></i>
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

      </div>
    </header>
  )
}

/* ─────────────────────────────────────────────────────────────
   AppShell Main Export
   Combines Top Navigation Header + Adaptive Universal Filter Bar
   Sticky at top, non-clustered, global across all pages.
───────────────────────────────────────────────────────────── */
export default function AppShell({ children }) {
  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100">
      {/* Sticky top container containing Navigation + Adaptive Filter Bar */}
      <div className="sticky top-0 z-40">
        <TopHeader />
        <GlobalFilterBar />
      </div>

      {/* Main page content smoothly placed below */}
      <div className="pt-4">
        {children}
      </div>
    </div>
  )
}
