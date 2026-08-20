import React, { useState, useEffect, useRef } from 'react'
import { Line, Bar } from 'react-chartjs-2'

export default function ComparePage() {
  const [params, setParams] = useState({
    period_a_from: '2025-05-01',
    period_a_to: '2025-05-31',
    period_b_from: '2026-05-01',
    period_b_to: '2026-05-31',
    plants: 'S-3,S-4,S-5,S-6,S-7,S-8,S-9,S-10',
    shifts: 'Shift 1,Shift 2,Shift 3',
  })

  const ALL_PLANTS = ["S-3", "S-4", "S-5", "S-6", "S-7", "S-8", "S-9", "S-10"]
  const ALL_SHIFTS = ["Shift 1", "Shift 2", "Shift 3"]

  const [preset, setPreset] = useState('yoy')
  const [showDataLabels, setShowDataLabels] = useState(true)
  const [labelMode, setLabelMode] = useState('value') // 'value' | 'pct' | 'diff'
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState(null)

  const [plantDropdownOpen, setPlantDropdownOpen] = useState(false)
  const [shiftDropdownOpen, setShiftDropdownOpen] = useState(false)
  const plantDropdownRef = useRef(null)
  const shiftDropdownRef = useRef(null)

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (plantDropdownRef.current && !plantDropdownRef.current.contains(event.target)) {
        setPlantDropdownOpen(false)
      }
      if (shiftDropdownRef.current && !shiftDropdownRef.current.contains(event.target)) {
        setShiftDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const selectedPlants = params.plants ? params.plants.split(',').filter(Boolean) : ALL_PLANTS
  const isAllPlantsSelected = selectedPlants.length === ALL_PLANTS.length

  const handleSelectAllPlants = () => {
    if (isAllPlantsSelected) {
      setParams(p => ({ ...p, plants: '' }))
    } else {
      setParams(p => ({ ...p, plants: ALL_PLANTS.join(',') }))
    }
  }

  const handlePlantToggle = (plant) => {
    let current = params.plants ? params.plants.split(',').filter(Boolean) : ALL_PLANTS
    if (current.includes(plant)) {
      current = current.filter(p => p !== plant)
    } else {
      current = [...current, plant]
    }
    setParams(p => ({ ...p, plants: current.join(',') }))
  }

  const getPlantButtonLabel = () => {
    if (selectedPlants.length === 0) return 'No Plants Selected'
    if (selectedPlants.length === ALL_PLANTS.length) return 'All Plants (8)'
    if (selectedPlants.length <= 3) return selectedPlants.join(', ')
    return `${selectedPlants.length} Plants Selected`
  }

  const selectedShifts = params.shifts ? params.shifts.split(',').filter(Boolean) : ALL_SHIFTS
  const isAllShiftsSelected = selectedShifts.length === ALL_SHIFTS.length

  const handleSelectAllShifts = () => {
    if (isAllShiftsSelected) {
      setParams(p => ({ ...p, shifts: '' }))
    } else {
      setParams(p => ({ ...p, shifts: ALL_SHIFTS.join(',') }))
    }
  }

  const handleShiftToggle = (shift) => {
    let current = params.shifts ? params.shifts.split(',').filter(Boolean) : ALL_SHIFTS
    if (current.includes(shift)) {
      current = current.filter(s => s !== shift)
    } else {
      current = [...current, shift]
    }
    setParams(p => ({ ...p, shifts: current.join(',') }))
  }

  const getShiftButtonLabel = () => {
    if (selectedShifts.length === 0) return 'No Shifts Selected'
    if (selectedShifts.length === ALL_SHIFTS.length) return 'All Shifts (3)'
    return selectedShifts.join(', ')
  }

  const formatPeriodLabel = (fromStr, toStr) => {
    if (!fromStr || !toStr) return 'Selected Period'
    const partsFrom = fromStr.split('-')
    const partsTo = toStr.split('-')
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

  const labelA = formatPeriodLabel(params.period_a_from, params.period_a_to)
  const labelB = formatPeriodLabel(params.period_b_from, params.period_b_to)

  const applyPreset = (type) => {
    setPreset(type)
    if (type === 'yoy') {
      setParams(p => ({ ...p, period_a_from: '2025-05-01', period_a_to: '2025-05-31', period_b_from: '2026-05-01', period_b_to: '2026-05-31' }))
    } else if (type === 'mom') {
      setParams(p => ({ ...p, period_a_from: '2026-04-01', period_a_to: '2026-04-30', period_b_from: '2026-05-01', period_b_to: '2026-05-31' }))
    } else if (type === 'q1_vs_q1') {
      setParams(p => ({ ...p, period_a_from: '2025-04-01', period_a_to: '2025-06-30', period_b_from: '2026-04-01', period_b_to: '2026-06-30' }))
    }
  }

  const [error, setError] = useState(null)

  const fetchCompare = () => {
    setLoading(true)
    setError(null)
    const query = new URLSearchParams(params).toString()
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
    fetchCompare()
  }, [params.period_a_from, params.period_a_to, params.period_b_from, params.period_b_to, params.plants, params.shifts])

  if (loading) {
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

  // --- CHART 3: Daily Production Comparison (Bar Chart) ---
  const data3A = dailyA.map(d => +((d.produced_kg || 0) / 1000).toFixed(2))
  const data3B = dailyB.map(d => +((d.produced_kg || 0) / 1000).toFixed(2))

  const chart3Data = {
    labels: dayLabels,
    datasets: [
      {
        label: `${labelA} Yield (MT)`,
        data: data3A,
        backgroundColor: 'rgba(56, 189, 248, 0.85)',
        borderColor: '#38bdf8',
        borderWidth: 1.5,
        borderRadius: 4,
        datalabels: createDataLabel(true, 'center', '#38bdf8', 'rgba(15, 20, 35, 0.9)', ' MT'),
      },
      {
        label: `${labelB} Yield (MT)`,
        data: data3B,
        backgroundColor: 'rgba(167, 139, 250, 0.85)',
        borderColor: '#a78bfa',
        borderWidth: 1.5,
        borderRadius: 4,
        datalabels: createDataLabel(true, 'center', '#a78bfa', 'rgba(15, 20, 35, 0.9)', ' MT', data3A, data3B),
      }
    ]
  }

  // --- CHART 4: Specific Consumptions per MT Bromine & Recovery Efficiency % Trend Overlay (Merged Combo) ---
  const specClA = dailyA.map(d => (d.produced_kg > 0) ? +((d.cl_kg / (d.produced_kg / 1000)).toFixed(1)) : 0)
  const specClB = dailyB.map(d => (d.produced_kg > 0) ? +((d.cl_kg / (d.produced_kg / 1000)).toFixed(1)) : 0)
  const recPctA = dailyA.map(d => d.recovery_pct || 0)
  const recPctB = dailyB.map(d => d.recovery_pct || 0)

  const chart4Data = {
    labels: dayLabels,
    datasets: [
      {
        type: 'bar',
        label: `${labelA} Chlorine (kg/MT)`,
        data: specClA,
        backgroundColor: 'rgba(56, 189, 248, 0.85)',
        borderColor: '#38bdf8',
        borderWidth: 1,
        yAxisID: 'y_cons',
        order: 2,
        datalabels: createDataLabel(true, 'center', '#38bdf8', 'rgba(15, 20, 35, 0.9)'),
      },
      {
        type: 'bar',
        label: `${labelB} Chlorine (kg/MT)`,
        data: specClB,
        backgroundColor: 'rgba(251, 146, 60, 0.85)',
        borderColor: '#fb923c',
        borderWidth: 1,
        yAxisID: 'y_cons',
        order: 2,
        datalabels: createDataLabel(true, 'center', '#fb923c', 'rgba(15, 20, 35, 0.9)', '', specClA, specClB),
      },
      {
        type: 'line',
        label: `${labelA} Recovery Efficiency (%)`,
        data: recPctA,
        borderColor: '#38bdf8',
        backgroundColor: '#38bdf8',
        fill: false,
        tension: 0.3,
        borderWidth: 2.5,
        pointRadius: 4,
        yAxisID: 'y_rec',
        order: 1,
        datalabels: createDataLabel(false, 'top', '#38bdf8', 'rgba(6, 78, 59, 0.9)', '%'),
      },
      {
        type: 'line',
        label: `${labelB} Recovery Efficiency (%)`,
        data: recPctB,
        borderColor: '#34d399',
        backgroundColor: '#34d399',
        fill: false,
        borderDash: [5, 5],
        tension: 0.3,
        borderWidth: 2.5,
        pointRadius: 4,
        yAxisID: 'y_rec',
        order: 1,
        datalabels: createDataLabel(false, 'bottom', '#34d399', 'rgba(6, 78, 59, 0.9)', '%', recPctA, recPctB),
      }
    ]
  }

  // --- CHART 5: Standalone Recovery Trend Overlay ---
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

  // --- CHART 6: Bittern GPL Daily Trend Overlay ---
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

  // --- CHART 7: Plant-by-Plant Production Benchmark ---
  const pbA = period_a?.plant_breakdown || {}
  const pbB = period_b?.plant_breakdown || {}
  const data7A = selectedPlants.map(p => +((pbA[p]?.produced_kg || 0) / 1000).toFixed(1))
  const data7B = selectedPlants.map(p => +((pbB[p]?.produced_kg || 0) / 1000).toFixed(1))

  const chart7Data = {
    labels: selectedPlants,
    datasets: [
      {
        label: `${labelA} Yield (MT)`,
        data: data7A,
        backgroundColor: 'rgba(56, 189, 248, 0.85)',
        borderColor: '#38bdf8',
        borderWidth: 1.5,
        borderRadius: 4,
        datalabels: createDataLabel(true, 'center', '#38bdf8', 'rgba(15, 20, 35, 0.9)', ' MT'),
      },
      {
        label: `${labelB} Yield (MT)`,
        data: data7B,
        backgroundColor: 'rgba(167, 139, 250, 0.85)',
        borderColor: '#a78bfa',
        borderWidth: 1.5,
        borderRadius: 4,
        datalabels: createDataLabel(true, 'center', '#a78bfa', 'rgba(15, 20, 35, 0.9)', ' MT', data7A, data7B),
      }
    ]
  }

  // --- CHART 8: Bittern GPL Per-Plant Comparison ---
  const data8A = selectedPlants.map(p => pbA[p]?.avg_gpl || 0)
  const data8B = selectedPlants.map(p => pbB[p]?.avg_gpl || 0)

  const chart8Data = {
    labels: selectedPlants,
    datasets: [
      {
        label: `${labelA} Bittern GPL (g/L)`,
        data: data8A,
        backgroundColor: 'rgba(245, 158, 11, 0.85)',
        borderColor: '#f59e0b',
        borderWidth: 1.5,
        borderRadius: 4,
        datalabels: createDataLabel(true, 'center', '#f59e0b', 'rgba(15, 20, 35, 0.9)', ' g/L'),
      },
      {
        label: `${labelB} Bittern GPL (g/L)`,
        data: data8B,
        backgroundColor: 'rgba(45, 212, 191, 0.85)',
        borderColor: '#2dd4bf',
        borderWidth: 1.5,
        borderRadius: 4,
        datalabels: createDataLabel(true, 'center', '#2dd4bf', 'rgba(15, 20, 35, 0.9)', ' g/L', data8A, data8B),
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
      {/* Quick Presets, Plant & Shift Filter Dropdowns & Data Labels Toggle */}
      <div className="glass-card p-4 mb-6 relative z-50">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs text-slate-400 font-bold uppercase tracking-wider">Quick Presets:</span>
            <button
              onClick={() => applyPreset('yoy')}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
                preset === 'yoy' ? 'bg-purple-500/20 text-purple-400 border border-purple-500/40' : 'bg-slate-900/60 text-slate-400 hover:text-white'
              }`}
            >
              Year over Year (May '25 vs May '26)
            </button>
            <button
              onClick={() => applyPreset('mom')}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
                preset === 'mom' ? 'bg-purple-500/20 text-purple-400 border border-purple-500/40' : 'bg-slate-900/60 text-slate-400 hover:text-white'
              }`}
            >
              Month over Month (Apr '26 vs May '26)
            </button>
            <button
              onClick={() => applyPreset('q1_vs_q1')}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
                preset === 'q1_vs_q1' ? 'bg-purple-500/20 text-purple-400 border border-purple-500/40' : 'bg-slate-900/60 text-slate-400 hover:text-white'
              }`}
            >
              FY25 Q1 vs FY26 Q1
            </button>
          </div>

          {/* Plant & Shift Global Filter Selectors */}
          <div className="flex items-center gap-3 flex-wrap">
            {/* Plant List Dropdown */}
            <div className="relative" ref={plantDropdownRef}>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400 font-medium">Plants:</span>
                <button
                  type="button"
                  onClick={() => setPlantDropdownOpen(!plantDropdownOpen)}
                  className="flex items-center gap-2 bg-slate-900/80 px-3 py-1.5 rounded-lg border border-cyan-500/30 text-xs font-semibold text-white hover:border-cyan-400 transition-all shadow-sm"
                >
                  <i className="fa-solid fa-industry text-cyan-400"></i>
                  <span>{getPlantButtonLabel()}</span>
                  <i className={`fa-solid fa-chevron-down text-slate-400 text-[10px] transition-transform ${plantDropdownOpen ? 'rotate-180' : ''}`}></i>
                </button>
              </div>

              {plantDropdownOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-56 bg-slate-900/95 backdrop-blur-xl border border-white/15 rounded-xl shadow-2xl p-2 z-50">
                  <div className="flex items-center justify-between px-2 py-1.5 border-b border-white/10 mb-1">
                    <span className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">Select Plants</span>
                    <button
                      type="button"
                      onClick={handleSelectAllPlants}
                      className="text-[11px] font-semibold text-cyan-400 hover:text-cyan-300 transition-colors"
                    >
                      {isAllPlantsSelected ? 'Deselect All' : 'Select All'}
                    </button>
                  </div>

                  <div className="max-h-56 overflow-y-auto space-y-0.5 custom-scrollbar">
                    {ALL_PLANTS.map(p => {
                      const isChecked = selectedPlants.includes(p)
                      return (
                        <label
                          key={p}
                          className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-all ${
                            isChecked
                              ? 'bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/25'
                              : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <i className={`fa-solid ${isChecked ? 'fa-square-check text-cyan-400' : 'fa-square text-slate-600'}`}></i>
                            <span>Plant {p}</span>
                          </span>
                          {isChecked && <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">Active</span>}
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => handlePlantToggle(p)}
                            className="sr-only"
                          />
                        </label>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Shift Filter Dropdown */}
            <div className="relative" ref={shiftDropdownRef}>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400 font-medium">Shifts:</span>
                <button
                  type="button"
                  onClick={() => setShiftDropdownOpen(!shiftDropdownOpen)}
                  className="flex items-center gap-2 bg-slate-900/80 px-3 py-1.5 rounded-lg border border-purple-500/30 text-xs font-semibold text-white hover:border-purple-400 transition-all shadow-sm"
                >
                  <i className="fa-solid fa-clock text-purple-400"></i>
                  <span>{getShiftButtonLabel()}</span>
                  <i className={`fa-solid fa-chevron-down text-slate-400 text-[10px] transition-transform ${shiftDropdownOpen ? 'rotate-180' : ''}`}></i>
                </button>
              </div>

              {shiftDropdownOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-48 bg-slate-900/95 backdrop-blur-xl border border-white/15 rounded-xl shadow-2xl p-2 z-50">
                  <div className="flex items-center justify-between px-2 py-1.5 border-b border-white/10 mb-1">
                    <span className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">Select Shifts</span>
                    <button
                      type="button"
                      onClick={handleSelectAllShifts}
                      className="text-[11px] font-semibold text-purple-400 hover:text-purple-300 transition-colors"
                    >
                      {isAllShiftsSelected ? 'Deselect All' : 'Select All'}
                    </button>
                  </div>

                  <div className="space-y-0.5">
                    {ALL_SHIFTS.map(s => {
                      const isChecked = selectedShifts.includes(s)
                      return (
                        <label
                          key={s}
                          className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-all ${
                            isChecked
                              ? 'bg-purple-500/15 text-purple-300 hover:bg-purple-500/25'
                              : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <i className={`fa-solid ${isChecked ? 'fa-square-check text-purple-400' : 'fa-square text-slate-600'}`}></i>
                            <span>{s}</span>
                          </span>
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => handleShiftToggle(s)}
                            className="sr-only"
                          />
                        </label>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Label Mode Switcher (Values vs % Variance ▲/▼ vs Actual Diff) */}
            <div className="flex items-center bg-slate-900/80 p-1 rounded-full border border-white/10 text-xs">
              <button
                onClick={() => setLabelMode('value')}
                className={`px-3 py-1 rounded-full font-bold transition-all ${
                  labelMode === 'value'
                    ? 'bg-cyan-500 text-slate-950 shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <i className="fa-solid fa-hashtag mr-1"></i> Values
              </button>
              <button
                onClick={() => setLabelMode('pct')}
                className={`px-3 py-1 rounded-full font-bold transition-all ${
                  labelMode === 'pct'
                    ? 'bg-emerald-500 text-slate-950 shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <i className="fa-solid fa-arrow-trend-up mr-1"></i> % Variance
              </button>
              <button
                onClick={() => setLabelMode('diff')}
                className={`px-3 py-1 rounded-full font-bold transition-all ${
                  labelMode === 'diff'
                    ? 'bg-purple-500 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <i className="fa-solid fa-plus-minus mr-1"></i> Actual Diff
              </button>
            </div>

            {/* Data Labels ON/OFF Toggle Button */}
            <button
              onClick={() => setShowDataLabels(!showDataLabels)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all flex items-center gap-2 border ${
                showDataLabels
                  ? 'bg-cyan-500/20 text-cyan-400 border-cyan-500/40 shadow-sm shadow-cyan-500/20'
                  : 'bg-slate-900/60 text-slate-400 border-white/10 hover:text-white'
              }`}
            >
              <i className={`fa-solid ${showDataLabels ? 'fa-tag text-cyan-400' : 'fa-tag-slash text-slate-500'}`}></i>
              <span>Labels: {showDataLabels ? 'ON' : 'OFF'}</span>
            </button>

            <div className="px-3.5 py-1.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-bold">
              <i className="fa-solid fa-code-compare mr-1.5"></i>
              Comparing <span className="text-cyan-400">{labelA}</span> vs <span className="text-purple-400">{labelB}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Dual Period Selector Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Period A Card */}
        <div className="glass-card p-5 border-t-4 border-t-cyan-400 bg-gradient-to-b from-cyan-500/5 to-slate-900/80">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-extrabold text-cyan-400 flex items-center gap-2">
              <i className="fa-solid fa-calendar-days"></i> Period A — {labelA}
            </h3>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">{labelA}</span>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="text-slate-400 font-semibold mb-1 block">Date From:</label>
              <input
                type="date"
                value={params.period_a_from}
                onChange={e => setParams({ ...params, period_a_from: e.target.value })}
                className="w-full bg-slate-900/80 text-white p-2 rounded-lg border border-white/10"
              />
            </div>
            <div>
              <label className="text-slate-400 font-semibold mb-1 block">Date To:</label>
              <input
                type="date"
                value={params.period_a_to}
                onChange={e => setParams({ ...params, period_a_to: e.target.value })}
                className="w-full bg-slate-900/80 text-white p-2 rounded-lg border border-white/10"
              />
            </div>
          </div>
        </div>

        {/* Period B Card */}
        <div className="glass-card p-5 border-t-4 border-t-purple-400 bg-gradient-to-b from-purple-500/5 to-slate-900/80">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-extrabold text-purple-400 flex items-center gap-2">
              <i className="fa-solid fa-calendar-days"></i> Period B — {labelB}
            </h3>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-purple-500/10 text-purple-400 border border-purple-500/20">{labelB}</span>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="text-slate-400 font-semibold mb-1 block">Date From:</label>
              <input
                type="date"
                value={params.period_b_from}
                onChange={e => setParams({ ...params, period_b_from: e.target.value })}
                className="w-full bg-slate-900/80 text-white p-2 rounded-lg border border-white/10"
              />
            </div>
            <div>
              <label className="text-slate-400 font-semibold mb-1 block">Date To:</label>
              <input
                type="date"
                value={params.period_b_to}
                onChange={e => setParams({ ...params, period_b_to: e.target.value })}
                className="w-full bg-slate-900/80 text-white p-2 rounded-lg border border-white/10"
              />
            </div>
          </div>
        </div>
      </div>

      {/* 5 Executive KPI Comparison Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        <div className="glass-card p-4">
          <div className="text-xs font-bold text-slate-400 mb-2 flex items-center justify-between">
            <span>Bromine Yield</span>
            <i className="fa-solid fa-flask text-cyan-400"></i>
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

        <div className="glass-card p-4">
          <div className="text-xs font-bold text-slate-400 mb-2 flex items-center justify-between">
            <span>Plant Availability</span>
            <i className="fa-solid fa-clock text-teal-400"></i>
          </div>
          <div className="flex items-baseline justify-between mb-2">
            <div>
              <div className="text-[10px] text-cyan-400 uppercase font-semibold">{labelA}</div>
              <div className="text-lg font-bold text-cyan-400">{(kpiA.plant_availability_pct || 0).toFixed(1)}%</div>
            </div>
            <div>
              <div className="text-[10px] text-purple-400 uppercase font-semibold text-right">{labelB}</div>
              <div className="text-lg font-bold text-purple-400">{(kpiB.plant_availability_pct || 0).toFixed(1)}%</div>
            </div>
          </div>
          <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${availVar.isUp ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'}`}>
            <i className={`fa-solid ${availVar.isUp ? 'fa-arrow-trend-up' : 'fa-arrow-trend-down'} mr-1`}></i>
            {availVar.text}
          </span>
        </div>
      </div>

      {/* --- ALL 8 CHARTS GRID --- */}
      <div className="space-y-6">

        {/* CHART 1: Bittern Feed, Available Bromine & Bromine Produced (MT) */}
        <div className="glass-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <i className="fa-solid fa-gauge text-cyan-400"></i>
                1. Bittern Feed, Available Bromine &amp; Bromine Produced ({labelA} vs {labelB})
              </h3>
              <p className="text-xs text-slate-400">Overall Mass Totals in Metric Tons — Mode: <span className="text-cyan-400 font-bold uppercase">{labelMode}</span></p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">Mass Totals</span>
          </div>
          <div className="h-[340px]">
            <Bar data={chart1Data} options={chartOptionsWithPadding} />
          </div>
        </div>

        {/* CHART 2: Bromine Mass Balance — Waterfall Comparison */}
        <div className="glass-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <i className="fa-solid fa-filter-circle-dollar text-emerald-400"></i>
                2. Bromine Mass Balance — Waterfall Comparison ({labelA} vs {labelB})
              </h3>
              <p className="text-xs text-slate-400">Input Br₂ ➔ Product ➔ Effluent ➔ Unaccounted Loss — Mode: <span className="text-emerald-400 font-bold uppercase">{labelMode}</span></p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">Waterfall Balance</span>
          </div>
          <div className="h-[340px]">
            <Bar data={chart2Data} options={chartOptionsWithPadding} />
          </div>
        </div>

        {/* CHART 3: Daily Production Comparison (Bar Chart) */}
        <div className="glass-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <i className="fa-solid fa-chart-column text-purple-400"></i>
                3. Daily Production Comparison Bar Chart ({labelA} vs {labelB})
              </h3>
              <p className="text-xs text-slate-400">Time-Aligned Daily Yield Progress (MT) — Mode: <span className="text-purple-400 font-bold uppercase">{labelMode}</span></p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-purple-500/10 text-purple-400 border border-purple-500/20">Time-Aligned Bars</span>
          </div>
          <div className="h-[340px]">
            <Bar data={chart3Data} options={chartOptionsWithPadding} />
          </div>
        </div>

        {/* CHART 4: Consumptions per MT Bromine & Recovery Efficiency % Trend Overlay (Merged Combo) */}
        <div className="glass-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <i className="fa-solid fa-chart-line text-emerald-400"></i>
                4. Consumptions per MT Bromine (Chlorine, Acid, SO₂, Water) &amp; Recovery Efficiency % ({labelA} vs {labelB})
              </h3>
              <p className="text-xs text-slate-400">
                Consumptions per MT Br₂ (Bars, Left Y-Axis) &amp; Recovery Efficiency % (Line, Right Y-Axis) — Mode: <span className="text-emerald-400 font-bold uppercase">{labelMode}</span>
              </p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">Consumptions per MT Combo</span>
          </div>
          <div className="h-[420px]">
            <Bar data={chart4Data} options={{
              responsive: true,
              maintainAspectRatio: false,
              layout: { padding: { top: 32, bottom: 16 } },
              plugins: { legend: { display: true, position: 'top', labels: { color: '#eef0f7', font: { size: 11, weight: '600' } } } },
              scales: {
                x: { ticks: { color: '#8b95b0', font: { weight: '600' } }, grid: { color: 'rgba(255,255,255,0.05)' } },
                y_cons: { type: 'linear', position: 'left', title: { display: true, text: 'Consumption per MT Bromine (kg/MT & m³/MT)', color: '#8b95b0' }, ticks: { color: '#8b95b0' }, grid: { color: 'rgba(255,255,255,0.05)' } },
                y_rec: { type: 'linear', position: 'right', min: 0, max: 105, title: { display: true, text: 'Recovery Efficiency (%)', color: '#34d399' }, ticks: { color: '#34d399' }, grid: { drawOnChartArea: false } }
              }
            }} />
          </div>
        </div>

        {/* CHART 5: Recovery Efficiency % Trend Overlay (Standalone) */}
        <div className="glass-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <i className="fa-solid fa-chart-line text-cyan-400"></i>
                5. Recovery Efficiency % Trend Overlay ({labelA} vs {labelB})
              </h3>
              <p className="text-xs text-slate-400">Daily Recovery % Overlay — Mode: <span className="text-cyan-400 font-bold uppercase">{labelMode}</span></p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">Standalone Line</span>
          </div>
          <div className="h-[320px]">
            <Line data={chart5Data} options={chartOptionsWithPadding} />
          </div>
        </div>

        {/* CHART 6: Bittern GPL Daily Trend Overlay */}
        <div className="glass-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <i className="fa-solid fa-vial text-amber-400"></i>
                6. Bittern GPL Feed Quality — Daily Trend Overlay ({labelA} vs {labelB})
              </h3>
              <p className="text-xs text-slate-400">Daily avg feed quality (g/L) — Mode: <span className="text-amber-400 font-bold uppercase">{labelMode}</span></p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">GPL Trend</span>
          </div>
          <div className="h-[340px]">
            <Line data={chart6Data} options={chartOptionsWithPadding} />
          </div>
        </div>

        {/* Two-Column Grid for Plant Benchmark Charts 7 & 8 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* CHART 7: Plant-by-Plant Production Benchmark */}
          <div className="glass-card p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <i className="fa-solid fa-industry text-purple-400"></i>
                  7. Plant-by-Plant Production Benchmark ({labelA} vs {labelB})
                </h3>
                <p className="text-xs text-slate-400">Production (MT) comparison across Plants S-3 to S-10 — Mode: <span className="text-purple-400 font-bold uppercase">{labelMode}</span></p>
              </div>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-purple-500/10 text-purple-400 border border-purple-500/20">Plant Benchmark</span>
            </div>
            <div className="h-[320px]">
              <Bar data={chart7Data} options={chartOptionsWithPadding} />
            </div>
          </div>

          {/* CHART 8: Bittern GPL Per-Plant Comparison */}
          <div className="glass-card p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <i className="fa-solid fa-vial text-teal-400"></i>
                  8. Bittern GPL Per-Plant Comparison ({labelA} vs {labelB})
                </h3>
                <p className="text-xs text-slate-400">Average feed quality (g/L) for each plant — Mode: <span className="text-teal-400 font-bold uppercase">{labelMode}</span></p>
              </div>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-teal-500/10 text-teal-400 border border-teal-500/20">GPL Comparison</span>
            </div>
            <div className="h-[320px]">
              <Bar data={chart8Data} options={chartOptionsWithPadding} />
            </div>
          </div>
        </div>

      </div>

      {/* Comprehensive Metric Comparison Table */}
      <div className="glass-card p-5 mt-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <i className="fa-solid fa-table-list text-cyan-400"></i>
              Comprehensive Metric Comparison Breakdown Table ({labelA} vs {labelB})
            </h3>
            <p className="text-xs text-slate-400">Side-by-side audit with absolute differences and percentage variance</p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-slate-400 bg-slate-900/80 uppercase text-[10px]">
              <tr>
                <th className="p-3">Metric Parameter</th>
                <th className="p-3 text-cyan-400">{labelA} Value</th>
                <th className="p-3 text-purple-400">{labelB} Value</th>
                <th className="p-3">Absolute Difference</th>
                <th className="p-3">Variance (%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 font-medium">
              <tr className="hover:bg-white/5">
                <td className="p-3 font-bold text-white">Bromine Produced (MT)</td>
                <td className="p-3 text-cyan-400 font-bold">{((kpiA.bromine_produced_kg || 0) / 1000).toFixed(2)} MT</td>
                <td className="p-3 text-purple-400 font-bold">{((kpiB.bromine_produced_kg || 0) / 1000).toFixed(2)} MT</td>
                <td className="p-3 text-slate-300">{(((kpiB.bromine_produced_kg || 0) - (kpiA.bromine_produced_kg || 0)) / 1000).toFixed(2)} MT</td>
                <td className={`p-3 font-bold ${prodVar.isUp ? 'text-emerald-400' : 'text-rose-400'}`}>{prodVar.text}</td>
              </tr>
              <tr className="hover:bg-white/5">
                <td className="p-3 font-bold text-white">Available Bromine in Bittern (MT)</td>
                <td className="p-3 text-cyan-400 font-bold">{((kpiA.available_bromine_kg || 0) / 1000).toFixed(2)} MT</td>
                <td className="p-3 text-purple-400 font-bold">{((kpiB.available_bromine_kg || 0) / 1000).toFixed(2)} MT</td>
                <td className="p-3 text-slate-300">{(((kpiB.available_bromine_kg || 0) - (kpiA.available_bromine_kg || 0)) / 1000).toFixed(2)} MT</td>
                <td className="p-3 font-bold text-slate-300">{calcVariance(kpiA.available_bromine_kg, kpiB.available_bromine_kg).text}</td>
              </tr>
              <tr className="hover:bg-white/5">
                <td className="p-3 font-bold text-white">Recovery Efficiency (%)</td>
                <td className="p-3 text-cyan-400 font-bold">{(kpiA.recovery_efficiency_pct || 0).toFixed(2)}%</td>
                <td className="p-3 text-purple-400 font-bold">{(kpiB.recovery_efficiency_pct || 0).toFixed(2)}%</td>
                <td className="p-3 text-slate-300">{((kpiB.recovery_efficiency_pct || 0) - (kpiA.recovery_efficiency_pct || 0)).toFixed(2)}%</td>
                <td className={`p-3 font-bold ${recVar.isUp ? 'text-emerald-400' : 'text-rose-400'}`}>{recVar.text}</td>
              </tr>
              <tr className="hover:bg-white/5">
                <td className="p-3 font-bold text-white">Average Bittern GPL (g/L)</td>
                <td className="p-3 text-cyan-400 font-bold">{(kpiA.avg_bittern_gpl || 0).toFixed(4)} g/L</td>
                <td className="p-3 text-purple-400 font-bold">{(kpiB.avg_bittern_gpl || 0).toFixed(4)} g/L</td>
                <td className="p-3 text-slate-300">{((kpiB.avg_bittern_gpl || 0) - (kpiA.avg_bittern_gpl || 0)).toFixed(4)} g/L</td>
                <td className={`p-3 font-bold ${gplVar.isUp ? 'text-emerald-400' : 'text-amber-400'}`}>{gplVar.text}</td>
              </tr>
              <tr className="hover:bg-white/5">
                <td className="p-3 font-bold text-white">Chlorine Consumption per MT (kg / MT Br₂)</td>
                <td className="p-3 text-cyan-400 font-bold">{((kpiA.specific_chlorine || 0) * 1000).toFixed(1)}</td>
                <td className="p-3 text-purple-400 font-bold">{((kpiB.specific_chlorine || 0) * 1000).toFixed(1)}</td>
                <td className="p-3 text-slate-300">{(((kpiB.specific_chlorine || 0) - (kpiA.specific_chlorine || 0)) * 1000).toFixed(1)}</td>
                <td className="p-3 font-bold text-slate-300">{calcVariance(kpiA.specific_chlorine, kpiB.specific_chlorine).text}</td>
              </tr>
              <tr className="hover:bg-white/5">
                <td className="p-3 font-bold text-white">Acid Consumption per MT (kg / MT Br₂)</td>
                <td className="p-3 text-cyan-400 font-bold">{((kpiA.specific_acid || 0) * 1000).toFixed(1)}</td>
                <td className="p-3 text-purple-400 font-bold">{((kpiB.specific_acid || 0) * 1000).toFixed(1)}</td>
                <td className="p-3 text-slate-300">{(((kpiB.specific_acid || 0) - (kpiA.specific_acid || 0)) * 1000).toFixed(1)}</td>
                <td className="p-3 font-bold text-slate-300">{calcVariance(kpiA.specific_acid, kpiB.specific_acid).text}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
