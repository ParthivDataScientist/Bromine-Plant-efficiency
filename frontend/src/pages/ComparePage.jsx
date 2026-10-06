import React, { useState, useEffect, useRef } from 'react'
import { Line, Bar } from 'react-chartjs-2'
import Telemetry5MinModal from '../components/Telemetry5MinModal'
import ChartCard from '../components/ChartCard'
import { useFilters } from '../context/FilterContext'


export default function ComparePage() {
  const { filters } = useFilters()

  const formatPeriodLabel = (fromStr, toStr) => {
    if (!fromStr || !toStr) return 'Selected Period'
    const partsFrom = String(fromStr).split('-')
    const partsTo = String(toStr).split('-')
    const mNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
    
    if (partsFrom.length === 3 && partsTo.length === 3) {
      const m1 = parseInt(partsFrom[1], 10)
      const m2 = parseInt(partsTo[1], 10)
      const y1 = partsFrom[0]
      const y2 = partsTo[0]
      if (m1 === m2 && y1 === y2) {
        return `${mNames[m1 - 1]} ${y1}`
      }
      return `${partsFrom[2]} ${mNames[m1 - 1]} '${y1.slice(2)} - ${partsTo[2]} ${mNames[m2 - 1]} '${y2.slice(2)}`
    }
    return `${fromStr} to ${toStr}`
  }

  const periodAFrom = filters.period_a_from || '2025-05-01'
  const periodATo   = filters.period_a_to   || '2025-05-31'
  const periodBFrom = filters.period_b_from || '2026-05-01'
  const periodBTo   = filters.period_b_to   || '2026-05-31'
  const plants      = filters.plants        || 'S-3,S-4,S-5,S-6,S-7,S-8,S-9,S-10'
  const selectedPlants = plants ? plants.split(',').map(p => p.trim()).filter(Boolean) : ['S-3', 'S-4', 'S-5', 'S-6', 'S-7', 'S-8', 'S-9', 'S-10']
  const shifts      = filters.shifts        || 'Shift 1,Shift 2,Shift 3'
  const regime      = filters.regime        || 'STEADY_STATE'
  const gplPreset   = filters.compare_gpl_preset || 'ALL'
  const gplMin      = filters.compare_gpl_min || ''
  const gplMax      = filters.compare_gpl_max || ''

  // Label for active comparison data shown in charts
  const labelA = formatPeriodLabel(periodAFrom, periodATo)
  const labelB = formatPeriodLabel(periodBFrom, periodBTo)

  const [showDataLabels, setShowDataLabels] = useState(true)
  const [labelMode, setLabelMode] = useState('value') // 'value' | 'pct' | 'diff'
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)

  const [isTelemetryModalOpen, setIsTelemetryModalOpen] = useState(false)

  const fetchCompare = (queryParams) => {
    setLoading(true)
    setError(null)
    const p = queryParams || {
      period_a_from: periodAFrom,
      period_a_to: periodATo,
      period_b_from: periodBFrom,
      period_b_to: periodBTo,
      plants,
      shifts,
      regime,
      gpl_preset: gplPreset,
      ...(gplMin ? { gpl_min: gplMin } : {}),
      ...(gplMax ? { gpl_max: gplMax } : {}),
    }
    const query = new URLSearchParams(p).toString()
    fetch(`/api/compare?${query}`)
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`)
        return res.json()
      })
      .then(d => {
        if (d.error) throw new Error(d.error)
        if (!d.period_a) throw new Error("No comparative records found in database.")
        setData(d)
        setLoading(false)
      })
      .catch(err => {
        console.error('Compare API Error:', err)
        setError(err.message || 'Failed to fetch timeline comparison data')
        setLoading(false)
      })
  }

  useEffect(() => {
    fetchCompare({
      period_a_from: periodAFrom,
      period_a_to: periodATo,
      period_b_from: periodBFrom,
      period_b_to: periodBTo,
      plants,
      shifts,
      regime,
      gpl_preset: gplPreset,
      ...(gplMin ? { gpl_min: gplMin } : {}),
      ...(gplMax ? { gpl_max: gplMax } : {}),
    })
  }, [periodAFrom, periodATo, periodBFrom, periodBTo, plants, shifts, regime, gplPreset, gplMin, gplMax])

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center min-h-[500px]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-xs text-slate-400 font-medium">Fetching Timeline Comparison Data for {labelA} vs {labelB}...</p>
        </div>
      </div>
    )
  }

  if (error || !data || !data.period_a) {
    return (
      <div className="flex items-center justify-center min-h-[500px]">
        <div className="glass-card p-6 max-w-md w-full text-center space-y-4 border border-rose-500/30">
          <div className="w-12 h-12 rounded-full bg-rose-500/10 text-rose-400 flex items-center justify-center mx-auto text-xl">
            <i className="fa-solid fa-triangle-exclamation"></i>
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-200">Unable to Load Comparison Data</h3>
            <p className="text-xs text-rose-400 mt-1">{error || 'No database comparison data available for selected periods.'}</p>
          </div>
          <button 
            onClick={fetchCompare} 
            className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg text-xs font-semibold transition-all">
            <i className="fa-solid fa-rotate-right mr-2"></i>Retry Comparison Query
          </button>
        </div>
      </div>
    )
  }

  const { period_a, period_b, meta } = data
  const kpiA = period_a?.kpi || {}
  const kpiB = period_b?.kpi || {}

  const calcVariance = (valA, valB) => {
    if (!valA || valA === 0) return { pct: 0, text: '0.0%', isUp: true }
    const diff = valB - valA
    const pct = (diff / valA) * 100
    return {
      pct,
      text: `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`,
      isUp: pct >= 0
    }
  }

  const prodVar = calcVariance(kpiA.bromine_produced_kg, kpiB.bromine_produced_kg)
  const recVar  = calcVariance(kpiA.recovery_efficiency_pct, kpiB.recovery_efficiency_pct)
  const gplVar  = calcVariance(kpiA.avg_bittern_gpl, kpiB.avg_bittern_gpl)
  const hrsVar  = calcVariance(kpiA.plant_running_hours, kpiB.plant_running_hours)
  const availVar= calcVariance(kpiA.plant_availability_pct, kpiB.plant_availability_pct)

  const dailyA = period_a?.daily_series || []
  const dailyB = period_b?.daily_series || []
  const maxDays = Math.max(dailyA.length, dailyB.length, 1)
  const dayLabels = Array.from({ length: maxDays }, (_, i) => `Day ${i + 1}`)

  // --- DATALABEL HELPERS WITH DYNAMIC MODE (VALUE | PCT VARIANCE | ACTUAL DIFF) ---
  const createDataLabel = (isBar = true, alignPos = 'center', colorDefault = '#ffffff', bgDefault = 'rgba(15, 20, 35, 0.9)', unit = '', datasetA = null, datasetB = null) => ({
    display: (ctx) => showDataLabels && ctx.dataset.data[ctx.dataIndex] != null && ctx.dataset.data[ctx.dataIndex] !== 0,
    anchor: isBar ? 'center' : 'end',
    align: alignPos,
    clamp: true,
    offset: isBar ? 0 : 5,
    font: { size: 9, weight: '700' },
    formatter: (v, ctx) => {
      if (v == null) return ''
      
      // If dataset B and mode is 'pct' or 'diff', calculate difference against dataset A
      if (datasetA && datasetB && ctx.datasetIndex === 1) {
        const valA = datasetA[ctx.dataIndex] || 0
        const valB = v || 0
        const diff = valB - valA
        const pct = valA > 0 ? ((diff / valA) * 100) : 0

        if (labelMode === 'pct') {
          return pct >= 0 ? `▲ +${pct.toFixed(1)}%` : `▼ ${pct.toFixed(1)}%`
        }
        if (labelMode === 'diff') {
          return diff >= 0 ? `▲ +${diff >= 1000 ? (diff / 1000).toFixed(1) + 'k' : diff.toFixed(1)}${unit}` : `▼ ${diff <= -1000 ? (diff / 1000).toFixed(1) + 'k' : diff.toFixed(1)}${unit}`
        }
      }

      // Normal value formatting
      if (v >= 1000) return (v / 1000).toFixed(1) + 'k' + unit
      return Number(v).toFixed(1) + unit
    },
    color: (ctx) => {
      if (datasetA && datasetB && ctx.datasetIndex === 1 && labelMode !== 'value') {
        const valA = datasetA[ctx.dataIndex] || 0
        const valB = ctx.dataset.data[ctx.dataIndex] || 0
        return (valB - valA) >= 0 ? '#34d399' : '#f43f5e'
      }
      return colorDefault
    },
    backgroundColor: (ctx) => {
      if (datasetA && datasetB && ctx.datasetIndex === 1 && labelMode !== 'value') {
        const valA = datasetA[ctx.dataIndex] || 0
        const valB = ctx.dataset.data[ctx.dataIndex] || 0
        return (valB - valA) >= 0 ? 'rgba(6, 78, 59, 0.95)' : 'rgba(136, 19, 55, 0.95)'
      }
      return bgDefault
    },
    borderColor: (ctx) => {
      if (datasetA && datasetB && ctx.datasetIndex === 1 && labelMode !== 'value') {
        const valA = datasetA[ctx.dataIndex] || 0
        const valB = ctx.dataset.data[ctx.dataIndex] || 0
        return (valB - valA) >= 0 ? '#34d399' : '#f43f5e'
      }
      return colorDefault
    },
    borderWidth: 1,
    borderRadius: 4,
    padding: { top: 2, bottom: 2, left: 4, right: 4 }
  })

  // --- CHART 1: Bittern Feed, Available Bromine & Bromine Produced (MT) ---
  const data1A = [
    +((kpiA.bittern_consumption_kg || 0) / 1000).toFixed(1),
    +((kpiA.available_bromine_kg || 0) / 1000).toFixed(1),
    +((kpiA.bromine_produced_kg || 0) / 1000).toFixed(1),
  ]
  const data1B = [
    +((kpiB.bittern_consumption_kg || 0) / 1000).toFixed(1),
    +((kpiB.available_bromine_kg || 0) / 1000).toFixed(1),
    +((kpiB.bromine_produced_kg || 0) / 1000).toFixed(1),
  ]

  const chart1Data = {
    labels: ['Bittern Feed (MT)', 'Available Br₂ (MT)', 'Produced Br₂ (MT)'],
    datasets: [
      {
        label: `${labelA} (MT)`,
        data: data1A,
        backgroundColor: 'rgba(56, 189, 248, 0.85)',
        borderColor: '#38bdf8',
        borderWidth: 1.5,
        borderRadius: 6,
        datalabels: createDataLabel(true, 'center', '#38bdf8', 'rgba(15, 20, 35, 0.9)', ' MT'),
      },
      {
        label: `${labelB} (MT)`,
        data: data1B,
        backgroundColor: 'rgba(167, 139, 250, 0.85)',
        borderColor: '#a78bfa',
        borderWidth: 1.5,
        borderRadius: 6,
        datalabels: createDataLabel(true, 'center', '#a78bfa', 'rgba(15, 20, 35, 0.9)', ' MT', data1A, data1B),
      }
    ]
  }

  // --- CHART 2: Mass Balance Waterfall Comparison ---
  const wfA = period_a?.waterfall || {}
  const wfB = period_b?.waterfall || {}
  const data2A = [
    +((wfA.available || 0) / 1000).toFixed(1),
    +((wfA.recovered || 0) / 1000).toFixed(1),
    +((wfA.effluent || 0) / 1000).toFixed(1),
    +((wfA.remaining || 0) / 1000).toFixed(1),
  ]
  const data2B = [
    +((wfB.available || 0) / 1000).toFixed(1),
    +((wfB.recovered || 0) / 1000).toFixed(1),
    +((wfB.effluent || 0) / 1000).toFixed(1),
    +((wfB.remaining || 0) / 1000).toFixed(1),
  ]

  const chart2Data = {
    labels: ['Available Br₂', 'Recovered Br₂', 'Effluent Loss', 'Unaccounted Loss'],
    datasets: [
      {
        label: `${labelA} (MT)`,
        data: data2A,
        backgroundColor: 'rgba(56, 189, 248, 0.85)',
        borderColor: '#38bdf8',
        borderWidth: 1.5,
        borderRadius: 4,
        datalabels: createDataLabel(true, 'center', '#38bdf8', 'rgba(15, 20, 35, 0.9)', ' MT'),
      },
      {
        label: `${labelB} (MT)`,
        data: data2B,
        backgroundColor: 'rgba(52, 211, 153, 0.85)',
        borderColor: '#34d399',
        borderWidth: 1.5,
        borderRadius: 4,
        datalabels: createDataLabel(true, 'center', '#34d399', 'rgba(15, 20, 35, 0.9)', ' MT', data2A, data2B),
      }
    ]
  }

  // --- Standalone Recovery Trend Overlay ---
  const recPctA = dailyA.map(d => d.recovery_pct || 0)
  const recPctB = dailyB.map(d => d.recovery_pct || 0)

  // --- Standalone Recovery Trend Overlay ---
  const chart5Data = {
    labels: dayLabels,
    datasets: [
      {
        label: `${labelA} Recovery Efficiency (%)`,
        data: recPctA,
        borderColor: '#38bdf8',
        backgroundColor: '#38bdf8',
        tension: 0.3,
        borderWidth: 2.5,
        pointRadius: 4,
        datalabels: createDataLabel(false, 'top', '#38bdf8', 'rgba(15, 20, 35, 0.9)', '%'),
      },
      {
        label: `${labelB} Recovery Efficiency (%)`,
        data: recPctB,
        borderColor: '#34d399',
        backgroundColor: '#34d399',
        borderDash: [4, 4],
        tension: 0.3,
        borderWidth: 2.5,
        pointRadius: 4,
        datalabels: createDataLabel(false, 'bottom', '#34d399', 'rgba(15, 20, 35, 0.9)', '%', recPctA, recPctB),
      }
    ]
  }

  // --- Bittern GPL Daily Trend Overlay ---
  const gplA = dailyA.map(d => d.bittern_gpl || 0)
  const gplB = dailyB.map(d => d.bittern_gpl || 0)

  const chart6Data = {
    labels: dayLabels,
    datasets: [
      {
        label: `${labelA} Bittern GPL (g/L)`,
        data: gplA,
        borderColor: '#f59e0b',
        backgroundColor: 'rgba(245, 158, 11, 0.1)',
        tension: 0.35,
        borderWidth: 2.5,
        pointRadius: 4,
        datalabels: createDataLabel(false, 'top', '#f59e0b', 'rgba(15, 20, 35, 0.9)', ' g/L'),
      },
      {
        label: `${labelB} Bittern GPL (g/L)`,
        data: gplB,
        borderColor: '#2dd4bf',
        backgroundColor: 'rgba(45, 212, 191, 0.1)',
        borderDash: [4, 4],
        tension: 0.35,
        borderWidth: 2.5,
        pointRadius: 4,
        datalabels: createDataLabel(false, 'top', '#2dd4bf', 'rgba(15, 20, 35, 0.9)', ' g/L', gplA, gplB),
      }
    ]
  }

  // --- Plant-by-Plant Production Benchmark ---
  const pbA = period_a?.plant_breakdown || {}
  const pbB = period_b?.plant_breakdown || {}
  const data7A = selectedPlants.map(p => +((pbA[p]?.produced_kg || 0) / 1000).toFixed(1))
  const data7B = selectedPlants.map(p => +((pbB[p]?.produced_kg || 0) / 1000).toFixed(1))

  const chart7Data = {
    labels: selectedPlants,
    datasets: [
      {
        label: `${labelA} Production (MT)`,
        data: data7A,
        backgroundColor: 'rgba(56, 189, 248, 0.85)',
        borderColor: '#38bdf8',
        borderWidth: 1.5,
        borderRadius: 4,
        datalabels: createDataLabel(true, 'center', '#38bdf8', 'rgba(15, 20, 35, 0.9)', ' MT'),
      },
      {
        label: `${labelB} Production (MT)`,
        data: data7B,
        backgroundColor: 'rgba(167, 139, 250, 0.85)',
        borderColor: '#a78bfa',
        borderWidth: 1.5,
        borderRadius: 4,
        datalabels: createDataLabel(true, 'center', '#a78bfa', 'rgba(15, 20, 35, 0.9)', ' MT', data7A, data7B),
      }
    ]
  }

  // Common Layout Options
  const chartOptionsWithPadding = {
    responsive: true,
    maintainAspectRatio: false,
    layout: { padding: { top: 32, bottom: 16 } },
    plugins: {
      legend: { display: true, position: 'top', labels: { color: '#eef0f7', font: { size: 11, weight: '600' } } }
    },
    scales: {
      x: { ticks: { color: '#8b95b0', font: { weight: '600' } }, grid: { color: 'rgba(255,255,255,0.05)' } },
      y: { ticks: { color: '#8b95b0', font: { weight: '600' } }, grid: { color: 'rgba(255,255,255,0.05)' } },
    }
  }

  return (
    <div>
      {/* Sleek Chart Preferences Toolbar (Non-duplicate, single filter bar architecture) */}
      <div className="glass-card px-4 py-2.5 mb-6 relative z-30 border border-slate-800/80 shadow-md flex flex-wrap items-center justify-between gap-3">
        {/* Left: Active Comparison & Dedicated GPL Badges */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="px-3 py-1 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-bold flex items-center gap-1.5 shadow-sm">
            <i className="fa-solid fa-code-compare text-emerald-400"></i>
            <span>Active Comparison:</span>
            <span className="text-cyan-400 font-semibold">{labelA}</span>
            <span className="text-slate-400">vs</span>
            <span className="text-purple-400 font-semibold">{labelB}</span>
          </div>

          {meta?.gpl_filter && meta.gpl_filter.preset !== 'ALL' && (
            <div className="px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-300 border border-amber-500/30 text-xs font-semibold flex items-center gap-1.5 shadow-sm">
              <i className="fa-solid fa-droplet text-amber-400"></i>
              <span>GPL Filter:</span>
              <span className="font-bold text-amber-200">
                {meta.gpl_filter.preset === 'CUSTOM'
                  ? `${meta.gpl_filter.min || '0'} - ${meta.gpl_filter.max || '∞'} g/L`
                  : meta.gpl_filter.preset}
              </span>
              <span className="text-[11px] text-slate-400 hidden md:inline">
                (Matched: <strong className="text-cyan-300">{meta.gpl_filter.period_a_matched_shifts}</strong> vs <strong className="text-purple-300">{meta.gpl_filter.period_b_matched_shifts}</strong> shifts)
              </span>
            </div>
          )}
        </div>

        {/* Right: Display toggles & 15-Min Telemetry */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Label Mode Switcher */}
          <div className="flex items-center bg-slate-900/90 p-0.5 rounded-lg border border-slate-800 text-xs shadow-inner">
            <button
              type="button"
              onClick={() => setLabelMode('value')}
              className={`px-2.5 py-1 rounded-md font-bold transition-all ${
                labelMode === 'value'
                  ? 'bg-cyan-500 text-slate-950 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <i className="fa-solid fa-hashtag mr-1"></i> Values
            </button>
            <button
              type="button"
              onClick={() => setLabelMode('pct')}
              className={`px-2.5 py-1 rounded-md font-bold transition-all ${
                labelMode === 'pct'
                  ? 'bg-emerald-500 text-slate-950 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <i className="fa-solid fa-arrow-trend-up mr-1"></i> % Var
            </button>
            <button
              type="button"
              onClick={() => setLabelMode('diff')}
              className={`px-2.5 py-1 rounded-md font-bold transition-all ${
                labelMode === 'diff'
                  ? 'bg-purple-500 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <i className="fa-solid fa-plus-minus mr-1"></i> Diff
            </button>
          </div>

          {/* Data Labels ON/OFF Toggle */}
          <button
            type="button"
            onClick={() => setShowDataLabels(!showDataLabels)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 border ${
              showDataLabels
                ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40 shadow-sm'
                : 'bg-slate-900/80 text-slate-400 border-slate-800 hover:text-white'
            }`}
          >
            <i className={`fa-solid ${showDataLabels ? 'fa-tag text-cyan-400' : 'fa-tag-slash text-slate-500'}`}></i>
            <span>Labels: {showDataLabels ? 'ON' : 'OFF'}</span>
          </button>

          {/* Quick 15-Min Telemetry Button */}
          <button
            type="button"
            onClick={() => setIsTelemetryModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 text-xs font-medium transition-colors shadow-sm"
            title="View 15-Minute Resolution Telemetry"
          >
            <i className="fa-solid fa-clock-rotate-left text-cyan-400 text-xs"></i>
            <span>15-Min Telemetry</span>
          </button>
        </div>
      </div>

      {/* Zero Shift Warning Alert if GPL filter produces no records */}
      {meta?.gpl_filter && meta.gpl_filter.preset !== 'ALL' && (meta.gpl_filter.period_a_matched_shifts === 0 || meta.gpl_filter.period_b_matched_shifts === 0) && (
        <div className="p-3.5 mb-6 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-center gap-2.5 shadow-sm">
          <i className="fa-solid fa-triangle-exclamation text-amber-400 text-base"></i>
          <span>
            <strong>GPL Filter Alert:</strong> No matching shifts were found in{' '}
            {meta.gpl_filter.period_a_matched_shifts === 0 && meta.gpl_filter.period_b_matched_shifts === 0
              ? 'either period'
              : meta.gpl_filter.period_a_matched_shifts === 0 ? labelA : labelB}{' '}
            for Bittern GPL ({meta.gpl_filter.min != null ? `${meta.gpl_filter.min} g/L` : '0'} to {meta.gpl_filter.max != null ? `${meta.gpl_filter.max} g/L` : '∞'}). Consider widening the GPL range or switching to another preset.
          </span>
        </div>
      )}

      {/* 4 Executive KPI Comparison Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="glass-card p-4">
          <div className="text-xs font-bold text-slate-400 mb-2 flex items-center justify-between">
            <span>Bromine Production</span>
            <i className="fa-solid fa-industry text-cyan-400"></i>
          </div>
          <div className="flex items-baseline justify-between mb-2">
            <div>
              <div className="text-[10px] text-cyan-400 uppercase font-semibold">{labelA}</div>
              <div className="text-lg font-bold text-cyan-400">{((kpiA.bromine_produced_kg || 0) / 1000).toFixed(1)} MT</div>
            </div>
            <div>
              <div className="text-[10px] text-purple-400 uppercase font-semibold text-right">{labelB}</div>
              <div className="text-lg font-bold text-purple-400">{((kpiB.bromine_produced_kg || 0) / 1000).toFixed(1)} MT</div>
            </div>
          </div>
          <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${prodVar.isUp ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'}`}>
            <i className={`fa-solid ${prodVar.isUp ? 'fa-arrow-trend-up' : 'fa-arrow-trend-down'} mr-1`}></i>
            {prodVar.text}
          </span>
        </div>

        <div className="glass-card p-4">
          <div className="text-xs font-bold text-slate-400 mb-2 flex items-center justify-between">
            <span>Recovery %</span>
            <i className="fa-solid fa-chart-pie text-emerald-400"></i>
          </div>
          <div className="flex items-baseline justify-between mb-2">
            <div>
              <div className="text-[10px] text-cyan-400 uppercase font-semibold">{labelA}</div>
              <div className="text-lg font-bold text-cyan-400">{(kpiA.recovery_efficiency_pct || 0).toFixed(1)}%</div>
            </div>
            <div>
              <div className="text-[10px] text-purple-400 uppercase font-semibold text-right">{labelB}</div>
              <div className="text-lg font-bold text-purple-400">{(kpiB.recovery_efficiency_pct || 0).toFixed(1)}%</div>
            </div>
          </div>
          <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${recVar.isUp ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'}`}>
            <i className={`fa-solid ${recVar.isUp ? 'fa-arrow-trend-up' : 'fa-arrow-trend-down'} mr-1`}></i>
            {recVar.text}
          </span>
        </div>

        <div className="glass-card p-4">
          <div className="text-xs font-bold text-slate-400 mb-2 flex items-center justify-between">
            <span>Feed Bittern GPL</span>
            <i className="fa-solid fa-droplet text-amber-400"></i>
          </div>
          <div className="flex items-baseline justify-between mb-2">
            <div>
              <div className="text-[10px] text-cyan-400 uppercase font-semibold">{labelA}</div>
              <div className="text-lg font-bold text-cyan-400">{(kpiA.avg_bittern_gpl || 0).toFixed(3)} g/L</div>
            </div>
            <div>
              <div className="text-[10px] text-purple-400 uppercase font-semibold text-right">{labelB}</div>
              <div className="text-lg font-bold text-purple-400">{(kpiB.avg_bittern_gpl || 0).toFixed(3)} g/L</div>
            </div>
          </div>
          <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${gplVar.isUp ? 'bg-emerald-500/10 text-emerald-400' : 'bg-amber-500/10 text-amber-400'}`}>
            <i className={`fa-solid ${gplVar.isUp ? 'fa-arrow-trend-up' : 'fa-arrow-trend-down'} mr-1`}></i>
            {gplVar.text}
          </span>
        </div>

        <div className="glass-card p-4">
          <div className="text-xs font-bold text-slate-400 mb-2 flex items-center justify-between">
            <span>Plant Running Hours</span>
            <i className="fa-solid fa-business-time text-yellow-400"></i>
          </div>
          <div className="flex items-baseline justify-between mb-2">
            <div>
              <div className="text-[10px] text-cyan-400 uppercase font-semibold">{labelA}</div>
              <div className="text-lg font-bold text-cyan-400">{(kpiA.plant_running_hours || 0).toFixed(0)} hrs</div>
            </div>
            <div>
              <div className="text-[10px] text-purple-400 uppercase font-semibold text-right">{labelB}</div>
              <div className="text-lg font-bold text-purple-400">{(kpiB.plant_running_hours || 0).toFixed(0)} hrs</div>
            </div>
          </div>
          <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${hrsVar.isUp ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'}`}>
            <i className={`fa-solid ${hrsVar.isUp ? 'fa-arrow-trend-up' : 'fa-arrow-trend-down'} mr-1`}></i>
            {hrsVar.text}
          </span>
        </div>
      </div>

      {/* --- ALL COMPARISON CHARTS GRID --- */}
      <div className="space-y-6">

        {/* CHART 1: Bittern Feed, Available Bromine & Bromine Produced (MT) */}
        {/* CHART 1: Bittern Feed, Available Bromine & Bromine Produced */}
        <ChartCard
          title={`1. Bittern Feed, Available Bromine & Bromine Produced (${labelA} vs ${labelB})`}
          icon="fa-solid fa-gauge text-cyan-400"
          badge="Mass Totals"
          badgeColor="bg-cyan-500/10 text-cyan-400 border-cyan-500/20"
          className="glass-card p-5"
          chartHeight="h-[340px]"
        >
          <Bar data={chart1Data} options={chartOptionsWithPadding} />
        </ChartCard>

        {/* CHART 2: Bromine Mass Balance — Waterfall Comparison */}
        <ChartCard
          title={`2. Bromine Mass Balance — Waterfall Comparison (${labelA} vs ${labelB})`}
          icon="fa-solid fa-filter-circle-dollar text-emerald-400"
          badge="Waterfall Balance"
          badgeColor="bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
          className="glass-card p-5"
          chartHeight="h-[340px]"
        >
          <Bar data={chart2Data} options={chartOptionsWithPadding} />
        </ChartCard>

        {/* CHART 3: Recovery Efficiency % Trend Overlay (Standalone) */}
        <ChartCard
          title={`3. Recovery Efficiency % Trend Overlay (${labelA} vs ${labelB})`}
          icon="fa-solid fa-chart-line text-cyan-400"
          badge="Standalone Line"
          badgeColor="bg-cyan-500/10 text-cyan-400 border-cyan-500/20"
          className="glass-card p-5"
          chartHeight="h-[320px]"
        >
          <Line data={chart5Data} options={chartOptionsWithPadding} />
        </ChartCard>

        {/* CHART 4: Bittern GPL Daily Trend Overlay */}
        <ChartCard
          title={`4. Bittern GPL Feed Quality — Daily Trend Overlay (${labelA} vs ${labelB})`}
          icon="fa-solid fa-vial text-amber-400"
          badge="GPL Trend"
          badgeColor="bg-amber-500/10 text-amber-400 border-amber-500/20"
          className="glass-card p-5"
          chartHeight="h-[340px]"
        >
          <Line data={chart6Data} options={chartOptionsWithPadding} />
        </ChartCard>

        {/* CHART 5: Plant-by-Plant Production Benchmark (Full Width) */}
        <ChartCard
          title={`5. Plant-by-Plant Production Benchmark (${labelA} vs ${labelB})`}
          icon="fa-solid fa-industry text-purple-400"
          badge="Plant Benchmark"
          badgeColor="bg-purple-500/10 text-purple-400 border-purple-500/20"
          className="glass-card p-5"
          chartHeight="h-[340px]"
        >
          <Bar data={chart7Data} options={chartOptionsWithPadding} />
        </ChartCard>

      </div>

      {/* Universal 5-Min Telemetry Modal */}
      <Telemetry5MinModal
        isOpen={isTelemetryModalOpen}
        onClose={() => setIsTelemetryModalOpen(false)}
        initialDate={periodBTo || periodATo || '2026-04-15'}
        initialPlant={(plants ? plants.split(',')[0] : 'S-3')}
      />
    </div>
  )
}
