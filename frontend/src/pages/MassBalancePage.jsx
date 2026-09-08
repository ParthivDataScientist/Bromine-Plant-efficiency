import React, { useState, useEffect } from 'react'
import { Line, Bar, Scatter } from 'react-chartjs-2'
import Telemetry5MinModal from '../components/Telemetry5MinModal'
import ChartCard from '../components/ChartCard'

export default function MassBalancePage() {
  // Navigation Tabs
  const [activeTab, setActiveTab] = useState('shifts') // 'shifts', 'detail', 'carryover', 'production', 'targets', 'discovery'
  
  // State: Data
  const [summary, setSummary] = useState(null)
  const [shifts, setShifts] = useState([])
  const [totalShiftsCount, setTotalShiftsCount] = useState(0)
  const [selectedShiftKey, setSelectedShiftKey] = useState(null)
  const [shiftDetail, setShiftDetail] = useState(null)
  const [dailyProduction, setDailyProduction] = useState([])
  const [closureTrends, setClosureTrends] = useState([])
  const [prodVsAvail, setProdVsAvail] = useState([])
  const [timeAlignment, setTimeAlignment] = useState(null)
  const [targetEvaluation, setTargetEvaluation] = useState(null)
  const [discoveryReport, setDiscoveryReport] = useState(null)
  
  // State: Filters
  const [selectedPlant, setSelectedPlant] = useState('ALL')
  const [selectedShiftFilter, setSelectedShiftFilter] = useState('ALL')
  const [selectedClosureStatus, setSelectedClosureStatus] = useState('ALL')
  const [selectedRegime, setSelectedRegime] = useState('STEADY_STATE')
  const [highRecoveryOnly, setHighRecoveryOnly] = useState(false)
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [page, setPage] = useState(0)
  const pageSize = 25
  
  // Action Loading States
  const [loadingShifts, setLoadingShifts] = useState(false)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [recalculating, setRecalculating] = useState(false)
  const [statusMessage, setStatusMessage] = useState(null)
  const [showTelemetryModal, setShowTelemetryModal] = useState(false)

  // Fetch initial summary, trends, and shifts
  useEffect(() => {
    fetchSummary()
    fetchDailyProduction()
    fetchClosureTrends()
    fetchProdVsAvail()
    fetchTimeAlignment()
    fetchTargetEvaluation()
    fetchDiscovery()
  }, [selectedPlant])

  useEffect(() => {
    fetchShifts()
  }, [selectedPlant, selectedShiftFilter, selectedClosureStatus, selectedRegime, highRecoveryOnly, dateFrom, dateTo, page])

  const fetchSummary = async () => {
    try {
      const res = await fetch('/api/mass-balance/summary')
      const data = await res.json()
      setSummary(data)
    } catch (err) {
      console.error('Failed to load summary:', err)
    }
  }

  const fetchDiscovery = async () => {
    try {
      const res = await fetch('/api/mass-balance/discovery')
      const data = await res.json()
      setDiscoveryReport(data)
    } catch (err) {
      console.error('Failed to load discovery:', err)
    }
  }

  const fetchShifts = async () => {
    setLoadingShifts(true)
    try {
      const params = new URLSearchParams({
        limit: pageSize,
        offset: page * pageSize
      })
      if (selectedPlant !== 'ALL') params.append('plant_id', selectedPlant)
      if (selectedShiftFilter !== 'ALL') params.append('shift', selectedShiftFilter)
      if (selectedClosureStatus !== 'ALL') params.append('closure_status', selectedClosureStatus)
      if (selectedRegime && selectedRegime !== 'ALL_RECORDS') params.append('regime', selectedRegime)
      if (highRecoveryOnly) params.append('high_recovery_only', 'true')
      if (dateFrom) params.append('date_from', dateFrom)
      if (dateTo) params.append('date_to', dateTo)

      const res = await fetch(`/api/mass-balance/shifts?${params.toString()}`)
      const data = await res.json()
      setShifts(data.records || [])
      setTotalShiftsCount(data.total_count || 0)
      
      // Auto-select first shift if none selected
      if (data.records && data.records.length > 0 && !selectedShiftKey) {
        handleSelectShift(data.records[0])
      }
    } catch (err) {
      console.error('Failed to load shifts:', err)
    } finally {
      setLoadingShifts(false)
    }
  }

  const handleSelectShift = async (s) => {
    setSelectedShiftKey(s.canonical_shift_id)
    setLoadingDetail(true)
    try {
      const res = await fetch(`/api/mass-balance/shift/${s.plant_id}/${s.shift_date}/${encodeURIComponent(s.shift)}`)
      const data = await res.json()
      setShiftDetail(data)
    } catch (err) {
      console.error('Failed to load shift detail:', err)
    } finally {
      setLoadingDetail(false)
    }
  }

  const fetchDailyProduction = async () => {
    try {
      const p = selectedPlant !== 'ALL' ? `?plant_id=${selectedPlant}` : ''
      const res = await fetch(`/api/mass-balance/daily-production${p}`)
      const data = await res.json()
      setDailyProduction(data.daily_trends || [])
    } catch (err) {
      console.error('Failed to load daily production:', err)
    }
  }

  const fetchClosureTrends = async () => {
    try {
      const p = selectedPlant !== 'ALL' ? `?plant_id=${selectedPlant}` : ''
      const res = await fetch(`/api/mass-balance/closure-trends${p}`)
      const data = await res.json()
      setClosureTrends(data.monthly_trends || [])
    } catch (err) {
      console.error('Failed to load closure trends:', err)
    }
  }

  const fetchProdVsAvail = async () => {
    try {
      const p = selectedPlant !== 'ALL' ? `?plant_id=${selectedPlant}&limit=250` : '?limit=250'
      const res = await fetch(`/api/mass-balance/produced-vs-available${p}`)
      const data = await res.json()
      setProdVsAvail(data.points || [])
    } catch (err) {
      console.error('Failed to load produced vs available:', err)
    }
  }

  const fetchTimeAlignment = async () => {
    try {
      const res = await fetch('/api/mass-balance/time-alignment')
      const data = await res.json()
      setTimeAlignment(data)
    } catch (err) {
      console.error('Failed to load time alignment:', err)
    }
  }

  const fetchTargetEvaluation = async () => {
    try {
      const res = await fetch('/api/mass-balance/target-evaluation')
      const data = await res.json()
      setTargetEvaluation(data)
    } catch (err) {
      console.error('Failed to load target evaluation:', err)
    }
  }

  const handleRecalculate = async () => {
    setRecalculating(true)
    setStatusMessage({ type: 'info', text: 'Recalculating shift-wise mass balance & stoichiometric limits for all plants...' })
    try {
      const res = await fetch('/api/mass-balance/recalculate', { method: 'POST' })
      const data = await res.json()
      setStatusMessage({
        type: 'success',
        text: `Mass balance recalculated! Processed ${data.total_shifts} shifts (${data.valid_shifts} valid, ${data.good_closure_shifts} good closure).`
      })
      await fetchSummary()
      await fetchShifts()
      await fetchDailyProduction()
      await fetchClosureTrends()
    } catch (err) {
      setStatusMessage({ type: 'error', text: `Recalculation failed: ${err.message}` })
    } finally {
      setRecalculating(false)
    }
  }

  // Chart 1: Daily Production Chart
  const dailyChartData = {
    labels: dailyProduction.map((d) => d.date),
    datasets: [
      {
        type: 'bar',
        label: 'Bromine Produced (kg)',
        data: dailyProduction.map((d) => d.total_produced_kg),
        backgroundColor: 'rgba(6, 182, 212, 0.8)',
        borderRadius: 4,
        yAxisID: 'y'
      },
      {
        type: 'line',
        label: 'Avg Recovery %',
        data: dailyProduction.map((d) => d.avg_recovery_pct),
        borderColor: 'rgba(16, 185, 129, 1)',
        backgroundColor: 'transparent',
        borderWidth: 2,
        pointRadius: 1,
        yAxisID: 'y1'
      }
    ]
  }

  // Chart 2: Produced vs Available Scatter
  const scatterData = {
    datasets: [
      {
        label: 'Normal Shifts (Closure <= 100%)',
        data: prodVsAvail.filter((p) => !p.is_excess).map((p) => ({
          x: p.available_br2,
          y: p.produced_br2,
          plant: p.plant_id,
          date: p.date,
          shift: p.shift,
          rec: p.recovery_pct
        })),
        backgroundColor: 'rgba(6, 182, 212, 0.75)',
        pointRadius: 3.5
      },
      {
        label: 'Excess / Anomaly Shifts (Produced > Theoretical Max)',
        data: prodVsAvail.filter((p) => p.is_excess).map((p) => ({
          x: p.available_br2,
          y: p.produced_br2,
          plant: p.plant_id,
          date: p.date,
          shift: p.shift,
          rec: p.recovery_pct
        })),
        backgroundColor: 'rgba(239, 68, 68, 0.9)',
        pointRadius: 4.5
      },
      {
        type: 'line',
        label: '100% Recovery Line (y = x)',
        data: [{ x: 0, y: 0 }, { x: 100000, y: 100000 }],
        borderColor: 'rgba(245, 158, 11, 0.8)',
        borderWidth: 2,
        borderDash: [6, 6],
        pointRadius: 0,
        fill: false
      }
    ]
  }

  // Chart 3: Monthly Mass Balance Closure Stack
  const closureChartData = {
    labels: closureTrends.map((c) => c.year_month),
    datasets: [
      {
        label: 'Produced Br2 %',
        data: closureTrends.map((c) => c.produced_pct),
        backgroundColor: 'rgba(6, 182, 212, 0.85)',
        borderRadius: 4
      },
      {
        label: 'Effluent Loss %',
        data: closureTrends.map((c) => c.effluent_pct),
        backgroundColor: 'rgba(245, 158, 11, 0.85)',
        borderRadius: 4
      },
      {
        label: 'Unaccounted / Holdup %',
        data: closureTrends.map((c) => Math.max(0, c.unaccounted_pct)),
        backgroundColor: 'rgba(168, 85, 247, 0.85)',
        borderRadius: 4
      }
    ]
  }

  return (
    <div className="space-y-8 pb-16">
      {/* TOP HEADER */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 glass-card p-6 border border-white/10 rounded-2xl">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-500 to-emerald-500 flex items-center justify-center text-slate-950 font-black text-xl shadow-lg shadow-cyan-500/20">
              <i className="fa-solid fa-scale-balanced text-slate-950 text-base"></i>
            </div>
            <div>
              <h1 className="text-xl font-bold text-white tracking-wide flex items-center gap-2">
                Bromine Mass Balance & Production Validation
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                  Phase 3.2 • Chemistry & Stoichiometry Engine
                </span>
              </h1>
              <p className="text-xs text-slate-400 mt-0.5">
                Auditable Shift-Wise Mass Balance, Chlorine Stoichiometric Limits, Effluent Loss & Carryover Analysis
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setShowTelemetryModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium transition-colors shadow-sm"
            title="Open 5-Minute Resolution Telemetry"
          >
            <i className="fa-solid fa-clock-rotate-left text-cyan-400 text-xs"></i>
            <span>5-Min Telemetry</span>
          </button>

          <button
            onClick={handleRecalculate}
            disabled={recalculating}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900/90 border border-cyan-500/40 text-cyan-300 text-xs font-semibold hover:bg-cyan-500/10 hover:border-cyan-400 transition-all shadow-md"
          >
            <i className={`fa-solid fa-arrows-rotate ${recalculating ? 'animate-spin text-cyan-400' : ''}`}></i>
            <span>{recalculating ? 'Recalculating...' : 'Recalculate Mass Balance'}</span>
          </button>
        </div>
      </div>

      {/* NOTIFICATION TOAST */}
      {statusMessage && (
        <div
          className={`px-4 py-3 rounded-xl text-xs font-medium flex items-center justify-between border ${
            statusMessage.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : statusMessage.type === 'error'
              ? 'bg-red-500/10 border-red-500/30 text-red-300'
              : 'bg-cyan-500/10 border-cyan-500/30 text-cyan-300'
          }`}
        >
          <div className="flex items-center gap-2">
            <i
              className={`fa-solid ${
                statusMessage.type === 'success'
                  ? 'fa-circle-check text-emerald-400'
                  : statusMessage.type === 'error'
                  ? 'fa-triangle-exclamation text-red-400'
                  : 'fa-circle-info text-cyan-400'
              }`}
            ></i>
            <span>{statusMessage.text}</span>
          </div>
          <button onClick={() => setStatusMessage(null)} className="text-slate-400 hover:text-white">
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>
      )}

      {/* SECTION 2: MASS BALANCE SUMMARY KPI BANNER */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <div className="glass-card p-4 rounded-xl border border-white/10">
          <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Total Historical Shifts</p>
          <p className="text-2xl font-black text-white mt-1">
            {summary ? summary.total_shifts.toLocaleString() : '...'}
          </p>
          <p className="text-[10px] text-slate-400 mt-1">100% real plant shifts</p>
        </div>

        <div className="glass-card p-4 rounded-xl border border-emerald-500/20 bg-emerald-500/5">
          <p className="text-[11px] font-semibold text-emerald-400 uppercase tracking-wider">Valid Mass Balances</p>
          <p className="text-2xl font-black text-emerald-300 mt-1">
            {summary ? summary.valid_shifts.toLocaleString() : '...'}
          </p>
          <p className="text-[10px] text-emerald-400/80 mt-1">
            {summary ? `${((summary.valid_shifts / summary.total_shifts) * 100).toFixed(1)}% complete records` : '...'}
          </p>
        </div>

        <div className="glass-card p-4 rounded-xl border border-cyan-500/20 bg-cyan-500/5">
          <p className="text-[11px] font-semibold text-cyan-400 uppercase tracking-wider">Mean Mass Closure</p>
          <p className="text-2xl font-black text-cyan-300 mt-1">
            {summary ? `${summary.mean_closure_pct}%` : '...'}
          </p>
          <p className="text-[10px] text-cyan-400/80 mt-1">
            {summary ? `${summary.good_closure_count} balanced shifts` : '...'}
          </p>
        </div>

        <div className="glass-card p-4 rounded-xl border border-purple-500/20 bg-purple-500/5">
          <p className="text-[11px] font-semibold text-purple-400 uppercase tracking-wider">Mean Production Recov.</p>
          <p className="text-2xl font-black text-purple-300 mt-1">
            {summary ? `${summary.mean_recovery_pct}%` : '...'}
          </p>
          <p className="text-[10px] text-purple-400/80 mt-1">
            {summary ? `Mean ${summary.mean_produced_br2_kg.toLocaleString()} kg/shift` : '...'}
          </p>
        </div>

        <div className="glass-card p-4 rounded-xl border border-amber-500/20 bg-amber-500/5">
          <p className="text-[11px] font-semibold text-amber-400 uppercase tracking-wider">Mean Effluent Loss</p>
          <p className="text-2xl font-black text-amber-300 mt-1">
            {summary ? `${summary.mean_effluent_loss_pct}%` : '...'}
          </p>
          <p className="text-[10px] text-amber-400/80 mt-1">
            {summary ? `Mean ${summary.mean_effluent_loss_kg.toLocaleString()} kg/shift` : '...'}
          </p>
        </div>

        <div className="glass-card p-4 rounded-xl border border-red-500/20 bg-red-500/5">
          <p className="text-[11px] font-semibold text-red-400 uppercase tracking-wider">Carryover Triplet Shifts</p>
          <p className="text-2xl font-black text-red-300 mt-1">
            {summary ? summary.carryover_count.toLocaleString() : '...'}
          </p>
          <p className="text-[10px] text-red-400/80 mt-1">Dip → Spike → Dip carryover</p>
        </div>
      </div>

      {/* NAVIGATION TABS */}
      <div className="flex items-center gap-2 border-b border-white/10 pb-1 text-xs">
        {[
          { id: 'shifts', label: '1. Shift Mass Balance Table & Trace', icon: 'fa-table-list' },
          { id: 'production', label: '2. Production Trends & Limits', icon: 'fa-chart-line' },
          { id: 'carryover', label: '3. Time Alignment & Carryover Audit', icon: 'fa-clock-rotate-left' },
          { id: 'targets', label: '4. Multi-Target ML Validation', icon: 'fa-bullseye' },
          { id: 'discovery', label: '5. Schema Discovery & Units', icon: 'fa-database' }
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold transition-all ${
              activeTab === tab.id
                ? 'bg-gradient-to-r from-cyan-500/20 to-emerald-500/20 border border-cyan-500/40 text-cyan-300 shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <i className={`fa-solid ${tab.icon}`}></i>
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: SHIFT MASS BALANCE TABLE & FLOW TRACE */}
      {activeTab === 'shifts' && (
        <div className="space-y-6">
          {/* Filter Bar */}
          <div className="glass-card p-4 rounded-xl border border-white/10 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              {/* Plant Filter */}
              <div className="flex items-center gap-1.5 bg-slate-900/90 px-3 py-1.5 rounded-lg border border-white/10">
                <span className="text-slate-400 font-bold">Plant:</span>
                <select
                  value={selectedPlant}
                  onChange={(e) => { setSelectedPlant(e.target.value); setPage(0); }}
                  className="bg-transparent text-white font-bold focus:outline-none"
                >
                  <option value="ALL" className="bg-slate-900">All Plants</option>
                  {['S-3', 'S-4', 'S-5', 'S-6', 'S-7', 'S-8', 'S-9', 'S-10'].map((p) => (
                    <option key={p} value={p} className="bg-slate-900">{p}</option>
                  ))}
                </select>
              </div>

              {/* Shift Filter */}
              <div className="flex items-center gap-1.5 bg-slate-900/90 px-3 py-1.5 rounded-lg border border-white/10">
                <span className="text-slate-400 font-bold">Shift:</span>
                <select
                  value={selectedShiftFilter}
                  onChange={(e) => { setSelectedShiftFilter(e.target.value); setPage(0); }}
                  className="bg-transparent text-white font-bold focus:outline-none"
                >
                  <option value="ALL" className="bg-slate-900">All Shifts</option>
                  <option value="Shift 1" className="bg-slate-900">Shift 1</option>
                  <option value="Shift 2" className="bg-slate-900">Shift 2</option>
                  <option value="Shift 3" className="bg-slate-900">Shift 3</option>
                </select>
              </div>

              {/* Closure Status Filter */}
              <div className="flex items-center gap-1.5 bg-slate-900/90 px-3 py-1.5 rounded-lg border border-white/10">
                <span className="text-slate-400 font-bold">Closure:</span>
                <select
                  value={selectedClosureStatus}
                  onChange={(e) => { setSelectedClosureStatus(e.target.value); setPage(0); }}
                  className="bg-transparent text-white font-bold focus:outline-none"
                >
                  <option value="ALL" className="bg-slate-900">All Statuses</option>
                  <option value="GOOD_CLOSURE" className="bg-slate-900">Good (90-110%)</option>
                  <option value="UNDER_CLOSED" className="bg-slate-900">Under-Closed (&lt;90%)</option>
                  <option value="OVER_CLOSED" className="bg-slate-900">Over-Closed (&gt;110%)</option>
                </select>
              </div>

              {/* Operating Regime Filter */}
              <div className="flex items-center gap-1.5 bg-slate-900/90 px-3 py-1.5 rounded-lg border border-cyan-500/40">
                <span className="text-cyan-300 font-bold flex items-center gap-1">
                  <i className="fa-solid fa-shield-halved text-cyan-400"></i> Regime:
                </span>
                <select
                  value={selectedRegime}
                  onChange={(e) => { setSelectedRegime(e.target.value); setPage(0); }}
                  className="bg-transparent text-cyan-300 font-bold focus:outline-none cursor-pointer"
                >
                  <option value="STEADY_STATE" className="bg-slate-900">Steady State (Nominal)</option>
                  <option value="ALL_VALID" className="bg-slate-900">All Valid Shifts</option>
                  <option value="CARRYOVER" className="bg-slate-900">Carryover &amp; Drainage</option>
                  <option value="ALL_RECORDS" className="bg-slate-900">All Historical Records</option>
                </select>
              </div>

              {/* High Recovery Only Toggle */}
              <label className="flex items-center gap-2 cursor-pointer bg-slate-900/90 px-3 py-1.5 rounded-lg border border-white/10">
                <input
                  type="checkbox"
                  checked={highRecoveryOnly}
                  onChange={(e) => { setHighRecoveryOnly(e.target.checked); setPage(0); }}
                  className="rounded text-amber-500 focus:ring-0"
                />
                <span className="text-amber-300 font-bold">Recovery &gt; 70% Only</span>
              </label>
            </div>

            <div className="text-xs text-slate-400">
              Showing <span className="text-white font-bold">{shifts.length}</span> of <span className="text-white font-bold">{totalShiftsCount.toLocaleString()}</span> shifts
            </div>
          </div>

          {/* Table & Detail Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Shift Mass Balance Table (7 cols) */}
            <div className="lg:col-span-7 glass-card p-4 rounded-2xl border border-white/10 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center justify-between">
                <span>Shift Mass Balance Audit Log</span>
                <span className="text-[10px] text-slate-500 font-mono">Click a row to trace chemical flow</span>
              </h3>

              <div className="max-h-96 overflow-y-auto rounded-xl border border-white/10 custom-scrollbar">
                <table className="w-full text-left text-xs text-slate-300">
                  <thead className="sticky top-0 bg-slate-900 text-[11px] font-bold text-slate-400 uppercase border-b border-white/10">
                    <tr>
                      <th className="py-2.5 px-3">Date & Shift</th>
                      <th className="py-2.5 px-2">Plant</th>
                      <th className="py-2.5 px-2 text-right">Feed Br (kg)</th>
                      <th className="py-2.5 px-2 text-right">Produced (kg)</th>
                      <th className="py-2.5 px-2 text-right">Effluent (kg)</th>
                      <th className="py-2.5 px-2 text-right">Recovery %</th>
                      <th className="py-2.5 px-2 text-right">Closure %</th>
                      <th className="py-2.5 px-3 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {shifts.map((s) => {
                      const isSelected = selectedShiftKey === s.canonical_shift_id
                      return (
                        <tr
                          key={s.canonical_shift_id}
                          onClick={() => handleSelectShift(s)}
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-cyan-500/20 text-white font-semibold'
                              : 'hover:bg-white/5'
                          }`}
                        >
                          <td className="py-2 px-3">
                            <div className="text-white font-bold">{s.shift_date}</div>
                            <div className="text-[10px] text-slate-400">{s.shift}</div>
                          </td>
                          <td className="py-2 px-2 font-bold text-cyan-300">{s.plant_id}</td>
                          <td className="py-2 px-2 text-right font-mono">{s.available_bromine_recorded.toLocaleString()}</td>
                          <td className="py-2 px-2 text-right font-mono text-emerald-300 font-bold">{s.produced_bromine_recorded.toLocaleString()}</td>
                          <td className="py-2 px-2 text-right font-mono text-amber-300">{s.effluent_loss_recorded.toLocaleString()}</td>
                          <td className={`py-2 px-2 text-right font-mono font-bold ${s.production_recovery_pct > 70 ? 'text-amber-400' : 'text-slate-200'}`}>
                            {s.production_recovery_pct}%
                          </td>
                          <td className="py-2 px-2 text-right font-mono font-bold text-cyan-300">{s.mass_balance_closure_pct}%</td>
                          <td className="py-2 px-3 text-center">
                            <span className={`text-[9px] px-2 py-0.5 rounded font-bold ${
                              s.closure_status === 'GOOD_CLOSURE'
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                : s.closure_status === 'UNDER_CLOSED'
                                ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                                : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                            }`}>
                              {s.closure_status === 'GOOD_CLOSURE' ? 'BALANCED' : s.closure_status === 'UNDER_CLOSED' ? 'HOLDUP' : 'CARRYOVER'}
                            </span>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="flex items-center justify-between text-xs pt-2 border-t border-white/5">
                <button
                  disabled={page === 0}
                  onClick={() => setPage(page - 1)}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 border border-white/10 text-slate-300 disabled:opacity-30"
                >
                  <i className="fa-solid fa-chevron-left mr-1"></i> Previous
                </button>
                <span className="text-slate-400">Page {page + 1} of {Math.max(1, Math.ceil(totalShiftsCount / pageSize))}</span>
                <button
                  disabled={(page + 1) * pageSize >= totalShiftsCount}
                  onClick={() => setPage(page + 1)}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 border border-white/10 text-slate-300 disabled:opacity-30"
                >
                  Next <i className="fa-solid fa-chevron-right ml-1"></i>
                </button>
              </div>
            </div>

            {/* Shift Detail Flow Trace (5 cols) */}
            <div className="lg:col-span-5 glass-card p-5 rounded-2xl border border-white/10 space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                <i className="fa-solid fa-diagram-project text-cyan-400"></i>
                Physical Mass Flow & Stoichiometry Trace
              </h3>

              {shiftDetail && shiftDetail.current && (
                <div className="space-y-4 text-xs">
                  {/* Shift Badge Header */}
                  <div className="flex items-center justify-between p-3 rounded-xl bg-slate-900/90 border border-white/10">
                    <div>
                      <span className="text-base font-black text-white">{shiftDetail.current.plant_id}</span>
                      <span className="text-slate-400 ml-2">{shiftDetail.current.shift_date} ({shiftDetail.current.shift})</span>
                    </div>
                    <span className={`text-[10px] px-2.5 py-1 rounded-full font-bold border ${
                      shiftDetail.current.validation.closure_status === 'GOOD_CLOSURE'
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                        : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                    }`}>
                      Closure: {shiftDetail.current.outputs.mass_balance_closure_pct}%
                    </span>
                  </div>

                  {/* Flow Diagram */}
                  <div className="space-y-2">
                    {/* Node 1: Raw Bittern & Feed */}
                    <div className="p-3 rounded-xl bg-slate-900/60 border border-cyan-500/30">
                      <div className="text-[10px] uppercase font-bold text-cyan-400">1. Raw Feed Input (Bittern)</div>
                      <div className="flex justify-between items-baseline mt-1">
                        <span className="text-slate-300 font-mono">{shiftDetail.current.inputs.bittern_input_m3.toLocaleString()} m³ @ {shiftDetail.current.inputs.bittern_gpl} g/L</span>
                        <span className="text-white font-black text-sm">{shiftDetail.current.inputs.available_bromine_recorded_kg.toLocaleString()} kg Br₂</span>
                      </div>
                      <div className="text-[9px] text-slate-500 mt-1 font-mono">{shiftDetail.current.inputs.formula_used}</div>
                    </div>

                    {/* Node 2: Chlorine Limit */}
                    <div className="p-3 rounded-xl bg-slate-900/60 border border-blue-500/30">
                      <div className="text-[10px] uppercase font-bold text-blue-400">2. Chlorine Stoichiometric Limit (Cl₂ + 2Br⁻ → Br₂ + 2Cl⁻)</div>
                      <div className="flex justify-between items-baseline mt-1">
                        <span className="text-slate-300 font-mono">Cl₂: {shiftDetail.current.inputs.chlorine_input_kg.toLocaleString()} kg</span>
                        <span className="text-blue-300 font-bold">Max Possible: {shiftDetail.current.inputs.bromine_from_chlorine_limit_kg.toLocaleString()} kg Br₂</span>
                      </div>
                    </div>

                    {/* Arrow Down */}
                    <div className="flex justify-center text-slate-500 text-xs py-0.5">
                      <i className="fa-solid fa-arrow-down"></i>
                    </div>

                    {/* Node 3: Outputs Distribution */}
                    <div className="grid grid-cols-3 gap-2">
                      <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-center">
                        <div className="text-[9px] text-emerald-400 font-bold uppercase">Produced (HPL)</div>
                        <div className="text-xs font-black text-white mt-0.5">{shiftDetail.current.outputs.produced_bromine_kg.toLocaleString()} kg</div>
                        <div className="text-[10px] text-emerald-300 font-bold mt-0.5">{shiftDetail.current.outputs.produced_recovery_pct}%</div>
                      </div>

                      <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-center">
                        <div className="text-[9px] text-amber-400 font-bold uppercase">Effluent Loss</div>
                        <div className="text-xs font-black text-white mt-0.5">{shiftDetail.current.outputs.effluent_loss_kg.toLocaleString()} kg</div>
                        <div className="text-[10px] text-amber-300 font-bold mt-0.5">{shiftDetail.current.outputs.effluent_loss_pct}%</div>
                      </div>

                      <div className="p-2.5 rounded-xl bg-purple-500/10 border border-purple-500/30 text-center">
                        <div className="text-[9px] text-purple-400 font-bold uppercase">Unaccounted / Holdup</div>
                        <div className="text-xs font-black text-white mt-0.5">{shiftDetail.current.outputs.unaccounted_bromine_kg.toLocaleString()} kg</div>
                        <div className="text-[10px] text-purple-300 font-bold mt-0.5">{shiftDetail.current.outputs.unaccounted_loss_pct}%</div>
                      </div>
                    </div>
                  </div>

                  {/* 3-Shift Carryover Window */}
                  {shiftDetail.three_shift_window && (
                    <div className="p-3 rounded-xl bg-slate-900/80 border border-white/10 space-y-2">
                      <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">3-Shift Carryover Sequence Window</div>
                      <div className="grid grid-cols-3 gap-2 text-center text-[10px]">
                        <div className="p-2 rounded-lg bg-slate-950/80 border border-white/5">
                          <div className="text-slate-500">Prev Shift (N-1)</div>
                          <div className="font-bold text-white mt-0.5">{shiftDetail.three_shift_window.previous_shift ? `${shiftDetail.three_shift_window.previous_shift.recovery_pct}%` : 'N/A'}</div>
                        </div>
                        <div className="p-2 rounded-lg bg-cyan-500/15 border border-cyan-500/30">
                          <div className="text-cyan-300 font-bold">Current (N)</div>
                          <div className="font-black text-white mt-0.5">{shiftDetail.current.outputs.produced_recovery_pct}%</div>
                        </div>
                        <div className="p-2 rounded-lg bg-slate-950/80 border border-white/5">
                          <div className="text-slate-500">Next Shift (N+1)</div>
                          <div className="font-bold text-white mt-0.5">{shiftDetail.three_shift_window.next_shift ? `${shiftDetail.three_shift_window.next_shift.recovery_pct}%` : 'N/A'}</div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Validation Notes */}
                  <div className="text-[10px] text-slate-400 p-2.5 rounded-lg bg-slate-900 border border-white/5">
                    <span className="font-bold text-slate-300">Audit Notes: </span>
                    {shiftDetail.current.validation.validation_notes}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PRODUCTION TRENDS & LIMITS */}
      {activeTab === 'production' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Daily Production Chart */}
            <ChartCard
              title="Daily Commercial Bromine Production (kg Br2 Produced)"
              icon="fa-solid fa-chart-column text-cyan-400"
              className="glass-card p-5 rounded-2xl border border-white/10 space-y-3"
              chartHeight="h-72"
            >
              <Bar
                data={dailyChartData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  scales: {
                    y: { title: { display: true, text: 'Bromine Produced (kg)', color: '#94a3b8' } },
                    y1: { type: 'linear', position: 'right', title: { display: true, text: 'Recovery %', color: '#94a3b8' }, min: 0, max: 100, grid: { display: false } }
                  }
                }}
              />
            </ChartCard>

            {/* Produced vs Available Scatter */}
            <ChartCard
              title="Produced Bromine vs Available Feed (kg)"
              icon="fa-solid fa-chart-line text-emerald-400"
              className="glass-card p-5 rounded-2xl border border-white/10 space-y-3"
              chartHeight="h-72"
            >
              <Scatter
                data={scatterData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  scales: {
                    x: { title: { display: true, text: 'Available Bromine (kg Br2 in Bittern)', color: '#94a3b8' } },
                    y: { title: { display: true, text: 'Produced Bromine (kg Br2)', color: '#94a3b8' } }
                  }
                }}
              />
            </ChartCard>

            {/* Monthly Mass Balance Closure Stack */}
            <ChartCard
              title="Monthly Mass Distribution (Produced % vs Effluent Loss % vs Unaccounted %)"
              icon="fa-solid fa-layer-group text-purple-400"
              className="glass-card p-5 rounded-2xl border border-white/10 space-y-3 lg:col-span-2"
              chartHeight="h-64"
            >
              <Bar
                data={closureChartData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  scales: {
                    x: { stacked: true },
                    y: { stacked: true, title: { display: true, text: 'Mass Fraction %', color: '#94a3b8' }, min: 0, max: 120 }
                  }
                }}
              />
            </ChartCard>
          </div>
        </div>
      )}

      {/* TAB 3: TIME ALIGNMENT & CARRYOVER AUDIT */}
      {activeTab === 'carryover' && (
        <div className="space-y-6">
          {/* Correlation Scenarios */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(timeAlignment?.scenarios || []).map((sc) => (
              <div key={sc.scenario_id} className="glass-card p-5 rounded-2xl border border-white/10 space-y-2">
                <div className="text-[11px] font-bold text-cyan-400 uppercase">{sc.name}</div>
                <div className="text-2xl font-black text-white mt-1">r = {sc.pearson_correlation}</div>
                <div className="text-[10px] text-slate-400">{sc.description}</div>
                <div className="pt-2 text-[10px] font-bold text-emerald-400">{sc.verdict}</div>
              </div>
            ))}
          </div>

          {/* Carryover Triplets Table */}
          <div className="glass-card p-5 rounded-2xl border border-white/10 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              High Recovery Carryover Audit (Dip → Spike → Dip Pattern Sample)
            </h4>
            <div className="max-h-80 overflow-y-auto rounded-xl border border-white/10 custom-scrollbar">
              <table className="w-full text-left text-xs text-slate-300">
                <thead className="sticky top-0 bg-slate-900 text-[11px] font-bold text-slate-400 uppercase border-b border-white/10">
                  <tr>
                    <th className="py-2.5 px-3">Date & Shift</th>
                    <th className="py-2.5 px-2">Plant</th>
                    <th className="py-2.5 px-2 text-right">Prev Shift Rec %</th>
                    <th className="py-2.5 px-2 text-right text-amber-400 font-bold">Spike Shift Rec %</th>
                    <th className="py-2.5 px-2 text-right">Next Shift Rec %</th>
                    <th className="py-2.5 px-3 text-center">Carryover Flag</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {(timeAlignment?.carryover_triplets_sample || []).map((tr, idx) => (
                    <tr key={idx} className="hover:bg-white/5">
                      <td className="py-2 px-3 font-semibold text-white">{tr.shift_date} ({tr.shift})</td>
                      <td className="py-2 px-2 font-bold text-cyan-300">{tr.plant_id}</td>
                      <td className="py-2 px-2 text-right font-mono">{tr.prev_recovery_pct}%</td>
                      <td className="py-2 px-2 text-right font-mono font-bold text-amber-300">{tr.curr_recovery_pct}%</td>
                      <td className="py-2 px-2 text-right font-mono">{tr.next_recovery_pct}%</td>
                      <td className="py-2 px-3 text-center">
                        <span className={`text-[9px] px-2 py-0.5 rounded font-bold ${tr.is_dip_spike_dip ? 'bg-red-500/20 text-red-300 border border-red-500/30' : 'bg-slate-800 text-slate-400'}`}>
                          {tr.is_dip_spike_dip ? 'DIP-SPIKE-DIP CARRYOVER' : 'HIGH RECOVERY'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: MULTI-TARGET ML VALIDATION */}
      {activeTab === 'targets' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {(targetEvaluation?.target_comparisons || []).map((tc) => (
              <div key={tc.target_id} className="glass-card p-5 rounded-2xl border border-white/10 space-y-4">
                <div className="flex items-center justify-between border-b border-white/5 pb-2">
                  <h4 className="text-xs font-bold text-white uppercase">{tc.target_name}</h4>
                  <span className={`text-[9px] px-2 py-0.5 rounded font-bold ${tc.ml_model.beats_baseline ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'}`}>
                    {tc.scientific_verdict}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-2.5 rounded-xl bg-slate-900/60 border border-white/5">
                    <div className="text-[10px] text-slate-400">Random Forest ML MAE</div>
                    <div className="text-base font-black text-cyan-300 mt-0.5">{tc.ml_model.test_mae} {tc.unit}</div>
                    <div className="text-[9px] text-slate-500">Test RMSE: {tc.ml_model.test_rmse}</div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-900/60 border border-white/5">
                    <div className="text-[10px] text-slate-400">Global Mean Baseline MAE</div>
                    <div className="text-base font-black text-slate-200 mt-0.5">{tc.baselines.global_mean.mae} {tc.unit}</div>
                    <div className="text-[9px] text-slate-500">Plant Mean MAE: {tc.baselines.plant_mean.mae}</div>
                  </div>
                </div>

                <p className="text-[11px] text-slate-400 leading-relaxed">
                  <span className="font-bold text-slate-300">Physical Meaning: </span>
                  {tc.physical_meaning}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: SCHEMA DISCOVERY & UNITS */}
      {activeTab === 'discovery' && (
        <div className="space-y-6">
          <div className="glass-card p-6 rounded-2xl border border-white/10 space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Database Discovery & Chemistry Feasibility Matrix
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              {Object.entries(discoveryReport?.feasibility || {}).map(([k, v]) => (
                <div key={k} className="p-4 rounded-xl bg-slate-900/80 border border-white/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white uppercase">{k.replace(/_/g, ' ')}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                      {v.status}
                    </span>
                  </div>
                  <div className="text-[11px] text-cyan-300 font-mono">{v.formula}</div>
                  <div className="text-[10px] text-slate-400">{v.validation}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Universal 5-Min Telemetry Modal */}
      <Telemetry5MinModal
        isOpen={showTelemetryModal}
        onClose={() => setShowTelemetryModal(false)}
        initialDate={dateTo || dateFrom || '2026-04-15'}
        initialPlant={selectedPlant !== 'ALL' ? selectedPlant : 'S-3'}
      />
    </div>
  )
}
