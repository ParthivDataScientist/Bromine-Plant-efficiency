import React, { useState, useEffect } from 'react'
import Telemetry5MinModal from '../components/Telemetry5MinModal'
import { useFilters } from '../context/FilterContext'

import {
  PARAM_CATEGORIES,
  BATCH_COLORS,
  FLOW_SUBGROUPS,
} from './rca/constants'

import RcaCohortKpiCards from './rca/RcaCohortKpiCards'
import RcaPerformanceTrendChart from './rca/RcaPerformanceTrendChart'
import RcaEventsTable from './rca/RcaEventsTable'
import RcaParameterBenchmarkSection from './rca/RcaParameterBenchmarkSection'
import DeepRcaSection from './rca/DeepRcaSection'
import GeminiAiSection from './rca/GeminiAiSection'
import TraceabilityModal from './rca/TraceabilityModal'
import GeminiApiKeyModal from './rca/GeminiApiKeyModal'

export default function RcaPage() {
  const { filters, setFilters } = useFilters()

  // Multi-select Cohort Filters: Array of selected cohorts (e.g. ['WORST', 'BASELINE', 'BEST'])
  const [selectedCohorts, setSelectedCohorts] = useState(['WORST', 'BASELINE', 'BEST'])
  const [selectedTableCohort, setSelectedTableCohort] = useState('ALL')
  const [overviewData, setOverviewData] = useState(null)
  const [perfData, setPerfData] = useState(null)
  const [eventsData, setEventsData] = useState(null)
  const [selectedEvent, setSelectedEvent] = useState(null)
  const [analysisData, setAnalysisData] = useState(null)
  const [selectedParamId, setSelectedParamId] = useState('bittern_flow')
  const [scatterData, setScatterData] = useState(null)
  const [traceabilityRecords, setTraceabilityRecords] = useState(null)
  const [showTraceModal, setShowTraceModal] = useState(false)
  const [showTelemetryModal, setShowTelemetryModal] = useState(false)
  const [loading, setLoading] = useState(true)
  const [analysisLoading, setAnalysisLoading] = useState(false)
  const [scatterLoading, setScatterLoading] = useState(false)
  const [traceLoading, setTraceLoading] = useState(false)
  const [error, setError] = useState(null)
  const [scatterYearFilter, setScatterYearFilter] = useState('ALL')

  // Section 2: Cohort Parameter Explorer States
  const [cohortParamCategory, setCohortParamCategory] = useState('Flows & Consumptions')
  const [cohortFlowSubGroup, setCohortFlowSubGroup] = useState('ALL')
  const [selectedCohortFilter, setSelectedCohortFilter] = useState('ALL')
  const [selectedRegime, setSelectedRegime] = useState('STEADY_STATE')
  const [selectedGpl, setSelectedGpl] = useState('All')
  const [cohortCompareMode, setCohortCompareMode] = useState('INDIVIDUAL_BATCHES')
  const [selectedWorstBatchLimit, setSelectedWorstBatchLimit] = useState(9)
  const [batchFocusParam, setBatchFocusParam] = useState('ALL')
  const [cohortDistributionData, setCohortDistributionData] = useState(null)
  const [cohortDistLoading, setCohortDistLoading] = useState(false)

  // Gemini AI State
  const [aiLoading, setAiLoading] = useState(false)
  const [aiAnalysis, setAiAnalysis] = useState(null)
  const [aiAnalysisScope, setAiAnalysisScope] = useState('ALL_WORST')
  const [aiActiveTab, setAiActiveTab] = useState('ALL')
  const [aiError, setAiError] = useState(null)
  const [aiApiKey, setAiApiKey] = useState(() => localStorage.getItem('GEMINI_API_KEY') || '')
  const [showApiKeyModal, setShowApiKeyModal] = useState(false)
  const [copiedReport, setCopiedReport] = useState(false)
  const [isDeepRcaExpanded, setIsDeepRcaExpanded] = useState(false)
  const [perfViewMode, setPerfViewMode] = useState('SHIFT')

  const getCohortFilterParam = (cohorts) => {
    if (!cohorts || cohorts.length === 0 || cohorts.length === 3) return 'ALL'
    return cohorts.join(',')
  }

  const fetchCohortDistribution = (customFilters = filters, regime = selectedRegime, category = cohortParamCategory) => {
    setCohortDistLoading(true)
    const query = new URLSearchParams(customFilters).toString()
    fetch(`/api/rca/cohort-parameter-distribution?${query}&regime=${regime}&category=${encodeURIComponent(category)}`)
      .then(res => {
        if (!res.ok) throw new Error('Failed to load cohort distributions')
        return res.json()
      })
      .then(d => {
        setCohortDistributionData(d)
        setCohortDistLoading(false)
      })
      .catch(err => {
        console.error('Cohort distribution fetch error:', err)
        setCohortDistLoading(false)
      })
  }

  const fetchOverviewAndEvents = (customRegime = selectedRegime, customViewMode = perfViewMode) => {
    setLoading(true)
    setError(null)
    const query = new URLSearchParams(filters).toString()
    const cohortParam = getCohortFilterParam(selectedCohorts)

    Promise.all([
      fetch(`/api/rca/overview?${query}&regime=${customRegime}`).then(res => res.json()),
      fetch(`/api/rca/performance?${query}&cohort_filter=${cohortParam}&regime=${customRegime}&view_mode=${customViewMode}`).then(res => res.json()),
      fetch(`/api/rca/events?${query}&cohort=${selectedTableCohort}&regime=${customRegime}`).then(res => res.json())
    ])
      .then(([overview, perf, events]) => {
        if (overview.error) throw new Error(overview.error)
        setOverviewData(overview)
        setPerfData(perf)
        setEventsData(events)

        if (events.events && events.events.length > 0) {
          const currentExists = selectedEvent && events.events.some(
            e => e.plant_id === selectedEvent.plant_id && e.date === selectedEvent.date && e.shift === selectedEvent.shift
          )
          if (!currentExists) {
            const first = events.events[0]
            setSelectedEvent(first)
            fetchEventAnalysis(first.plant_id, first.date, first.shift)
          }
        } else {
          setSelectedEvent(null)
          setAnalysisData(null)
        }
        setLoading(false)
      })
      .catch(err => {
        console.error('RCA Fetch Error:', err)
        setError(err.message || 'Failed to load RCA data from database.')
        setLoading(false)
      })

    fetchCohortDistribution(filters, customRegime, cohortParamCategory, selectedGpl)
  }

  const fetchPerformanceOnly = (cohorts = selectedCohorts, viewMode = perfViewMode) => {
    const query = new URLSearchParams(filters).toString()
    const cohortParam = getCohortFilterParam(cohorts)
    fetch(`/api/rca/performance?${query}&cohort_filter=${cohortParam}&regime=${selectedRegime}&view_mode=${viewMode}`)
      .then(res => res.json())
      .then(perf => {
        setPerfData(perf)
      })
      .catch(err => console.error('Performance fetch error:', err))
  }

  const handlePerfViewModeChange = (mode) => {
    setPerfViewMode(mode)
    fetchPerformanceOnly(selectedCohorts, mode)
  }

  const fetchEventsOnly = (cohort = selectedTableCohort) => {
    const query = new URLSearchParams(filters).toString()
    fetch(`/api/rca/events?${query}&cohort=${cohort}&regime=${selectedRegime}`)
      .then(res => res.json())
      .then(events => {
        setEventsData(events)
        if (events.events && events.events.length > 0) {
          const currentExists = selectedEvent && events.events.some(
            e => e.plant_id === selectedEvent.plant_id && e.date === selectedEvent.date && e.shift === selectedEvent.shift
          )
          if (!currentExists) {
            const first = events.events[0]
            setSelectedEvent(first)
            fetchEventAnalysis(first.plant_id, first.date, first.shift)
          }
        }
      })
      .catch(err => console.error('Events fetch error:', err))
  }

  const handleTableCohortChange = (cohort) => {
    setSelectedTableCohort(cohort)
    fetchEventsOnly(cohort)
  }

  const handleCohortToggle = (cohort) => {
    let next
    if (selectedCohorts.includes(cohort)) {
      if (selectedCohorts.length === 1) return
      next = selectedCohorts.filter(c => c !== cohort)
    } else {
      next = [...selectedCohorts, cohort]
    }
    setSelectedCohorts(next)
    fetchPerformanceOnly(next, perfViewMode)
  }

  const handleSelectAllCohorts = () => {
    const all = ['WORST', 'BASELINE', 'BEST']
    setSelectedCohorts(all)
    fetchPerformanceOnly(all, perfViewMode)
  }

  const fetchEventAnalysis = (plant_id, date, shift) => {
    setAnalysisLoading(true)
    fetch(`/api/rca/event/${plant_id}/${date}/${encodeURIComponent(shift)}/analysis`)
      .then(res => {
        if (!res.ok) throw new Error('Event analysis not found in database')
        return res.json()
      })
      .then(data => {
        setAnalysisData(data)
        if (data.parameter_ranking && data.parameter_ranking.length > 0) {
          const topParam = data.parameter_ranking[0].id
          setSelectedParamId(topParam)
          fetchScatter(plant_id, date, shift, topParam)
        }
        setAnalysisLoading(false)
      })
      .catch(err => {
        console.error('Event Analysis Error:', err)
        setAnalysisLoading(false)
      })
  }

  const fetchScatter = (plant_id, date, shift, paramId) => {
    setScatterLoading(true)
    fetch(`/api/rca/event/${plant_id}/${date}/${encodeURIComponent(shift)}/scatter?parameter_id=${paramId}`)
      .then(res => res.json())
      .then(data => {
        setScatterData(data)
        setScatterLoading(false)
      })
      .catch(err => {
        console.error('Scatter Fetch Error:', err)
        setScatterLoading(false)
      })
  }

  const handleSelectEvent = (ev) => {
    setSelectedEvent(ev)
    fetchEventAnalysis(ev.plant_id, ev.date, ev.shift)
  }

  const handleSelectParam = (paramId) => {
    setSelectedParamId(paramId)
    if (selectedEvent) {
      fetchScatter(selectedEvent.plant_id, selectedEvent.date, selectedEvent.shift, paramId)
    }
  }

  const handleOpenTraceability = (cohort = 'ALL') => {
    setTraceLoading(true)
    setShowTraceModal(true)
    const query = new URLSearchParams(filters).toString()
    fetch(`/api/rca/records?${query}&cohort=${cohort}&limit=150&regime=${selectedRegime}&gpl=${selectedGpl}`)
      .then(res => res.json())
      .then(data => {
        setTraceabilityRecords(data)
        setTraceLoading(false)
      })
      .catch(err => {
        console.error('Traceability Fetch Error:', err)
        setTraceLoading(false)
      })
  }

  const handleGenerateAI = (scope = 'ALL_WORST', customKey = null) => {
    setAiLoading(true)
    setAiError(null)

    const keyToUse = customKey || aiApiKey || ''
    const query = new URLSearchParams(filters).toString()

    const payload = {
      api_key: keyToUse,
      analysis_scope: scope,
      regime: selectedRegime,
      cohort: 'WORST',
      plant_id: selectedEvent?.plant_id,
      event_date: selectedEvent?.date,
      shift: selectedEvent?.shift
    }

    const endpoint = scope === 'SINGLE_EVENT' && selectedEvent
      ? `/api/rca/event/${selectedEvent.plant_id}/${selectedEvent.date}/${encodeURIComponent(selectedEvent.shift)}/ai-analysis?${query}`
      : `/api/rca/ai-cohort-analysis?${query}&regime=${selectedRegime}&scope=${scope}`

    fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(res => {
        if (!res.ok) {
          return res.json().then(errData => {
            throw new Error(errData.detail || errData.error || 'Failed to generate AI analysis')
          })
        }
        return res.json()
      })
      .then(data => {
        setAiAnalysis(data)
        setAiLoading(false)
      })
      .catch(err => {
        console.error('AI Analysis Error:', err)
        setAiError(err.message)
        setAiLoading(false)
      })
  }

  const handleSaveApiKey = (key) => {
    setAiApiKey(key)
    localStorage.setItem('GEMINI_API_KEY', key)
    setShowApiKeyModal(false)
    if (key) {
      handleGenerateAI(aiAnalysisScope || 'ALL_WORST', key)
    }
  }

  const handleCopyReport = () => {
    if (!aiAnalysis) return
    const text = `
=== GEMINI AI ROOT CAUSE ANALYSIS ===
Scope: ${aiAnalysisScope} | Regime: ${selectedRegime}
Model: ${aiAnalysis.model_used || 'Gemini Flash'}

HEADLINE:
${(aiAnalysis.headline || '').replace(/\*/g, '')}

PRIMARY ROOT CAUSE:
${(aiAnalysis.fundamental_root_cause || aiAnalysis.primary_root_cause || '').replace(/\*/g, '')}

EXECUTIVE SUMMARY:
${(aiAnalysis.executive_summary || '').replace(/\*/g, '')}

ACTIONABLE RECOMMENDATIONS:
${(aiAnalysis.actionable_recommendations || []).map((r, i) => `${i + 1}. ${r.replace(/\*/g, '')}`).join('\n')}
`
    navigator.clipboard.writeText(text.trim())
    setCopiedReport(true)
    setTimeout(() => setCopiedReport(false), 2500)
  }

  useEffect(() => {
    fetchOverviewAndEvents()
  }, [filters])

  useEffect(() => {
    fetchCohortDistribution(filters, selectedRegime, cohortParamCategory, selectedGpl)
  }, [cohortParamCategory, selectedRegime, selectedGpl])

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[450px]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-xs text-slate-400 font-medium">Computing Statistical RCA Cohorts from MySQL Database...</p>
        </div>
      </div>
    )
  }

  if (error || !overviewData) {
    return (
      <div className="flex items-center justify-center min-h-[450px]">
        <div className="glass-card p-6 max-w-md w-full text-center space-y-4 border border-rose-500/30">
          <div className="w-12 h-12 rounded-full bg-rose-500/10 text-rose-400 flex items-center justify-center mx-auto text-xl">
            <i className="fa-solid fa-triangle-exclamation"></i>
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-200">RCA Analysis Unavailable</h3>
            <p className="text-xs text-rose-400 mt-1">{error || 'No historical data available for selected filter criteria.'}</p>
          </div>
          <button 
            onClick={fetchOverviewAndEvents} 
            className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg text-xs font-semibold transition-all cursor-pointer">
            <i className="fa-solid fa-rotate-right mr-2"></i>Retry
          </button>
        </div>
      </div>
    )
  }

  const { thresholds, cohort_summary } = overviewData

  // Parameter Distribution Computations for Section 2
  const activeCohortCategoryObj = PARAM_CATEGORIES.find(c => c.id === cohortParamCategory) || PARAM_CATEGORIES[0]
  let activeCohortMetrics = activeCohortCategoryObj.metrics
  if (cohortParamCategory === 'Flows & Consumptions' && cohortFlowSubGroup !== 'ALL') {
    const sub = FLOW_SUBGROUPS.find(s => s.id === cohortFlowSubGroup)
    if (sub?.ids) {
      activeCohortMetrics = activeCohortCategoryObj.metrics.filter(m => sub.ids.includes(m.id))
    }
  }

  const cohortParamsMap = {}
  if (cohortDistributionData?.parameters) {
    cohortDistributionData.parameters.forEach(p => {
      cohortParamsMap[p.id] = p
    })
  }

  const allWorstBatches = (cohortDistributionData?.batches || []).filter(b => b.classification === 'WORST')
  const activeWorstBatches = allWorstBatches.slice(0, selectedWorstBatchLimit === 'ALL' ? allWorstBatches.length : Number(selectedWorstBatchLimit))

  const cohortDatasets = []
  let chartLabels = []

  if (cohortCompareMode === 'INDIVIDUAL_BATCHES') {
    if (batchFocusParam === 'ALL') {
      chartLabels = activeCohortMetrics.map(m => m.name)

      activeWorstBatches.forEach((b, idx) => {
        const batchData = activeCohortMetrics.map(m => {
          const val = b.params ? b.params[m.id] : b[m.id]
          return val !== undefined && val !== null ? Number(val) : 0
        })

        const color = BATCH_COLORS[idx % BATCH_COLORS.length]
        cohortDatasets.push({
          label: `${b.plant_id} (${b.date.slice(5)} ${b.shift.replace('Shift ', 'S')}) — ${b.recovery_pct}% Rec`,
          data: batchData,
          backgroundColor: color,
          borderColor: color.replace('0.85', '1'),
          borderWidth: 1.2,
          borderRadius: 3
        })
      })

      cohortDatasets.push({
        label: `Baseline Benchmark Standard (Cohort Average, N=${cohortDistributionData?.counts?.baseline || overviewData?.cohort_summary?.baseline_count || 0} Shifts)`,
        data: activeCohortMetrics.map(m => cohortParamsMap[m.id]?.stats?.baseline?.mean ?? 0),
        backgroundColor: 'rgba(6, 182, 212, 0.3)',
        borderColor: '#06b6d4',
        borderWidth: 1.5,
        borderDash: [4, 4],
        borderRadius: 3
      })

      cohortDatasets.push({
        label: `Best Batches Golden Benchmark (Cohort Average, N=${cohortDistributionData?.counts?.best || overviewData?.cohort_summary?.best_count || 0} Shifts)`,
        data: activeCohortMetrics.map(m => cohortParamsMap[m.id]?.stats?.best?.mean ?? 0),
        backgroundColor: 'rgba(16, 185, 129, 0.35)',
        borderColor: '#10b981',
        borderWidth: 1.8,
        borderDash: [4, 4],
        borderRadius: 3
      })
    } else {
      const focusedMetric = activeCohortMetrics.find(m => m.id === batchFocusParam) || activeCohortMetrics[0]
      chartLabels = activeWorstBatches.map(b => `${b.plant_id} (${b.date.slice(5)} ${b.shift.replace('Shift ', 'S')})`)

      const batchValues = activeWorstBatches.map(b => {
        const val = b.params ? b.params[focusedMetric.id] : b[focusedMetric.id]
        return val !== undefined && val !== null ? Number(val) : 0
      })

      cohortDatasets.push({
        label: `${focusedMetric.name} (${focusedMetric.unit})`,
        data: batchValues,
        backgroundColor: activeWorstBatches.map((_, i) => BATCH_COLORS[i % BATCH_COLORS.length]),
        borderWidth: 1.5,
        borderRadius: 4
      })

      const baselineVal = cohortParamsMap[focusedMetric.id]?.stats?.baseline?.mean ?? 0
      cohortDatasets.push({
        type: 'line',
        label: `Baseline Benchmark Standard (Cohort Average: ${baselineVal.toFixed(2)} ${focusedMetric.unit}, N=${cohortDistributionData?.counts?.baseline || overviewData?.cohort_summary?.baseline_count || 0} Shifts)`,
        data: activeWorstBatches.map(() => baselineVal),
        borderColor: '#06b6d4',
        borderWidth: 2,
        borderDash: [6, 6],
        pointRadius: 3,
        pointBackgroundColor: '#06b6d4',
        fill: false
      })

      const bestVal = cohortParamsMap[focusedMetric.id]?.stats?.best?.mean ?? 0
      cohortDatasets.push({
        type: 'line',
        label: `Best Batches Golden Benchmark (Cohort Average: ${bestVal.toFixed(2)} ${focusedMetric.unit}, N=${cohortDistributionData?.counts?.best || overviewData?.cohort_summary?.best_count || 0} Shifts)`,
        data: activeWorstBatches.map(() => bestVal),
        borderColor: '#10b981',
        borderWidth: 2.5,
        borderDash: [4, 4],
        pointRadius: 3,
        pointBackgroundColor: '#10b981',
        fill: false
      })
    }
  } else {
    chartLabels = activeCohortMetrics.map(m => m.name)

    if (selectedCohortFilter === 'ALL') {
      const worstData = []
      const baseData = []
      const bestData = []

      activeCohortMetrics.forEach(m => {
        const pStat = cohortParamsMap[m.id]?.stats
        worstData.push(pStat ? pStat.worst.mean : 0)
        baseData.push(pStat ? pStat.baseline.mean : 0)
        bestData.push(pStat ? pStat.best.mean : 0)
      })

      cohortDatasets.push(
        {
          label: `Worst Batches Avg (${cohortDistributionData?.counts?.worst || overviewData?.cohort_summary?.worst_count || 0} Batches)`,
          data: worstData,
          backgroundColor: 'rgba(244, 63, 94, 0.85)',
          borderColor: '#f43f5e',
          borderWidth: 1.5,
          borderRadius: 4
        },
        {
          label: `Baseline Benchmark Avg (${cohortDistributionData?.counts?.baseline || overviewData?.cohort_summary?.baseline_count || 0} Batches)`,
          data: baseData,
          backgroundColor: 'rgba(6, 182, 212, 0.85)',
          borderColor: '#06b6d4',
          borderWidth: 1.5,
          borderRadius: 4
        },
        {
          label: `Good / Best Batches Avg (${cohortDistributionData?.counts?.best || overviewData?.cohort_summary?.best_count || 0} Batches)`,
          data: bestData,
          backgroundColor: 'rgba(16, 185, 129, 0.85)',
          borderColor: '#10b981',
          borderWidth: 1.5,
          borderRadius: 4
        }
      )
    } else {
      const selectedCohortKey = selectedCohortFilter.toLowerCase()
      const cohortColor = selectedCohortFilter === 'WORST' ? '#f43f5e' : (selectedCohortFilter === 'BEST' ? '#10b981' : '#06b6d4')
      const cohortBg = selectedCohortFilter === 'WORST' ? 'rgba(244, 63, 94, 0.85)' : (selectedCohortFilter === 'BEST' ? 'rgba(16, 185, 129, 0.85)' : 'rgba(6, 182, 212, 0.85)')
      
      const cohortMeans = []
      const baselineMeans = []

      activeCohortMetrics.forEach(m => {
        const pStat = cohortParamsMap[m.id]?.stats
        cohortMeans.push(pStat ? (pStat[selectedCohortKey]?.mean ?? 0) : 0)
        baselineMeans.push(pStat ? (pStat.baseline?.mean ?? 0) : 0)
      })

      cohortDatasets.push({
        label: `${selectedCohortFilter} Cohort Mean`,
        data: cohortMeans,
        backgroundColor: cohortBg,
        borderColor: cohortColor,
        borderWidth: 1.5,
        borderRadius: 4
      })

      if (selectedCohortFilter !== 'BASELINE') {
        cohortDatasets.push({
          label: 'Baseline Benchmark Reference',
          data: baselineMeans,
          backgroundColor: 'rgba(6, 182, 212, 0.4)',
          borderColor: '#06b6d4',
          borderWidth: 1,
          borderDash: [4, 4],
          borderRadius: 4
        })
      }
    }
  }

  const cohortBarChartData = {
    labels: chartLabels,
    datasets: cohortDatasets
  }

  const cohortBarChartOptions = {
    indexAxis: 'x',
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      datalabels: {
        display: (context) => {
          const val = context.dataset.data[context.dataIndex]
          return val !== null && val !== undefined && val !== 0
        },
        anchor: 'end',
        align: 'top',
        offset: 3,
        color: '#f8fafc',
        backgroundColor: 'rgba(15, 23, 42, 0.88)',
        borderColor: 'rgba(255, 255, 255, 0.18)',
        borderWidth: 1,
        borderRadius: 3,
        padding: { top: 1, bottom: 1, left: 3, right: 3 },
        font: { size: 9, weight: '700' },
        formatter: (val, ctx) => {
          if (val === null || val === undefined || val === 0) return ''
          let unit = ''
          if (batchFocusParam !== 'ALL') {
            const focusedMetric = activeCohortMetrics.find(m => m.id === batchFocusParam) || activeCohortMetrics[0]
            unit = focusedMetric?.unit || ''
          }
          const num = Number(val)
          let formattedNum = ''
          if (Math.abs(num) >= 1000) {
            formattedNum = num.toLocaleString(undefined, { maximumFractionDigits: 1 })
          } else if (Math.abs(num) < 10 && num % 1 !== 0) {
            formattedNum = num.toFixed(2)
          } else {
            formattedNum = num.toFixed(1)
          }
          return unit ? `${formattedNum} ${unit}` : formattedNum
        }
      },
      tooltip: {
        backgroundColor: 'rgba(15, 23, 42, 0.95)',
        titleColor: '#38bdf8',
        bodyColor: '#f1f5f9',
        borderColor: 'rgba(56, 189, 248, 0.3)',
        borderWidth: 1,
        padding: 10,
        callbacks: {
          label: (context) => {
            let unit = ''
            if (batchFocusParam !== 'ALL') {
              const focusedMetric = activeCohortMetrics.find(m => m.id === batchFocusParam) || activeCohortMetrics[0]
              unit = focusedMetric?.unit || ''
            } else {
              const metric = activeCohortMetrics[context.dataIndex]
              unit = metric?.unit || ''
            }
            return ` ${context.dataset.label}: ${context.raw} ${unit}`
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
        ticks: { color: '#cbd5e1', font: { size: 10, weight: '500' } }
      }
    }
  }

  // Scatter plot computations for Deep RCA
  const rawScatterPoints = scatterData?.scatter_points || []
  const filteredScatterPoints = rawScatterPoints.filter(p => {
    if (scatterYearFilter === '2025') return p.date && p.date.startsWith('2025')
    if (scatterYearFilter === '2026') return p.date && p.date.startsWith('2026')
    return true
  })

  const getScatterDateRangeInfo = (pts) => {
    if (!pts || pts.length === 0) return { label: 'No observations', full: '' }
    const dates = pts.map(p => p.date).filter(Boolean).sort()
    if (dates.length === 0) return { label: 'No date data', full: '' }
    const minD = dates[0]
    const maxD = dates[dates.length - 1]

    const parseMY = (dStr) => {
      if (!dStr) return ''
      const parts = dStr.split('-')
      if (parts.length >= 2) {
        const year = parts[0]
        const monthNum = parseInt(parts[1], 10)
        const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
        const mName = monthNames[monthNum - 1] || parts[1]
        return `${mName} ${year}`
      }
      return dStr
    }

    const startMY = parseMY(minD)
    const endMY = parseMY(maxD)
    return {
      label: startMY === endMY ? startMY : `${startMY} – ${endMY}`,
      start: minD,
      end: maxD,
      full: `${minD} to ${maxD}`
    }
  }

  const activeScatterRange = getScatterDateRangeInfo(filteredScatterPoints)

  const scatterChartData = {
    datasets: [
      {
        label: `${scatterYearFilter === 'ALL' ? 'All Historical Observations' : `Year ${scatterYearFilter} Observations`} (${filteredScatterPoints.length} Shifts)`,
        data: filteredScatterPoints.map(p => ({
          x: p.x,
          y: p.y,
          date: p.date,
          shift: p.shift,
          plant_id: p.plant_id
        })),
        backgroundColor: 'rgba(56, 189, 248, 0.45)',
        borderColor: '#38bdf8',
        pointRadius: 4,
        datalabels: { display: false }
      },
      ...(scatterData?.selected_event_point ? [{
        label: 'Selected Event Observation',
        data: [{
          x: scatterData.selected_event_point.x,
          y: scatterData.selected_event_point.y,
          date: scatterData.selected_event_point.date,
          shift: scatterData.selected_event_point.shift,
          plant_id: scatterData.selected_event_point.plant_id
        }],
        backgroundColor: '#f43f5e',
        borderColor: '#ffffff',
        borderWidth: 2,
        pointRadius: 9,
        pointHoverRadius: 11,
        datalabels: { display: false }
      }] : [])
    ]
  }

  const scatterChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'top', labels: { color: '#cbd5e1', font: { size: 11, weight: '600' } } },
      tooltip: {
        backgroundColor: 'rgba(15, 23, 42, 0.95)',
        borderColor: 'rgba(255, 255, 255, 0.15)',
        borderWidth: 1,
        padding: 12,
        callbacks: {
          title: (items) => {
            const raw = items[0]?.raw
            if (raw && raw.date) {
              return `📅 Date: ${raw.date} (${raw.shift}) • Plant ${raw.plant_id}`
            }
            return 'Observation Point'
          },
          label: (ctx) => {
            const raw = ctx.raw
            return [
              ` ${scatterData?.parameter_name || 'Parameter'}: ${raw.x} ${scatterData?.unit || ''}`,
              ` Recovery Efficiency: ${raw.y}%`
            ]
          }
        }
      }
    },
    scales: {
      x: {
        title: { display: true, text: `${scatterData?.parameter_name || 'Parameter'} (${scatterData?.unit || ''})`, color: '#94a3b8', font: { size: 11, weight: '600' } },
        ticks: { color: '#94a3b8' },
        grid: { color: 'rgba(255,255,255,0.05)' }
      },
      y: {
        title: { display: true, text: 'Bromine Recovery (%)', color: '#94a3b8', font: { size: 11, weight: '600' } },
        ticks: { color: '#94a3b8', callback: (v) => v + '%' },
        grid: { color: 'rgba(255,255,255,0.05)' }
      }
    }
  }

  // Timeline Context Chart Data
  const timelineData = analysisData?.timeline_context?.data || []
  const timelineLabels = timelineData.map(t => `${t.date.slice(5)} ${t.shift.replace('Shift ', 'S')}`)
  const currentParamObj = analysisData?.parameter_ranking?.find(p => p.id === selectedParamId)

  const contextChartData = {
    labels: timelineLabels,
    datasets: [
      {
        type: 'line',
        label: 'Recovery Efficiency %',
        data: timelineData.map(t => t.recovery_pct),
        borderColor: '#34d399',
        backgroundColor: '#34d399',
        borderWidth: 2.5,
        yAxisID: 'y_rec',
        pointRadius: timelineData.map(t => t.is_selected_event ? 8 : 4),
        pointBackgroundColor: timelineData.map(t => t.is_selected_event ? '#f43f5e' : (t.classification === 'WORST' ? '#f43f5e' : '#34d399')),
        pointBorderColor: timelineData.map(t => t.is_selected_event ? '#ffffff' : 'transparent'),
        pointBorderWidth: timelineData.map(t => t.is_selected_event ? 3 : 1),
        datalabels: {
          display: true,
          align: 'top',
          offset: 2,
          color: '#34d399',
          font: { size: 10, weight: 'bold' },
          formatter: (v) => `${Number(v).toFixed(1)}%`
        }
      },
      ...(currentParamObj ? [{
        type: 'line',
        label: `${currentParamObj.name} (${currentParamObj.unit})`,
        data: timelineData.map(t => {
          const val = t[selectedParamId]
          return (val !== undefined && val !== null && !isNaN(Number(val))) ? Number(Number(val).toFixed(2)) : null
        }),
        borderColor: '#38bdf8',
        backgroundColor: '#38bdf8',
        borderDash: [4, 4],
        borderWidth: 2,
        yAxisID: 'y_param',
        pointRadius: 4,
        pointHoverRadius: 6,
        datalabels: {
          display: true,
          align: 'bottom',
          offset: 2,
          color: '#38bdf8',
          font: { size: 10, weight: 'bold' },
          formatter: (v) => (v !== null && v !== undefined) ? `${Number(v).toFixed(1)}` : ''
        }
      }] : [])
    ]
  }

  const contextChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'top', labels: { color: '#cbd5e1', font: { size: 11, weight: '600' } } },
      tooltip: {
        backgroundColor: 'rgba(15, 23, 42, 0.95)',
        borderColor: 'rgba(255, 255, 255, 0.15)',
        borderWidth: 1,
        padding: 12
      }
    },
    scales: {
      x: {
        ticks: { color: '#94a3b8', font: { size: 10 } },
        grid: { color: 'rgba(255,255,255,0.05)' }
      },
      y_rec: {
        type: 'linear',
        position: 'left',
        title: { display: true, text: 'Recovery Efficiency %', color: '#34d399' },
        ticks: { color: '#34d399', callback: (v) => v + '%' },
        grid: { color: 'rgba(52, 211, 153, 0.1)' }
      },
      y_param: {
        type: 'linear',
        position: 'right',
        title: { display: true, text: `${currentParamObj?.name || 'Parameter'} (${currentParamObj?.unit || ''})`, color: '#38bdf8' },
        ticks: { color: '#38bdf8' },
        grid: { drawOnChartArea: false }
      }
    }
  }

  return (
    <div className="space-y-6 pb-16">
      {/* Top Utility Actions Bar */}
      <div className="flex flex-wrap items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={() => setShowTelemetryModal(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 text-xs font-semibold transition-colors cursor-pointer shadow-sm"
          title="Open 5-Minute Resolution Telemetry"
        >
          <i className="fa-solid fa-clock-rotate-left text-cyan-400 text-xs"></i>
          <span>5-Min Telemetry</span>
        </button>

        <button
          type="button"
          onClick={() => setShowApiKeyModal(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-purple-500/30 text-xs font-semibold text-purple-300 transition-colors cursor-pointer shadow-sm"
        >
          <i className="fa-solid fa-key text-purple-400"></i>
          <span>{aiApiKey ? 'API Key Active' : 'Configure Gemini Key'}</span>
        </button>

        <button
          type="button"
          onClick={() => handleOpenTraceability('ALL')}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-cyan-300 transition-colors cursor-pointer shadow-sm"
        >
          <i className="fa-solid fa-database text-cyan-400"></i>
          <span>Audit Records ({cohort_summary.total_observations})</span>
        </button>
      </div>

      {/* 1. Three Performance Classification Cohort KPI Cards */}
      <RcaCohortKpiCards
        thresholds={thresholds}
        cohortSummary={cohort_summary}
        selectedCohorts={selectedCohorts}
        onToggleCohort={handleCohortToggle}
      />

      {/* 2. Historical Performance Trend & Cohort Comparison Chart */}
      <RcaPerformanceTrendChart
        perfData={perfData}
        perfViewMode={perfViewMode}
        thresholds={thresholds}
        cohortSummary={cohort_summary}
        selectedCohorts={selectedCohorts}
        selectedEvent={selectedEvent}
        onPerfViewModeChange={handlePerfViewModeChange}
        onSelectAllCohorts={handleSelectAllCohorts}
        onSelectEvent={handleSelectEvent}
      />

      {/* 3. Operational Batches & Events Selection Table */}
      <RcaEventsTable
        eventsData={eventsData}
        cohortSummary={cohort_summary}
        thresholds={thresholds}
        selectedTableCohort={selectedTableCohort}
        selectedEvent={selectedEvent}
        onTableCohortChange={handleTableCohortChange}
        onSelectEvent={handleSelectEvent}
      />

      {/* 4. Section 2: Process Parameter Benchmark & Cohort Distribution */}
      <RcaParameterBenchmarkSection
        cohortParamCategory={cohortParamCategory}
        setCohortParamCategory={setCohortParamCategory}
        batchFocusParam={batchFocusParam}
        setBatchFocusParam={setBatchFocusParam}
        cohortFlowSubGroup={cohortFlowSubGroup}
        setCohortFlowSubGroup={setCohortFlowSubGroup}
        cohortCompareMode={cohortCompareMode}
        setCohortCompareMode={setCohortCompareMode}
        selectedWorstBatchLimit={selectedWorstBatchLimit}
        setSelectedWorstBatchLimit={setSelectedWorstBatchLimit}
        selectedCohortFilter={selectedCohortFilter}
        setSelectedCohortFilter={setSelectedCohortFilter}
        cohortDistLoading={cohortDistLoading}
        cohortBarChartData={cohortBarChartData}
        cohortBarChartOptions={cohortBarChartOptions}
        activeWorstBatches={activeWorstBatches}
        activeCohortCategoryObj={activeCohortCategoryObj}
        activeCohortMetrics={activeCohortMetrics}
      />

      {/* 5. Deep Root Cause Analysis Collapsible Accordion */}
      <DeepRcaSection
        selectedEvent={selectedEvent}
        analysisData={analysisData}
        overviewData={overviewData}
        analysisLoading={analysisLoading}
        isDeepRcaExpanded={isDeepRcaExpanded}
        setIsDeepRcaExpanded={setIsDeepRcaExpanded}
        selectedParamId={selectedParamId}
        onSelectParam={handleSelectParam}
        currentParamObj={currentParamObj}
        scatterLoading={scatterLoading}
        scatterYearFilter={scatterYearFilter}
        setScatterYearFilter={setScatterYearFilter}
        activeScatterRange={activeScatterRange}
        scatterChartData={scatterChartData}
        scatterChartOptions={scatterChartOptions}
        contextChartData={contextChartData}
        contextChartOptions={contextChartOptions}
        onOpenTraceability={handleOpenTraceability}
      />

      {/* 6. Gemini AI Fleet-Wide & Shift-Wise Root Cause Intelligence */}
      <GeminiAiSection
        selectedRegime={selectedRegime}
        aiAnalysisScope={aiAnalysisScope}
        setAiAnalysisScope={setAiAnalysisScope}
        aiLoading={aiLoading}
        aiAnalysis={aiAnalysis}
        aiError={aiError}
        aiActiveTab={aiActiveTab}
        setAiActiveTab={setAiActiveTab}
        copiedReport={copiedReport}
        selectedEvent={selectedEvent}
        onGenerateAI={handleGenerateAI}
        onCopyReport={handleCopyReport}
        onOpenApiKeyModal={() => setShowApiKeyModal(true)}
      />

      {/* Traceability Modal */}
      <TraceabilityModal
        isOpen={showTraceModal}
        onClose={() => setShowTraceModal(false)}
        traceLoading={traceLoading}
        traceabilityRecords={traceabilityRecords}
      />

      {/* Gemini API Key Modal */}
      <GeminiApiKeyModal
        isOpen={showApiKeyModal}
        onClose={() => setShowApiKeyModal(false)}
        aiApiKey={aiApiKey}
        onSaveApiKey={handleSaveApiKey}
      />

      {/* Universal 5-Min Telemetry Modal */}
      <Telemetry5MinModal
        isOpen={showTelemetryModal}
        onClose={() => setShowTelemetryModal(false)}
        initialDate={filters.date_to || filters.date_from || '2026-04-15'}
        initialPlant={(filters.plants ? filters.plants.split(',')[0] : 'S-3')}
      />
    </div>
  )
}
