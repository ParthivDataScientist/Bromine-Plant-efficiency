import React, { useState, useEffect } from 'react'
import { Line, Bar } from 'react-chartjs-2'
import Telemetry5MinModal from '../components/Telemetry5MinModal'
import ChartCard from '../components/ChartCard'

const ALL_PLANTS = ['S-3', 'S-4', 'S-5', 'S-6', 'S-7', 'S-8', 'S-9', 'S-10']

const DOMAINS = [
  { id: 'ALL', label: 'All Domains', icon: 'fa-solid fa-layer-group' },
  { id: 'Plant Recovery & Efficiency Deficit', label: 'RCA Low Recovery', icon: 'fa-solid fa-chart-line-down', color: 'text-purple-400' },
  { id: 'Reaction Stoichiometry & Oxidation', label: 'Stoichiometry & pH', icon: 'fa-solid fa-flask-vial', color: 'text-rose-400' },
  { id: 'Stripping Tower Hydraulics', label: 'Tower Hydraulics (ΔP)', icon: 'fa-solid fa-wind', color: 'text-amber-400' },
  { id: 'Absorber Reduction Chemistry', label: 'Absorber SO₂ Chemistry', icon: 'fa-solid fa-atom', color: 'text-indigo-400' },
  { id: 'Rotating Machinery Health', label: 'Machinery & Vibration', icon: 'fa-solid fa-gears', color: 'text-sky-400' },
]

export default function DiagnosticsPage() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Filter states
  const [dateFrom, setDateFrom] = useState('2026-06-01')
  const [dateTo, setDateTo] = useState('2026-07-31')
  const [selectedPlant, setSelectedPlant] = useState('All')
  const [selectedRegime, setSelectedRegime] = useState('STEADY_STATE')
  const [selectedDomain, setSelectedDomain] = useState('ALL')
  const [cohortView, setCohortView] = useState('WORST') // 'WORST' (Bottom P10) or 'BEST' (Top P90)
  const [benchmarkViewMode, setBenchmarkViewMode] = useState('BOTH') // 'GRAPH', 'TABLE', or 'BOTH'

  // Workbench selection
  const [activeIncident, setActiveIncident] = useState(null)
  const [telemetryData, setTelemetryData] = useState(null)
  const [telemetryLoading, setTelemetryLoading] = useState(false)
  const [acknowledgedIncidents, setAcknowledgedIncidents] = useState({})

  // Universal Telemetry Modal
  const [showTelemetryModal, setShowTelemetryModal] = useState(false)

  // Fetch Fleet Diagnostics
  const fetchDiagnostics = () => {
    setLoading(true)
    setError(null)
    const plantParam = selectedPlant === 'All' ? 'All' : selectedPlant
    const url = `/api/diagnostics?plant=${encodeURIComponent(plantParam)}&date_from=${dateFrom}&date_to=${dateTo}&regime=${encodeURIComponent(selectedRegime)}`
    
    fetch(url)
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}: Failed to fetch diagnostics`)
        return res.json()
      })
      .then(d => {
        setData(d)
        setLoading(false)
        const currentList = cohortView === 'BEST' ? (d.best_batches || []) : (d.worst_batches || d.incidents || [])
        if (currentList.length > 0) {
          setActiveIncident(prev => {
            if (prev) {
              const match = currentList.find(i => i.id === prev.id)
              if (match) return match
            }
            return currentList[0]
          })
        } else {
          setActiveIncident(null)
        }
      })
      .catch(err => {
        console.error('Diagnostics API Error:', err)
        setError(err.message)
        setLoading(false)
      })
  }

  useEffect(() => {
    fetchDiagnostics()
  }, [dateFrom, dateTo, selectedPlant, selectedRegime])

  // Fetch Incident Telemetry for active incident micro-chart
  useEffect(() => {
    if (!activeIncident) {
      setTelemetryData(null)
      return
    }

    setTelemetryLoading(true)
    const url = `/api/diagnostics/incident-telemetry?plant_id=${activeIncident.plant_id}&date=${activeIncident.date}&shift=${encodeURIComponent(activeIncident.shift)}`
    
    fetch(url)
      .then(res => res.json())
      .then(d => {
        setTelemetryData(d)
        setTelemetryLoading(false)
      })
      .catch(err => {
        console.error('Telemetry fetch error:', err)
        setTelemetryLoading(false)
      })
  }, [activeIncident?.id])

  // Source batches based on active cohort toggle (Worst P10 vs Best P90)
  const sourceBatches = cohortView === 'BEST'
    ? (data?.best_batches || [])
    : (data?.worst_batches || data?.incidents || [])

  // Filtered batch list by domain, plant, and date range
  const filteredBatches = sourceBatches.filter(b => {
    const matchesDomain = selectedDomain === 'ALL' || b.domain === selectedDomain || (b.co_occurring_anomalies && b.co_occurring_anomalies.includes(selectedDomain))
    const matchesPlant = selectedPlant === 'All' || b.plant_id === selectedPlant
    const bDate = String(b.date || '').slice(0, 10)
    const matchesFrom = !dateFrom || bDate >= dateFrom
    const matchesTo = !dateTo || bDate <= dateTo
    return matchesDomain && matchesPlant && matchesFrom && matchesTo
  })

  // Synchronize active incident whenever filtered list or cohort view changes
  useEffect(() => {
    if (filteredBatches.length > 0) {
      if (!activeIncident || !filteredBatches.some(i => i.id === activeIncident.id)) {
        setActiveIncident(filteredBatches[0])
      }
    } else {
      setActiveIncident(null)
    }
  }, [filteredBatches, cohortView, activeIncident?.id])

  // Quick preset date helpers
  const applyDatePreset = (preset) => {
    if (preset === 'LATEST_DAY') {
      setDateFrom('2026-07-31')
      setDateTo('2026-07-31')
    } else if (preset === 'LAST_7_DAYS') {
      setDateFrom('2026-07-25')
      setDateTo('2026-07-31')
    } else if (preset === 'JULY_2026') {
      setDateFrom('2026-07-01')
      setDateTo('2026-07-31')
    } else if (preset === 'Q2_2026') {
      setDateFrom('2026-04-01')
      setDateTo('2026-07-31')
    } else if (preset === 'ALL_2026') {
      setDateFrom('2026-01-01')
      setDateTo('2026-07-31')
    }
  }

  // Toggle incident acknowledgment
  const handleToggleAcknowledge = (id) => {
    setAcknowledgedIncidents(prev => ({
      ...prev,
      [id]: !prev[id]
    }))
  }

  // Micro-Chart Dataset Assembly
  const buildChartData = () => {
    if (!telemetryData || !telemetryData.points || telemetryData.points.length === 0) {
      return { labels: [], datasets: [] }
    }

    const pts = telemetryData.points
    const labels = pts.map(p => p.time)

    // Adapt chart parameters based on incident domain
    if (activeIncident?.domain === 'Stripping Tower Hydraulics') {
      return {
        labels,
        datasets: [
          {
            label: 'Manometer ΔP (mmWC)',
            data: pts.map(p => p.delta_p),
            borderColor: '#f59e0b',
            backgroundColor: 'rgba(245, 158, 11, 0.1)',
            borderWidth: 2,
            pointRadius: 2,
            tension: 0.2,
            yAxisID: 'y'
          },
          {
            label: 'Blower Current (A)',
            data: pts.map(p => p.blower_current),
            borderColor: '#38bdf8',
            backgroundColor: 'rgba(56, 189, 248, 0.1)',
            borderWidth: 2,
            pointRadius: 2,
            tension: 0.2,
            yAxisID: 'y1'
          }
        ]
      }
    } else if (activeIncident?.domain === 'Rotating Machinery Health') {
      return {
        labels,
        datasets: [
          {
            label: 'Vibration (mm/s)',
            data: pts.map(p => p.vibration),
            borderColor: '#f43f5e',
            backgroundColor: 'rgba(244, 63, 94, 0.15)',
            borderWidth: 2,
            pointRadius: 2,
            tension: 0.2,
            yAxisID: 'y'
          },
          {
            label: 'Blower Current (A)',
            data: pts.map(p => p.blower_current),
            borderColor: '#38bdf8',
            backgroundColor: 'rgba(56, 189, 248, 0.1)',
            borderWidth: 2,
            pointRadius: 2,
            tension: 0.2,
            yAxisID: 'y1'
          }
        ]
      }
    } else {
      // Default: Reaction Stoichiometry & Absorber Chemistry
      return {
        labels,
        datasets: [
          {
            label: 'Chlorine Feed (kg/h)',
            data: pts.map(p => p.chlorine_flow),
            borderColor: '#10b981',
            backgroundColor: 'rgba(16, 185, 129, 0.1)',
            borderWidth: 2,
            pointRadius: 2,
            tension: 0.2,
            yAxisID: 'y'
          },
          {
            label: 'Bittern Flow (m³/h)',
            data: pts.map(p => p.bittern_flow),
            borderColor: '#06b6d4',
            backgroundColor: 'rgba(6, 182, 212, 0.1)',
            borderWidth: 1.5,
            pointRadius: 1,
            borderDash: [4, 4],
            tension: 0.2,
            yAxisID: 'y'
          },
          {
            label: 'Reaction pH-1',
            data: pts.map(p => p.ph_1),
            borderColor: '#f43f5e',
            backgroundColor: 'rgba(244, 63, 94, 0.1)',
            borderWidth: 2,
            pointRadius: 2,
            tension: 0.2,
            yAxisID: 'y1'
          }
        ]
      }
    }
  }

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: {
        display: true,
        position: 'top',
        labels: { color: '#94a3b8', font: { size: 10 }, boxWidth: 10 }
      },
      tooltip: {
        backgroundColor: '#0f172a',
        borderColor: '#334155',
        borderWidth: 1,
        titleColor: '#e2e8f0',
        bodyColor: '#cbd5e1',
        titleFont: { size: 11 },
        bodyFont: { size: 10 }
      }
    },
    scales: {
      x: {
        grid: { color: 'rgba(255, 255, 255, 0.04)' },
        ticks: { color: '#64748b', font: { size: 9 }, maxTicksLimit: 12 }
      },
      y: {
        type: 'linear',
        display: true,
        position: 'left',
        grid: { color: 'rgba(255, 255, 255, 0.05)' },
        ticks: { color: '#94a3b8', font: { size: 9 } }
      },
      y1: {
        type: 'linear',
        display: true,
        position: 'right',
        grid: { drawOnChartArea: false },
        ticks: { color: '#f43f5e', font: { size: 9 } }
      }
    }
  }

  // 3-Way Benchmark Comparison Grouped Bar Chart Dataset
  const buildBenchmarkBarChartData = () => {
    const table = activeIncident?.comparison_table || []
    if (table.length === 0) return { labels: [], datasets: [] }

    const labels = table.map(r => r.param || r.parameter)
    
    // Normalized to % of Plant Baseline so all core parameters are compared on one normalized scale
    const observedData = table.map(r => {
      const base = Number(r.baseline ?? r.baseline_val) || 1
      const obs = Number(r.observed ?? r.batch_val) || 0
      return Math.round((obs / base) * 1000) / 10
    })

    const baselineData = table.map(() => 100.0)

    const bestTargetData = table.map(r => {
      const base = Number(r.baseline ?? r.baseline_val) || 1
      const target = Number(r.best_target ?? r.best_target_val) || base
      return Math.round((target / base) * 1000) / 10
    })

    const isWorst = cohortView === 'WORST'

    return {
      labels,
      datasets: [
        {
          label: isWorst ? 'Observed Deficit (% of Base)' : 'Observed Benchmark (% of Base)',
          data: observedData,
          backgroundColor: isWorst ? 'rgba(244, 63, 94, 0.85)' : 'rgba(52, 211, 153, 0.85)',
          borderColor: isWorst ? '#f43f5e' : '#10b981',
          borderWidth: 1.5,
          borderRadius: 4
        },
        {
          label: 'Plant Baseline (100% Reference)',
          data: baselineData,
          backgroundColor: 'rgba(56, 189, 248, 0.45)',
          borderColor: '#38bdf8',
          borderWidth: 1.5,
          borderRadius: 4
        },
        {
          label: 'Best Target (P90 Benchmark)',
          data: bestTargetData,
          backgroundColor: 'rgba(168, 85, 247, 0.65)',
          borderColor: '#a855f7',
          borderWidth: 1.5,
          borderRadius: 4
        }
      ]
    }
  }

  const benchmarkBarOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: true,
        position: 'top',
        labels: { color: '#cbd5e1', font: { size: 10 }, boxWidth: 12 }
      },
      tooltip: {
        backgroundColor: '#0f172a',
        borderColor: '#334155',
        borderWidth: 1,
        titleColor: '#e2e8f0',
        bodyColor: '#cbd5e1',
        callbacks: {
          afterLabel: function(context) {
            const row = (activeIncident?.comparison_table || [])[context.dataIndex]
            if (!row) return ''
            if (context.datasetIndex === 0) return `Observed: ${row.observed ?? row.batch_val} ${row.unit || ''}`
            if (context.datasetIndex === 1) return `Baseline: ${row.baseline ?? row.baseline_val} ${row.unit || ''}`
            if (context.datasetIndex === 2) return `Best Target: ${row.best_target ?? row.best_target_val} ${row.unit || ''}`
            return ''
          }
        }
      }
    },
    scales: {
      x: {
        grid: { color: 'rgba(255, 255, 255, 0.05)' },
        ticks: { color: '#94a3b8', font: { size: 10 } }
      },
      y: {
        grid: { color: 'rgba(255, 255, 255, 0.05)' },
        ticks: {
          color: '#94a3b8',
          font: { size: 10 },
          callback: function(v) { return v + '%' }
        }
      }
    }
  }

  const avgRecovery = data?.fleet_summary?.average_recovery_pct || 0
  const recoveryColor = avgRecovery >= 52.5 ? 'text-emerald-400' : avgRecovery >= 45.0 ? 'text-amber-400' : 'text-rose-400'
  const recoveryBorder = avgRecovery >= 52.5 ? 'border-l-emerald-500' : avgRecovery >= 45.0 ? 'border-l-amber-500' : 'border-l-rose-500'

  const activeCriticalCount = filteredBatches.filter(i => i.severity === 'critical').length
  const activeTotalCount = filteredBatches.length
  const activeLossMt = (filteredBatches.reduce((acc, i) => acc + (i.bromine_loss_kg || 0), 0) / 1000).toFixed(2)

  return (
    <div className="space-y-6 pb-12">
      {/* ─────────────────────────────────────────────────────────────
          HEADER & INTERACTIVE FILTER CONTROLS
      ────────────────────────────────────────────────────────────── */}
      <div className="relative z-30 bg-slate-900/90 border border-slate-800 rounded-xl p-4 shadow-md backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 flex items-center justify-center text-base">
              <i className="fa-solid fa-stethoscope"></i>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold text-slate-100 tracking-tight">
                  AI Root Cause Diagnostic &amp; Operational Cockpit
                </h1>
                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                  Live DCS Grounded
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Automated multi-domain failure mode classification &amp; closed-loop remediation workbench
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* 15-Min Telemetry Launcher */}
            <button
              type="button"
              onClick={() => setShowTelemetryModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium transition-colors shadow-sm"
              title="Open 15-Minute Continuous DCS Telemetry Studio"
            >
              <i className="fa-solid fa-clock-rotate-left text-cyan-400 text-xs"></i>
              <span>15-Min Telemetry</span>
            </button>

            {/* Refresh Button */}
            <button
              type="button"
              onClick={fetchDiagnostics}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-semibold text-xs transition-colors shadow-sm"
            >
              <i className={`fa-solid fa-rotate mr-0.5 ${loading ? 'animate-spin' : ''}`}></i>
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Filter Controls Row */}
        <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Date From */}
            <div className="flex items-center gap-2 bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800">
              <span className="text-slate-400 font-medium">From:</span>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="bg-transparent text-slate-200 focus:outline-none text-xs cursor-pointer"
              />
            </div>

            {/* Date To */}
            <div className="flex items-center gap-2 bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800">
              <span className="text-slate-400 font-medium">To:</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="bg-transparent text-slate-200 focus:outline-none text-xs cursor-pointer"
              />
            </div>

            {/* Quick Date Presets */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => applyDatePreset('LATEST_DAY')}
                className={`px-2 py-1 rounded text-[11px] font-medium border transition-colors ${
                  dateFrom === '2026-07-31' && dateTo === '2026-07-31'
                    ? 'bg-slate-800 text-cyan-300 border-slate-700 font-semibold'
                    : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
                title="Filter to latest date (2026-07-31)"
              >
                Jul 31
              </button>
              <button
                type="button"
                onClick={() => applyDatePreset('LAST_7_DAYS')}
                className={`px-2 py-1 rounded text-[11px] font-medium border transition-colors ${
                  dateFrom === '2026-07-25' && dateTo === '2026-07-31'
                    ? 'bg-slate-800 text-cyan-300 border-slate-700 font-semibold'
                    : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
                title="Filter to last 7 days (Jul 25 - Jul 31)"
              >
                Last 7D
              </button>
              <button
                type="button"
                onClick={() => applyDatePreset('JULY_2026')}
                className={`px-2 py-1 rounded text-[11px] font-medium border transition-colors ${
                  dateFrom === '2026-07-01' && dateTo === '2026-07-31'
                    ? 'bg-slate-800 text-cyan-300 border-slate-700 font-semibold'
                    : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
              >
                July 2026
              </button>
              <button
                type="button"
                onClick={() => applyDatePreset('Q2_2026')}
                className={`px-2 py-1 rounded text-[11px] font-medium border transition-colors ${
                  dateFrom === '2026-04-01' && dateTo === '2026-07-31'
                    ? 'bg-slate-800 text-cyan-300 border-slate-700 font-semibold'
                    : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
              >
                Apr–Jul 2026
              </button>
            </div>

            {/* Plant Dropdown */}
            <div className="flex items-center gap-2 bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800">
              <span className="text-slate-400 font-medium">Plant:</span>
              <select
                value={selectedPlant}
                onChange={(e) => setSelectedPlant(e.target.value)}
                className="bg-transparent text-slate-200 font-medium focus:outline-none cursor-pointer text-xs"
              >
                <option value="All" className="bg-slate-900 text-slate-200">All 8 Plants</option>
                {ALL_PLANTS.map(p => (
                  <option key={p} value={p} className="bg-slate-900 text-slate-200">Plant {p}</option>
                ))}
              </select>
            </div>

            {/* Operating Regime Selector */}
            <div className="flex items-center gap-2 bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800">
              <span className="text-slate-400 font-medium">Regime:</span>
              <select
                value={selectedRegime}
                onChange={(e) => setSelectedRegime(e.target.value)}
                className="bg-transparent text-slate-200 font-medium focus:outline-none cursor-pointer text-xs"
              >
                <option value="STEADY_STATE" className="bg-slate-900 text-slate-200">Steady State (Nominal)</option>
                <option value="ALL_VALID" className="bg-slate-900 text-slate-200">All Valid Shifts</option>
                <option value="CARRYOVER" className="bg-slate-900 text-slate-200">Carryover &amp; Drainage</option>
                <option value="ALL_RECORDS" className="bg-slate-900 text-slate-200">All Historical Records</option>
              </select>
            </div>
          </div>

          <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
            <i className="fa-solid fa-database text-cyan-400"></i>
            <span>Analyzed: <strong>{data?.filter_context?.total_records_analyzed || 0}</strong> Shifts</span>
          </div>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          TIER 1: SCOPE METRICS SCORECARD & 8-PLANT MATRIX
      ────────────────────────────────────────────────────────────── */}
      <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Average Recovery Card */}
        <div className={`glass-card p-5 border-l-4 ${recoveryBorder}`}>
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
            {selectedPlant === 'All' ? 'Fleet Average Recovery' : `Plant ${selectedPlant} Avg Recovery`}
          </span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className={`text-3xl font-extrabold ${recoveryColor}`}>
              {avgRecovery}%
            </span>
            <span className="text-xs text-slate-400">
              (Nominal: ~52.5%)
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Actual mass balance recovery across {data?.filter_context?.total_records_analyzed || 0} evaluated shifts
          </p>
        </div>

        {/* Critical Incidents Card */}
        <div className="glass-card p-5 border-l-4 border-l-rose-500">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
            Critical Failure Alerts
          </span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-3xl font-extrabold text-rose-400">
              {activeCriticalCount}
            </span>
            <span className="text-xs text-slate-400">
              of {activeTotalCount} Total Incidents
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Stoichiometry starvation, column flooding, or high vibration alerts
          </p>
        </div>

        {/* Bromine Yield at Risk KPI */}
        <div className="glass-card p-5 border-l-4 border-l-amber-500">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
            Bromine Yield at Risk
          </span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-3xl font-extrabold text-amber-400">
              {activeLossMt} <span className="text-base font-semibold">MT</span>
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Cumulative production gap below nominal recovery across detected shifts
          </p>
        </div>

        {/* Diagnostic Scope Card */}
        <div className="glass-card p-5 border-l-4 border-l-cyan-500">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
            Monitored Operations
          </span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-3xl font-extrabold text-cyan-400">
              {data?.filter_context?.total_records_analyzed || 0}
            </span>
            <span className="text-xs text-slate-400 font-semibold">
              Shifts
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            {selectedPlant === 'All' ? '8 Stripping Towers under continuous DCS monitoring' : `Plant ${selectedPlant} operational shift records analyzed`}
          </p>
        </div>
      </div>

      {/* 8-Plant Fleet Health Matrix Strip */}
      <div className="glass-card p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
            <i className="fa-solid fa-table-cells text-cyan-400"></i>
            Stripping Fleet Recovery &amp; Incidents (Click Plant to Filter)
          </h2>
          <span className="text-[11px] text-slate-400">
            Selected Scope: <strong className="text-cyan-300">{selectedPlant === 'All' ? 'All Plants' : `Plant ${selectedPlant}`}</strong>
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
          {(data?.plant_health_matrix || []).map(p => {
            const isSelected = selectedPlant === p.plant_id
            const rec = p.recovery_pct
            const recColor = rec >= 52.5 ? 'text-emerald-400' : rec >= 45.0 ? 'text-amber-400' : 'text-rose-400'
            const isCritical = p.critical_count > 0
            const isWarn = p.warning_count > 0

            return (
              <button
                key={p.plant_id}
                type="button"
                onClick={() => setSelectedPlant(isSelected ? 'All' : p.plant_id)}
                className={`p-3 rounded-xl border text-left transition-all ${
                  isSelected
                    ? 'bg-slate-800 border-cyan-400 ring-2 ring-cyan-500/30 shadow-lg'
                    : isCritical
                    ? 'bg-slate-950/60 border-rose-500/30 hover:bg-slate-800/60'
                    : isWarn
                    ? 'bg-slate-950/60 border-amber-500/30 hover:bg-slate-800/60'
                    : 'bg-slate-950/60 border-slate-800 hover:bg-slate-800/60'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-slate-100">Plant {p.plant_id}</span>
                  <span className={`text-xs font-extrabold ${recColor}`}>{rec}%</span>
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1.5 bg-slate-900/60 px-1.5 py-0.5 rounded border border-slate-800">
                  <span>Base: <strong className="text-cyan-300 font-mono">{p.baseline_recovery_pct || p.nominal_recovery_pct}%</strong></span>
                  <span>P10: <strong className="text-rose-400 font-mono">≤{p.worst_threshold_pct}%</strong></span>
                </div>
                <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
                  <span className={`px-1.5 py-0.5 rounded font-medium border ${
                    p.critical_count > 0 ? 'bg-rose-500/10 text-rose-300 border-rose-500/30 font-bold' : 'bg-slate-900 text-slate-400 border-slate-800'
                  }`}>
                    {p.critical_count} Crit
                  </span>
                  <span className={`px-1.5 py-0.5 rounded font-medium border ${
                    p.warning_count > 0 ? 'bg-amber-500/10 text-amber-300 border-amber-500/30 font-bold' : 'bg-slate-900 text-slate-400 border-slate-800'
                  }`}>
                    {p.warning_count} Warn
                  </span>
                </div>
                <div className="mt-2 text-[10px] text-slate-400 truncate" title={p.primary_vulnerability}>
                  {p.primary_vulnerability}
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* Domain Filter Buttons */}
      <div className="flex items-center gap-2 overflow-x-auto custom-scrollbar pb-1">
        {DOMAINS.map(d => {
          const isActive = selectedDomain === d.id
          return (
            <button
              key={d.id}
              type="button"
              onClick={() => setSelectedDomain(d.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors border ${
                isActive
                  ? 'bg-slate-800 text-cyan-300 border-cyan-500/40 font-semibold shadow-sm'
                  : 'bg-slate-900/60 text-slate-400 border-slate-800 hover:text-slate-200 hover:bg-slate-800/40'
              }`}
            >
              <i className={`${d.icon} ${d.color || 'text-cyan-400'} text-[11px]`}></i>
              <span>{d.label}</span>
            </button>
          )
        })}
      </div>

      {/* ─────────────────────────────────────────────────────────────
          TWO-COLUMN FOCUSED INVESTIGATION WORKBENCH
      ────────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column: Focused Percentile Cohort Batches (5 cols) */}
        <div className="lg:col-span-5 space-y-3">
          
          {/* Segmented Cohort Toggle */}
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-950/80 rounded-xl border border-slate-800">
            <button
              type="button"
              onClick={() => setCohortView('WORST')}
              className={`py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                cohortView === 'WORST'
                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
              }`}
            >
              <i className="fa-solid fa-triangle-exclamation text-rose-400 text-[11px]"></i>
              <span>Worst Batches (P10)</span>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-rose-500/30 text-rose-200">
                {data?.worst_batches?.length || 0}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setCohortView('BEST')}
              className={`py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                cohortView === 'BEST'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
              }`}
            >
              <i className="fa-solid fa-award text-emerald-400 text-[11px]"></i>
              <span>Best Batches (P90)</span>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/30 text-emerald-200">
                {data?.best_batches?.length || 0}
              </span>
            </button>
          </div>

          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              {cohortView === 'WORST' ? 'Worst Performing Cohort' : 'Best Performing Cohort'} ({filteredBatches.length})
            </span>
            <span className="text-[11px] text-slate-400">
              {selectedPlant === 'All' ? 'All Plants' : `Plant ${selectedPlant} Only`}
            </span>
          </div>

          {loading ? (
            <div className="glass-card p-12 text-center text-slate-400 text-xs">
              <div className="w-8 h-8 border-2 border-slate-600 border-t-cyan-400 rounded-full animate-spin mx-auto mb-2"></div>
              Analyzing DCS telemetry &amp; mass balances...
            </div>
          ) : filteredBatches.length === 0 ? (
            <div className="glass-card p-12 text-center text-slate-400 text-xs space-y-2">
              <i className="fa-solid fa-circle-check text-3xl text-emerald-400 mb-1"></i>
              <p className="font-semibold text-slate-200">No Shifts In Cohort</p>
              <p className="text-slate-400">
                {selectedPlant === 'All' ? 'No shifts found matching the selected filters.' : `Plant ${selectedPlant} has no shifts in this percentile cohort for the selected period.`}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[780px] overflow-y-auto custom-scrollbar pr-1">
              {filteredBatches.map(inc => {
                const isSelected = activeIncident?.id === inc.id
                const isAck = acknowledgedIncidents[inc.id]
                const isCrit = inc.severity === 'critical'
                const isBest = cohortView === 'BEST'
                
                const borderClass = isSelected
                  ? 'border-cyan-400 ring-2 ring-cyan-500/30 bg-slate-800/90'
                  : isBest
                  ? 'border-emerald-500/40 bg-slate-900/80 hover:bg-slate-850'
                  : isCrit
                  ? 'border-rose-500/50 bg-slate-900/80 hover:bg-slate-850'
                  : 'border-amber-500/40 bg-slate-900/80 hover:bg-slate-850'

                return (
                  <div
                    key={inc.id}
                    onClick={() => setActiveIncident(inc)}
                    className={`glass-card p-3.5 border transition-all cursor-pointer relative ${borderClass}`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 ${
                          isBest
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : isCrit
                            ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                            : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        }`}>
                          <i className={`fa-solid ${isBest ? 'fa-award' : isCrit ? 'fa-triangle-exclamation' : 'fa-circle-exclamation'}`}></i>
                          {isBest ? 'P90 Top Benchmark' : inc.severity}
                        </span>
                        <span className="text-xs font-extrabold text-slate-200">Plant {inc.plant_id}</span>
                        <span className="text-[11px] text-slate-400">{inc.date} • {inc.shift}</span>
                      </div>

                      {isAck && (
                        <span className="text-[10px] font-semibold text-emerald-400 flex items-center gap-1 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/30">
                          <i className="fa-solid fa-check"></i> Ack
                        </span>
                      )}
                    </div>

                    <h3 className="text-xs font-bold text-slate-100 flex items-center gap-1.5">
                      <i className={`${inc.domain_icon || 'fa-solid fa-flask'} ${isBest ? 'text-emerald-400' : 'text-cyan-400'} text-[11px]`}></i>
                      <span>{inc.title}</span>
                    </h3>

                    <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">
                      {inc.summary}
                    </p>

                    <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-slate-800/80 text-[11px]">
                      <span className="text-slate-400">
                        Recovery: <strong className={isBest ? 'text-emerald-400' : 'text-rose-400'}>{inc.recovery_pct}%</strong>{' '}
                        <span className="text-slate-500 font-normal">
                          (Base: {inc.plant_baseline_recovery || inc.nominal_recovery_pct}%)
                        </span>
                      </span>
                      {isBest ? (
                        <span className="font-semibold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/30">
                          +{inc.production_kg} kg Br₂
                        </span>
                      ) : (
                        <span className="font-semibold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/30">
                          -{inc.bromine_loss_mt} MT Br₂
                        </span>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Right Column: Deep Investigation Workbench (7 cols) */}
        <div className="lg:col-span-7">
          {activeIncident ? (
            <div className="space-y-4">
              
              {/* Active Incident Header Card */}
              <div className={`glass-card p-5 border-l-4 space-y-3 ${
                cohortView === 'BEST' ? 'border-l-emerald-400' : 'border-l-rose-400'
              }`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded text-xs font-bold bg-slate-800 text-slate-200 border border-slate-700">
                      Plant {activeIncident.plant_id} • {activeIncident.date} ({activeIncident.shift})
                    </span>
                    <span className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${
                      cohortView === 'BEST'
                        ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                        : 'bg-rose-500/10 text-rose-300 border-rose-500/30'
                    }`}>
                      {cohortView === 'BEST' ? 'Top Percentile (P90) Benchmark' : 'Bottom Percentile (P10) Outlier'}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleToggleAcknowledge(activeIncident.id)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                      acknowledgedIncidents[activeIncident.id]
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700'
                    }`}
                  >
                    <i className={`fa-solid ${acknowledgedIncidents[activeIncident.id] ? 'fa-square-check' : 'fa-square'}`}></i>
                    <span>{acknowledgedIncidents[activeIncident.id] ? 'Acknowledged' : 'Acknowledge Review'}</span>
                  </button>
                </div>

                <h2 className="text-sm font-bold text-white">{activeIncident.title}</h2>

                {/* 1-2 Sentence AI Chemical Process Finding (Crisp & Insightful) */}
                {activeIncident.ai_root_cause_review && (
                  <div className="p-3.5 rounded-xl bg-cyan-950/30 border border-cyan-500/30 text-xs space-y-1 shadow-inner">
                    <div className="flex items-center gap-2 text-cyan-300 font-bold uppercase tracking-wider text-[11px]">
                      <i className="fa-solid fa-wand-magic-sparkles text-cyan-400"></i>
                      <span>AI Chemical Process Diagnostic Finding</span>
                    </div>
                    <p className="text-slate-200 leading-relaxed text-xs">
                      {activeIncident.ai_root_cause_review}
                    </p>
                  </div>
                )}

                {/* KPI Metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1 text-xs">
                  <div className="p-2 rounded-lg bg-slate-950/60 border border-slate-800">
                    <span className="text-[10px] text-slate-400 block font-medium">Observed Recovery</span>
                    <span className={`text-sm font-bold ${cohortView === 'BEST' ? 'text-emerald-300' : 'text-rose-300'}`}>
                      {activeIncident.recovery_pct}%
                    </span>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-950/60 border border-slate-800">
                    <span className="text-[10px] text-slate-400 block font-medium">Plant Baseline (P40-P60)</span>
                    <span className="text-sm font-bold text-slate-300">{activeIncident.plant_baseline_recovery || activeIncident.nominal_recovery_pct}%</span>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-950/60 border border-slate-800">
                    <span className="text-[10px] text-slate-400 block font-medium">Best Target (P90)</span>
                    <span className="text-sm font-bold text-cyan-300">{activeIncident.best_benchmark_recovery}%</span>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-950/60 border border-slate-800">
                    <span className="text-[10px] text-slate-400 block font-medium">Variance vs Baseline</span>
                    <span className={`text-sm font-bold ${activeIncident.recovery_deviation_pct < 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                      {activeIncident.recovery_deviation_pct > 0 ? `+${activeIncident.recovery_deviation_pct}` : activeIncident.recovery_deviation_pct}%
                    </span>
                  </div>
                </div>
              </div>

              {/* 3-Way Benchmark Comparison (Graph + Table) */}
              {activeIncident.comparison_table && activeIncident.comparison_table.length > 0 && (
                <div className="glass-card p-4 rounded-xl border border-slate-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                      <i className="fa-solid fa-chart-column text-cyan-400"></i>
                      3-Way Benchmark Comparison Graph &amp; Matrix (Observed vs Plant Baseline vs Best Target)
                    </h3>
                    
                    <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setBenchmarkViewMode('BOTH')}
                        className={`px-2 py-0.5 rounded font-medium transition-colors ${
                          benchmarkViewMode === 'BOTH' ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40' : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Graph &amp; Table
                      </button>
                      <button
                        type="button"
                        onClick={() => setBenchmarkViewMode('GRAPH')}
                        className={`px-2 py-0.5 rounded font-medium transition-colors ${
                          benchmarkViewMode === 'GRAPH' ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40' : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Graph Only
                      </button>
                      <button
                        type="button"
                        onClick={() => setBenchmarkViewMode('TABLE')}
                        className={`px-2 py-0.5 rounded font-medium transition-colors ${
                          benchmarkViewMode === 'TABLE' ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40' : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Table Only
                      </button>
                    </div>
                  </div>

                  {/* 3-Way Grouped Bar Chart */}
                  {(benchmarkViewMode === 'GRAPH' || benchmarkViewMode === 'BOTH') && (
                    <ChartCard
                      title="Normalized Process Operating Envelope Index (Plant Baseline = 100%)"
                      subtitle="Hover bars to view actual engineering values"
                      className="bg-slate-950/80 p-3 rounded-xl border border-slate-800"
                      chartHeight="h-56"
                    >
                      <Bar data={buildBenchmarkBarChartData()} options={benchmarkBarOptions} />
                    </ChartCard>
                  )}

                  {/* 3-Way Comparison Data Table */}
                  {(benchmarkViewMode === 'TABLE' || benchmarkViewMode === 'BOTH') && (
                    <div className="overflow-x-auto rounded-lg border border-slate-800 bg-slate-950/70">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-900/90 text-slate-400 uppercase tracking-wider font-semibold border-b border-slate-800 text-[11px]">
                          <tr>
                            <th className="py-2.5 px-3">Process Parameter</th>
                            <th className="py-2.5 px-3 text-right">Observed Value</th>
                            <th className="py-2.5 px-3 text-right text-slate-300">Plant Baseline (P40-P60)</th>
                            <th className="py-2.5 px-3 text-right text-cyan-300">Best Target (P90)</th>
                            <th className="py-2.5 px-3 text-right">Variance</th>
                            <th className="py-2.5 px-3 text-center">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/80 font-mono text-[11px]">
                          {activeIncident.comparison_table.map((row, idx) => {
                            const pName = row.param || row.parameter
                            const obs = row.observed ?? row.batch_val
                            const base = row.baseline ?? row.baseline_val
                            const target = row.best_target ?? row.best_target_val
                            const dev = row.deviation_pct ?? (row.variance_pct ? `${row.variance_pct > 0 ? '+' : ''}${row.variance_pct}%` : '0%')

                            return (
                              <tr key={idx} className="hover:bg-slate-900/50 transition-colors">
                                <td className="py-2 px-3 font-sans text-slate-200 font-medium">{pName}</td>
                                <td className="py-2 px-3 text-right font-bold text-white text-xs">
                                  {obs} <span className="text-[10px] font-normal text-slate-400">{row.unit}</span>
                                </td>
                                <td className="py-2 px-3 text-right text-slate-300">{base}</td>
                                <td className="py-2 px-3 text-right text-cyan-300 font-semibold">{target}</td>
                                <td className="py-2 px-3 text-right">
                                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                    String(dev).startsWith('+') && !String(dev).includes('-')
                                      ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/30'
                                      : String(dev) === '0%'
                                      ? 'text-slate-400'
                                      : 'bg-rose-500/10 text-rose-300 border border-rose-500/30'
                                  }`}>
                                    {dev}
                                  </span>
                                </td>
                                <td className="py-2 px-3 text-center font-sans">
                                  <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                                    row.status === 'Nominal' || row.status === 'Optimal' || row.status === 'Optimal Run' || row.status === 'Optimal Dosing' || row.status === 'Optimal pH' || row.status === 'Optimal Contact' || row.status === 'Optimal Feed' || row.status === 'In-Spec' || row.status === 'Normal'
                                      ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/30'
                                      : 'bg-amber-500/10 text-amber-300 border border-amber-500/30'
                                  }`}>
                                    {row.status}
                                  </span>
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* 15-Minute Continuous Telemetry Micro-Chart */}
              <ChartCard
                title={`15-Minute DCS Telemetry Curve (${activeIncident.plant_id} • ${activeIncident.date} ${activeIncident.shift})`}
                subtitle={`${telemetryData?.points_count || 0} Telemetry Readings`}
                icon="fa-solid fa-chart-line text-cyan-400"
                className="glass-card p-4"
                chartHeight="h-56"
              >
                {telemetryLoading ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-400">
                    <div className="w-6 h-6 border-2 border-slate-600 border-t-cyan-400 rounded-full animate-spin mr-2"></div>
                    Loading 15-min DCS sensor stream...
                  </div>
                ) : telemetryData && telemetryData.points && telemetryData.points.length > 0 ? (
                  <Line data={buildChartData()} options={chartOptions} />
                ) : (
                  <div className="h-full flex items-center justify-center text-xs text-slate-400">
                    No 15-minute telemetry recorded for this specific shift.
                  </div>
                )}
              </ChartCard>
            </div>
          ) : (
            <div className="glass-card p-16 text-center text-slate-400 text-xs">
              <i className="fa-solid fa-arrow-left text-2xl text-slate-600 mb-2"></i>
              <p className="font-semibold text-slate-300">Select a batch from the cohort list</p>
              <p className="text-slate-400">The investigation workbench will load detailed evidence, 3-way benchmarks, and 15-minute telemetry curves.</p>
            </div>
          )}
        </div>

      </div>

      {/* ─────────────────────────────────────────────────────────────
          TIER 3: AI & ML PRESCRIPTIVE ADVISORY & OPERATIONAL DECISION SUPPORT
      ────────────────────────────────────────────────────────────── */}
      {activeIncident && (
        <div className="w-full space-y-6 animate-fade-in pt-2">
          <div className="glass-card p-6 sm:p-8 rounded-2xl border border-cyan-500/30 bg-gradient-to-r from-slate-900 via-cyan-950/20 to-slate-900 space-y-6 shadow-xl">
            {/* Header Banner */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-cyan-500/20 border border-cyan-500/40 text-cyan-400 flex items-center justify-center text-base shadow-md shadow-cyan-500/10">
                  <i className="fa-solid fa-wand-magic-sparkles"></i>
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-white uppercase tracking-wider flex items-center gap-2">
                    AI &amp; ML Prescriptive Advisory — Operational Decision Support
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Plant {activeIncident.plant_id} • {activeIncident.date} ({activeIncident.shift}) • Prescriptive setpoints &amp; senior chemical process engineering guidance
                  </p>
                </div>
              </div>

              {activeIncident.ml_prescriptive_output && (
                <div className="flex items-center gap-2.5 flex-wrap">
                  {activeIncident.ml_prescriptive_output.predicted_recovery_gain_pct > 0 && (
                    <span className="px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-sm">
                      +{activeIncident.ml_prescriptive_output.predicted_recovery_gain_pct}% Pred. Recovery Gain
                    </span>
                  )}
                  {activeIncident.ml_prescriptive_output.potential_production_gain_kg > 0 && (
                    <span className="px-3 py-1.5 rounded-xl text-xs font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm">
                      +{activeIncident.ml_prescriptive_output.potential_production_gain_kg} kg Br₂ / Shift
                    </span>
                  )}
                  <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-purple-500/20 text-purple-300 border border-purple-500/40">
                    Model Confidence: {activeIncident.ml_prescriptive_output.confidence_score}%
                  </span>
                </div>
              )}
            </div>

            {/* ML Recommended Setpoints Table */}
            {activeIncident.ml_prescriptive_output?.setpoints && (
              <div className="overflow-hidden rounded-xl border border-white/10 bg-slate-950/70">
                <div className="px-4 py-3 bg-slate-900/90 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-white uppercase tracking-wider flex items-center gap-2">
                    <i className="fa-solid fa-sliders text-cyan-400"></i>
                    ML Optimal Parameter Setpoint Matrix
                  </span>
                  <span className="text-[11px] text-cyan-300 font-mono">
                    Target Post-Intervention Recovery: <strong className="text-emerald-400 font-bold">{activeIncident.ml_prescriptive_output.target_recovery_pct}%</strong>
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider font-semibold border-b border-white/10">
                      <tr>
                        <th className="py-3 px-4">Control Parameter</th>
                        <th className="py-3 px-4 text-right">Current DCS Value</th>
                        <th className="py-3 px-4 text-right text-emerald-400 font-bold">Recommended Optimal</th>
                        <th className="py-3 px-4 text-right">Required Adjustment</th>
                        <th className="py-3 px-4 text-center">Priority</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5 font-mono">
                      {activeIncident.ml_prescriptive_output.setpoints.map((sp, sIdx) => (
                        <tr key={sIdx} className="hover:bg-white/5 transition-colors">
                          <td className="py-3 px-4 font-sans text-white font-medium">{sp.param}</td>
                          <td className="py-3 px-4 text-right text-slate-400">{sp.current}</td>
                          <td className="py-3 px-4 text-right text-emerald-400 font-bold text-sm">{sp.optimal}</td>
                          <td className="py-3 px-4 text-right">
                            <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                              String(sp.delta).startsWith('+') ? 'bg-cyan-500/10 text-cyan-300 border border-cyan-500/30' : String(sp.delta).includes('Optimal') ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/30' : 'bg-rose-500/10 text-rose-300 border border-rose-500/30'
                            }`}>
                              {sp.delta}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span className={`px-2.5 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider border ${
                              sp.importance === 'Critical'
                                ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                                : sp.importance === 'High'
                                ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                                : sp.importance === 'Optimal'
                                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                                : 'bg-slate-800 text-slate-300 border-slate-700'
                            }`}>
                              {sp.importance}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* AI Guidance: Two Contrasting Columns (WHAT TO DO vs WHAT NOT TO DO) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Green Section: WHAT SHOULD BE DONE (DO) */}
              <div className="bg-emerald-950/20 border border-emerald-500/40 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-emerald-500/20">
                  <span className="text-xs font-extrabold text-emerald-400 uppercase tracking-wider flex items-center gap-2">
                    <i className="fa-solid fa-circle-check"></i>
                    WHAT SHOULD BE DONE (DO) — Operational Prescriptions
                  </span>
                  <span className="text-[10px] text-emerald-300 font-mono font-bold bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/30">
                    Plant {activeIncident.plant_id} SOP
                  </span>
                </div>

                <ul className="space-y-2.5 text-xs text-slate-200">
                  {(activeIncident.ai_operational_guidance?.what_to_do || []).map((doItem, dIdx) => (
                    <li key={dIdx} className="flex items-start gap-2.5 bg-slate-900/60 p-3 rounded-xl border border-emerald-500/10">
                      <i className="fa-solid fa-check text-emerald-400 mt-0.5 text-xs flex-shrink-0"></i>
                      <span className="text-xs leading-relaxed">{doItem}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Red Section: WHAT SHOULD NOT BE DONE (DON'Ts) */}
              <div className="bg-rose-950/20 border border-rose-500/40 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-rose-500/20">
                  <span className="text-xs font-extrabold text-rose-400 uppercase tracking-wider flex items-center gap-2">
                    <i className="fa-solid fa-ban"></i>
                    WHAT NOT TO DO (DON'T) — Operational Hazards
                  </span>
                  <span className="text-[10px] text-rose-300 font-mono font-bold bg-rose-500/10 px-2 py-0.5 rounded-full border border-rose-500/30">
                    Critical Operational Limits
                  </span>
                </div>

                <ul className="space-y-2.5 text-xs text-slate-200">
                  {(activeIncident.ai_operational_guidance?.what_not_to_do || []).map((dontItem, dnIdx) => (
                    <li key={dnIdx} className="flex items-start gap-2.5 bg-slate-900/60 p-3 rounded-xl border border-rose-500/10">
                      <i className="fa-solid fa-triangle-exclamation text-rose-400 mt-0.5 text-xs flex-shrink-0"></i>
                      <span className="text-xs leading-relaxed">{dontItem}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* AI Thermodynamic Rationale Box */}
            {activeIncident.ai_operational_guidance?.ai_rationale && (
              <div className="glass-card p-4 rounded-xl border border-white/10 bg-slate-950/70 text-xs text-slate-300 flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-400 flex items-center justify-center text-sm flex-shrink-0 mt-0.5">
                  <i className="fa-solid fa-lightbulb"></i>
                </div>
                <div className="space-y-1">
                  <strong className="text-white text-xs block font-bold uppercase tracking-wider">
                    Senior Chemical Process Rationale:
                  </strong>
                  <p className="text-slate-400 text-xs leading-relaxed">
                    {activeIncident.ai_operational_guidance.ai_rationale}
                  </p>
                </div>
              </div>
            )}

            {/* Closed-Loop Operator Action Protocol Card */}
            {activeIncident.action_protocol && (
              <div className="glass-card p-6 rounded-2xl border-l-4 border-l-emerald-500 bg-emerald-950/10 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                  <h3 className="text-xs font-bold text-emerald-300 uppercase tracking-wider flex items-center gap-2">
                    <i className="fa-solid fa-clipboard-check text-emerald-400"></i>
                    Shift Supervisor Action Checklist &amp; Operating Protocol
                  </h3>
                  <span className="text-[11px] text-slate-400 font-mono">
                    Plant {activeIncident.plant_id} • Shift Protocol
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-slate-300">
                  <div className="p-4 rounded-xl bg-slate-900/80 border border-white/5 space-y-1.5">
                    <div className="flex items-center gap-2 text-amber-400 font-semibold text-xs">
                      <i className="fa-solid fa-wrench"></i>
                      <span>1. Physical Inspection Task</span>
                    </div>
                    <p className="text-slate-400 leading-relaxed text-xs">
                      {activeIncident.action_protocol.physical_check}
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-900/80 border border-white/5 space-y-1.5">
                    <div className="flex items-center gap-2 text-cyan-400 font-semibold text-xs">
                      <i className="fa-solid fa-sliders"></i>
                      <span>2. DCS Control Adjustment</span>
                    </div>
                    <p className="text-slate-400 leading-relaxed text-xs">
                      {activeIncident.action_protocol.dcs_adjustment}
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-900/80 border border-white/5 space-y-1.5">
                    <div className="flex items-center gap-2 text-emerald-400 font-semibold text-xs">
                      <i className="fa-solid fa-bullseye"></i>
                      <span>3. Target Operating Envelope</span>
                    </div>
                    <p className="text-slate-400 leading-relaxed text-xs">
                      {activeIncident.action_protocol.target_spec}
                    </p>
                  </div>
                </div>

                {/* Data Traceability Provenance */}
                <div className="pt-3 border-t border-slate-800 text-[11px] text-slate-400 flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5">
                    <i className="fa-solid fa-shield-check text-cyan-400"></i>
                    Evidence-First Traceability: Single Source of Truth (`plant` &amp; `plant_summary`)
                  </span>
                  <span className="font-mono text-cyan-400">Incident Event ID: {activeIncident.id}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Universal 15-Min Telemetry Modal */}
      <Telemetry5MinModal
        isOpen={showTelemetryModal}
        onClose={() => setShowTelemetryModal(false)}
        initialDate={dateTo || '2026-07-15'}
        initialPlant={selectedPlant === 'All' ? 'S-3' : selectedPlant}
      />
    </div>
  )
}
