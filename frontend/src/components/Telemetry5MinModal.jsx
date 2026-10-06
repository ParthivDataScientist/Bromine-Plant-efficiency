import React, { useState, useEffect, useMemo } from 'react'
import { Line } from 'react-chartjs-2'
import { useNavigate } from 'react-router-dom'
import { createShiftBackgroundPlugin, ShiftHighlightControls } from '../utils/shiftBackgroundPlugin'
import ChartCard from './ChartCard'

export const PARAM_GROUPS = {
  RECOVERY: {
    label: 'Recovery & Oxidation Stoichiometry',
    icon: 'fa-solid fa-vial-circle-check',
    color: '#10b981',
    series: [
      { key: 'recovery_index', label: 'Recovery Index (%)', color: '#10b981', yAxisID: 'y' },
      { key: 'stoich_ratio', label: 'Chlorine Stoich Ratio', color: '#a78bfa', yAxisID: 'y1' },
      { key: 'bittern_flow', label: 'Bittern Flow (m³/hr)', color: '#38bdf8', yAxisID: 'y' },
      { key: 'chlorine_flow', label: 'Chlorine Flow (kg/hr)', color: '#34d399', yAxisID: 'y1' },
      { key: 'ph_1', label: 'Reaction pH 1', color: '#fbbf24', yAxisID: 'y2' },
      { key: 'ph_3', label: 'Process pH 3', color: '#f87171', yAxisID: 'y2' }
    ]
  },
  REACTION: {
    label: 'Key Reaction Chemistry',
    icon: 'fa-solid fa-flask',
    color: '#06b6d4',
    series: [
      { key: 'bittern_flow', label: 'Bittern Flow (m³/hr)', color: '#38bdf8', yAxisID: 'y' },
      { key: 'chlorine_flow', label: 'Chlorine Flow (kg/hr)', color: '#34d399', yAxisID: 'y1' },
      { key: 'ph_1', label: 'Reaction pH 1', color: '#fbbf24', yAxisID: 'y2' },
      { key: 'ph_2', label: 'Reaction pH 2', color: '#f472b6', yAxisID: 'y2' },
      { key: 'ph_3', label: 'Process pH 3', color: '#f87171', yAxisID: 'y2' }
    ]
  },
  FLOWS: {
    label: 'All Fluid Flows',
    icon: 'fa-solid fa-water',
    color: '#38bdf8',
    series: [
      { key: 'bittern_flow', label: 'Bittern Flow (m³/hr)', color: '#38bdf8', yAxisID: 'y' },
      { key: 'chlorine_flow', label: 'Chlorine Flow (kg/hr)', color: '#34d399', yAxisID: 'y1' },
      { key: 'water_flow', label: 'Process Water (m³/hr)', color: '#818cf8', yAxisID: 'y' },
      { key: 'acid_flow', label: 'Acid Flow (L/hr)', color: '#c084fc', yAxisID: 'y1' },
      { key: 'so2_flow', label: 'SO₂ Flow (kg/hr)', color: '#fb923c', yAxisID: 'y1' }
    ]
  },
  PRESSURES: {
    label: 'Feed & Air Pressures',
    icon: 'fa-solid fa-gauge',
    color: '#818cf8',
    series: [
      { key: 'bittern_pres', label: 'Bittern Pres (kg/cm²)', color: '#38bdf8', yAxisID: 'y' },
      { key: 'chlorine_pres', label: 'Chlorine Pres (kg/cm²)', color: '#34d399', yAxisID: 'y' },
      { key: 'water_pres', label: 'Water Pres (kg/cm²)', color: '#818cf8', yAxisID: 'y' },
      { key: 'air_pressure', label: 'Air Pressure (bar)', color: '#fbbf24', yAxisID: 'y' },
      { key: 'so2_pres', label: 'SO₂ Pres (kg/cm²)', color: '#f472b6', yAxisID: 'y' }
    ]
  },
  ABSORBERS: {
    label: 'Absorber Columns & Duct',
    icon: 'fa-solid fa-layer-group',
    color: '#f472b6',
    series: [
      { key: 'ab1_top_pres', label: 'AB1 Top (mmWC)', color: '#38bdf8', yAxisID: 'y' },
      { key: 'ab1_mid_pres', label: 'AB1 Mid (mmWC)', color: '#818cf8', yAxisID: 'y' },
      { key: 'ab1_botm_pres', label: 'AB1 Botm (mmWC)', color: '#c084fc', yAxisID: 'y' },
      { key: 'ab2_top_pres', label: 'AB2 Top (mmWC)', color: '#f472b6', yAxisID: 'y' },
      { key: 'ab2_botm_pres', label: 'AB2 Botm (mmWC)', color: '#fb7185', yAxisID: 'y' },
      { key: 'ducting_pres', label: 'Ducting Pres (mmWC)', color: '#fbbf24', yAxisID: 'y' }
    ]
  },
  MACHINERY: {
    label: 'Rotating Equipment & Temp',
    icon: 'fa-solid fa-fan',
    color: '#34d399',
    series: [
      { key: 'blower_rpm', label: 'Blower RPM', color: '#34d399', yAxisID: 'y' },
      { key: 'blower_current', label: 'Blower Current (A)', color: '#a7f3d0', yAxisID: 'y1' },
      { key: 'pump_rpm', label: 'Pump RPM', color: '#38bdf8', yAxisID: 'y' },
      { key: 'pump_current', label: 'Pump Current (A)', color: '#93c5fd', yAxisID: 'y1' },
      { key: 'bittern_temp', label: 'Bittern Temp (°C)', color: '#fb923c', yAxisID: 'y2' },
      { key: 'vibration', label: 'Vibration (mm/s)', color: '#f87171', yAxisID: 'y2' }
    ]
  }
}

export default function Telemetry5MinModal({ isOpen, onClose, initialDate, initialPlant }) {
  const navigate = useNavigate()
  const [dateMode, setDateMode] = useState('single') // 'single' | 'range'
  const [selectedDate, setSelectedDate] = useState(initialDate || '2026-04-15')
  const [dateFrom, setDateFrom] = useState('2026-04-10')
  const [dateTo, setDateTo] = useState(initialDate || '2026-04-15')
  const [selectedPlant, setSelectedPlant] = useState(initialPlant || 'S-3')
  const [selectedShift, setSelectedShift] = useState('All')
  const [activeTab, setActiveTab] = useState('RECOVERY')
  const [showDataLabels, setShowDataLabels] = useState(false)
  const [highlightShifts, setHighlightShifts] = useState(true)
  const [loading, setLoading] = useState(false)
  const [telemetryData, setTelemetryData] = useState(null)
  const [availableDates, setAvailableDates] = useState([])
  const [error, setError] = useState(null)

  // Fetch available dates on mount
  useEffect(() => {
    fetch('/api/telemetry/dates')
      .then(res => res.json())
      .then(d => {
        if (d.dates && d.dates.length > 0) {
          setAvailableDates(d.dates)
          if (!initialDate) {
            const latest = d.latest_date || d.dates[0]
            setSelectedDate(latest)
            setDateTo(latest)
            const startIdx = Math.min(d.dates.length - 1, 4)
            setDateFrom(d.dates[startIdx] || latest)
          }
        }
      })
      .catch(err => console.error('Failed to fetch telemetry dates', err))
  }, [])

  // Update date/plant if passed from parent
  useEffect(() => {
    if (initialDate) {
      setSelectedDate(initialDate)
      setDateTo(initialDate)
    }
    if (initialPlant) setSelectedPlant(initialPlant)
  }, [initialDate, initialPlant])

  // Fetch telemetry data
  const fetchTelemetry = () => {
    if (!isOpen) return
    setLoading(true)
    setError(null)
    const params = new URLSearchParams({
      plant_id: selectedPlant,
      shift: selectedShift
    })

    if (dateMode === 'range') {
      params.append('date_from', dateFrom)
      params.append('date_to', dateTo)
    } else {
      params.append('date', selectedDate)
    }

    fetch(`/api/telemetry/day?${params.toString()}`)
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`)
        return res.json()
      })
      .then(data => {
        setTelemetryData(data)
        setLoading(false)
      })
      .catch(err => {
        console.error('Telemetry fetch error:', err)
        setError(err.message || 'Failed to load telemetry')
        setLoading(false)
      })
  }

  useEffect(() => {
    if (isOpen) {
      fetchTelemetry()
    }
  }, [isOpen, selectedDate, dateFrom, dateTo, dateMode, selectedPlant, selectedShift])

  if (!isOpen) return null

  const points = telemetryData?.points || []
  const labels = points.map(p => p.time_label)
  const shiftPlugin = useMemo(() => createShiftBackgroundPlugin(points, highlightShifts), [points, highlightShifts])

  const group = PARAM_GROUPS[activeTab] || PARAM_GROUPS.RECOVERY

  const chartDatasets = group.series.map(s => ({
    label: s.label,
    data: points.map(p => p[s.key] ?? null),
    borderColor: s.color,
    backgroundColor: 'transparent',
    borderWidth: 1.75,
    pointRadius: points.length > 150 ? 0 : 2,
    pointHoverRadius: 4,
    tension: 0.15,
    yAxisID: s.yAxisID || 'y',
    fill: false,
    datalabels: {
      display: (ctx) => {
        if (!showDataLabels) return false
        const val = ctx.dataset.data[ctx.dataIndex]
        if (val == null || val === 0) return false
        const count = ctx.dataset.data.length
        const step = count > 300 ? 20 : count > 150 ? 10 : count > 80 ? 5 : count > 30 ? 3 : 1
        return ctx.dataIndex % step === 0
      },
      color: s.color,
      backgroundColor: 'rgba(15, 23, 42, 0.90)',
      borderRadius: 3,
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.12)',
      font: { size: 9, weight: 'bold' },
      padding: 2.5,
      align: 'top',
      offset: 4,
      formatter: (value) => typeof value === 'number' ? value.toFixed(1) : value
    }
  }))

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: {
      mode: 'index',
      intersect: false
    },
    plugins: {
      legend: {
        position: 'top',
        labels: {
          color: '#94a3b8',
          font: { size: 11, weight: '500' },
          usePointStyle: true,
          boxWidth: 6
        }
      },
      tooltip: {
        backgroundColor: '#0f172a',
        titleColor: '#e2e8f0',
        bodyColor: '#cbd5e1',
        borderColor: '#334155',
        borderWidth: 1,
        padding: 8,
        usePointStyle: true,
        callbacks: {
          title: (items) => {
            if (!items.length) return ''
            const idx = items[0].dataIndex
            const pt = points[idx]
            return `Time: ${pt?.time} | Plant ${pt?.plant_id} (${pt?.shift})`
          },
          afterTitle: (items) => {
            if (!items.length) return ''
            const idx = items[0].dataIndex
            const pt = points[idx]
            return `Status: ${pt?.status === 'RUNNING' ? 'Operational' : 'Stopped / Trip'}`
          }
        }
      }
    },
    scales: {
      x: {
        grid: { color: 'rgba(255, 255, 255, 0.04)' },
        ticks: { color: '#64748b', maxTicksLimit: 24, font: { size: 10 } }
      },
      y: {
        type: 'linear',
        display: true,
        position: 'left',
        grid: { color: 'rgba(255, 255, 255, 0.05)' },
        ticks: { color: '#94a3b8', font: { size: 10 } }
      },
      y1: {
        type: 'linear',
        display: group.series.some(s => s.yAxisID === 'y1'),
        position: 'right',
        grid: { drawOnChartArea: false },
        ticks: { color: '#34d399', font: { size: 10 } }
      },
      y2: {
        type: 'linear',
        display: group.series.some(s => s.yAxisID === 'y2'),
        position: 'right',
        grid: { drawOnChartArea: false },
        ticks: { color: '#fbbf24', font: { size: 10 } }
      }
    }
  }

  // Export to CSV
  const handleExportCSV = () => {
    if (!points.length) return
    const headers = Object.keys(points[0]).join(',')
    const rows = points.map(p => Object.values(p).join(',')).join('\n')
    const blob = new Blob([`${headers}\n${rows}`], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `bromine_15min_telemetry_${selectedPlant}_${selectedDate}.csv`
    a.click()
  }

  const navigateToStudio = () => {
    onClose()
    navigate(`/graphs?date=${selectedDate}&plant=${selectedPlant}`)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fadeIn">
      <div className="bg-slate-900 border border-slate-800 rounded-xl w-full max-w-7xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-slate-900">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 flex items-center justify-center text-sm">
              <i className="fa-solid fa-chart-line text-cyan-400"></i>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-slate-100">15-Minute Telemetry Stream</h2>
                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-800 text-slate-300 border border-slate-700">
                  {dateMode === 'range' ? `${dateFrom} to ${dateTo}` : `${selectedDate}`} • Plant {selectedPlant}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">Continuous 15-minute resolution sensor telemetry and shift recovery index</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Data Labels Toggle */}
            <button
              type="button"
              onClick={() => setShowDataLabels(!showDataLabels)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                showDataLabels
                  ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40 font-semibold'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
              }`}
              title="Toggle Data Labels on 15-min Graph"
            >
              <i className={`fa-solid ${showDataLabels ? 'fa-eye' : 'fa-eye-slash'} text-[11px]`}></i>
              <span>{showDataLabels ? 'Labels ON' : 'Data Labels'}</span>
            </button>

            <button
              type="button"
              onClick={navigateToStudio}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium transition-colors"
              title="Open full Parameter Studio"
            >
              <i className="fa-solid fa-arrow-up-right-from-square text-[11px]"></i>
              <span>Full Studio</span>
            </button>
            <button
              type="button"
              onClick={handleExportCSV}
              disabled={!points.length}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-medium transition-colors disabled:opacity-50"
              title="Export 15-minute records to CSV"
            >
              <i className="fa-solid fa-download text-[11px]"></i>
              <span>CSV</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-200 border border-slate-700 flex items-center justify-center text-xs transition-colors"
            >
              <i className="fa-solid fa-xmark"></i>
            </button>
          </div>
        </div>

        {/* Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-2.5 bg-slate-950/80 border-b border-slate-800 text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Date Mode Toggle */}
            <div className="flex items-center bg-slate-900 p-1 rounded-lg border border-slate-800">
              <button
                type="button"
                onClick={() => setDateMode('single')}
                className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
                  dateMode === 'single' ? 'bg-slate-800 text-cyan-300 font-semibold' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Single Date
              </button>
              <button
                type="button"
                onClick={() => setDateMode('range')}
                className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
                  dateMode === 'range' ? 'bg-slate-800 text-cyan-300 font-semibold' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Date Range
              </button>
            </div>

            {/* Date Inputs */}
            {dateMode === 'single' ? (
              <div className="flex items-center gap-2 bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-800">
                <span className="text-slate-400 font-medium">Date:</span>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="bg-transparent text-slate-200 font-medium focus:outline-none cursor-pointer text-xs"
                />
              </div>
            ) : (
              <div className="flex items-center gap-2 bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-800">
                <span className="text-slate-400 font-medium">From:</span>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="bg-transparent text-slate-200 font-medium focus:outline-none cursor-pointer text-xs"
                />
                <span className="text-slate-500 font-medium">To:</span>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="bg-transparent text-slate-200 font-medium focus:outline-none cursor-pointer text-xs"
                />
              </div>
            )}

            {/* Plant Selector */}
            <div className="flex items-center gap-2 bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-800">
              <span className="text-slate-400 font-medium">Plant:</span>
              <select
                value={selectedPlant}
                onChange={(e) => setSelectedPlant(e.target.value)}
                className="bg-transparent text-slate-200 font-medium focus:outline-none cursor-pointer text-xs"
              >
                {['S-3', 'S-4', 'S-5', 'S-6', 'S-7', 'S-8', 'S-9', 'S-10'].map(p => (
                  <option key={p} value={p} className="bg-slate-900 text-slate-200">Plant {p}</option>
                ))}
              </select>
            </div>

            {/* Shift Selector */}
            <div className="flex items-center gap-2 bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-800">
              <span className="text-slate-400 font-medium">Shift:</span>
              <select
                value={selectedShift}
                onChange={(e) => setSelectedShift(e.target.value)}
                className="bg-transparent text-slate-200 font-medium focus:outline-none cursor-pointer text-xs"
              >
                <option value="All" className="bg-slate-900 text-slate-200">All Shifts</option>
                <option value="Shift 1" className="bg-slate-900 text-slate-200">Shift 1</option>
                <option value="Shift 2" className="bg-slate-900 text-slate-200">Shift 2</option>
                <option value="Shift 3" className="bg-slate-900 text-slate-200">Shift 3</option>
              </select>
            </div>
          </div>
        </div>

        {/* Real-time KPI Ribbon */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 px-5 py-2.5 bg-slate-950/40 border-b border-slate-800/60 text-xs">
          <div className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-800">
            <span className="text-[10px] text-slate-400 block font-medium">Operating Hours</span>
            <span className="text-sm font-bold text-slate-100">
              {telemetryData?.running_hours || 0}h <span className="text-[10px] text-slate-500 font-normal">/ {telemetryData?.total_hours || 24}h</span>
            </span>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-800">
            <span className="text-[10px] text-slate-400 block font-medium">Plant Uptime</span>
            <span className="text-sm font-bold text-emerald-400">
              {telemetryData?.uptime_pct || 0}%
            </span>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-800">
            <span className="text-[10px] text-slate-400 block font-medium">Recovery Index (Avg)</span>
            <span className="text-sm font-bold text-emerald-300">
              {telemetryData?.stats?.recovery_index?.avg || telemetryData?.summary_kpis?.avg_recovery_pct || 0}%
            </span>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-800">
            <span className="text-[10px] text-slate-400 block font-medium">Avg Bittern Feed</span>
            <span className="text-sm font-bold text-slate-100">
              {telemetryData?.stats?.bittern_flow?.avg || 0} <span className="text-[10px] text-slate-400">m³/h</span>
            </span>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-800">
            <span className="text-[10px] text-slate-400 block font-medium">Avg Chlorine Feed</span>
            <span className="text-sm font-bold text-slate-100">
              {telemetryData?.stats?.chlorine_flow?.avg || 0} <span className="text-[10px] text-slate-400">kg/h</span>
            </span>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-800">
            <span className="text-[10px] text-slate-400 block font-medium">Trip Events</span>
            <span className={`text-sm font-bold ${(telemetryData?.trips_count || 0) > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
              {telemetryData?.trips_count || 0}
            </span>
          </div>
        </div>

        {/* Parameter Group Tabs */}
        <div className="flex items-center gap-1.5 px-5 py-2 border-b border-slate-800 bg-slate-900/60 overflow-x-auto custom-scrollbar">
          {Object.entries(PARAM_GROUPS).map(([key, item]) => {
            const isActive = activeTab === key
            return (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-slate-800 text-cyan-300 border border-slate-700 font-semibold shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                }`}
              >
                <i className={`${item.icon} text-[11px]`}></i>
                <span>{item.label}</span>
              </button>
            )
          })}
        </div>

        {/* Main Content Area */}
        <div className="flex-1 p-5 overflow-y-auto custom-scrollbar space-y-4">
          {loading ? (
            <div className="h-72 flex flex-col items-center justify-center gap-2">
              <div className="w-7 h-7 border-2 border-slate-600 border-t-cyan-400 rounded-full animate-spin"></div>
              <p className="text-xs text-slate-400">Loading telemetry records...</p>
            </div>
          ) : error ? (
            <div className="h-72 flex flex-col items-center justify-center gap-2 text-rose-400 text-xs">
              <i className="fa-solid fa-triangle-exclamation text-xl"></i>
              <p>{error}</p>
            </div>
          ) : points.length === 0 ? (
            <div className="h-72 flex flex-col items-center justify-center gap-2 text-slate-400 text-xs">
              <i className="fa-solid fa-chart-line text-2xl text-slate-600"></i>
              <p>No 15-minute records found for {selectedDate} ({selectedPlant}).</p>
            </div>
          ) : (
            <>
              {/* Line Chart */}
              <ChartCard
                title={`5-Minute Telemetry — ${selectedDate} (Plant ${selectedPlant})`}
                icon="fa-solid fa-chart-line text-cyan-400"
                className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3"
                headerRight={
                  <ShiftHighlightControls
                    highlightShifts={highlightShifts}
                    onToggle={() => setHighlightShifts(!highlightShifts)}
                  />
                }
                chartHeight="h-80"
              >
                <div className="flex-1 w-full min-h-[290px]">
                  <Line
                    data={{ labels, datasets: chartDatasets }}
                    options={chartOptions}
                    plugins={[shiftPlugin]}
                  />
                </div>
              </ChartCard>

              {/* Statistical Summary & Trips Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* Stats Table */}
                <div className="lg:col-span-2 p-4 rounded-xl bg-slate-950 border border-slate-800">
                  <h3 className="text-xs font-semibold text-slate-300 mb-2.5 flex items-center gap-2">
                    <i className="fa-solid fa-calculator text-slate-400"></i>
                    <span>Statistical Envelope ({selectedDate})</span>
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-800 text-slate-400 text-[11px]">
                          <th className="pb-2 font-medium">Metric</th>
                          <th className="pb-2 font-medium">Min</th>
                          <th className="pb-2 font-medium">Avg (Running)</th>
                          <th className="pb-2 font-medium">Max</th>
                          <th className="pb-2 font-medium">Std Dev (σ)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60 text-slate-300 text-[11px]">
                        <tr>
                          <td className="py-1.5 font-medium text-slate-200">Bittern Flow (m³/hr)</td>
                          <td className="py-1.5">{telemetryData?.stats?.bittern_flow?.min}</td>
                          <td className="py-1.5 font-semibold text-slate-100">{telemetryData?.stats?.bittern_flow?.avg}</td>
                          <td className="py-1.5">{telemetryData?.stats?.bittern_flow?.max}</td>
                          <td className="py-1.5 text-slate-400">±{telemetryData?.stats?.bittern_flow?.std}</td>
                        </tr>
                        <tr>
                          <td className="py-1.5 font-medium text-slate-200">Chlorine Flow (kg/hr)</td>
                          <td className="py-1.5">{telemetryData?.stats?.chlorine_flow?.min}</td>
                          <td className="py-1.5 font-semibold text-slate-100">{telemetryData?.stats?.chlorine_flow?.avg}</td>
                          <td className="py-1.5">{telemetryData?.stats?.chlorine_flow?.max}</td>
                          <td className="py-1.5 text-slate-400">±{telemetryData?.stats?.chlorine_flow?.std}</td>
                        </tr>
                        <tr>
                          <td className="py-1.5 font-medium text-slate-200">Reaction pH 1</td>
                          <td className="py-1.5">{telemetryData?.stats?.ph_1?.min}</td>
                          <td className="py-1.5 font-semibold text-slate-100">{telemetryData?.stats?.ph_1?.avg}</td>
                          <td className="py-1.5">{telemetryData?.stats?.ph_1?.max}</td>
                          <td className="py-1.5 text-slate-400">±{telemetryData?.stats?.ph_1?.std}</td>
                        </tr>
                        <tr>
                          <td className="py-1.5 font-medium text-slate-200">Reaction pH 2</td>
                          <td className="py-1.5">{telemetryData?.stats?.ph_2?.min}</td>
                          <td className="py-1.5 font-semibold text-slate-100">{telemetryData?.stats?.ph_2?.avg}</td>
                          <td className="py-1.5">{telemetryData?.stats?.ph_2?.max}</td>
                          <td className="py-1.5 text-slate-400">±{telemetryData?.stats?.ph_2?.std}</td>
                        </tr>
                        <tr>
                          <td className="py-1.5 font-medium text-slate-200">Blower RPM</td>
                          <td className="py-1.5">{telemetryData?.stats?.blower_rpm?.min}</td>
                          <td className="py-1.5 font-semibold text-slate-100">{telemetryData?.stats?.blower_rpm?.avg}</td>
                          <td className="py-1.5">{telemetryData?.stats?.blower_rpm?.max}</td>
                          <td className="py-1.5 text-slate-400">±{telemetryData?.stats?.blower_rpm?.std}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Trip Timeline */}
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                  <h3 className="text-xs font-semibold text-slate-300 mb-2.5 flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <i className="fa-solid fa-triangle-exclamation text-amber-400"></i>
                      <span>Trip &amp; Downtime Intervals</span>
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-400 font-medium">
                      {telemetryData?.trips?.length || 0}
                    </span>
                  </h3>
                  
                  <div className="space-y-1.5 max-h-36 overflow-y-auto custom-scrollbar">
                    {(!telemetryData?.trips || telemetryData.trips.length === 0) ? (
                      <div className="p-3 text-center text-xs text-emerald-400 bg-emerald-500/10 rounded-lg border border-emerald-500/20">
                        <i className="fa-solid fa-circle-check mr-1.5"></i>
                        Continuous operation with 0 trips.
                      </div>
                    ) : (
                      telemetryData.trips.map((t, idx) => (
                        <div key={idx} className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-xs flex items-center justify-between">
                          <div>
                            <span className="font-semibold text-slate-200">{t.start_time} - {t.end_time}</span>
                            <span className="text-[10px] text-slate-400 block">{t.reason}</span>
                          </div>
                          <span className="px-2 py-0.5 rounded bg-slate-800 text-amber-300 font-medium text-[10px]">
                            {t.duration_mins} mins
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-5 py-3 border-t border-slate-800 bg-slate-900 text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
            <span>Table: <code className="text-slate-300">plant (5-minute resolution)</code></span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium transition-colors"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  )
}
