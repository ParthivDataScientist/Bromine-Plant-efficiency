import React, { useState, useEffect, useRef } from 'react'
import { Line, Bar } from 'react-chartjs-2'
import Telemetry5MinModal from '../components/Telemetry5MinModal'
import ChartCard from '../components/ChartCard'

export const COMPARE_PARAM_CATEGORIES = [
  {
    id: 'FLOWS_CONSUMPTIONS',
    name: 'Flows & Consumptions',
    icon: 'fa-scale-balanced',
    metrics: [
      { id: 'MULTI_SPECIFIC', name: 'All Specific Consumptions (4-in-1)', unit: 'kg/MT & m³/MT' },
      { id: 'spec_cl', name: 'Chlorine Cons. per MT', unit: 'kg/MT Br₂', key: 'cl_kg', isSpec: true },
      { id: 'spec_acid', name: 'Acid Cons. per MT', unit: 'kg/MT Br₂', key: 'acid_kg', isSpec: true },
      { id: 'spec_so2', name: 'SO₂ Cons. per MT', unit: 'kg/MT Br₂', key: 'so2_kg', isSpec: true },
      { id: 'spec_water', name: 'Water Cons. per MT', unit: 'm³/MT Br₂', key: 'water_m3', isSpec: true },
      { id: 'cl_kg', name: 'Daily Chlorine Cons.', unit: 'kg', key: 'cl_kg' },
      { id: 'acid_kg', name: 'Daily Acid Cons.', unit: 'kg', key: 'acid_kg' },
      { id: 'so2_kg', name: 'Daily SO₂ Cons.', unit: 'kg', key: 'so2_kg' },
      { id: 'water_m3', name: 'Daily Process Water', unit: 'm³', key: 'water_m3' },
      { id: 'bittern_kg', name: 'Daily Bittern Feed', unit: 'kg', key: 'bittern_kg' },
      { id: 'bittern_flow', name: 'Bittern Flow', unit: 'm³/hr', key: 'bittern_flow' },
      { id: 'chlorine_flow', name: 'Chlorine Flow', unit: 'kg/hr', key: 'chlorine_flow' },
      { id: 'water_flow', name: 'Water Flow', unit: 'm³/hr', key: 'water_flow' },
      { id: 'acid_flow', name: 'Acid Flow', unit: 'L/hr', key: 'acid_flow' },
      { id: 'so2_flow', name: 'SO₂ Flow', unit: 'kg/hr', key: 'so2_flow' }
    ]
  },
  {
    id: 'PRESSURES',
    name: 'Pressures & Columns',
    icon: 'fa-gauge-high',
    metrics: [
      { id: 'bittern_pres', name: 'Bittern Pressure', unit: 'kg/cm²', key: 'bittern_pres' },
      { id: 'chlorine_pres', name: 'Chlorine Pressure', unit: 'kg/cm²', key: 'chlorine_pres' },
      { id: 'water_pres', name: 'Water Pressure', unit: 'kg/cm²', key: 'water_pres' },
      { id: 'so2_pres', name: 'SO₂ Pressure', unit: 'kg/cm²', key: 'so2_pres' },
      { id: 'air_pressure', name: 'Air Pressure', unit: 'bar', key: 'air_pressure' },
      { id: 'ab1_top_pres', name: 'AB1 Top Pressure', unit: 'mmWC', key: 'ab1_top_pres' },
      { id: 'ab1_mid_pres', name: 'AB1 Mid Pressure', unit: 'mmWC', key: 'ab1_mid_pres' },
      { id: 'ab1_botm_pres', name: 'AB1 Bottom Pressure', unit: 'mmWC', key: 'ab1_botm_pres' },
      { id: 'ab2_top_pres', name: 'AB2 Top Pressure', unit: 'mmWC', key: 'ab2_top_pres' },
      { id: 'ab2_mid_pres', name: 'AB2 Mid Pressure', unit: 'mmWC', key: 'ab2_mid_pres' },
      { id: 'ab2_botm_pres', name: 'AB2 Bottom Pressure', unit: 'mmWC', key: 'ab2_botm_pres' },
      { id: 'suction_pres', name: 'Suction Pressure', unit: 'mmWC', key: 'suction_pres' },
      { id: 'discharge_pres', name: 'Discharge Pressure', unit: 'mmWC', key: 'discharge_pres' },
      { id: 'ducting_pres', name: 'Ducting Pressure', unit: 'mmWC', key: 'ducting_pres' }
    ]
  },
  {
    id: 'PH_CHEMISTRY',
    name: 'pH & Chemistry',
    icon: 'fa-flask-vial',
    metrics: [
      { id: 'ph_1', name: 'Reaction pH 1', unit: 'pH', key: 'ph_1' },
      { id: 'ph_2', name: 'Discharge pH 2', unit: 'pH', key: 'ph_2' },
      { id: 'ph_3', name: 'Neutralizer pH 3', unit: 'pH', key: 'ph_3' },
      { id: 'bittern_temp', name: 'Bittern Temperature', unit: '°C', key: 'bittern_temp' }
    ]
  },
  {
    id: 'MECHANICAL',
    name: 'Mechanical & Electrical',
    icon: 'fa-bolt',
    metrics: [
      { id: 'blower_rpm', name: 'Blower Speed', unit: 'RPM', key: 'blower_rpm' },
      { id: 'blower_current', name: 'Blower Current', unit: 'Amps', key: 'blower_current' },
      { id: 'pump_rpm', name: 'Bittern Pump Speed', unit: 'RPM', key: 'pump_rpm' },
      { id: 'pump_current', name: 'Pump Current', unit: 'Amps', key: 'pump_current' },
      { id: 'vibration', name: 'Vibration Indicator', unit: 'mm/s', key: 'vibration' }
    ]
  },
  {
    id: 'FEED_YIELD',
    name: 'Feed Quality & Production',
    icon: 'fa-wheat-awn',
    metrics: [
      { id: 'bittern_gpl', name: 'Bittern GPL', unit: 'g/L', key: 'bittern_gpl' },
      { id: 'produced_kg', name: 'Bromine Produced', unit: 'kg', key: 'produced_kg' },
      { id: 'available_kg', name: 'Available Bromine', unit: 'kg', key: 'available_kg' },
      { id: 'recovery_pct', name: 'Recovery Efficiency', unit: '%', key: 'recovery_pct' }
    ]
  }
]

export default function ComparePage() {
  const defaultParams = {
    period_a_from: '2025-05-01',
    period_a_to: '2025-05-31',
    period_b_from: '2026-05-01',
    period_b_to: '2026-05-31',
    plants: 'S-3,S-4,S-5,S-6,S-7,S-8,S-9,S-10',
    shifts: 'Shift 1,Shift 2,Shift 3',
    regime: 'STEADY_STATE'
  }

  const [draftParams, setDraftParams] = useState(defaultParams)
  const [appliedParams, setAppliedParams] = useState(defaultParams)

  const ALL_PLANTS = ["S-3", "S-4", "S-5", "S-6", "S-7", "S-8", "S-9", "S-10"]
  const ALL_SHIFTS = ["Shift 1", "Shift 2", "Shift 3"]

  const [preset, setPreset] = useState('yoy')
  const [showDataLabels, setShowDataLabels] = useState(true)
  const [labelMode, setLabelMode] = useState('value') // 'value' | 'pct' | 'diff'
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState(null)

  // Chart 3 (Parameters & Consumptions) dynamic controls
  const [paramCategory, setParamCategory] = useState('FLOWS_CONSUMPTIONS')
  const [selectedMetric, setSelectedMetric] = useState('MULTI_SPECIFIC')
  const [chartDisplayType, setChartDisplayType] = useState('bar')
  const [showRecLine, setShowRecLine] = useState(true)
  const [isTelemetryModalOpen, setIsTelemetryModalOpen] = useState(false)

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

  const selectedPlants = draftParams.plants ? draftParams.plants.split(',').filter(Boolean) : ALL_PLANTS
  const isAllPlantsSelected = selectedPlants.length === ALL_PLANTS.length

  const handleSelectAllPlants = () => {
    if (isAllPlantsSelected) {
      setDraftParams(p => ({ ...p, plants: '' }))
    } else {
      setDraftParams(p => ({ ...p, plants: ALL_PLANTS.join(',') }))
    }
  }

  const handlePlantToggle = (plant) => {
    let current = draftParams.plants ? draftParams.plants.split(',').filter(Boolean) : ALL_PLANTS
    if (current.includes(plant)) {
      current = current.filter(p => p !== plant)
    } else {
      current = [...current, plant]
    }
    setDraftParams(p => ({ ...p, plants: current.join(',') }))
  }

  const getPlantButtonLabel = () => {
    if (selectedPlants.length === 0) return 'No Plants Selected'
    if (selectedPlants.length === ALL_PLANTS.length) return 'All Plants (8)'
    if (selectedPlants.length <= 3) return selectedPlants.join(', ')
    return `${selectedPlants.length} Plants Selected`
  }

  const selectedShifts = draftParams.shifts ? draftParams.shifts.split(',').filter(Boolean) : ALL_SHIFTS
  const isAllShiftsSelected = selectedShifts.length === ALL_SHIFTS.length

  const handleSelectAllShifts = () => {
    if (isAllShiftsSelected) {
      setDraftParams(p => ({ ...p, shifts: '' }))
    } else {
      setDraftParams(p => ({ ...p, shifts: ALL_SHIFTS.join(',') }))
    }
  }

  const handleShiftToggle = (shift) => {
    let current = draftParams.shifts ? draftParams.shifts.split(',').filter(Boolean) : ALL_SHIFTS
    if (current.includes(shift)) {
      current = current.filter(s => s !== shift)
    } else {
      current = [...current, shift]
    }
    setDraftParams(p => ({ ...p, shifts: current.join(',') }))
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

  // Label for active comparison data shown in charts
  const labelA = formatPeriodLabel(appliedParams.period_a_from, appliedParams.period_a_to)
  const labelB = formatPeriodLabel(appliedParams.period_b_from, appliedParams.period_b_to)
  
  // Label for draft inputs
  const draftLabelA = formatPeriodLabel(draftParams.period_a_from, draftParams.period_a_to)
  const draftLabelB = formatPeriodLabel(draftParams.period_b_from, draftParams.period_b_to)

  const applyPreset = (type) => {
    setPreset(type)
    let newDates = {}
    if (type === 'yoy') {
      newDates = { period_a_from: '2025-05-01', period_a_to: '2025-05-31', period_b_from: '2026-05-01', period_b_to: '2026-05-31' }
    } else if (type === 'mom') {
      newDates = { period_a_from: '2026-04-01', period_a_to: '2026-04-30', period_b_from: '2026-05-01', period_b_to: '2026-05-31' }
    } else if (type === 'q1_vs_q1') {
      newDates = { period_a_from: '2025-04-01', period_a_to: '2025-06-30', period_b_from: '2026-04-01', period_b_to: '2026-06-30' }
    }
    setDraftParams(p => ({ ...p, ...newDates }))
  }

  const hasUnappliedChanges = (
    draftParams.period_a_from !== appliedParams.period_a_from ||
    draftParams.period_a_to !== appliedParams.period_a_to ||
    draftParams.period_b_from !== appliedParams.period_b_from ||
    draftParams.period_b_to !== appliedParams.period_b_to ||
    draftParams.plants !== appliedParams.plants ||
    draftParams.shifts !== appliedParams.shifts ||
    draftParams.regime !== appliedParams.regime
  )

  const [error, setError] = useState(null)

  const fetchCompare = (queryParams = appliedParams) => {
    setLoading(true)
    setError(null)
    const query = new URLSearchParams(queryParams).toString()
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

  const handleApplyFilter = () => {
    setAppliedParams({ ...draftParams })
    fetchCompare(draftParams)
  }

  useEffect(() => {
    fetchCompare(defaultParams)
  }, [])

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

  // --- CHART 3: Enhanced Consumptions & Operating Parameters Trend Overlay (Dynamic Category & Parameter Selection) ---
  const currentCategoryObj = COMPARE_PARAM_CATEGORIES.find(c => c.id === paramCategory) || COMPARE_PARAM_CATEGORIES[0]
  const currentMetricObj = currentCategoryObj.metrics.find(m => m.id === selectedMetric) || currentCategoryObj.metrics[0]

  const recPctA = dailyA.map(d => d.recovery_pct || 0)
  const recPctB = dailyB.map(d => d.recovery_pct || 0)

  let chart4Data
  let chart4Options

  if (selectedMetric === 'MULTI_SPECIFIC') {
    const specClA = dailyA.map(d => (d.produced_kg > 0) ? +((d.cl_kg / (d.produced_kg / 1000)).toFixed(1)) : 0)
    const specClB = dailyB.map(d => (d.produced_kg > 0) ? +((d.cl_kg / (d.produced_kg / 1000)).toFixed(1)) : 0)
    const specAcidA = dailyA.map(d => (d.produced_kg > 0) ? +((d.acid_kg / (d.produced_kg / 1000)).toFixed(1)) : 0)
    const specAcidB = dailyB.map(d => (d.produced_kg > 0) ? +((d.acid_kg / (d.produced_kg / 1000)).toFixed(1)) : 0)
    const specSo2A = dailyA.map(d => (d.produced_kg > 0) ? +((d.so2_kg / (d.produced_kg / 1000)).toFixed(1)) : 0)
    const specSo2B = dailyB.map(d => (d.produced_kg > 0) ? +((d.so2_kg / (d.produced_kg / 1000)).toFixed(1)) : 0)
    const specWaterA = dailyA.map(d => (d.produced_kg > 0) ? +((d.water_m3 / (d.produced_kg / 1000)).toFixed(1)) : 0)
    const specWaterB = dailyB.map(d => (d.produced_kg > 0) ? +((d.water_m3 / (d.produced_kg / 1000)).toFixed(1)) : 0)

    const datasets = [
      {
        type: chartDisplayType,
        label: `${labelA} Cl₂ (kg/MT)`,
        data: specClA,
        backgroundColor: 'rgba(56, 189, 248, 0.85)',
        borderColor: '#38bdf8',
        borderWidth: 1.5,
        yAxisID: 'y_cons',
        order: 2,
        datalabels: createDataLabel(chartDisplayType === 'bar', 'center', '#38bdf8', 'rgba(15, 20, 35, 0.9)'),
      },
      {
        type: chartDisplayType,
        label: `${labelB} Cl₂ (kg/MT)`,
        data: specClB,
        backgroundColor: 'rgba(251, 146, 60, 0.85)',
        borderColor: '#fb923c',
        borderWidth: 1.5,
        yAxisID: 'y_cons',
        order: 2,
        datalabels: createDataLabel(chartDisplayType === 'bar', 'center', '#fb923c', 'rgba(15, 20, 35, 0.9)', '', specClA, specClB),
      },
      {
        type: chartDisplayType,
        label: `${labelA} Acid (kg/MT)`,
        data: specAcidA,
        backgroundColor: 'rgba(167, 139, 250, 0.85)',
        borderColor: '#a78bfa',
        borderWidth: 1.5,
        yAxisID: 'y_cons',
        order: 2,
        datalabels: createDataLabel(chartDisplayType === 'bar', 'center', '#a78bfa', 'rgba(15, 20, 35, 0.9)'),
      },
      {
        type: chartDisplayType,
        label: `${labelB} Acid (kg/MT)`,
        data: specAcidB,
        backgroundColor: 'rgba(236, 72, 153, 0.85)',
        borderColor: '#ec4899',
        borderWidth: 1.5,
        yAxisID: 'y_cons',
        order: 2,
        datalabels: createDataLabel(chartDisplayType === 'bar', 'center', '#ec4899', 'rgba(15, 20, 35, 0.9)', '', specAcidA, specAcidB),
      },
      {
        type: chartDisplayType,
        label: `${labelA} SO₂ (kg/MT)`,
        data: specSo2A,
        backgroundColor: 'rgba(245, 158, 11, 0.85)',
        borderColor: '#f59e0b',
        borderWidth: 1.5,
        yAxisID: 'y_cons',
        order: 2,
        datalabels: createDataLabel(chartDisplayType === 'bar', 'center', '#f59e0b', 'rgba(15, 20, 35, 0.9)'),
      },
      {
        type: chartDisplayType,
        label: `${labelB} SO₂ (kg/MT)`,
        data: specSo2B,
        backgroundColor: 'rgba(234, 179, 8, 0.85)',
        borderColor: '#eab308',
        borderWidth: 1.5,
        yAxisID: 'y_cons',
        order: 2,
        datalabels: createDataLabel(chartDisplayType === 'bar', 'center', '#eab308', 'rgba(15, 20, 35, 0.9)', '', specSo2A, specSo2B),
      },
      {
        type: chartDisplayType,
        label: `${labelA} Water (m³/MT)`,
        data: specWaterA,
        backgroundColor: 'rgba(45, 212, 191, 0.85)',
        borderColor: '#2dd4bf',
        borderWidth: 1.5,
        yAxisID: 'y_cons',
        order: 2,
        datalabels: createDataLabel(chartDisplayType === 'bar', 'center', '#2dd4bf', 'rgba(15, 20, 35, 0.9)'),
      },
      {
        type: chartDisplayType,
        label: `${labelB} Water (m³/MT)`,
        data: specWaterB,
        backgroundColor: 'rgba(99, 102, 241, 0.85)',
        borderColor: '#6366f1',
        borderWidth: 1.5,
        yAxisID: 'y_cons',
        order: 2,
        datalabels: createDataLabel(chartDisplayType === 'bar', 'center', '#6366f1', 'rgba(15, 20, 35, 0.9)', '', specWaterA, specWaterB),
      }
    ]

    if (showRecLine) {
      datasets.push(
        {
          type: 'line',
          label: `${labelA} Recovery %`,
          data: recPctA,
          borderColor: '#38bdf8',
          backgroundColor: '#38bdf8',
          fill: false,
          tension: 0.3,
          borderWidth: 2.5,
          pointRadius: 3,
          yAxisID: 'y_rec',
          order: 1,
          datalabels: createDataLabel(false, 'top', '#38bdf8', 'rgba(6, 78, 59, 0.9)', '%'),
        },
        {
          type: 'line',
          label: `${labelB} Recovery %`,
          data: recPctB,
          borderColor: '#34d399',
          backgroundColor: '#34d399',
          fill: false,
          borderDash: [5, 5],
          tension: 0.3,
          borderWidth: 2.5,
          pointRadius: 3,
          yAxisID: 'y_rec',
          order: 1,
          datalabels: createDataLabel(false, 'bottom', '#34d399', 'rgba(6, 78, 59, 0.9)', '%', recPctA, recPctB),
        }
      )
    }

    chart4Data = { labels: dayLabels, datasets }
    chart4Options = {
      responsive: true,
      maintainAspectRatio: false,
      layout: { padding: { top: 32, bottom: 16 } },
      plugins: { legend: { display: true, position: 'top', labels: { color: '#eef0f7', font: { size: 11, weight: '600' } } } },
      scales: {
        x: { ticks: { color: '#8b95b0', font: { weight: '600' } }, grid: { color: 'rgba(255,255,255,0.05)' } },
        y_cons: { type: 'linear', position: 'left', title: { display: true, text: 'Consumptions per MT (kg/MT & m³/MT)', color: '#8b95b0' }, ticks: { color: '#8b95b0' }, grid: { color: 'rgba(255,255,255,0.05)' } },
        ...(showRecLine ? {
          y_rec: { type: 'linear', position: 'right', min: 0, max: 105, title: { display: true, text: 'Recovery Efficiency (%)', color: '#34d399' }, ticks: { color: '#34d399' }, grid: { drawOnChartArea: false } }
        } : {})
      }
    }
  } else {
    // Single Metric mode
    const getVal = (d) => {
      if (!d) return 0
      if (currentMetricObj.isSpec) {
        return (d.produced_kg > 0) ? +(( (d[currentMetricObj.key] || 0) / (d.produced_kg / 1000)).toFixed(2)) : 0
      }
      return +(d[currentMetricObj.key] || 0).toFixed(2)
    }

    const valA = dailyA.map(getVal)
    const valB = dailyB.map(getVal)

    const datasets = [
      {
        type: chartDisplayType,
        label: `${labelA} ${currentMetricObj.name}`,
        data: valA,
        backgroundColor: chartDisplayType === 'bar' ? 'rgba(56, 189, 248, 0.85)' : 'rgba(56, 189, 248, 0.1)',
        borderColor: '#38bdf8',
        borderWidth: 2,
        fill: chartDisplayType === 'line',
        tension: 0.3,
        pointRadius: chartDisplayType === 'line' ? 4 : 0,
        yAxisID: 'y_param',
        order: 2,
        datalabels: createDataLabel(chartDisplayType === 'bar', 'center', '#38bdf8', 'rgba(15, 20, 35, 0.9)', ` ${currentMetricObj.unit}`),
      },
      {
        type: chartDisplayType,
        label: `${labelB} ${currentMetricObj.name}`,
        data: valB,
        backgroundColor: chartDisplayType === 'bar' ? 'rgba(251, 146, 60, 0.85)' : 'rgba(251, 146, 60, 0.1)',
        borderColor: '#fb923c',
        borderWidth: 2,
        borderDash: chartDisplayType === 'line' ? [4, 4] : undefined,
        fill: chartDisplayType === 'line',
        tension: 0.3,
        pointRadius: chartDisplayType === 'line' ? 4 : 0,
        yAxisID: 'y_param',
        order: 2,
        datalabels: createDataLabel(chartDisplayType === 'bar', 'center', '#fb923c', 'rgba(15, 20, 35, 0.9)', ` ${currentMetricObj.unit}`, valA, valB),
      }
    ]

    if (showRecLine) {
      datasets.push(
        {
          type: 'line',
          label: `${labelA} Recovery %`,
          data: recPctA,
          borderColor: '#38bdf8',
          backgroundColor: '#38bdf8',
          fill: false,
          tension: 0.3,
          borderWidth: 2,
          pointRadius: 3,
          yAxisID: 'y_rec',
          order: 1,
          datalabels: createDataLabel(false, 'top', '#38bdf8', 'rgba(6, 78, 59, 0.9)', '%'),
        },
        {
          type: 'line',
          label: `${labelB} Recovery %`,
          data: recPctB,
          borderColor: '#34d399',
          backgroundColor: '#34d399',
          fill: false,
          borderDash: [5, 5],
          tension: 0.3,
          borderWidth: 2,
          pointRadius: 3,
          yAxisID: 'y_rec',
          order: 1,
          datalabels: createDataLabel(false, 'bottom', '#34d399', 'rgba(6, 78, 59, 0.9)', '%', recPctA, recPctB),
        }
      )
    }

    chart4Data = { labels: dayLabels, datasets }
    chart4Options = {
      responsive: true,
      maintainAspectRatio: false,
      layout: { padding: { top: 32, bottom: 16 } },
      plugins: { legend: { display: true, position: 'top', labels: { color: '#eef0f7', font: { size: 11, weight: '600' } } } },
      scales: {
        x: { ticks: { color: '#8b95b0', font: { weight: '600' } }, grid: { color: 'rgba(255,255,255,0.05)' } },
        y_param: { type: 'linear', position: 'left', title: { display: true, text: `${currentMetricObj.name} (${currentMetricObj.unit})`, color: '#8b95b0' }, ticks: { color: '#8b95b0' }, grid: { color: 'rgba(255,255,255,0.05)' } },
        ...(showRecLine ? {
          y_rec: { type: 'linear', position: 'right', min: 0, max: 105, title: { display: true, text: 'Recovery Efficiency (%)', color: '#34d399' }, ticks: { color: '#34d399' }, grid: { drawOnChartArea: false } }
        } : {})
      }
    }
  }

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
      {/* Timeline Comparison Filter Bar */}
      <div className="glass-card p-4 mb-6 relative z-30 border border-cyan-500/20 shadow-lg space-y-3.5">
        {/* Top Controls Row */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          {/* Quick Presets */}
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

          {/* Right Action Controls */}
          <div className="flex items-center gap-3 flex-wrap">
            {/* Quick 15-Min Telemetry Button */}
            <button
              type="button"
              onClick={() => setIsTelemetryModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium transition-colors"
              title="View 15-Minute Resolution Telemetry"
            >
              <i className="fa-solid fa-clock-rotate-left text-cyan-400 text-xs"></i>
              <span>15-Min Telemetry</span>
            </button>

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

            {/* Operating Regime Selector */}
            <div className="flex items-center gap-2 bg-slate-900/90 px-3 py-1.5 rounded-lg border border-cyan-500/40 text-xs shadow-sm">
              <span className="text-xs text-slate-300 font-bold flex items-center gap-1.5">
                <i className="fa-solid fa-shield-halved text-cyan-400"></i> Regime:
              </span>
              <select
                value={draftParams.regime || 'STEADY_STATE'}
                onChange={(e) => setDraftParams(p => ({ ...p, regime: e.target.value }))}
                className="bg-slate-950 border border-white/15 rounded-md px-2.5 py-1 text-xs text-cyan-300 font-bold focus:outline-none focus:border-cyan-500 cursor-pointer"
              >
                <option value="STEADY_STATE">Steady State (Nominal Envelope)</option>
                <option value="ALL_VALID">All Valid Shifts (Steady + Carryover)</option>
                <option value="CARRYOVER">Carryover &amp; Drainage (&gt;70% Rec)</option>
                <option value="ALL_RECORDS">All Historical Records (Audit)</option>
              </select>
            </div>

            {/* Label Mode Switcher */}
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
                <i className="fa-solid fa-arrow-trend-up mr-1"></i> % Var
              </button>
              <button
                onClick={() => setLabelMode('diff')}
                className={`px-3 py-1 rounded-full font-bold transition-all ${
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
              onClick={() => setShowDataLabels(!showDataLabels)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 border ${
                showDataLabels
                  ? 'bg-cyan-500/20 text-cyan-400 border-cyan-500/40 shadow-sm shadow-cyan-500/20'
                  : 'bg-slate-900/60 text-slate-400 border-white/10 hover:text-white'
              }`}
            >
              <i className={`fa-solid ${showDataLabels ? 'fa-tag text-cyan-400' : 'fa-tag-slash text-slate-500'}`}></i>
              <span>Labels: {showDataLabels ? 'ON' : 'OFF'}</span>
            </button>

            {/* Apply Filters Button */}
            <button
              type="button"
              onClick={handleApplyFilter}
              className={`px-5 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 shadow-lg cursor-pointer ${
                hasUnappliedChanges
                  ? 'bg-gradient-to-r from-cyan-400 via-emerald-400 to-teal-300 text-slate-950 shadow-cyan-500/40 animate-pulse hover:brightness-110 scale-105'
                  : 'bg-gradient-to-r from-cyan-500 to-emerald-500 text-slate-950 shadow-cyan-500/20 hover:brightness-110'
              }`}
            >
              <i className="fa-solid fa-filter"></i>
              <span>Apply Filters</span>
              {hasUnappliedChanges && (
                <span className="w-2 h-2 rounded-full bg-rose-600 animate-ping"></span>
              )}
            </button>
          </div>
        </div>

        {/* Date Inputs & Active Comparison Summary Row */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-white/10 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            {/* Period A Range */}
            <div className="flex items-center gap-2 bg-slate-900/90 px-3 py-1.5 rounded-xl border border-cyan-500/30 shadow-sm">
              <span className="text-cyan-400 font-bold flex items-center gap-1.5">
                <i className="fa-solid fa-calendar-day"></i> Period A:
              </span>
              <input
                type="date"
                value={draftParams.period_a_from}
                onChange={e => setDraftParams(p => ({ ...p, period_a_from: e.target.value }))}
                className="bg-slate-950 text-white px-2 py-0.5 rounded border border-white/10 focus:outline-none focus:border-cyan-400 font-semibold"
              />
              <span className="text-slate-500">to</span>
              <input
                type="date"
                value={draftParams.period_a_to}
                onChange={e => setDraftParams(p => ({ ...p, period_a_to: e.target.value }))}
                className="bg-slate-950 text-white px-2 py-0.5 rounded border border-white/10 focus:outline-none focus:border-cyan-400 font-semibold"
              />
            </div>

            {/* Period B Range */}
            <div className="flex items-center gap-2 bg-slate-900/90 px-3 py-1.5 rounded-xl border border-purple-500/30 shadow-sm">
              <span className="text-purple-400 font-bold flex items-center gap-1.5">
                <i className="fa-solid fa-calendar-day"></i> Period B:
              </span>
              <input
                type="date"
                value={draftParams.period_b_from}
                onChange={e => setDraftParams(p => ({ ...p, period_b_from: e.target.value }))}
                className="bg-slate-950 text-white px-2 py-0.5 rounded border border-white/10 focus:outline-none focus:border-purple-400 font-semibold"
              />
              <span className="text-slate-500">to</span>
              <input
                type="date"
                value={draftParams.period_b_to}
                onChange={e => setDraftParams(p => ({ ...p, period_b_to: e.target.value }))}
                className="bg-slate-950 text-white px-2 py-0.5 rounded border border-white/10 focus:outline-none focus:border-purple-400 font-semibold"
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            {hasUnappliedChanges && (
              <span className="text-[11px] font-bold text-amber-400 flex items-center gap-1.5 animate-pulse">
                <i className="fa-solid fa-circle-exclamation"></i>
                Unapplied filter changes — Click Apply Filters
              </span>
            )}
            <div className="px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-bold flex items-center gap-1.5">
              <i className="fa-solid fa-code-compare"></i>
              Active: <span className="text-cyan-400">{labelA}</span> vs <span className="text-purple-400">{labelB}</span>
            </div>
          </div>
        </div>
      </div>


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
          subtitle={`Overall Mass Totals in Metric Tons — Mode: ${labelMode}`}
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
          subtitle={`Input Br₂ ➔ Product ➔ Effluent ➔ Unaccounted Loss — Mode: ${labelMode}`}
          icon="fa-solid fa-filter-circle-dollar text-emerald-400"
          badge="Waterfall Balance"
          badgeColor="bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
          className="glass-card p-5"
          chartHeight="h-[340px]"
        >
          <Bar data={chart2Data} options={chartOptionsWithPadding} />
        </ChartCard>

        {/* ENHANCED CHART 3: Consumptions & Operating Parameters Trend Overlay */}
        <ChartCard
          title={`3. ${currentMetricObj.name} & Process Parameter Trend Overlay (${labelA} vs ${labelB})`}
          subtitle={`Compare daily operation across ${currentCategoryObj.name} (Left Axis: ${currentMetricObj.unit}) vs Recovery Efficiency % (Right Axis) — Mode: ${labelMode}`}
          icon={`fa-solid ${currentCategoryObj.icon} text-cyan-400`}
          className="glass-card p-5 border border-cyan-500/20 shadow-lg"
          headerRight={
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center bg-slate-900/80 p-1 rounded-lg border border-white/10 text-xs">
                <button
                  type="button"
                  onClick={() => setChartDisplayType('bar')}
                  className={`px-3 py-1 rounded-md font-bold transition-all ${
                    chartDisplayType === 'bar' ? 'bg-cyan-500 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <i className="fa-solid fa-chart-column mr-1"></i> Bar
                </button>
                <button
                  type="button"
                  onClick={() => setChartDisplayType('line')}
                  className={`px-3 py-1 rounded-md font-bold transition-all ${
                    chartDisplayType === 'line' ? 'bg-cyan-500 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <i className="fa-solid fa-chart-line mr-1"></i> Line
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowRecLine(!showRecLine)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 border ${
                  showRecLine 
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 shadow-sm' 
                    : 'bg-slate-900/60 text-slate-400 border-white/10 hover:text-white'
                }`}
              >
                <i className={`fa-solid ${showRecLine ? 'fa-square-check text-emerald-400' : 'fa-square text-slate-500'}`}></i>
                Recovery % Line
              </button>
            </div>
          }
          chartHeight="h-[420px]"
        >
          {/* Category Tabs */}
          <div className="flex flex-wrap items-center gap-2 mb-3 p-2 bg-slate-900/80 rounded-xl border border-white/10 flex-shrink-0">
            <span className="text-xs font-bold text-slate-400 mr-1 flex items-center gap-1.5">
              <i className="fa-solid fa-layer-group text-cyan-400"></i> Category:
            </span>
            {COMPARE_PARAM_CATEGORIES.map(cat => {
              const isActive = paramCategory === cat.id
              return (
                <button
                  key={cat.id}
                  onClick={() => {
                    setParamCategory(cat.id)
                    setSelectedMetric(cat.metrics[0].id)
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                    isActive
                      ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-slate-950 shadow-md shadow-cyan-500/20 font-extrabold'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <i className={`fa-solid ${cat.icon}`}></i>
                  <span>{cat.name}</span>
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${isActive ? 'bg-slate-950/30 text-slate-950 font-bold' : 'bg-slate-800 text-slate-400'}`}>
                    {cat.metrics.length}
                  </span>
                </button>
              )
            })}
          </div>

          {/* Metric Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5 mb-4 p-2.5 bg-slate-950/60 rounded-xl border border-white/5 max-h-[120px] overflow-y-auto flex-shrink-0">
            <span className="text-[11px] font-bold text-slate-400 mr-1 flex items-center gap-1">
              <i className="fa-solid fa-filter text-purple-400"></i> Parameter:
            </span>
            {currentCategoryObj.metrics.map(m => {
              const isSelected = selectedMetric === m.id
              return (
                <button
                  key={m.id}
                  onClick={() => setSelectedMetric(m.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 cursor-pointer ${
                    isSelected
                      ? 'bg-purple-600 text-white font-bold shadow-md shadow-purple-600/30 border border-purple-400'
                      : 'bg-slate-900/80 text-slate-300 hover:bg-slate-800 hover:text-white border border-white/5'
                  }`}
                >
                  <span>{m.name}</span>
                  <span className={`text-[10px] font-mono ${isSelected ? 'text-purple-200' : 'text-slate-500'}`}>
                    ({m.unit})
                  </span>
                </button>
              )
            })}
          </div>

          <div className="flex-1 w-full min-h-[340px]">
            <Bar data={chart4Data} options={chart4Options} />
          </div>
        </ChartCard>

        {/* CHART 4: Recovery Efficiency % Trend Overlay (Standalone) */}
        <ChartCard
          title={`4. Recovery Efficiency % Trend Overlay (${labelA} vs ${labelB})`}
          subtitle={`Daily Recovery % Overlay — Mode: ${labelMode}`}
          icon="fa-solid fa-chart-line text-cyan-400"
          badge="Standalone Line"
          badgeColor="bg-cyan-500/10 text-cyan-400 border-cyan-500/20"
          className="glass-card p-5"
          chartHeight="h-[320px]"
        >
          <Line data={chart5Data} options={chartOptionsWithPadding} />
        </ChartCard>

        {/* CHART 5: Bittern GPL Daily Trend Overlay */}
        <ChartCard
          title={`5. Bittern GPL Feed Quality — Daily Trend Overlay (${labelA} vs ${labelB})`}
          subtitle={`Daily avg feed quality (g/L) — Mode: ${labelMode}`}
          icon="fa-solid fa-vial text-amber-400"
          badge="GPL Trend"
          badgeColor="bg-amber-500/10 text-amber-400 border-amber-500/20"
          className="glass-card p-5"
          chartHeight="h-[340px]"
        >
          <Line data={chart6Data} options={chartOptionsWithPadding} />
        </ChartCard>

        {/* CHART 6: Plant-by-Plant Production Benchmark (Full Width) */}
        <ChartCard
          title={`6. Plant-by-Plant Production Benchmark (${labelA} vs ${labelB})`}
          subtitle={`Production (MT) comparison across Plants S-3 to S-10 — Mode: ${labelMode}`}
          icon="fa-solid fa-industry text-purple-400"
          badge="Plant Benchmark"
          badgeColor="bg-purple-500/10 text-purple-400 border-purple-500/20"
          className="glass-card p-5"
          chartHeight="h-[340px]"
        >
          <Bar data={chart7Data} options={chartOptionsWithPadding} />
        </ChartCard>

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

      {/* Universal 5-Min Telemetry Modal */}
      <Telemetry5MinModal
        isOpen={isTelemetryModalOpen}
        onClose={() => setIsTelemetryModalOpen(false)}
        initialDate={draftParams.period_b_to || draftParams.period_a_to || '2026-04-15'}
        initialPlant={(draftParams.plants ? draftParams.plants.split(',')[0] : 'S-3')}
      />
    </div>
  )
}
