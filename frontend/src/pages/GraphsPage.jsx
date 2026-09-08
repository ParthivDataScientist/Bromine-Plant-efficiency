import React, { useState, useEffect, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Line, Scatter } from 'react-chartjs-2'
import { createShiftBackgroundPlugin, ShiftHighlightControls } from '../utils/shiftBackgroundPlugin'
import ChartCard from '../components/ChartCard'

export const ALL_TELEMETRY_PARAMETERS = [
  { key: 'bittern_flow', name: 'Bittern Flow', unit: 'm³/hr', group: 'Flows', color: '#38bdf8', axis: 'y' },
  { key: 'chlorine_flow', name: 'Chlorine Flow', unit: 'kg/hr', group: 'Flows', color: '#34d399', axis: 'y1' },
  { key: 'water_flow', name: 'Process Water Flow', unit: 'm³/hr', group: 'Flows', color: '#818cf8', axis: 'y' },
  { key: 'acid_flow', name: 'Acid Flow', unit: 'L/hr', group: 'Flows', color: '#c084fc', axis: 'y1' },
  { key: 'so2_flow', name: 'SO₂ Flow', unit: 'kg/hr', group: 'Flows', color: '#fb923c', axis: 'y1' },
  { key: 'sulphur_flow', name: 'Sulphur Flow', unit: 'kg/hr', group: 'Flows', color: '#fbbf24', axis: 'y1' },

  { key: 'bittern_pres', name: 'Bittern Pressure', unit: 'kg/cm²', group: 'Pressures', color: '#38bdf8', axis: 'y' },
  { key: 'chlorine_pres', name: 'Chlorine Pressure', unit: 'kg/cm²', group: 'Pressures', color: '#34d399', axis: 'y' },
  { key: 'water_pres', name: 'Water Pressure', unit: 'kg/cm²', group: 'Pressures', color: '#818cf8', axis: 'y' },
  { key: 'so2_pres', name: 'SO₂ Pressure', unit: 'kg/cm²', group: 'Pressures', color: '#fb923c', axis: 'y' },
  { key: 'air_pressure', name: 'Air Pressure', unit: 'bar', group: 'Pressures', color: '#fbbf24', axis: 'y' },

  { key: 'ab1_top_pres', name: 'AB1 Top Pressure', unit: 'mmWC', group: 'Absorbers', color: '#38bdf8', axis: 'y' },
  { key: 'ab1_mid_pres', name: 'AB1 Mid Pressure', unit: 'mmWC', group: 'Absorbers', color: '#818cf8', axis: 'y' },
  { key: 'ab1_botm_pres', name: 'AB1 Botm Pressure', unit: 'mmWC', group: 'Absorbers', color: '#c084fc', axis: 'y' },
  { key: 'ab2_top_pres', name: 'AB2 Top Pressure', unit: 'mmWC', group: 'Absorbers', color: '#f472b6', axis: 'y' },
  { key: 'ab2_mid_pres', name: 'AB2 Mid Pressure', unit: 'mmWC', group: 'Absorbers', color: '#e879f9', axis: 'y' },
  { key: 'ab2_botm_pres', name: 'AB2 Botm Pressure', unit: 'mmWC', group: 'Absorbers', color: '#fb7185', axis: 'y' },
  { key: 'suction_pres', name: 'Suction Pressure', unit: 'mmWC', group: 'Absorbers', color: '#fbbf24', axis: 'y' },
  { key: 'discharge_pres', name: 'Discharge Pressure', unit: 'mmWC', group: 'Absorbers', color: '#f59e0b', axis: 'y' },
  { key: 'ducting_pres', name: 'Ducting Pressure', unit: 'mmWC', group: 'Absorbers', color: '#d97706', axis: 'y' },

  { key: 'recovery_index', name: 'Recovery Index (Shift)', unit: '%', group: 'Chemistry', color: '#10b981', axis: 'y2' },
  { key: 'stoich_ratio', name: 'Chlorine Stoichiometry Ratio', unit: 'ratio', group: 'Chemistry', color: '#a78bfa', axis: 'y1' },
  { key: 'ph_1', name: 'Reaction pH 1', unit: 'pH', group: 'Chemistry', color: '#fbbf24', axis: 'y2' },
  { key: 'ph_2', name: 'Reaction pH 2', unit: 'pH', group: 'Chemistry', color: '#f472b6', axis: 'y2' },
  { key: 'ph_3', name: 'Reaction pH 3', unit: 'pH', group: 'Chemistry', color: '#f87171', axis: 'y2' },
  { key: 'bittern_temp', name: 'Bittern Temperature', unit: '°C', group: 'Chemistry', color: '#fb923c', axis: 'y2' },

  { key: 'blower_rpm', name: 'Blower RPM', unit: 'RPM', group: 'Machinery', color: '#34d399', axis: 'y' },
  { key: 'blower_current', name: 'Blower Current', unit: 'A', group: 'Machinery', color: '#a7f3d0', axis: 'y1' },
  { key: 'pump_rpm', name: 'Bittern Pump RPM', unit: 'RPM', group: 'Machinery', color: '#38bdf8', axis: 'y' },
  { key: 'pump_current', name: 'Pump Current', unit: 'A', group: 'Machinery', color: '#93c5fd', axis: 'y1' },
  { key: 'vibration', name: 'Vibration', unit: 'mm/s', group: 'Machinery', color: '#f87171', axis: 'y2' }
]

export const PRESET_BUNDLES = [
  {
    name: 'Reaction & Recovery Index',
    icon: 'fa-flask-vial',
    keys: ['bittern_flow', 'chlorine_flow', 'ph_1', 'recovery_index', 'stoich_ratio']
  },
  {
    name: 'Reaction Stoichiometry',
    icon: 'fa-flask',
    keys: ['bittern_flow', 'chlorine_flow', 'ph_1', 'ph_2']
  },
  {
    name: 'Fluid Flows',
    icon: 'fa-water',
    keys: ['bittern_flow', 'chlorine_flow', 'water_flow', 'acid_flow', 'so2_flow']
  },
  {
    name: 'Feed Pressures',
    icon: 'fa-gauge',
    keys: ['bittern_pres', 'chlorine_pres', 'water_pres', 'air_pressure']
  },
  {
    name: 'Absorber Columns',
    icon: 'fa-layer-group',
    keys: ['ab1_top_pres', 'ab1_botm_pres', 'ab2_top_pres', 'ab2_botm_pres', 'ducting_pres']
  },
  {
    name: 'Rotating Machinery',
    icon: 'fa-fan',
    keys: ['blower_rpm', 'blower_current', 'pump_rpm', 'pump_current', 'vibration']
  }
]

export default function GraphsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [dateMode, setDateMode] = useState('single') // 'single' | 'range'
  const [selectedDate, setSelectedDate] = useState(searchParams.get('date') || '2026-04-15')
  const [dateFrom, setDateFrom] = useState(searchParams.get('date_from') || '2026-04-10')
  const [dateTo, setDateTo] = useState(searchParams.get('date_to') || '2026-04-15')
  const [selectedPlant, setSelectedPlant] = useState(searchParams.get('plant') || 'S-3')
  const [selectedShift, setSelectedShift] = useState('All')
  const [selectedKeys, setSelectedKeys] = useState(['bittern_flow', 'chlorine_flow', 'ph_1', 'recovery_index'])
  const [scatterXKey, setScatterXKey] = useState('bittern_flow')
  const [scatterYKey, setScatterYKey] = useState('chlorine_flow')
  const [showDataLabels, setShowDataLabels] = useState(false)
  const [highlightShifts, setHighlightShifts] = useState(true)
  
  const [loading, setLoading] = useState(false)
  const [data, setData] = useState(null)
  const [availableDates, setAvailableDates] = useState([])
  const [filterSearch, setFilterSearch] = useState('')
  const [viewMode, setViewMode] = useState('timeseries') // 'timeseries' | 'scatter' | 'split'

  // Load available dates
  useEffect(() => {
    fetch('/api/telemetry/dates')
      .then(res => res.json())
      .then(d => {
        if (d.dates && d.dates.length > 0) {
          setAvailableDates(d.dates)
          if (!searchParams.get('date')) {
            const latest = d.latest_date || d.dates[0]
            setSelectedDate(latest)
            setDateTo(latest)
            // default dateFrom to 5 days before
            const startIdx = Math.min(d.dates.length - 1, 5)
            setDateFrom(d.dates[startIdx] || latest)
          }
        }
      })
      .catch(err => console.error(err))
  }, [])

  // Fetch telemetry
  const fetchTelemetryData = () => {
    setLoading(true)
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
      .then(res => res.json())
      .then(d => {
        setData(d)
        setLoading(false)
      })
      .catch(err => {
        console.error(err)
        setLoading(false)
      })
  }

  useEffect(() => {
    fetchTelemetryData()
  }, [selectedDate, dateFrom, dateTo, dateMode, selectedPlant, selectedShift])

  const toggleKey = (key) => {
    if (selectedKeys.includes(key)) {
      if (selectedKeys.length > 1) {
        setSelectedKeys(selectedKeys.filter(k => k !== key))
      }
    } else {
      setSelectedKeys([...selectedKeys, key])
    }
  }

  const applyPreset = (keys) => {
    setSelectedKeys(keys)
  }

  const points = data?.points || []
  const labels = points.map(p => p.time_label)
  const shiftPlugin = useMemo(() => createShiftBackgroundPlugin(points, highlightShifts), [points, highlightShifts])

  const activeParams = ALL_TELEMETRY_PARAMETERS.filter(p => selectedKeys.includes(p.key))

  const chartDatasets = activeParams.map(param => ({
    label: `${param.name} (${param.unit})`,
    data: points.map(p => p[param.key] ?? null),
    borderColor: param.color,
    backgroundColor: 'transparent',
    borderWidth: 1.75,
    pointRadius: points.length > 150 ? 0 : 2,
    pointHoverRadius: 5,
    tension: 0.15,
    yAxisID: param.axis || 'y',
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
      color: param.color,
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

  const hasY1 = activeParams.some(p => p.axis === 'y1')
  const hasY2 = activeParams.some(p => p.axis === 'y2')

  const timeseriesOptions = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: {
        position: 'top',
        labels: { color: '#94a3b8', font: { size: 11, weight: '500' }, usePointStyle: true, boxWidth: 6 }
      },
      tooltip: {
        backgroundColor: '#0f172a',
        titleColor: '#e2e8f0',
        bodyColor: '#cbd5e1',
        borderColor: '#334155',
        borderWidth: 1,
        padding: 8,
        callbacks: {
          title: (items) => {
            if (!items.length) return ''
            const pt = points[items[0].dataIndex]
            return `Time: ${pt?.time} | Plant ${pt?.plant_id} (${pt?.shift})`
          },
          afterTitle: (items) => {
            if (!items.length) return ''
            const pt = points[items[0].dataIndex]
            return `Status: ${pt?.status === 'RUNNING' ? 'Operational' : 'Stopped / Trip'} | Shift Rec: ${pt?.shift_recovery_pct || 0}%`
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
        display: hasY1,
        position: 'right',
        grid: { drawOnChartArea: false },
        ticks: { color: '#34d399', font: { size: 10 } }
      },
      y2: {
        type: 'linear',
        display: hasY2,
        position: 'right',
        grid: { drawOnChartArea: false },
        ticks: { color: '#fbbf24', font: { size: 10 } }
      }
    }
  }

  // Scatter plot data
  const paramX = ALL_TELEMETRY_PARAMETERS.find(p => p.key === scatterXKey)
  const paramY = ALL_TELEMETRY_PARAMETERS.find(p => p.key === scatterYKey)

  const scatterDataset = {
    datasets: [
      {
        label: `${paramX?.name} vs ${paramY?.name}`,
        data: points
          .filter(p => p.is_running)
          .map(p => ({ x: p[scatterXKey] || 0, y: p[scatterYKey] || 0 })),
        backgroundColor: '#38bdf8',
        borderColor: '#0284c7',
        borderWidth: 1,
        pointRadius: 3.5,
        pointHoverRadius: 6
      }
    ]
  }

  const scatterOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { labels: { color: '#94a3b8', font: { size: 11 } } },
      tooltip: {
        backgroundColor: '#0f172a',
        borderColor: '#334155',
        borderWidth: 1,
        callbacks: {
          label: (context) => `X: ${context.parsed.x} ${paramX?.unit || ''}, Y: ${context.parsed.y} ${paramY?.unit || ''}`
        }
      }
    },
    scales: {
      x: {
        title: { display: true, text: `${paramX?.name} (${paramX?.unit})`, color: '#94a3b8', font: { size: 11 } },
        grid: { color: 'rgba(255, 255, 255, 0.04)' },
        ticks: { color: '#64748b' }
      },
      y: {
        title: { display: true, text: `${paramY?.name} (${paramY?.unit})`, color: '#94a3b8', font: { size: 11 } },
        grid: { color: 'rgba(255, 255, 255, 0.04)' },
        ticks: { color: '#64748b' }
      }
    }
  }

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

  return (
    <div className="space-y-6 pb-12">
      {/* Header Card */}
      <div className="relative z-30 bg-slate-900/90 border border-slate-800 rounded-xl p-5 shadow-md backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-lg bg-slate-800 border border-slate-700 text-cyan-400 flex items-center justify-center text-lg">
              <i className="fa-solid fa-chart-line"></i>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold text-slate-100 tracking-tight">
                  15-Minute Telemetry Studio &amp; Parameter Trends
                </h1>
                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-800 text-slate-300 border border-slate-700">
                  {dateMode === 'range' ? `${dateFrom} to ${dateTo}` : `${selectedDate}`} • Plant {selectedPlant}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Continuous 15-minute DCS time-series stream across flows, pressures, chemistry, and shift recovery index.
              </p>
            </div>
          </div>

          {/* Actions */}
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
              title="Toggle Data Labels on Graph"
            >
              <i className={`fa-solid ${showDataLabels ? 'fa-eye' : 'fa-eye-slash'} text-[11px]`}></i>
              <span>{showDataLabels ? 'Labels ON' : 'Data Labels'}</span>
            </button>

            <button
              type="button"
              onClick={handleExportCSV}
              disabled={!points.length}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-medium transition-colors disabled:opacity-50"
            >
              <i className="fa-solid fa-download text-[11px]"></i>
              <span>Export CSV</span>
            </button>

            <button
              type="button"
              onClick={fetchTelemetryData}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-semibold text-xs transition-colors"
            >
              <i className="fa-solid fa-rotate mr-0.5"></i>
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Controls Bar */}
        <div className="mt-4 pt-3.5 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Date Mode Toggle */}
            <div className="flex items-center bg-slate-950 p-1 rounded-lg border border-slate-800">
              <button
                type="button"
                onClick={() => setDateMode('single')}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                  dateMode === 'single' ? 'bg-slate-800 text-cyan-300 font-semibold' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Single Date
              </button>
              <button
                type="button"
                onClick={() => setDateMode('range')}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                  dateMode === 'range' ? 'bg-slate-800 text-cyan-300 font-semibold' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Date Range
              </button>
            </div>

            {/* Date Picker (Single or Range) */}
            {dateMode === 'single' ? (
              <div className="flex items-center gap-2 bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800">
                <span className="text-slate-400 font-medium">Target Date:</span>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="bg-transparent text-slate-200 font-medium focus:outline-none cursor-pointer text-xs"
                />
              </div>
            ) : (
              <div className="flex items-center gap-2 bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800">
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
            <div className="flex items-center gap-2 bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800">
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
            <div className="flex items-center gap-2 bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800">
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

            {/* View Mode Toggle */}
            <div className="flex items-center bg-slate-950 p-1 rounded-lg border border-slate-800">
              <button
                type="button"
                onClick={() => setViewMode('timeseries')}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                  viewMode === 'timeseries' ? 'bg-slate-800 text-cyan-300 font-semibold' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Time-Series
              </button>
              <button
                type="button"
                onClick={() => setViewMode('scatter')}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                  viewMode === 'scatter' ? 'bg-slate-800 text-cyan-300 font-semibold' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                X-Y Scatter
              </button>
              <button
                type="button"
                onClick={() => setViewMode('split')}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                  viewMode === 'split' ? 'bg-slate-800 text-cyan-300 font-semibold' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Dual View
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Ribbon */}
      <div className="relative z-10 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
        <div className="bg-slate-900/80 p-3.5 rounded-xl border border-slate-800">
          <span className="text-[10px] text-slate-400 block font-medium">Operating Time</span>
          <span className="text-base font-bold text-slate-100 mt-0.5 block">
            {data?.running_hours || 0}h <span className="text-xs text-slate-500 font-normal">/ {data?.total_hours || 24}h</span>
          </span>
        </div>

        <div className="bg-slate-900/80 p-3.5 rounded-xl border border-slate-800">
          <span className="text-[10px] text-slate-400 block font-medium">Plant Uptime</span>
          <span className="text-base font-bold text-emerald-400 mt-0.5 block">
            {data?.uptime_pct || 0}%
          </span>
        </div>

        <div className="bg-slate-900/80 p-3.5 rounded-xl border border-slate-800">
          <span className="text-[10px] text-slate-400 block font-medium">Recovery Index (Avg)</span>
          <span className="text-base font-bold text-emerald-300 mt-0.5 block">
            {data?.stats?.recovery_index?.avg || data?.summary_kpis?.avg_recovery_pct || 0} <span className="text-xs text-slate-400 font-normal">%</span>
          </span>
        </div>

        <div className="bg-slate-900/80 p-3.5 rounded-xl border border-slate-800">
          <span className="text-[10px] text-slate-400 block font-medium">Bittern Feed (Avg)</span>
          <span className="text-base font-bold text-slate-100 mt-0.5 block">
            {data?.stats?.bittern_flow?.avg || 0} <span className="text-xs text-slate-500 font-normal">m³/h</span>
          </span>
        </div>

        <div className="bg-slate-900/80 p-3.5 rounded-xl border border-slate-800">
          <span className="text-[10px] text-slate-400 block font-medium">Reaction pH 1 / pH 2</span>
          <span className="text-base font-bold text-slate-100 mt-0.5 block">
            {data?.stats?.ph_1?.avg || 0} / {data?.stats?.ph_2?.avg || 0}
          </span>
        </div>

        <div className="bg-slate-900/80 p-3.5 rounded-xl border border-slate-800">
          <span className="text-[10px] text-slate-400 block font-medium">Downtime Trips</span>
          <span className={`text-base font-bold mt-0.5 block ${(data?.trips_count || 0) > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
            {data?.trips_count || 0}
          </span>
        </div>
      </div>

      {/* Preset Packages */}
      <div className="bg-slate-900/80 p-3 rounded-xl border border-slate-800 flex flex-wrap items-center justify-between gap-2.5 text-xs">
        <div className="flex items-center gap-1.5 text-slate-300 font-semibold">
          <i className="fa-solid fa-layer-group text-slate-400 text-xs"></i>
          <span>Parameter Presets:</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {PRESET_BUNDLES.map((b) => (
            <button
              key={b.name}
              type="button"
              onClick={() => applyPreset(b.keys)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-950 hover:bg-slate-800 text-slate-300 hover:text-slate-100 border border-slate-800 text-xs font-medium transition-colors"
            >
              <i className={`fa-solid ${b.icon} text-slate-400 text-[10px]`}></i>
              <span>{b.name}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Main Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-4 gap-5">
        
        {/* Left Parameter Selector */}
        <div className="xl:col-span-1 bg-slate-900/80 p-4 rounded-xl border border-slate-800 space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
              <i className="fa-solid fa-sliders text-slate-400"></i>
              <span>Variables ({selectedKeys.length})</span>
            </h2>
            <button
              type="button"
              onClick={() => setSelectedKeys(['bittern_flow', 'chlorine_flow', 'ph_1', 'ph_2'])}
              className="text-[11px] text-cyan-400 hover:underline"
            >
              Reset
            </button>
          </div>

          {/* Search Box */}
          <div className="relative">
            <input
              type="text"
              placeholder="Search variables..."
              value={filterSearch}
              onChange={(e) => setFilterSearch(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-slate-700"
            />
          </div>

          {/* Parameter Grouped List */}
          <div className="space-y-3.5 max-h-[480px] overflow-y-auto custom-scrollbar pr-1">
            {['Flows', 'Pressures', 'Absorbers', 'Chemistry', 'Machinery'].map(grp => {
              const items = ALL_TELEMETRY_PARAMETERS.filter(
                p => p.group === grp && p.name.toLowerCase().includes(filterSearch.toLowerCase())
              )
              if (!items.length) return null

              return (
                <div key={grp} className="space-y-1">
                  <h3 className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 px-1">
                    {grp}
                  </h3>
                  <div className="space-y-0.5">
                    {items.map(param => {
                      const isSelected = selectedKeys.includes(param.key)
                      return (
                        <label
                          key={param.key}
                          onClick={() => toggleKey(param.key)}
                          className={`flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs cursor-pointer border transition-colors ${
                            isSelected
                              ? 'bg-slate-800 border-slate-700 text-slate-100 font-medium shadow-sm'
                              : 'bg-slate-950/40 border-transparent text-slate-400 hover:bg-slate-800/40 hover:text-slate-300'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: param.color }}
                            ></span>
                            <span className="text-[11px]">{param.name}</span>
                          </div>
                          <span className="text-[10px] text-slate-500 font-mono">{param.unit}</span>
                        </label>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>

          {/* Scatter Axes Selector */}
          {(viewMode === 'scatter' || viewMode === 'split') && (
            <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-2 text-xs">
              <h4 className="font-semibold text-slate-300">Scatter Axes</h4>
              <div className="space-y-1.5">
                <div>
                  <span className="text-[10px] text-slate-400 block mb-0.5">X-Axis:</span>
                  <select
                    value={scatterXKey}
                    onChange={(e) => setScatterXKey(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-md px-2 py-1 text-xs text-slate-200"
                  >
                    {ALL_TELEMETRY_PARAMETERS.map(p => (
                      <option key={p.key} value={p.key}>{p.name} ({p.unit})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block mb-0.5">Y-Axis:</span>
                  <select
                    value={scatterYKey}
                    onChange={(e) => setScatterYKey(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-md px-2 py-1 text-xs text-slate-200"
                  >
                    {ALL_TELEMETRY_PARAMETERS.map(p => (
                      <option key={p.key} value={p.key}>{p.name} ({p.unit})</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Charts Area */}
        <div className="xl:col-span-3 space-y-5">
          {loading ? (
            <div className="bg-slate-900/80 border border-slate-800 rounded-xl h-[420px] flex flex-col items-center justify-center gap-2">
              <div className="w-7 h-7 border-2 border-slate-600 border-t-cyan-400 rounded-full animate-spin"></div>
              <p className="text-xs text-slate-400 font-medium">Loading telemetry records...</p>
            </div>
          ) : points.length === 0 ? (
            <div className="bg-slate-900/80 border border-slate-800 rounded-xl h-[420px] flex flex-col items-center justify-center gap-2 text-slate-400">
              <i className="fa-solid fa-chart-line text-2xl text-slate-600"></i>
              <p className="text-xs">No telemetry logs found for {selectedDate} ({selectedPlant}).</p>
            </div>
          ) : (
            <>
              {/* Time-Series Chart */}
              {(viewMode === 'timeseries' || viewMode === 'split') && (
                <ChartCard
                  className="bg-slate-900/80 border border-slate-800 rounded-xl p-4"
                  title={`5-Minute Telemetry — ${selectedDate} (Plant ${selectedPlant})`}
                  icon="fa-chart-line"
                  iconColor="text-cyan-400"
                  chartHeight="h-96"
                  headerRight={
                    <div className="flex flex-wrap items-center gap-3">
                      {/* Shift 1, 2, 3 Background Highlight Controls & Legend */}
                      <ShiftHighlightControls
                        highlightShifts={highlightShifts}
                        onToggle={() => setHighlightShifts(!highlightShifts)}
                      />

                      <div className="flex items-center gap-3 text-[11px] text-slate-400 border-l border-slate-800 pl-3">
                        <span className="flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Operational
                        </span>
                        <span className="flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-rose-500"></span> Zero Flow / Trip
                        </span>
                      </div>
                    </div>
                  }
                >
                  <Line
                    data={{ labels, datasets: chartDatasets }}
                    options={timeseriesOptions}
                    plugins={[shiftPlugin]}
                  />
                </ChartCard>
              )}

              {/* Scatter Plot */}
              {(viewMode === 'scatter' || viewMode === 'split') && (
                <ChartCard
                  className="bg-slate-900/80 border border-slate-800 rounded-xl p-4"
                  title={`Correlation Scatter: ${paramX?.name} vs ${paramY?.name}`}
                  icon="fa-braille"
                  iconColor="text-slate-400"
                  badge={`${points.filter(p => p.is_running).length} points`}
                  badgeColor="bg-slate-800 text-slate-400 border-slate-700 font-mono"
                  chartHeight="h-80"
                >
                  <Scatter data={scatterDataset} options={scatterOptions} />
                </ChartCard>
              )}

              {/* Trip Log */}
              <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4">
                <div className="flex items-center justify-between mb-2.5">
                  <h3 className="text-xs font-semibold text-slate-200 flex items-center gap-2">
                    <i className="fa-solid fa-triangle-exclamation text-amber-400"></i>
                    <span>Downtime &amp; Trip Events ({selectedDate})</span>
                  </h3>
                  <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-medium">
                    {data?.trips?.length || 0} Total
                  </span>
                </div>

                {(!data?.trips || data.trips.length === 0) ? (
                  <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-center text-xs text-emerald-400 font-medium">
                    <i className="fa-solid fa-circle-check mr-1.5"></i>
                    Continuous 24-hour run with 0 trips.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {data.trips.map((t, idx) => (
                      <div key={idx} className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-xs flex items-center justify-between">
                        <div>
                          <span className="font-semibold text-slate-200">{t.start_time} - {t.end_time}</span>
                          <span className="text-[10px] text-slate-400 block">{t.reason}</span>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-slate-800 text-amber-300 font-medium text-[10px]">
                          {t.duration_mins} mins
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </>
          )}

        </div>

      </div>
    </div>
  )
}
