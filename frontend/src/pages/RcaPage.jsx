import React, { useState, useEffect } from 'react'
import FilterBar from '../components/FilterBar'
import Telemetry5MinModal from '../components/Telemetry5MinModal'
import { Chart, Line, Bar, Scatter } from 'react-chartjs-2'
import ChartCard from '../components/ChartCard'

// Helper to format AI response text beautifully without raw markdown asterisks
function FormattedAiContent({ content }) {
  if (!content) return null

  // Split into paragraphs or numbered sections
  const lines = content.split('\n').map(l => l.trim()).filter(Boolean)

  return (
    <div className="space-y-4 text-sm leading-relaxed text-slate-200">
      {lines.map((line, idx) => {
        // Clean line from leading asterisks/bullets
        let clean = line.replace(/^[\*\#\-\•\★]+\s*/, '')
        
        // Detect Stage headers like "1. Reaction (Cl2 + 2Br- -> 2Cl- + Br2):"
        const stageMatch = clean.match(/^(\d+[\.\)]\s*)?\*\*(.*?)\*\*:?\s*(.*)$/)
        if (stageMatch) {
          const title = stageMatch[2].replace(/\*/g, '')
          const body = stageMatch[3]

          let badgeColor = 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
          let icon = 'fa-flask'
          if (title.toLowerCase().includes('reaction')) {
            badgeColor = 'bg-sky-500/20 text-sky-300 border-sky-500/40'
            icon = 'fa-atom'
          } else if (title.toLowerCase().includes('stripping')) {
            badgeColor = 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
            icon = 'fa-wind'
          } else if (title.toLowerCase().includes('absorption')) {
            badgeColor = 'bg-purple-500/20 text-purple-300 border-purple-500/40'
            icon = 'fa-filter-circle-dollar'
          }

          return (
            <div key={idx} className="p-4 rounded-xl bg-slate-900/90 border border-white/10 space-y-2 shadow-sm">
              <div className="flex items-center gap-2">
                <span className={`text-xs font-bold px-2.5 py-1 rounded-md border flex items-center gap-1.5 ${badgeColor}`}>
                  <i className={`fa-solid ${icon}`}></i>
                  {title}
                </span>
              </div>
              {body && (
                <p className="text-sm text-slate-300 leading-relaxed pt-1">
                  {renderFormattedInline(body)}
                </p>
              )}
            </div>
          )
        }

        // Standard paragraph with inline formatting
        return (
          <p key={idx} className="text-sm text-slate-300 leading-relaxed">
            {renderFormattedInline(clean)}
          </p>
        )
      })}
    </div>
  )
}

function renderFormattedInline(text) {
  if (!text) return ''
  // Replace **bold** with strong elements
  const parts = text.split(/(\*\*.*?\*\*)/g)
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={i} className="font-bold text-white tracking-tight">
          {part.slice(2, -2).replace(/\*/g, '')}
        </strong>
      )
    }
    return part.replace(/\*/g, '')
  })
}

  const PARAM_CATEGORIES = [
    {
      id: 'Flows & Consumptions',
      name: 'Flows & Consumptions',
      icon: 'fa-scale-balanced',
      metrics: [
        { id: 'chlorine_consumption_mt', name: 'Chlorine Cons. (MT)', unit: 'MT' },
        { id: 'acid_consumption_mt', name: 'Acid Cons. (MT)', unit: 'MT' },
        { id: 'so2_consumption_mt', name: 'SO₂ Cons. (MT)', unit: 'MT' },
        { id: 'sulphur_consumption_mt', name: 'Sulphur Cons. (MT)', unit: 'MT' },
        { id: 'bittern_consumption_mt', name: 'Bittern Feed (MT)', unit: 'MT' },
        { id: 'process_water_consumption', name: 'Process Water (m³)', unit: 'm³' },
        { id: 'so2_water_consumption', name: 'SO₂ Water (m³)', unit: 'm³' },
        { id: 'chlorine_flow', name: 'Chlorine Flow (kg/hr)', unit: 'kg/hr' },
        { id: 'bittern_flow', name: 'Bittern Flow (m³/hr)', unit: 'm³/hr' },
        { id: 'water_flow', name: 'Water Flow (m³/hr)', unit: 'm³/hr' },
        { id: 'acid_flow', name: 'Acid Flow (L/hr)', unit: 'L/hr' },
        { id: 'so2_flow', name: 'SO₂ Flow (kg/hr)', unit: 'kg/hr' }
      ]
    },
    {
      id: 'Pressures & Columns',
      name: 'Pressures & Columns',
      icon: 'fa-gauge-high',
      metrics: [
        { id: 'bittern_pres', name: 'Bittern Pres. (kg/cm²)', unit: 'kg/cm²' },
        { id: 'chlorine_pres', name: 'Chlorine Pres. (kg/cm²)', unit: 'kg/cm²' },
        { id: 'water_pres', name: 'Water Pres. (kg/cm²)', unit: 'kg/cm²' },
        { id: 'so2_pres', name: 'SO₂ Pres. (kg/cm²)', unit: 'kg/cm²' },
        { id: 'air_pressure', name: 'Air Pressure (bar)', unit: 'bar' },
        { id: 'ab1_top_pres', name: 'AB1 Top (mmWC)', unit: 'mmWC' },
        { id: 'ab1_mid_pres', name: 'AB1 Mid (mmWC)', unit: 'mmWC' },
        { id: 'ab1_botm_pres', name: 'AB1 Botm (mmWC)', unit: 'mmWC' },
        { id: 'ab2_top_pres', name: 'AB2 Top (mmWC)', unit: 'mmWC' },
        { id: 'ab2_mid_pres', name: 'AB2 Mid (mmWC)', unit: 'mmWC' },
        { id: 'ab2_botm_pres', name: 'AB2 Botm (mmWC)', unit: 'mmWC' },
        { id: 'suction_pres', name: 'Suction Pres. (mmWC)', unit: 'mmWC' },
        { id: 'discharge_pres', name: 'Discharge Pres. (mmWC)', unit: 'mmWC' },
        { id: 'ducting_pres', name: 'Ducting Pres. (mmWC)', unit: 'mmWC' }
      ]
    },
    {
      id: 'pH & Chemistry',
      name: 'pH & Chemistry',
      icon: 'fa-flask-vial',
      metrics: [
        { id: 'ph_1', name: 'pH 1 Reaction', unit: 'pH' },
        { id: 'ph_2', name: 'pH 2 Discharge', unit: 'pH' },
        { id: 'ph_3', name: 'pH 3 Neutralizer', unit: 'pH' },
        { id: 'bittern_temp', name: 'Bittern Temp (°C)', unit: '°C' }
      ]
    },
    {
      id: 'Feed Quality',
      name: 'Feed Quality & Yield',
      icon: 'fa-wheat-awn',
      metrics: [
        { id: 'bittern_gpl', name: 'Bittern GPL (g/L)', unit: 'g/L' },
        { id: 'available_bromine_mt', name: 'Available Br₂ (MT)', unit: 'MT' },
        { id: 'bromine_produced_mt', name: 'Produced Br₂ (MT)', unit: 'MT' },
        { id: 'loss_mt', name: 'Yield Loss (MT)', unit: 'MT' },
        { id: 'effluent_loss_mt', name: 'Effluent Loss (MT)', unit: 'MT' },
        { id: 'recovery_pct', name: 'Recovery %', unit: '%' }
      ]
    },
    {
      id: 'Mechanical & Electrical',
      name: 'Mechanical & Electrical',
      icon: 'fa-bolt',
      metrics: [
        { id: 'blower_rpm', name: 'Blower Speed (RPM)', unit: 'RPM' },
        { id: 'blower_current', name: 'Blower Current (A)', unit: 'Amps' },
        { id: 'pump_rpm', name: 'Pump Speed (RPM)', unit: 'RPM' },
        { id: 'pump_current', name: 'Pump Current (A)', unit: 'Amps' },
        { id: 'vibration', name: 'Vibration (mm/s)', unit: 'mm/s' }
      ]
    }
  ]

  const BATCH_COLORS = [
  'rgba(244, 63, 94, 0.85)',   // Rose-500
  'rgba(249, 115, 22, 0.85)',  // Orange-500
  'rgba(251, 191, 36, 0.85)',  // Amber-400
  'rgba(168, 85, 247, 0.85)',  // Purple-500
  'rgba(236, 72, 153, 0.85)',  // Pink-500
  'rgba(56, 189, 248, 0.85)',  // Sky-400
  'rgba(52, 211, 153, 0.85)',  // Emerald-400
  'rgba(232, 121, 249, 0.85)', // Fuchsia-400
  'rgba(234, 179, 8, 0.85)',   // Yellow-500
  'rgba(45, 212, 191, 0.85)',  // Teal-400
  'rgba(129, 140, 248, 0.85)', // Indigo-400
  'rgba(248, 113, 113, 0.85)'  // Red-400
]

const FLOW_SUBGROUPS = [
    { id: 'ALL', name: 'All Parameters', count: 12, icon: 'fa-layer-group' },
    { id: 'MASS', name: 'Mass Consumptions (MT)', count: 5, icon: 'fa-scale-balanced', ids: ['chlorine_consumption_mt', 'acid_consumption_mt', 'so2_consumption_mt', 'sulphur_consumption_mt', 'bittern_consumption_mt'] },
    { id: 'WATER', name: 'Water & Liquids (m³)', count: 2, icon: 'fa-droplet', ids: ['process_water_consumption', 'so2_water_consumption'] },
    { id: 'RATES', name: 'Flow Rates', count: 5, icon: 'fa-gauge-simple-high', ids: ['chlorine_flow', 'bittern_flow', 'water_flow', 'acid_flow', 'so2_flow'] }
  ]


export default function RcaPage() {
  const [filters, setFilters] = useState({
    date_from: '2026-04-01',
    date_to: '2026-04-30',
    plants: 'S-3,S-4,S-5,S-6,S-7,S-8,S-9,S-10',
    shifts: 'Shift 1,Shift 2,Shift 3',
    granularity: 'day'
  })

  // Multi-select Cohort Filters: Array of selected cohorts (e.g. ['WORST', 'BASELINE', 'BEST'])
  const [selectedCohorts, setSelectedCohorts] = useState(['WORST', 'BASELINE', 'BEST'])
  const [selectedTableCohort, setSelectedTableCohort] = useState('ALL') // 'ALL' | 'WORST' | 'BASELINE' | 'BEST'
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
  const [scatterYearFilter, setScatterYearFilter] = useState('ALL') // 'ALL', '2025', '2026'
  const [selectedParamCategory, setSelectedParamCategory] = useState('Flows & Consumptions')
  const [benchmarkType, setBenchmarkType] = useState('baseline') // 'baseline' | 'best'
  const [benchmarkOrientation, setBenchmarkOrientation] = useState('horizontal') // 'horizontal' | 'vertical'
  const [flowSubGroup, setFlowSubGroup] = useState('ALL') // 'ALL' | 'MASS' | 'WATER' | 'RATES' | 'SPECIFIC'

  // ── Gemini AI State ──
  const [aiLoading, setAiLoading] = useState(false)
  const [aiAnalysis, setAiAnalysis] = useState(null)
  // Cohort Parameter Explorer States
  const [cohortParamCategory, setCohortParamCategory] = useState('Flows & Consumptions')
  const [cohortFlowSubGroup, setCohortFlowSubGroup] = useState('ALL')
  const [selectedCohortFilter, setSelectedCohortFilter] = useState('ALL') // 'ALL', 'WORST', 'BASELINE', 'BEST'
  const [cohortViewMode, setCohortViewMode] = useState('BENCHMARK') // 'BENCHMARK', 'DISTRIBUTION'
  const [cohortOrientation, setCohortOrientation] = useState('horizontal')
  const [selectedRegime, setSelectedRegime] = useState('STEADY_STATE')
  const [selectedGpl, setSelectedGpl] = useState('All')
  const [cohortCompareMode, setCohortCompareMode] = useState('INDIVIDUAL_BATCHES') // 'INDIVIDUAL_BATCHES' or 'COHORT_AVERAGES'
  const [selectedWorstBatchLimit, setSelectedWorstBatchLimit] = useState(9) // 5, 9, 15, ALL
  const [batchFocusParam, setBatchFocusParam] = useState('ALL') // 'ALL' or specific metric id // 'STEADY_STATE', 'ALL_VALID', 'CARRYOVER', 'ALL_RECORDS'
  const [cohortDistributionData, setCohortDistributionData] = useState(null)
  const [cohortDistLoading, setCohortDistLoading] = useState(false)
  const [aiAnalysisScope, setAiAnalysisScope] = useState('ALL_WORST')
  const [aiActiveTab, setAiActiveTab] = useState('ALL') // 'ALL_WORST', 'WORST_VS_BEST', 'BEST_BENCHMARK', 'SINGLE_EVENT'
  const [cohortBatchSearch, setCohortBatchSearch] = useState('')

  const [aiError, setAiError] = useState(null)
  const [aiApiKey, setAiApiKey] = useState(() => localStorage.getItem('GEMINI_API_KEY') || '')
  const [showApiKeyModal, setShowApiKeyModal] = useState(false)
  const [aiTab, setAiTab] = useState('diagnosis') // 'diagnosis', 'kinetics', 'actions'
  const [copiedReport, setCopiedReport] = useState(false)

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

  const fetchOverviewAndEvents = (customRegime = selectedRegime) => {
    setLoading(true)
    setError(null)
    const query = new URLSearchParams(filters).toString()
    const cohortParam = getCohortFilterParam(selectedCohorts)

    Promise.all([
      fetch(`/api/rca/overview?${query}&regime=${customRegime}`).then(res => res.json()),
      fetch(`/api/rca/performance?${query}&cohort_filter=${cohortParam}&regime=${customRegime}`).then(res => res.json()),
      fetch(`/api/rca/events?${query}&cohort=${selectedTableCohort}&regime=${customRegime}`).then(res => res.json())
    ])
      .then(([overview, perf, events]) => {
        if (overview.error) throw new Error(overview.error)
        setOverviewData(overview)
        setPerfData(perf)
        setEventsData(events)

        // Automatically select the first event if none selected
        if (events.events && events.events.length > 0) {
          const currentExists = selectedEvent && events.events.some(e => e.plant_id === selectedEvent.plant_id && e.date === selectedEvent.date && e.shift === selectedEvent.shift)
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

    // Also fetch cohort distribution
    fetchCohortDistribution(filters, customRegime, cohortParamCategory)
  }

  const fetchPerformanceOnly = (cohorts) => {
    const query = new URLSearchParams(filters).toString()
    const cohortParam = getCohortFilterParam(cohorts)
    fetch(`/api/rca/performance?${query}&cohort_filter=${cohortParam}&regime=${selectedRegime}`)
      .then(res => res.json())
      .then(d => {
        setPerfData(d)
      })
      .catch(err => console.error('Performance fetch error:', err))
  }

  const fetchEventsOnly = (cohort = selectedTableCohort) => {
    const query = new URLSearchParams(filters).toString()
    fetch(`/api/rca/events?${query}&cohort=${cohort}&regime=${selectedRegime}`)
      .then(res => res.json())
      .then(events => {
        setEventsData(events)
        if (events.events && events.events.length > 0) {
          const currentExists = selectedEvent && events.events.some(e => e.plant_id === selectedEvent.plant_id && e.date === selectedEvent.date && e.shift === selectedEvent.shift)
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

  // Multi-select toggle handler for performance chart
  const handleCohortToggle = (cohort) => {
    let nextCohorts
    if (selectedCohorts.includes(cohort)) {
      nextCohorts = selectedCohorts.filter(c => c !== cohort)
    } else {
      nextCohorts = [...selectedCohorts, cohort]
    }
    setSelectedCohorts(nextCohorts)
    fetchPerformanceOnly(nextCohorts)
  }

  // Global Cohort selection (updates both performance chart and events table)
  const handleSelectCohortForPage = (cohort) => {
    if (cohort === 'ALL') {
      const all = ['WORST', 'BASELINE', 'BEST']
      setSelectedCohorts(all)
      setSelectedTableCohort('ALL')
      fetchPerformanceOnly(all)
      fetchEventsOnly('ALL')
    } else {
      setSelectedCohorts([cohort])
      setSelectedTableCohort(cohort)
      fetchPerformanceOnly([cohort])
      fetchEventsOnly(cohort)
    }
  }

  const handleSelectAllCohorts = () => {
    handleSelectCohortForPage('ALL')
  }

  const fetchEventAnalysis = (plant_id, date, shift) => {
    setAnalysisLoading(true)
    setAiAnalysis(null) // Reset AI card when switching event
    setAiError(null)
    fetch(`/api/rca/event/${plant_id}/${date}/${encodeURIComponent(shift)}/analysis`)
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}: Failed to load event analysis`)
        return res.json()
      })
      .then(d => {
        setAnalysisData(d)
        setAnalysisLoading(false)
        if (d.parameter_ranking && d.parameter_ranking.length > 0) {
          const topParam = d.parameter_ranking[0].id
          setSelectedParamId(topParam)
          fetchScatter(plant_id, date, shift, topParam)
        }
      })
      .catch(err => {
        console.error('Analysis error:', err)
        setAnalysisLoading(false)
      })
  }

  const fetchScatter = (plant_id, date, shift, paramId) => {
    setScatterLoading(true)
    fetch(`/api/rca/event/${plant_id}/${date}/${encodeURIComponent(shift)}/scatter?parameter_id=${paramId}`)
      .then(res => res.json())
      .then(d => {
        setScatterData(d)
        setScatterLoading(false)
      })
      .catch(err => {
        console.error('Scatter fetch error:', err)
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
    fetch(`/api/rca/records?${query}&cohort=${cohort}&limit=200`)
      .then(res => res.json())
      .then(d => {
        setTraceabilityRecords(d)
        setTraceLoading(false)
      })
      .catch(err => {
        console.error('Traceability fetch error:', err)
        setTraceLoading(false)
      })
  }

  // ── Gemini AI Fleet & Cohort RCA Generator Handler ──
  const handleGenerateAI = (scope = 'ALL_WORST', customKey = null) => {
    setAiLoading(true)
    setAiError(null)
    setAiAnalysisScope(scope)

    try {
      const keyToUse = customKey || aiApiKey || undefined

      const queryParams = new URLSearchParams({
        regime: selectedRegime || 'STEADY_STATE',
        scope: scope,
        date_from: filters?.date_from || '2025-04-01',
        date_to: filters?.date_to || '2026-06-30'
      })
      if (selectedGpl && selectedGpl !== 'ALL') queryParams.append('gpl', selectedGpl)

      const plantsVal = Array.isArray(filters?.plants) ? filters.plants.join(',') : (filters?.plants || '')
      if (plantsVal) queryParams.append('plants', plantsVal)

      const shiftsVal = Array.isArray(filters?.shifts) ? filters.shifts.join(',') : (filters?.shifts || '')
      if (shiftsVal) queryParams.append('shifts', shiftsVal)

      if (scope === 'SINGLE_EVENT' && selectedEvent) {
        queryParams.append('plant_id', selectedEvent.plant_id)
        queryParams.append('event_date', selectedEvent.date)
        queryParams.append('shift', selectedEvent.shift)
      }

      fetch(`/api/rca/ai-cohort-analysis?${queryParams.toString()}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          api_key: keyToUse,
          analysis_scope: scope,
          plant_id: selectedEvent?.plant_id,
          event_date: selectedEvent?.date,
          shift: selectedEvent?.shift
        })
      })
        .then(async res => {
          const data = await res.json()
          if (!res.ok) {
            throw new Error(data.detail || 'Failed to generate Gemini AI analysis.')
          }
          return data
        })
        .then(data => {
          setAiAnalysis(data)
          setAiLoading(false)
          // Smoothly scroll down to AI diagnostic card if triggered from top
          setTimeout(() => {
            const aiElem = document.getElementById('ai-rca-section')
            if (aiElem) {
              aiElem.scrollIntoView({ behavior: 'smooth' })
            }
          }, 100)
        })
        .catch(err => {
          console.error('Gemini RCA Error:', err)
          setAiError(err.message)
          setAiLoading(false)
        })
    } catch (syncErr) {
      console.error('Gemini RCA Sync Error:', syncErr)
      setAiError(syncErr.message)
      setAiLoading(false)
    }
  }

  const handleGenerateAiAnalysis = (customKey = null) => {
    handleGenerateAI('SINGLE_EVENT', customKey)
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
Plant: ${selectedEvent?.plant_id} | Date: ${selectedEvent?.date} | Shift: ${selectedEvent?.shift}
Yield: ${selectedEvent?.recovery_pct}% (Deficit Loss: ${selectedEvent?.production_loss_mt} MT)
Model: ${aiAnalysis.model_used || 'Gemini Flash'}

HEADLINE:
${(aiAnalysis.headline || '').replace(/\*/g, '')}

PRIMARY ROOT CAUSE:
${(aiAnalysis.primary_root_cause || '').replace(/\*/g, '')}

EXECUTIVE SUMMARY:
${(aiAnalysis.executive_summary || '').replace(/\*/g, '')}

CHEMICAL & COLUMN DYNAMICS:
${(aiAnalysis.chemical_process_dynamics || '').replace(/\*/g, '')}

ACTIONABLE RECOMMENDATIONS:
${(aiAnalysis.actionable_recommendations || []).map((r, i) => `${i + 1}. ${r.replace(/\*/g, '')}`).join('\n')}

OPERATOR FEEDBACK:
- Shift Supervisor: ${(aiAnalysis.operator_feedback?.shift_supervisor || '—').replace(/\*/g, '')}
- Field Operator: ${(aiAnalysis.operator_feedback?.field_operator || '—').replace(/\*/g, '')}

Risk Assessment: ${aiAnalysis.risk_assessment || '—'}
`
    navigator.clipboard.writeText(text.trim())
    setCopiedReport(true)
    setTimeout(() => setCopiedReport(false), 2500)
  }

  useEffect(() => {
    fetchOverviewAndEvents()
  }, [])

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
            className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg text-xs font-semibold transition-all">
            <i className="fa-solid fa-rotate-right mr-2"></i>Retry
          </button>
        </div>
      </div>
    )
  }

  const { thresholds, cohort_summary } = overviewData
  const points = perfData?.points || []

  // Sort points chronologically for line visualization
  const sortedPoints = [...points].sort((a, b) => (a.date + a.shift).localeCompare(b.date + b.shift))
  const perfLabels = sortedPoints.map(p => `${p.date.slice(5)} ${p.shift.replace('Shift ', 'S')}`)
  
  const getPointColor = (cls, isSelected) => {
    if (isSelected) return '#38bdf8'
    if (cls === 'WORST') return '#f43f5e'
    if (cls === 'BASELINE') return '#06b6d4'
    if (cls === 'BEST') return '#10b981'
    return '#64748b'
  }

  const perfChartData = {
    labels: perfLabels,
    datasets: [
      {
        type: 'line',
        label: 'Recovery Efficiency %',
        data: sortedPoints.map(p => p.recovery_pct),
        borderColor: 'rgba(148, 163, 184, 0.4)',
        borderWidth: 1.5,
        fill: false,
        tension: 0.2,
        pointBackgroundColor: sortedPoints.map(p => {
          const isSel = selectedEvent && p.date === selectedEvent.date && p.plant_id === selectedEvent.plant_id && p.shift === selectedEvent.shift
          return getPointColor(p.classification, isSel)
        }),
        pointBorderColor: sortedPoints.map(p => {
          const isSel = selectedEvent && p.date === selectedEvent.date && p.plant_id === selectedEvent.plant_id && p.shift === selectedEvent.shift
          return isSel ? '#ffffff' : 'transparent'
        }),
        pointBorderWidth: sortedPoints.map(p => {
          const isSel = selectedEvent && p.date === selectedEvent.date && p.plant_id === selectedEvent.plant_id && p.shift === selectedEvent.shift
          return isSel ? 3 : 1
        }),
        pointRadius: sortedPoints.map(p => {
          const isSel = selectedEvent && p.date === selectedEvent.date && p.plant_id === selectedEvent.plant_id && p.shift === selectedEvent.shift
          return isSel ? 7 : (p.classification === 'WORST' ? 4.5 : (p.classification === 'BEST' ? 4.5 : 3))
        }),
        datalabels: {
          display: true,
          align: 'top',
          offset: 2,
          color: '#cbd5e1',
          font: { size: 9, weight: '700' },
          formatter: (v) => `${Number(v).toFixed(0)}%`
        }
      },
      {
        type: 'line',
        label: `Baseline Benchmark (${thresholds.baseline_lower_pct}% - ${thresholds.baseline_upper_pct}%)`,
        data: sortedPoints.map(() => overviewData?.cohort_summary?.baseline_avg_recovery || 0),
        borderColor: 'rgba(6, 182, 212, 0.6)',
        borderDash: [6, 4],
        borderWidth: 1.5,
        pointRadius: 0,
        fill: false,
        datalabels: { display: false }
      },
      {
        type: 'line',
        label: `Worst Cutoff (≤ ${thresholds.worst_threshold_pct}%)`,
        data: sortedPoints.map(() => thresholds.worst_threshold_pct),
        borderColor: 'rgba(244, 63, 94, 0.6)',
        borderDash: [4, 4],
        borderWidth: 1.5,
        pointRadius: 0,
        fill: false,
        datalabels: { display: false }
      }
    ]
  }

  const perfChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    onClick: (evt, elements) => {
      if (elements && elements.length > 0) {
        const idx = elements[0].index
        const clickedPt = sortedPoints[idx]
        if (clickedPt) {
          handleSelectEvent({
            id: clickedPt.id,
            plant_id: clickedPt.plant_id,
            date: clickedPt.date,
            shift: clickedPt.shift,
            recovery_pct: clickedPt.recovery_pct,
            baseline_recovery_pct: overviewData?.cohort_summary?.baseline_avg_recovery || 0,
            deviation_pct: Number((clickedPt.recovery_pct - overviewData?.cohort_summary?.baseline_avg_recovery || 0).toFixed(2)),
            available_bromine_mt: clickedPt.available_mt,
            bromine_produced_mt: clickedPt.produced_mt,
            production_loss_mt: clickedPt.loss_mt,
            classification: clickedPt.classification
          })
        }
      }
    },
    plugins: {
      legend: {
        position: 'top',
        labels: { color: '#cbd5e1', font: { size: 11, weight: '600' } }
      },
      tooltip: {
        backgroundColor: 'rgba(15, 23, 42, 0.95)',
        borderColor: 'rgba(255, 255, 255, 0.15)',
        borderWidth: 1,
        padding: 12,
        callbacks: {
          title: (items) => {
            const idx = items[0].dataIndex
            const pt = sortedPoints[idx]
            return `Plant ${pt.plant_id} • ${pt.date} (${pt.shift})`
          },
          label: (ctx) => {
            if (ctx.datasetIndex === 0) {
              const pt = sortedPoints[ctx.dataIndex]
              return [
                ` Recovery: ${Number(ctx.raw).toFixed(2)}% [${pt.classification}]`,
                ` Produced: ${Number(pt.produced_mt).toFixed(2)} MT | Available: ${Number(pt.available_mt).toFixed(2)} MT`,
                ` Yield Loss: ${Number(pt.loss_mt).toFixed(2)} MT`
              ]
            }
            return ` ${ctx.dataset.label}: ${Number(ctx.raw).toFixed(1)}%`
          }
        }
      }
    },
    scales: {
      x: {
        ticks: { color: '#94a3b8', font: { size: 10 }, maxTicksLimit: 20 },
        grid: { color: 'rgba(255,255,255,0.04)' }
      },
      y: {
        min: 0,
        max: 120,
        ticks: { color: '#94a3b8', callback: (v) => v + '%' },
        grid: { color: 'rgba(255,255,255,0.06)' },
        title: { display: true, text: 'Bromine Recovery %', color: '#94a3b8', font: { size: 11, weight: '600' } }
      }
    }
  }

  // ── Selected Parameter Scatter Plot Data (Filtered by Selected Year) ──
  const rawScatterPoints = scatterData?.scatter_points || []
  const filteredScatterPoints = rawScatterPoints.filter(p => {
    if (scatterYearFilter === '2025') return p.date && p.date.startsWith('2025')
    if (scatterYearFilter === '2026') return p.date && p.date.startsWith('2026')
    return true
  })

  // Dynamic Pearson correlation on filtered points
  const computeActiveCorrelation = (pts) => {
    if (!pts || pts.length < 5) return scatterData?.correlation_r ?? 0.0
    const x = pts.map(p => p.x)
    const y = pts.map(p => p.y)
    const mx = x.reduce((a, b) => a + b, 0) / x.length
    const my = y.reduce((a, b) => a + b, 0) / y.length
    let cov = 0, vx = 0, vy = 0
    for (let i = 0; i < pts.length; i++) {
      const dx = x[i] - mx
      const dy = y[i] - my
      cov += dx * dy
      vx += dx * dx
      vy += dy * dy
    }
    if (vx > 0 && vy > 0) {
      return Number((cov / Math.sqrt(vx * vy)).toFixed(3))
    }
    return 0.0
  }

  // Helper to extract and format exact date range from points
  const getScatterDateRangeInfo = (points) => {
    if (!points || points.length === 0) return { label: 'No observations', full: '' }
    const dates = points.map(p => p.date).filter(Boolean).sort()
    if (dates.length === 0) return { label: 'No date data', full: '' }
    const minD = dates[0]
    const maxD = dates[dates.length - 1]

    const parseMonthYear = (dStr) => {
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

    const startMY = parseMonthYear(minD)
    const endMY = parseMonthYear(maxD)
    const label = startMY === endMY ? startMY : `${startMY} – ${endMY}`
    return {
      label,
      start: minD,
      end: maxD,
      full: `${minD} to ${maxD}`
    }
  }

  const activeScatterRange = getScatterDateRangeInfo(filteredScatterPoints)
  const activeCorrR = computeActiveCorrelation(filteredScatterPoints)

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
              ` ${scatterData?.parameter?.name || 'Parameter'}: ${raw.x} ${scatterData?.parameter?.unit || ''}`,
              ` Recovery Efficiency: ${raw.y}%`
            ]
          }
        }
      }
    },
    scales: {
      x: {
        title: { display: true, text: `${scatterData?.parameter?.name || 'Parameter'} (${scatterData?.parameter?.unit || ''})`, color: '#94a3b8', font: { size: 11, weight: '600' } },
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

  // ── Engineering Parameter Categories & Benchmark Comparison Chart ──
  const selectedEventBatch = analysisData?.benchmark_batches?.selected_event || selectedEvent || {}
  const baselineBatch = analysisData?.benchmark_batches?.baseline_batch || {}
  const bestBatch = analysisData?.benchmark_batches?.best_batch || {}
  const activeBenchmarkBatch = benchmarkType === 'best' ? bestBatch : baselineBatch


  const activeCategoryObj = PARAM_CATEGORIES.find(c => c.id === selectedParamCategory) || PARAM_CATEGORIES[0]
  let activeMetrics = activeCategoryObj.metrics
  if (selectedParamCategory === 'Flows & Consumptions' && flowSubGroup !== 'ALL') {
    const sub = FLOW_SUBGROUPS.find(s => s.id === flowSubGroup)
    if (sub?.ids) {
      activeMetrics = activeCategoryObj.metrics.filter(m => sub.ids.includes(m.id))
    }
  }

  const isHorizontal = benchmarkOrientation === 'horizontal'

  const eventPlotData = []
  const benchPlotData = []
  const eventRawData = []
  const benchRawData = []

  activeMetrics.forEach((m) => {
    const rawEv = Number(selectedEventBatch[m.id] ?? 0)
    const rawBench = Number(activeBenchmarkBatch[m.id] ?? 0)
    eventRawData.push(rawEv)
    benchRawData.push(rawBench)
    eventPlotData.push(Number(rawEv.toFixed(2)))
    benchPlotData.push(Number(rawBench.toFixed(2)))
  })

  const resourceBarData = {
    labels: activeMetrics.map(m => m.name),
    datasets: [
      {
        label: `Selected Event (${selectedEventBatch.date || selectedEvent?.date} ${selectedEventBatch.shift || selectedEvent?.shift})`,
        data: eventPlotData,
        backgroundColor: 'rgba(244, 63, 94, 0.85)',
        borderColor: '#f43f5e',
        borderWidth: 1.5,
        borderRadius: 5,
        datalabels: {
          display: true,
          anchor: 'end',
          align: isHorizontal ? 'right' : 'top',
          offset: 4,
          color: '#fda4af',
          backgroundColor: 'rgba(15, 23, 42, 0.92)',
          borderColor: 'rgba(244, 63, 94, 0.4)',
          borderWidth: 1,
          borderRadius: 4,
          padding: { top: 2, bottom: 2, left: 5, right: 5 },
          font: { size: 10, weight: 'bold' },
          formatter: (val, ctx) => {
            const m = activeMetrics[ctx.dataIndex]
            const raw = eventRawData[ctx.dataIndex]
            return `${raw.toFixed(1)} ${m?.unit || ''}`
          }
        }
      },
      {
        label: `${benchmarkType === 'best' ? 'Golden Best Standard (Cohort Average)' : 'Baseline Benchmark Standard (Cohort Average)'} (${activeBenchmarkBatch.date || '—'})`,
        data: benchPlotData,
        backgroundColor: benchmarkType === 'best' ? 'rgba(16, 185, 129, 0.85)' : 'rgba(6, 182, 212, 0.85)',
        borderColor: benchmarkType === 'best' ? '#10b981' : '#06b6d4',
        borderWidth: 1.5,
        borderRadius: 5,
        datalabels: {
          display: true,
          anchor: 'end',
          align: isHorizontal ? 'right' : 'top',
          offset: 4,
          color: benchmarkType === 'best' ? '#6ee7b7' : '#7dd3fc',
          backgroundColor: 'rgba(15, 23, 42, 0.92)',
          borderColor: benchmarkType === 'best' ? 'rgba(16, 185, 129, 0.4)' : 'rgba(6, 182, 212, 0.4)',
          borderWidth: 1,
          borderRadius: 4,
          padding: { top: 2, bottom: 2, left: 5, right: 5 },
          font: { size: 10, weight: 'bold' },
          formatter: (val, ctx) => {
            const m = activeMetrics[ctx.dataIndex]
            const raw = benchRawData[ctx.dataIndex]
            return `${raw.toFixed(1)} ${m?.unit || ''}`
          }
        }
      }
    ]
  }

  const resourceBarOptions = {
    indexAxis: isHorizontal ? 'y' : 'x',
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top',
        labels: { color: '#cbd5e1', font: { size: 11, weight: '600' } }
      },
      tooltip: {
        backgroundColor: 'rgba(15, 23, 42, 0.95)',
        borderColor: 'rgba(255, 255, 255, 0.15)',
        borderWidth: 1,
        padding: 12,
        callbacks: {
          label: (ctx) => {
            const idx = ctx.dataIndex
            const m = activeMetrics[idx]
            const rawEv = eventRawData[idx]
            const rawBench = benchRawData[idx]
            const delta = rawEv - rawBench
            const deltaPct = rawBench > 0 ? ((delta / rawBench) * 100).toFixed(1) : '0'

            if (ctx.datasetIndex === 0) {
              return ` Selected Event: ${rawEv.toFixed(2)} ${m?.unit || ''} (${delta >= 0 ? '+' : ''}${delta.toFixed(2)} ${m?.unit || ''} | ${delta >= 0 ? '+' : ''}${deltaPct}%)`
            } else {
              return ` Benchmark Batch: ${rawBench.toFixed(2)} ${m?.unit || ''}`
            }
          }
        }
      }
    },
    scales: isHorizontal ? {
      x: {
        type: 'linear',
        title: {
          display: true,
          text: 'Parameter Value (Raw)',
          color: '#94a3b8',
          font: { size: 11, weight: '600' }
        },
        ticks: {
          color: '#94a3b8'
        },
        grid: { color: 'rgba(255,255,255,0.05)' }
      },
      y: {
        ticks: {
          color: '#e2e8f0',
          font: { size: 11, weight: '600' }
        },
        grid: { color: 'rgba(255,255,255,0.05)' }
      }
    } : {
      x: {
        ticks: {
          color: '#cbd5e1',
          font: { size: 10, weight: '600' },
          maxRotation: activeMetrics.length > 8 ? 45 : 0,
          minRotation: activeMetrics.length > 8 ? 45 : 0
        },
        grid: { color: 'rgba(255,255,255,0.05)' }
      },
      y: {
        type: 'linear',
        title: {
          display: true,
          text: 'Parameter Value (Raw)',
          color: '#94a3b8',
          font: { size: 11, weight: '600' }
        },
        ticks: {
          color: '#94a3b8'
        },
        grid: { color: 'rgba(255,255,255,0.05)' }
      }
    }
  }

  // ── Context Window Timeline Chart ──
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
        padding: 10,
        callbacks: {
          title: (items) => {
            const idx = items[0].dataIndex
            const t = timelineData[idx]
            return `${t.date} (${t.shift}) ${t.is_selected_event ? '★ SELECTED EVENT' : ''}`
          },
          label: (ctx) => {
            if (ctx.datasetIndex === 0) {
              return ` Recovery: ${Number(ctx.raw).toFixed(2)}%`
            }
            return ` ${currentParamObj?.name || 'Parameter'}: ${Number(ctx.raw).toFixed(2)} ${currentParamObj?.unit || ''}`
          }
        }
      }
    },
    scales: {
      x: { ticks: { color: '#94a3b8', font: { size: 10 } }, grid: { color: 'rgba(255,255,255,0.05)' } },
      y_rec: {
        type: 'linear',
        position: 'left',
        min: 0,
        max: 110,
        ticks: { color: '#34d399', callback: (v) => v + '%' },
        title: { display: true, text: 'Recovery %', color: '#34d399', font: { size: 11, weight: '600' } },
        grid: { color: 'rgba(255,255,255,0.05)' }
      },
      y_param: {
        type: 'linear',
        position: 'right',
        ticks: { color: '#38bdf8' },
        title: { display: true, text: `${currentParamObj?.name || 'Parameter'} (${currentParamObj?.unit || ''})`, color: '#38bdf8', font: { size: 11, weight: '600' } },
        grid: { drawOnChartArea: false }
      }
    }
  }

  const isWorstActive = selectedCohorts.includes('WORST')
  const isBaselineActive = selectedCohorts.includes('BASELINE')
  const isBestActive = selectedCohorts.includes('BEST')


  // =========================================================================
  // BATCH COHORT PARAMETER BENCHMARK & DISTRIBUTION EXPLORER DATA COMPUTATION
  // =========================================================================
  const activeCohortCategoryObj = PARAM_CATEGORIES.find(c => c.id === cohortParamCategory) || PARAM_CATEGORIES[0]
  let activeCohortMetrics = activeCohortCategoryObj.metrics
  if (cohortParamCategory === 'Flows & Consumptions' && cohortFlowSubGroup !== 'ALL') {
    const sub = FLOW_SUBGROUPS.find(s => s.id === cohortFlowSubGroup)
    if (sub?.ids) {
      activeCohortMetrics = activeCohortCategoryObj.metrics.filter(m => sub.ids.includes(m.id))
    }
  }

  const isCohortHorizontal = cohortOrientation === 'horizontal'

  // Extract cohort statistics from backend distribution
  const cohortParamsMap = {}
  if (cohortDistributionData?.parameters) {
    cohortDistributionData.parameters.forEach(p => {
      cohortParamsMap[p.id] = p
    })
  }

  // Extract individual worst batches
  const allWorstBatches = (cohortDistributionData?.batches || []).filter(b => b.classification === 'WORST')
  const activeWorstBatches = allWorstBatches.slice(0, selectedWorstBatchLimit === 'ALL' ? allWorstBatches.length : Number(selectedWorstBatchLimit))

  // Datasets for Benchmark / Side-by-Side Mode
  const cohortDatasets = []
  let chartLabels = []

  if (cohortCompareMode === 'INDIVIDUAL_BATCHES') {
    // ── INDIVIDUAL BATCHES SIDE-BY-SIDE MODE ──
    if (batchFocusParam === 'ALL') {
      // Multi-Parameter side-by-side view for the selected worst batches
      chartLabels = activeCohortMetrics.map(m => m.name)

      // Add a dataset for each individual selected worst batch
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

      // Add Baseline Benchmark reference dataset
      cohortDatasets.push({
        label: `Baseline Benchmark Standard (Cohort Average, N=${cohortDistributionData?.counts?.baseline || overviewData?.cohort_summary?.baseline_count || 0} Shifts)`,
        data: activeCohortMetrics.map(m => cohortParamsMap[m.id]?.stats?.baseline?.mean ?? 0),
        backgroundColor: 'rgba(6, 182, 212, 0.3)',
        borderColor: '#06b6d4',
        borderWidth: 1.5,
        borderDash: [4, 4],
        borderRadius: 3
      })

      // Add Best Batches Golden Benchmark reference dataset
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
      // Single Parameter Zoom across all selected worst batches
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

      // Add baseline benchmark line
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

      // Add best batches golden benchmark line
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
    // ── COHORT AVERAGES MODE (WORST, BASELINE, BEST) ──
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
    indexAxis: isCohortHorizontal && batchFocusParam === 'ALL' ? 'y' : 'x',
    responsive: true,
    maintainAspectRatio: false,
    layout: {
      padding: {
        top: isCohortHorizontal && batchFocusParam === 'ALL' ? 10 : 28,
        right: isCohortHorizontal && batchFocusParam === 'ALL' ? 45 : 15,
        left: 10,
        bottom: 10
      }
    },
    plugins: {
      legend: {
        display: false
      },
      datalabels: {
        display: (context) => {
          const val = context.dataset.data[context.dataIndex]
          return val !== null && val !== undefined && val !== 0
        },
        anchor: isCohortHorizontal && batchFocusParam === 'ALL' ? 'end' : 'end',
        align: isCohortHorizontal && batchFocusParam === 'ALL' ? 'right' : 'top',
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

    return (
    <div className="space-y-6 pb-16">
      {/* 1. Header Banner */}
      <div className="glass-card p-6 flex flex-wrap items-center justify-between gap-4 border-cyan-500/20">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-500 to-indigo-500 flex items-center justify-center text-white text-lg font-bold shadow-lg shadow-cyan-500/20">
              <i className="fa-solid fa-magnifying-glass-chart"></i>
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-white tracking-wide flex items-center gap-2">
                Root Cause Analysis
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-cyan-500/10 text-cyan-300 border border-cyan-500/30">
                  Statistical Process Analytics
                </span>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-gradient-to-r from-purple-500/20 to-pink-500/20 text-purple-300 border border-purple-500/40 flex items-center gap-1">
                  <i className="fa-solid fa-wand-magic-sparkles text-purple-400"></i>
                  Gemini AI Enabled
                </span>
              </h1>
              <p className="text-xs text-slate-400">Historical performance analysis &amp; deviation comparison of Bromine Plant operations (All mass in MT)</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setShowTelemetryModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium transition-colors"
            title="Open 5-Minute Resolution Telemetry"
          >
            <i className="fa-solid fa-clock-rotate-left text-cyan-400 text-xs"></i>
            <span>5-Min Telemetry</span>
          </button>

          <button
            onClick={() => setShowApiKeyModal(true)}
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-purple-950/40 hover:bg-purple-900/60 border border-purple-500/30 text-xs font-semibold text-purple-300 transition-all shadow-sm"
          >
            <i className="fa-solid fa-key text-purple-400"></i>
            {aiApiKey ? 'API Key Active' : 'Configure Gemini Key'}
          </button>

          <button
            onClick={() => handleOpenTraceability('ALL')}
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-900/80 hover:bg-slate-800 border border-white/10 text-xs font-semibold text-cyan-300 transition-all shadow-sm"
          >
            <i className="fa-solid fa-database text-cyan-400"></i>
            Audit Records ({cohort_summary.total_observations})
          </button>
        </div>
      </div>

      {/* 2. Filter Bar */}
      <div className="relative z-30">
        <FilterBar
          filters={filters}
          setFilters={setFilters}
          onApply={() => fetchOverviewAndEvents(selectedRegime)}
          regime={selectedRegime}
          onRegimeChange={(newRegime) => {
            setSelectedRegime(newRegime)
            fetchOverviewAndEvents(newRegime)
          }}
        />
      </div>

      {/* 3. Three Main Performance Classification Cohort KPI Cards */}
      <div className="relative z-10 grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* WORST CARD */}
          <button
            type="button"
            onClick={() => handleCohortToggle('WORST')}
            className={`glass-card p-5 text-left transition-all relative overflow-hidden border ${
              isWorstActive
                ? 'border-rose-500 ring-2 ring-rose-500/40 bg-rose-950/30 shadow-lg shadow-rose-950/50'
                : 'border-white/10 opacity-60 hover:opacity-100 hover:border-rose-500/40'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-extrabold px-2.5 py-1 rounded-md bg-rose-500/20 text-rose-300 border border-rose-500/40 uppercase tracking-wider flex items-center gap-1.5">
                <i className={`fa-solid ${isWorstActive ? 'fa-square-check' : 'fa-square'}`}></i>
                WORST COHORT
              </span>
              <span className="text-[11px] font-bold text-slate-400">Bottom 10%</span>
            </div>
            <div className="text-2xl font-black text-rose-400 tracking-tight">
              ≤ {thresholds.worst_threshold_pct}% <span className="text-xs font-medium text-slate-400">Recovery</span>
            </div>
            <div className="flex items-center justify-between text-xs text-slate-400 mt-2 pt-2 border-t border-white/5">
              <span>Avg Yield: <strong className="text-rose-300">{overviewData?.cohort_summary?.worst_avg_recovery || 0}%</strong></span>
              <span><strong>{overviewData?.cohort_summary?.worst_count || 0}</strong> Observations</span>
            </div>
          </button>

          {/* BASELINE CARD */}
          <button
            type="button"
            onClick={() => handleCohortToggle('BASELINE')}
            className={`glass-card p-5 text-left transition-all relative overflow-hidden border ${
              isBaselineActive
                ? 'border-cyan-500 ring-2 ring-cyan-500/40 bg-cyan-950/30 shadow-lg shadow-cyan-950/50'
                : 'border-white/10 opacity-60 hover:opacity-100 hover:border-cyan-500/40'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-extrabold px-2.5 py-1 rounded-md bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 uppercase tracking-wider flex items-center gap-1.5">
                <i className={`fa-solid ${isBaselineActive ? 'fa-square-check' : 'fa-square'}`}></i>
                BASELINE COHORT
              </span>
              <span className="text-[11px] font-bold text-slate-400">40th – 60th %ile</span>
            </div>
            <div className="text-2xl font-black text-cyan-300 tracking-tight">
              {thresholds.baseline_lower_pct}% – {thresholds.baseline_upper_pct}% <span className="text-xs font-medium text-slate-400">Recovery</span>
            </div>
            <div className="flex items-center justify-between text-xs text-slate-400 mt-2 pt-2 border-t border-white/5">
              <span>Avg Yield: <strong className="text-cyan-300">{overviewData?.cohort_summary?.baseline_avg_recovery || 0}%</strong></span>
              <span><strong>{overviewData?.cohort_summary?.baseline_count || 0}</strong> Observations</span>
            </div>
          </button>

          {/* BEST CARD */}
          <button
            type="button"
            onClick={() => handleCohortToggle('BEST')}
            className={`glass-card p-5 text-left transition-all relative overflow-hidden border ${
              isBestActive
                ? 'border-emerald-500 ring-2 ring-emerald-500/40 bg-emerald-950/30 shadow-lg shadow-emerald-950/50'
                : 'border-white/10 opacity-60 hover:opacity-100 hover:border-emerald-500/40'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-extrabold px-2.5 py-1 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 uppercase tracking-wider flex items-center gap-1.5">
                <i className={`fa-solid ${isBestActive ? 'fa-square-check' : 'fa-square'}`}></i>
                BEST COHORT
              </span>
              <span className="text-[11px] font-bold text-slate-400">Top 10%</span>
            </div>
            <div className="text-2xl font-black text-emerald-400 tracking-tight">
              ≥ {thresholds.best_threshold_pct}% <span className="text-xs font-medium text-slate-400">Recovery</span>
            </div>
            <div className="flex items-center justify-between text-xs text-slate-400 mt-2 pt-2 border-t border-white/5">
              <span>Avg Yield: <strong className="text-emerald-300">{overviewData?.cohort_summary?.best_avg_recovery || 0}%</strong></span>
              <span><strong>{overviewData?.cohort_summary?.best_count || 0}</strong> Observations</span>
            </div>
          </button>
        </div>

      {/* 4. Historical Performance Graph */}
      <ChartCard
        title="Historical Performance Trend & Cohort Comparison"
        subtitle="Shift-level Bromine Recovery % over time. Multi-selected cohorts are highlighted together. Click any point to select an event."
        icon="fa-solid fa-chart-line text-cyan-400"
        className="glass-card p-5 border-white/10"
        headerRight={
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-300 bg-slate-900/80 px-3 py-1.5 rounded-lg border border-white/5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500"></span>
              <span>Worst ({isWorstActive ? 'Active' : 'Hidden'})</span>
              <span className="w-2.5 h-2.5 rounded-full bg-cyan-500 ml-2"></span>
              <span>Baseline ({isBaselineActive ? 'Active' : 'Hidden'})</span>
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 ml-2"></span>
              <span>Best ({isBestActive ? 'Active' : 'Hidden'})</span>
            </div>
            <button
              onClick={handleSelectAllCohorts}
              className="text-xs px-2.5 py-1 rounded bg-slate-800 text-slate-300 hover:text-white border border-white/10"
            >
              Show All
            </button>
          </div>
        }
        chartHeight="h-[380px]"
      >
        <Chart type="line" data={perfChartData} options={perfChartOptions} />
      </ChartCard>

      {/* 5. Operational Batches & Events Selection Table */}
      <div className="glass-card p-5 border-white/10">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <i className={`fa-solid ${
                selectedTableCohort === 'WORST'
                  ? 'fa-triangle-exclamation text-rose-400'
                  : (selectedTableCohort === 'BEST'
                      ? 'fa-trophy text-emerald-400'
                      : (selectedTableCohort === 'BASELINE'
                          ? 'fa-bullseye text-cyan-400'
                          : 'fa-list-check text-cyan-400'))
              }`}></i>
              {selectedTableCohort === 'ALL'
                ? 'All Operational Batches & Events'
                : (selectedTableCohort === 'WORST'
                    ? 'Abnormal & Low-Recovery Events'
                    : (selectedTableCohort === 'BASELINE'
                        ? 'Baseline Benchmark Operations'
                        : 'High-Performance & Best Batches'))} ({eventsData?.events?.length || 0})
            </h3>
            <p className="text-xs text-slate-400">
              {selectedTableCohort === 'ALL'
                ? `Displaying all ${cohort_summary.total_observations} historical shift operations across Worst, Baseline, and Best cohorts (MT mass quantities)`
                : (selectedTableCohort === 'WORST'
                    ? `Historical operations falling into the WORST performance cohort (≤ ${thresholds.worst_threshold_pct}% recovery)`
                    : (selectedTableCohort === 'BASELINE'
                        ? `Historical operations in the BASELINE cohort (${thresholds.baseline_lower_pct}% – ${thresholds.baseline_upper_pct}% recovery)`
                        : `Top-tier high recovery operations in the BEST cohort (≥ ${thresholds.best_threshold_pct}% recovery)`))}
            </p>
          </div>

          {/* Table Cohort Segmented Control */}
          <div className="flex flex-wrap items-center gap-1.5 bg-slate-900/90 p-1 rounded-xl border border-white/10 text-xs">
            <button
              type="button"
              onClick={() => handleTableCohortChange('ALL')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1.5 ${
                selectedTableCohort === 'ALL'
                  ? 'bg-gradient-to-r from-cyan-500 to-indigo-500 text-slate-950 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <i className="fa-solid fa-list text-[10px]"></i>
              <span>All Data</span>
              <span className="text-[10px] opacity-80">({eventsData?.counts?.all || cohort_summary.total_observations})</span>
            </button>

            <button
              type="button"
              onClick={() => handleTableCohortChange('WORST')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1.5 ${
                selectedTableCohort === 'WORST'
                  ? 'bg-rose-500 text-slate-950 shadow-sm'
                  : 'text-slate-400 hover:text-rose-300'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-rose-400"></span>
              <span>Worst</span>
              <span className="text-[10px] opacity-80">({eventsData?.counts?.worst || overviewData?.cohort_summary?.worst_count || 0})</span>
            </button>

            <button
              type="button"
              onClick={() => handleTableCohortChange('BASELINE')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1.5 ${
                selectedTableCohort === 'BASELINE'
                  ? 'bg-cyan-500 text-slate-950 shadow-sm'
                  : 'text-slate-400 hover:text-cyan-300'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-cyan-400"></span>
              <span>Baseline</span>
              <span className="text-[10px] opacity-80">({eventsData?.counts?.baseline || overviewData?.cohort_summary?.baseline_count || 0})</span>
            </button>

            <button
              type="button"
              onClick={() => handleTableCohortChange('BEST')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1.5 ${
                selectedTableCohort === 'BEST'
                  ? 'bg-emerald-500 text-slate-950 shadow-sm'
                  : 'text-slate-400 hover:text-emerald-300'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
              <span>Good / Best</span>
              <span className="text-[10px] opacity-80">({eventsData?.counts?.best || overviewData?.cohort_summary?.best_count || 0})</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[380px] custom-scrollbar border border-white/5 rounded-xl">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-900/90 sticky top-0 z-10 text-slate-400 font-semibold border-b border-white/10">
              <tr>
                <th className="p-3">Date</th>
                <th className="p-3">Plant</th>
                <th className="p-3">Shift</th>
                <th className="p-3 text-center">Cohort</th>
                <th className="p-3 text-right">Available Br₂ (MT)</th>
                <th className="p-3 text-right">Produced Br₂ (MT)</th>
                <th className="p-3 text-right">Recovery %</th>
                <th className="p-3 text-right">Baseline %</th>
                <th className="p-3 text-right">Deviation</th>
                <th className="p-3 text-right">Bromine Loss (MT)</th>
                <th className="p-3 text-right">Effluent Loss (MT)</th>
                <th className="p-3">Operational Status</th>
                <th className="p-3">Supervisor</th>
                <th className="p-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {(eventsData?.events || []).map((ev) => {
                const isSelected = selectedEvent && selectedEvent.plant_id === ev.plant_id && selectedEvent.date === ev.date && selectedEvent.shift === ev.shift
                return (
                  <tr
                    key={`${ev.plant_id}-${ev.date}-${ev.shift}`}
                    onClick={() => handleSelectEvent(ev)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-cyan-500/15 border-l-4 border-l-cyan-400 font-medium'
                        : 'hover:bg-white/5 text-slate-300'
                    }`}
                  >
                    <td className="p-3 font-semibold text-white">{ev.date}</td>
                    <td className="p-3 font-bold text-cyan-400">{ev.plant_id}</td>
                    <td className="p-3">{ev.shift}</td>
                    <td className="p-3 text-center">
                      <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md border ${
                        ev.classification === 'WORST'
                          ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                          : (ev.classification === 'BEST'
                              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                              : (ev.classification === 'BASELINE'
                                  ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                                  : 'bg-slate-800 text-slate-400 border-white/10'))
                      }`}>
                        {ev.classification === 'BEST' ? 'GOOD/BEST' : ev.classification}
                      </span>
                    </td>
                    <td className="p-3 text-right font-semibold text-sky-300">{Number(ev.available_bromine_mt).toFixed(2)} MT</td>
                    <td className="p-3 text-right font-semibold text-emerald-300">{Number(ev.bromine_produced_mt).toFixed(2)} MT</td>
                    <td className={`p-3 text-right font-extrabold ${
                      ev.classification === 'WORST' ? 'text-rose-400' : (ev.classification === 'BEST' ? 'text-emerald-400' : 'text-cyan-300')
                    }`}>
                      {ev.recovery_pct}%
                    </td>
                    <td className="p-3 text-right text-slate-400">{ev.baseline_recovery_pct}%</td>
                    <td className={`p-3 text-right font-bold ${
                      ev.deviation_pct < 0 ? 'text-rose-400' : (ev.deviation_pct > 0 ? 'text-emerald-400' : 'text-slate-300')
                    }`}>
                      {ev.deviation_pct > 0 ? `+${ev.deviation_pct}` : ev.deviation_pct}%
                    </td>
                    <td className="p-3 text-right text-amber-300 font-medium">{Number(ev.production_loss_mt).toFixed(2)} MT</td>
                    <td className="p-3 text-right text-rose-300 font-medium">{Number(ev.effluent_loss_mt || 0).toFixed(2)} MT</td>
                    <td className="p-3">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                        ev.has_incident_logs
                          ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                          : (ev.classification === 'BEST'
                              ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                              : 'bg-amber-500/10 text-amber-300 border-amber-500/30')
                      }`}>
                        {ev.operational_status}
                      </span>
                    </td>
                    <td className="p-3 text-slate-400">{ev.supervisor}</td>
                    <td className="p-3 text-center">
                      <button
                        type="button"
                        className={`px-3 py-1 rounded text-[11px] font-bold transition-all ${
                          isSelected
                            ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20'
                            : 'bg-slate-800 hover:bg-cyan-600 text-white'
                        }`}
                      >
                        {isSelected ? 'Investigating' : 'Analyze RCA'}
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      
      {/* ========================================================================= */}
      {/* 5. Parameter Distribution & Multi-Cohort Benchmark Section */}
      <div className="glass-card p-6 sm:p-8 rounded-2xl border border-white/10 space-y-6">
        {/* Card Header with Title, Mode Switch & Quick AI Triggers */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-white/10">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-black px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30 uppercase tracking-wider">
                Individual Batch Side-by-Side Comparison
              </span>
              <span className="text-xs text-slate-400 font-mono">
                {activeWorstBatches.length} of {allWorstBatches.length} Worst Shifts Loaded
              </span>
            </div>
            <h2 className="text-xl font-extrabold text-white flex items-center gap-2">
              <i className="fa-solid fa-layer-group text-cyan-400"></i>
              Process Parameter Benchmark &amp; Cohort Distribution
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Compare operating parameters and consumption envelopes across individual worst batches side-by-side against baseline benchmarks.
            </p>
          </div>

          {/* Quick RCA Graph View & AI Launchers */}
          <div className="flex items-center bg-slate-950/90 rounded-xl p-1.5 border border-purple-500/30 shadow-lg gap-1.5">
            <button
              type="button"
              onClick={() => {
                setCohortCompareMode('INDIVIDUAL_BATCHES')
                setAiAnalysisScope('ALL_WORST')
                handleGenerateAI('ALL_WORST')
              }}
              disabled={aiLoading}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                cohortCompareMode === 'INDIVIDUAL_BATCHES'
                  ? 'bg-gradient-to-r from-rose-600 to-amber-600 text-white font-black shadow-md shadow-rose-950/40 ring-1 ring-rose-400'
                  : 'text-slate-300 hover:text-white hover:bg-white/10'
              }`}
            >
              <i className="fa-solid fa-triangle-exclamation text-[11px] text-amber-300"></i>
              <span>Analyze All Worst</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setCohortCompareMode('COHORT_AVERAGES')
                setSelectedCohortFilter('ALL')
                setAiAnalysisScope('WORST_VS_BEST')
                handleGenerateAI('WORST_VS_BEST')
              }}
              disabled={aiLoading}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                cohortCompareMode === 'COHORT_AVERAGES' && selectedCohortFilter === 'ALL'
                  ? 'bg-cyan-500 text-slate-950 font-black shadow-md shadow-cyan-950/40 ring-1 ring-cyan-400'
                  : 'text-slate-300 hover:text-white hover:bg-white/10'
              }`}
            >
              <i className="fa-solid fa-code-compare text-cyan-400 text-[11px]"></i>
              <span>Worst vs Best</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setCohortCompareMode('COHORT_AVERAGES')
                setSelectedCohortFilter('BEST')
                setAiAnalysisScope('BEST_BENCHMARK')
                handleGenerateAI('BEST_BENCHMARK')
              }}
              disabled={aiLoading}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                cohortCompareMode === 'COHORT_AVERAGES' && selectedCohortFilter === 'BEST'
                  ? 'bg-emerald-500 text-slate-950 font-black shadow-md shadow-emerald-950/40 ring-1 ring-emerald-400'
                  : 'text-slate-300 hover:text-emerald-300 hover:bg-white/10'
              }`}
            >
              <i className="fa-solid fa-trophy text-emerald-400 text-[11px]"></i>
              <span>Golden Recipe</span>
            </button>
          </div>
        </div>

        {/* ── TIER 1 CONTROLS: Category Tabs + Operating Regime + Orientation ── */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Category Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            {PARAM_CATEGORIES.map(cat => {
              const isActive = cohortParamCategory === cat.id
              return (
                <button
                  key={`cohort-cat-${cat.id}`}
                  type="button"
                  onClick={() => {
                    setCohortParamCategory(cat.id)
                    setBatchFocusParam('ALL')
                    if (cat.id !== 'Flows & Consumptions') setCohortFlowSubGroup('ALL')
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 border ${
                    isActive
                      ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50 shadow-md shadow-cyan-950/40'
                      : 'bg-slate-900/60 text-slate-400 border-white/5 hover:border-white/15 hover:text-slate-200'
                  }`}
                >
                  <i className={`fa-solid ${cat.icon} ${isActive ? 'text-cyan-400' : 'text-slate-500'}`}></i>
                  <span>{cat.name}</span>
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-md font-bold ${
                    isActive ? 'bg-cyan-500/30 text-cyan-200' : 'bg-slate-800 text-slate-400'
                  }`}>
                    {cat.metrics.length}
                  </span>
                </button>
              )
            })}
          </div>

          {/* Layout Orientation Control */}
          <div className="flex items-center gap-2.5">
            <div className="flex items-center bg-slate-900/80 p-1 rounded-xl border border-white/10 text-xs">
              <button
                type="button"
                onClick={() => setCohortOrientation('horizontal')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1 ${
                  cohortOrientation === 'horizontal'
                    ? 'bg-cyan-500 text-slate-950 shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
                title="Horizontal layout"
              >
                <i className="fa-solid fa-bars text-[10px]"></i>
                H
              </button>
              <button
                type="button"
                onClick={() => setCohortOrientation('vertical')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1 ${
                  cohortOrientation === 'vertical'
                    ? 'bg-cyan-500 text-slate-950 shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
                title="Vertical column layout"
              >
                <i className="fa-solid fa-chart-column text-[10px]"></i>
                V
              </button>
            </div>
          </div>
        </div>

        {/* ── TIER 2 CONTROLS: Side-by-Side Batch Mode vs Cohort Averages ── */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-white/5">
          {/* Compare Mode Toggle */}
          <div className="flex items-center gap-2 bg-slate-950/80 p-1.5 rounded-xl border border-white/10 text-xs">
            <button
              type="button"
              onClick={() => setCohortCompareMode('INDIVIDUAL_BATCHES')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
                cohortCompareMode === 'INDIVIDUAL_BATCHES'
                  ? 'bg-gradient-to-r from-rose-500 to-amber-500 text-slate-950 font-black shadow-md shadow-rose-950/40'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <i className="fa-solid fa-chart-simple text-[11px]"></i>
              <span>Individual Batches (Side-by-Side)</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-black/40 text-slate-200">
                {activeWorstBatches.length} Batches
              </span>
            </button>

            <button
              type="button"
              onClick={() => setCohortCompareMode('COHORT_AVERAGES')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
                cohortCompareMode === 'COHORT_AVERAGES'
                  ? 'bg-cyan-500 text-slate-950 font-black shadow-md shadow-cyan-950/40'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <i className="fa-solid fa-chart-bar text-[11px]"></i>
              <span>Cohort Averages</span>
            </button>
          </div>

          {/* Batch Count Selector (When in Individual Batches Mode) */}
          {cohortCompareMode === 'INDIVIDUAL_BATCHES' ? (
            <div className="flex items-center gap-2 bg-slate-900/80 px-3 py-1.5 rounded-xl border border-white/10 text-xs">
              <span className="text-[11px] text-slate-400 font-semibold">Worst Batches Count:</span>
              {[5, 9, 15, 'ALL'].map(count => (
                <button
                  key={`batch-count-${count}`}
                  type="button"
                  onClick={() => setSelectedWorstBatchLimit(count)}
                  className={`px-2.5 py-0.5 rounded-lg font-bold text-xs transition-all ${
                    selectedWorstBatchLimit === count
                      ? 'bg-rose-500 text-white shadow-sm'
                      : 'bg-slate-950 text-slate-400 hover:text-white border border-white/5'
                  }`}
                >
                  {count}
                </button>
              ))}
            </div>
          ) : (
            /* Cohort Selection Pills in Cohort Averages Mode */
            <div className="flex items-center gap-1.5 bg-slate-900/80 p-1 rounded-xl border border-white/10 text-xs">
              <button
                type="button"
                onClick={() => setSelectedCohortFilter('ALL')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                  selectedCohortFilter === 'ALL' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                All Cohorts
              </button>
              <button
                type="button"
                onClick={() => setSelectedCohortFilter('WORST')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                  selectedCohortFilter === 'WORST' ? 'bg-rose-500 text-white' : 'text-rose-400 hover:text-white'
                }`}
              >
                Worst Only
              </button>
              <button
                type="button"
                onClick={() => setSelectedCohortFilter('BASELINE')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                  selectedCohortFilter === 'BASELINE' ? 'bg-cyan-500 text-slate-950' : 'text-cyan-400 hover:text-white'
                }`}
              >
                Baseline Only
              </button>
              <button
                type="button"
                onClick={() => setSelectedCohortFilter('BEST')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                  selectedCohortFilter === 'BEST' ? 'bg-emerald-500 text-slate-950' : 'text-emerald-400 hover:text-white'
                }`}
              >
                Best Only
              </button>
            </div>
          )}

          {/* View Mode Toggle: Benchmark Bars vs All Batches Distribution */}
          <div className="flex items-center gap-1.5 bg-slate-900/80 p-1 rounded-xl border border-white/10 text-xs">
            <button
              type="button"
              onClick={() => setCohortViewMode('BENCHMARK')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1.5 ${
                cohortViewMode === 'BENCHMARK'
                  ? 'bg-purple-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <i className="fa-solid fa-chart-bar text-[11px]"></i>
              <span>Visual Chart</span>
            </button>
            <button
              type="button"
              onClick={() => setCohortViewMode('DISTRIBUTION')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1.5 ${
                cohortViewMode === 'DISTRIBUTION'
                  ? 'bg-purple-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <i className="fa-solid fa-table-list text-[11px]"></i>
              <span>Raw Records Table ({cohortDistributionData?.batches?.length || (eventsData?.events || []).length})</span>
            </button>
          </div>
        </div>

        {/* ── TIER 3 CONTROLS: Parameter Zoom & Flow Sub-filters ── */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-950/60 border border-white/5 text-xs">
          {/* Sub-Filters for Flows */}
          {cohortParamCategory === 'Flows & Consumptions' ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] text-slate-400 font-semibold flex items-center gap-1.5 pl-1">
                <i className="fa-solid fa-sliders text-cyan-400"></i> Flow Sub-Filters:
              </span>
              {FLOW_SUBGROUPS.map(sub => {
                const isSubActive = cohortFlowSubGroup === sub.id
                return (
                  <button
                    key={`cohort-flow-sub-${sub.id}`}
                    type="button"
                    onClick={() => {
                      setCohortFlowSubGroup(sub.id)
                      setBatchFocusParam('ALL')
                    }}
                    className={`px-2.5 py-1 rounded-lg font-bold transition-all flex items-center gap-1.5 ${
                      isSubActive
                        ? 'bg-cyan-500/30 text-cyan-200 border border-cyan-500/50 shadow-sm'
                        : 'bg-slate-900/60 text-slate-400 border border-white/5 hover:text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <i className={`fa-solid ${sub.icon} text-[10px] ${isSubActive ? 'text-cyan-300' : 'text-slate-500'}`}></i>
                    <span>{sub.name}</span>
                    <span className={`text-[10px] px-1 rounded ${
                      isSubActive ? 'bg-cyan-500/40 text-white' : 'bg-slate-800 text-slate-400'
                    }`}>
                      {sub.count}
                    </span>
                  </button>
                )
              })}
            </div>
          ) : (
            <div className="text-xs text-slate-400">
              Showing active <strong>{activeCohortCategoryObj.name}</strong> parameters ({activeCohortMetrics.length} total metrics)
            </div>
          )}

          {/* Parameter Focus Zoom (De-clutter tool) */}
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-slate-400 font-semibold flex items-center gap-1">
              <i className="fa-solid fa-magnifying-glass-plus text-amber-400"></i> Parameter Focus:
            </span>
            <select
              value={batchFocusParam}
              onChange={(e) => setBatchFocusParam(e.target.value)}
              className="bg-slate-900 border border-white/10 rounded-lg px-2.5 py-1 text-xs text-white font-medium focus:outline-none focus:border-cyan-500"
            >
              <option value="ALL">All Category Parameters (Grouped)</option>
              {activeCohortMetrics.map(m => (
                <option key={`focus-opt-${m.id}`} value={m.id}>
                  {m.name} ({m.unit})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* ── ACTIVE BATCHES QUICK CHIPS (Clickable) ── */}
        {cohortCompareMode === 'INDIVIDUAL_BATCHES' && activeWorstBatches.length > 0 && (
          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>Active {activeWorstBatches.length} Worst Batches in Comparison (Click any to analyze):</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1.5 bg-cyan-950/40 border border-cyan-500/40 text-cyan-300 shadow-sm">
                <span className="w-2 h-2 rounded-full bg-cyan-400"></span>
                <span>Baseline Benchmark Standard (Cohort Average, N={cohortDistributionData?.counts?.baseline || overviewData?.cohort_summary?.baseline_count || 0})</span>
              </div>
              <div className="px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1.5 bg-emerald-950/40 border border-emerald-500/40 text-emerald-300 shadow-sm">
                <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                <span>Best Batches Golden Benchmark (Cohort Average, N={cohortDistributionData?.counts?.best || overviewData?.cohort_summary?.best_count || 0})</span>
              </div>
              {activeWorstBatches.map((b, i) => {
                const isSelected = selectedEvent && selectedEvent.plant_id === b.plant_id && selectedEvent.date === b.date && selectedEvent.shift === b.shift
                return (
                  <button
                    key={`chip-batch-${b.plant_id}-${b.date}-${b.shift}`}
                    type="button"
                    onClick={() => handleSelectEvent(b)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1.5 border ${
                      isSelected
                        ? 'bg-cyan-500 text-slate-950 border-cyan-400 shadow-md'
                        : 'bg-slate-900/80 text-slate-300 border-white/5 hover:border-white/20'
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: BATCH_COLORS[i % BATCH_COLORS.length] }}
                    ></span>
                    <span className="font-extrabold">{b.plant_id}</span>
                    <span className="text-slate-400">{b.date.slice(5)} {b.shift.replace('Shift ', 'S')}</span>
                    <span className="text-rose-400 font-mono font-black">{b.recovery_pct}%</span>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* ── MAIN CHART OR BATCH TABLE CONTAINER ── */}
        {cohortViewMode === 'BENCHMARK' ? (
          <div className="space-y-6">
            {/* Chart Canvas */}
            <ChartCard
              title="Cohort Benchmark Parameter Distribution"
              icon="fa-solid fa-chart-column text-rose-400"
              className="w-full relative bg-slate-950/40 p-4 rounded-2xl border border-white/5"
              chartHeight="h-[440px]"
            >
              {cohortDistLoading ? (
                <div className="h-full flex items-center justify-center gap-3 text-cyan-400">
                  <div className="w-6 h-6 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin"></div>
                  <span className="text-sm font-semibold animate-pulse">Calculating Multi-Batch Parameter Distributions...</span>
                </div>
              ) : (
                <Chart type="bar" data={cohortBarChartData} options={cohortBarChartOptions} />
              )}
            </ChartCard>

            {/* ── SIDE-BY-SIDE BATCH MATRIX TABLE (OR COHORT SUMMARY TABLE) ── */}
            {cohortCompareMode === 'INDIVIDUAL_BATCHES' ? (
              /* SIDE-BY-SIDE INDIVIDUAL BATCHES MATRIX TABLE */
              <div className="space-y-3 pt-2">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                    <i className="fa-solid fa-table-columns text-rose-400"></i>
                    Individual Worst Batches Side-by-Side Matrix ({activeWorstBatches.length} Shifts)
                  </h3>
                  <span className="text-[11px] text-slate-400">
                    Click any column header to investigate single-event RCA below
                  </span>
                </div>

                <div className="overflow-x-auto rounded-xl border border-white/10 custom-scrollbar max-h-[500px]">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-950/90 text-slate-300 sticky top-0 z-10 border-b border-white/10 font-semibold">
                      <tr>
                        <th className="py-3 px-4 sticky left-0 z-20 bg-slate-950 border-r border-white/10 min-w-[200px]">
                          Parameter Name
                        </th>
                        <th className="py-3 px-3 text-center border-r border-white/10 min-w-[70px]">
                          Unit
                        </th>
                        <th className="py-3 px-3 text-right text-cyan-300 font-bold border-r border-white/10 min-w-[110px] bg-cyan-950/20">
                          Baseline Avg
                        </th>
                        <th className="py-3 px-3 text-right text-emerald-300 font-bold border-r border-white/10 min-w-[110px] bg-emerald-950/20">
                          Best Batch Avg
                        </th>
                        {activeWorstBatches.map((b, i) => {
                          const isSelected = selectedEvent && selectedEvent.plant_id === b.plant_id && selectedEvent.date === b.date && selectedEvent.shift === b.shift
                          return (
                            <th
                              key={`th-batch-${b.plant_id}-${b.date}-${b.shift}`}
                              onClick={() => handleSelectEvent(b)}
                              className={`py-2 px-3 text-right cursor-pointer transition-all min-w-[120px] ${
                                isSelected ? 'bg-cyan-500/20 border-t-2 border-t-cyan-400 text-white' : 'hover:bg-white/5'
                              }`}
                            >
                              <div className="flex items-center justify-end gap-1 font-bold text-white">
                                <span
                                  className="w-2 h-2 rounded-full inline-block"
                                  style={{ backgroundColor: BATCH_COLORS[i % BATCH_COLORS.length] }}
                                ></span>
                                <span>{b.plant_id}</span>
                              </div>
                              <div className="text-[10px] text-slate-400 font-normal">
                                {b.date.slice(5)} {b.shift.replace('Shift ', 'S')}
                              </div>
                              <div className="text-[11px] font-black text-rose-400 font-mono">
                                {b.recovery_pct}% Rec
                              </div>
                            </th>
                          )
                        })}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5 font-mono">
                      {activeCohortMetrics.map(m => {
                        const baseVal = cohortParamsMap[m.id]?.stats?.baseline?.mean ?? 0
                        const bestVal = cohortParamsMap[m.id]?.stats?.best?.mean ?? 0
                        return (
                          <tr key={`matrix-row-${m.id}`} className="hover:bg-white/5 transition-colors">
                            <td className="py-2.5 px-4 font-sans text-white font-medium sticky left-0 bg-slate-900/95 border-r border-white/10">
                              {m.name}
                            </td>
                            <td className="py-2.5 px-3 text-center text-slate-400 font-sans border-r border-white/10">
                              {m.unit}
                            </td>
                            <td className="py-2.5 px-3 text-right text-cyan-300 font-bold border-r border-white/10 bg-cyan-950/10">
                              {Number(baseVal).toFixed(2)}
                            </td>
                            <td className="py-2.5 px-3 text-right text-emerald-300 font-bold border-r border-white/10 bg-emerald-950/10">
                              {Number(bestVal).toFixed(2)}
                            </td>
                            {activeWorstBatches.map(b => {
                              const val = b.params ? b.params[m.id] : b[m.id]
                              const numVal = val !== undefined && val !== null ? Number(val) : 0
                              const isSelected = selectedEvent && selectedEvent.plant_id === b.plant_id && selectedEvent.date === b.date && selectedEvent.shift === b.shift
                              
                              const diff = baseVal > 0 ? ((numVal - baseVal) / baseVal) * 100 : 0
                              let devColor = 'text-slate-300'
                              if (diff > 15) devColor = 'text-rose-400 font-bold'
                              else if (diff < -15) devColor = 'text-amber-300 font-bold'

                              return (
                                <td
                                  key={`td-val-${b.plant_id}-${b.date}-${b.shift}-${m.id}`}
                                  onClick={() => handleSelectEvent(b)}
                                  className={`py-2.5 px-3 text-right cursor-pointer transition-colors ${
                                    isSelected ? 'bg-cyan-500/10 font-bold' : ''
                                  } ${devColor}`}
                                >
                                  <div>{numVal.toFixed(2)}</div>
                                  {baseVal > 0 && Math.abs(diff) > 10 && (
                                    <div className="text-[9px] opacity-75 font-sans">
                                      {diff > 0 ? `+${diff.toFixed(0)}%` : `${diff.toFixed(0)}%`}
                                    </div>
                                  )}
                                </td>
                              )
                            })}
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              /* COHORT AVERAGES BENCHMARK TABLE */
              <div className="space-y-3 pt-2">
                <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <i className="fa-solid fa-table-list text-cyan-400"></i>
                  {activeCohortCategoryObj.name} — Detailed Numerical Benchmark Breakdown
                </h3>

                <div className="overflow-x-auto rounded-xl border border-white/5">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider font-semibold border-b border-white/10">
                      <tr>
                        <th className="py-3 px-4">Parameter Name</th>
                        <th className="py-3 px-4 text-center">Unit</th>
                        <th className="py-3 px-4 text-right text-rose-400 font-bold">Worst Batch Avg</th>
                        <th className="py-3 px-4 text-right text-cyan-300 font-bold">Baseline Avg</th>
                        <th className="py-3 px-4 text-right text-emerald-400 font-bold">Good / Best Avg</th>
                        <th className="py-3 px-4 text-right">Worst vs Base Deficit</th>
                        <th className="py-3 px-4 text-center">Diagnostic Significance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5 font-mono">
                      {activeCohortMetrics.map(m => {
                        const stat = cohortParamsMap[m.id]
                        const worstVal = stat?.stats?.worst?.mean ?? 0
                        const baseVal = stat?.stats?.baseline?.mean ?? 0
                        const bestVal = stat?.stats?.best?.mean ?? 0
                        const devWorst = stat?.deviation_worst_vs_base_pct ?? 0

                        let devBadge = 'bg-slate-800 text-slate-400'
                        if (devWorst > 5) {
                          devBadge = 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                        } else if (devWorst < -5) {
                          devBadge = 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                        }

                        return (
                          <tr key={`table-metric-${m.id}`} className="hover:bg-white/5 transition-colors">
                            <td className="py-2.5 px-4 font-sans text-white font-medium">{m.name}</td>
                            <td className="py-2.5 px-4 text-center text-slate-400 font-sans">{m.unit}</td>
                            <td className="py-2.5 px-4 text-right text-rose-300 font-bold">{Number(worstVal).toFixed(2)}</td>
                            <td className="py-2.5 px-4 text-right text-cyan-300 font-bold">{Number(baseVal).toFixed(2)}</td>
                            <td className="py-2.5 px-4 text-right text-emerald-300 font-bold">{Number(bestVal).toFixed(2)}</td>
                            <td className="py-2.5 px-4 text-right">
                              <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${devBadge}`}>
                                {devWorst > 0 ? `+${devWorst.toFixed(1)}%` : `${devWorst.toFixed(1)}%`}
                              </span>
                            </td>
                            <td className="py-2.5 px-4 text-center font-sans text-[11px]">
                              {Math.abs(devWorst) > 15 ? (
                                <span className="text-rose-400 font-semibold flex items-center justify-center gap-1">
                                  <i className="fa-solid fa-triangle-exclamation text-rose-400"></i> High Deviation
                                </span>
                              ) : Math.abs(devWorst) > 5 ? (
                                <span className="text-amber-400 font-medium">Moderate Delta</span>
                              ) : (
                                <span className="text-emerald-400 font-medium">Within Envelope</span>
                              )}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* ── RAW BATCH RECORD EXPLORER VIEW ── */
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-400">
                Displaying individual batch telemetry across active <strong>{activeCohortCategoryObj.name}</strong> parameters. Click any batch to launch deep single-event RCA below.
              </div>
              <div className="w-64">
                <input
                  type="text"
                  placeholder="Filter by Plant (e.g. S-6) or Date..."
                  value={cohortBatchSearch}
                  onChange={(e) => setCohortBatchSearch(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-900/90 border border-white/10 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
                />
              </div>
            </div>

            <div className="overflow-x-auto max-h-[420px] custom-scrollbar border border-white/10 rounded-xl">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-900/95 sticky top-0 z-10 text-slate-400 font-semibold border-b border-white/10">
                  <tr>
                    <th className="p-3">Batch Date</th>
                    <th className="p-3">Plant</th>
                    <th className="p-3">Shift</th>
                    <th className="p-3 text-center">Cohort</th>
                    <th className="p-3 text-right">Recovery %</th>
                    {activeCohortMetrics.slice(0, 6).map(m => (
                      <th key={`th-${m.id}`} className="p-3 text-right">
                        {m.name}
                      </th>
                    ))}
                    <th className="p-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {((cohortDistributionData?.batches || eventsData?.events || []).filter(b => {
                    if (selectedCohortFilter !== 'ALL' && b.classification !== selectedCohortFilter) return false
                    if (cohortBatchSearch) {
                      const q = cohortBatchSearch.toLowerCase()
                      return String(b.plant_id).toLowerCase().includes(q) || String(b.date).toLowerCase().includes(q) || String(b.shift).toLowerCase().includes(q)
                    }
                    return true
                  })).slice(0, 100).map(b => {
                    const isSelected = selectedEvent && selectedEvent.plant_id === b.plant_id && selectedEvent.date === b.date && selectedEvent.shift === b.shift
                    return (
                      <tr
                        key={`cohort-row-${b.plant_id}-${b.date}-${b.shift}`}
                        onClick={() => handleSelectEvent(b)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-cyan-500/20 border-l-4 border-l-cyan-400 font-semibold text-white'
                            : 'hover:bg-white/5 text-slate-300'
                        }`}
                      >
                        <td className="p-3 font-semibold text-white">{b.date}</td>
                        <td className="p-3 font-bold text-cyan-400">{b.plant_id}</td>
                        <td className="p-3">{b.shift}</td>
                        <td className="p-3 text-center">
                          <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md border ${
                            b.classification === 'WORST'
                              ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                              : (b.classification === 'BEST'
                                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                                  : 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40')
                          }`}>
                            {b.classification === 'BEST' ? 'GOOD/BEST' : b.classification}
                          </span>
                        </td>
                        <td className={`p-3 text-right font-extrabold ${
                          b.classification === 'WORST' ? 'text-rose-400' : (b.classification === 'BEST' ? 'text-emerald-400' : 'text-cyan-300')
                        }`}>
                          {b.recovery_pct}%
                        </td>
                        {activeCohortMetrics.slice(0, 6).map(m => {
                          const val = b.params ? b.params[m.id] : b[m.id]
                          return (
                            <td key={`td-${m.id}`} className="p-3 text-right font-mono text-slate-300">
                              {val !== undefined && val !== null ? Number(val).toFixed(2) : '-'}
                            </td>
                          )
                        })}
                        <td className="p-3 text-center">
                          <button
                            type="button"
                            className={`px-2.5 py-1 rounded text-[11px] font-bold transition-all ${
                              isSelected
                                ? 'bg-cyan-500 text-slate-950 shadow-md'
                                : 'bg-slate-800 hover:bg-cyan-600 text-white'
                            }`}
                          >
                            {isSelected ? 'Investigating' : 'Analyze RCA'}
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

            {/* 6. Selected Event RCA Detailed Analysis Section */}
      {selectedEvent && (
        <div className="space-y-6 pt-2">
          {/* RCA Section Header & Event Comparison Summary */}
          <div className="glass-card p-6 border-cyan-500/30">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6 pb-4 border-b border-white/10">
              <div>
                <span className="text-xs font-bold px-2.5 py-1 rounded-md bg-rose-500/20 text-rose-300 border border-rose-500/30 uppercase tracking-wider">
                  Deep Root Cause Analysis
                </span>
                <h2 className="text-xl font-black text-white mt-1.5 flex items-center gap-3">
                  Event on {selectedEvent.date} ({selectedEvent.shift}) — Plant {selectedEvent.plant_id}
                </h2>
                <p className="text-xs text-slate-400">
                  Comparing selected abnormal event parameters against historical baseline and top performance operation (All mass in MT)
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={() => handleOpenTraceability('WORST')}
                  className="px-3 py-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-cyan-300 border border-cyan-500/30 text-xs font-semibold"
                >
                  <i className="fa-solid fa-list-check mr-1.5"></i>
                  View Underlying Records
                </button>
              </div>
            </div>

            {/* Event Comparison KPI Metric Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-slate-900/70 border border-rose-500/30">
                <div className="text-xs text-slate-400 mb-1">Event Bromine Recovery</div>
                <div className="text-2xl font-black text-rose-400">{selectedEvent.recovery_pct}%</div>
                <div className="text-[11px] text-slate-400 mt-1">
                  Yield: <strong className="text-emerald-300">{Number(selectedEvent.bromine_produced_mt).toFixed(2)} MT</strong> / Available: <strong className="text-sky-300">{Number(selectedEvent.available_bromine_mt).toFixed(2)} MT</strong>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-900/70 border border-cyan-500/30">
                <div className="text-xs text-slate-400 mb-1">Loss vs Baseline Benchmark</div>
                <div className="text-2xl font-black text-rose-400">
                  {selectedEvent.deviation_pct}% <span className="text-xs font-normal text-slate-400">pts</span>
                </div>
                <div className="text-[11px] text-cyan-300 mt-1">
                  Baseline Target: {analysisData?.event_summary?.baseline_recovery_pct || overviewData?.cohort_summary?.baseline_avg_recovery || 0}%
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-900/70 border border-amber-500/30">
                <div className="text-xs text-slate-400 mb-1">Bromine Production Deficit</div>
                <div className="text-2xl font-black text-amber-400">
                  {Number(selectedEvent.production_loss_mt).toFixed(2)} MT
                </div>
                <div className="text-[11px] text-slate-400 mt-1">
                  Unrecovered bromine lost in effluent/vent
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-900/70 border border-emerald-500/30">
                <div className="text-xs text-slate-400 mb-1">Loss vs Best Historical</div>
                <div className="text-2xl font-black text-rose-400">
                  {analysisData?.event_summary?.loss_vs_best_pct ?? '—'}% <span className="text-xs font-normal text-slate-400">pts</span>
                </div>
                <div className="text-[11px] text-emerald-300 mt-1">
                  Best Benchmark: {analysisData?.event_summary?.best_recovery_pct || overviewData?.cohort_summary?.best_avg_recovery || 0}%
                </div>
              </div>
            </div>
          </div>

          {/* 7. Parameter Deviation Ranking Table */}
          <div className="glass-card p-5 border-white/10">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <i className="fa-solid fa-ranking-star text-amber-400"></i>
                  Process Parameters with Largest Historical Deviation
                </h3>
                <p className="text-xs text-slate-400">
                  Ranked by magnitude of percentage deviation from normal baseline operation. Click any parameter row to inspect correlation &amp; operating window.
                </p>
              </div>
              <span className="text-xs text-slate-400">
                {analysisData?.parameter_ranking?.length || 0} process parameters analyzed
              </span>
            </div>

            {analysisLoading ? (
              <div className="flex items-center justify-center py-12">
                <div className="w-6 h-6 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin"></div>
              </div>
            ) : (
              <div className="overflow-x-auto max-h-[420px] custom-scrollbar border border-white/5 rounded-xl">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-900/90 sticky top-0 z-10 text-slate-400 font-semibold border-b border-white/10">
                    <tr>
                      <th className="p-3">Parameter Name</th>
                      <th className="p-3">Subsystem</th>
                      <th className="p-3 text-right">Event Value</th>
                      <th className="p-3 text-right">Baseline Mean</th>
                      <th className="p-3 text-right">Best Mean</th>
                      <th className="p-3 text-right">Deviation Δ</th>
                      <th className="p-3 text-right">Deviation %</th>
                      <th className="p-3">Correlation with Recovery</th>
                      <th className="p-3">Evidence Strength</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {(analysisData?.parameter_ranking || []).map((param) => {
                      const isSelected = selectedParamId === param.id
                      const isDevPos = param.deviation_pct >= 0
                      return (
                        <tr
                          key={param.id}
                          onClick={() => handleSelectParam(param.id)}
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-cyan-500/15 border-l-4 border-l-cyan-400 font-medium'
                              : 'hover:bg-white/5 text-slate-300'
                          }`}
                        >
                          <td className="p-3 font-bold text-white flex items-center gap-2">
                            {isSelected && <i className="fa-solid fa-arrow-right text-cyan-400 text-[10px]"></i>}
                            {param.name}
                          </td>
                          <td className="p-3">
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-white/5">
                              {param.category}
                            </span>
                          </td>
                          <td className="p-3 text-right font-extrabold text-white">
                            {param.event_value} <span className="text-[10px] text-slate-400 font-normal">{param.unit}</span>
                          </td>
                          <td className="p-3 text-right text-slate-300">
                            {param.baseline_mean} <span className="text-[10px] text-slate-500">{param.unit}</span>
                          </td>
                          <td className="p-3 text-right text-emerald-400">
                            {param.best_mean} <span className="text-[10px] text-slate-500">{param.unit}</span>
                          </td>
                          <td className={`p-3 text-right font-bold ${isDevPos ? 'text-amber-400' : 'text-rose-400'}`}>
                            {isDevPos ? `+${param.deviation_abs}` : param.deviation_abs}
                          </td>
                          <td className={`p-3 text-right font-black ${isDevPos ? 'text-amber-400' : 'text-rose-400'}`}>
                            {isDevPos ? `+${param.deviation_pct}%` : `${param.deviation_pct}%`}
                          </td>
                          <td className="p-3">
                            <span className="text-xs font-semibold text-slate-300">
                              r = {param.correlation_with_recovery > 0 ? `+${param.correlation_with_recovery}` : param.correlation_with_recovery}
                            </span>
                          </td>
                          <td className="p-3">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                              param.evidence_strength === 'Strong Historical Evidence'
                                ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                                : (param.evidence_strength === 'Moderate Evidence'
                                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                                    : 'bg-slate-800 text-slate-400 border-white/10')
                            }`}>
                              {param.evidence_strength}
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

          {/* 8. Parameter Drilldown Studio (Scatter Plot + Operating Window + Timeline Overlay) */}
          {currentParamObj && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Column: Historical Operating Window Envelope & Cohort Statistics */}
              <div className="lg:col-span-5 glass-card p-5 border-white/10 space-y-5">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-300 border border-cyan-500/20 uppercase">
                      Operating Envelope
                    </span>
                    <span className="text-xs text-slate-400">Parameter: <strong>{currentParamObj.name}</strong></span>
                  </div>
                  <h4 className="text-base font-bold text-white mt-1">Historical Operating Window</h4>
                  <p className="text-xs text-slate-400">
                    Interquartile ranges (P25 – P75) of {currentParamObj.name} across historical performance cohorts
                  </p>
                </div>

                {/* Operating Range Bars */}
                <div className="space-y-4 pt-2">
                  {/* BEST RANGE */}
                  <div className="p-3.5 rounded-xl bg-slate-900/70 border border-emerald-500/20">
                    <div className="flex items-center justify-between text-xs font-semibold text-emerald-400 mb-1.5">
                      <span className="flex items-center gap-1.5">
                        <i className="fa-solid fa-circle-check"></i>
                        Best Performance Range
                      </span>
                      <span>
                        {currentParamObj.operating_envelope.best.p25} – {currentParamObj.operating_envelope.best.p75} {currentParamObj.unit}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 flex justify-between">
                      <span>Median: {currentParamObj.operating_envelope.best.median} {currentParamObj.unit}</span>
                      <span>Mean: {currentParamObj.operating_envelope.best.mean} {currentParamObj.unit}</span>
                    </div>
                  </div>

                  {/* BASELINE RANGE */}
                  <div className="p-3.5 rounded-xl bg-slate-900/70 border border-cyan-500/20">
                    <div className="flex items-center justify-between text-xs font-semibold text-cyan-300 mb-1.5">
                      <span className="flex items-center gap-1.5">
                        <i className="fa-solid fa-gauge"></i>
                        Normal Baseline Range
                      </span>
                      <span>
                        {currentParamObj.operating_envelope.baseline.p25} – {currentParamObj.operating_envelope.baseline.p75} {currentParamObj.unit}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 flex justify-between">
                      <span>Median: {currentParamObj.operating_envelope.baseline.median} {currentParamObj.unit}</span>
                      <span>Mean: {currentParamObj.operating_envelope.baseline.mean} {currentParamObj.unit}</span>
                    </div>
                  </div>

                  {/* WORST RANGE */}
                  <div className="p-3.5 rounded-xl bg-slate-900/70 border border-rose-500/20">
                    <div className="flex items-center justify-between text-xs font-semibold text-rose-400 mb-1.5">
                      <span className="flex items-center gap-1.5">
                        <i className="fa-solid fa-triangle-exclamation"></i>
                        Worst Performance Range
                      </span>
                      <span>
                        {currentParamObj.operating_envelope.worst.p25} – {currentParamObj.operating_envelope.worst.p75} {currentParamObj.unit}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 flex justify-between">
                      <span>Median: {currentParamObj.operating_envelope.worst.median} {currentParamObj.unit}</span>
                      <span>Mean: {currentParamObj.operating_envelope.worst.mean} {currentParamObj.unit}</span>
                    </div>
                  </div>

                  {/* SELECTED EVENT VALUE */}
                  <div className="p-3.5 rounded-xl bg-slate-900/90 border border-rose-500/50 shadow-md shadow-rose-950/40">
                    <div className="flex items-center justify-between text-xs font-bold text-white mb-1">
                      <span className="text-rose-400 font-bold">Selected Event Observation:</span>
                      <span className="text-lg font-black text-rose-400">
                        {currentParamObj.event_value} {currentParamObj.unit}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Deviation: <strong className="text-rose-400">{currentParamObj.deviation_pct > 0 ? `+${currentParamObj.deviation_pct}%` : `${currentParamObj.deviation_pct}%`}</strong> compared to Baseline
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-300">
                  <i className="fa-solid fa-circle-info mr-1.5"></i>
                  <strong>Engineering Note:</strong> Historical operating windows depict actual past operation and are not automated process setpoint commands.
                </div>
              </div>

              {/* Right Column: Historical Scatter Plot & Correlation */}
              <ChartCard
                title={`Historical Relationship: ${currentParamObj.name} vs. Recovery`}
                subtitle={`Pearson Correlation: r = ${activeCorrR} • Range: ${activeScatterRange.label} (${filteredScatterPoints.length} observations in ${scatterYearFilter === 'ALL' ? 'Total' : scatterYearFilter})`}
                icon="fa-solid fa-chart-simple text-cyan-400"
                className="lg:col-span-7 glass-card p-5 border-white/10 flex flex-col justify-between"
                headerRight={
                  <div className="flex flex-wrap items-center gap-2.5">
                    {/* Dynamic Date Range Display on the side of the year buttons */}
                    <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900/90 border border-cyan-500/30 text-xs shadow-sm">
                      <i className="fa-solid fa-calendar-days text-cyan-400 text-xs"></i>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] text-slate-400 font-semibold">Date Range:</span>
                        <span className="font-bold text-cyan-300">{activeScatterRange.label}</span>
                        <span className="text-[10px] text-slate-400">({activeScatterRange.full})</span>
                      </div>
                    </div>

                    {/* Year 2025 / 2026 Filter Segmented Control */}
                    <div className="flex items-center bg-slate-900/90 rounded-lg p-0.5 border border-white/10 text-xs">
                      <button
                        type="button"
                        onClick={() => setScatterYearFilter('ALL')}
                        className={`px-2.5 py-1 rounded-md font-bold transition-all ${
                          scatterYearFilter === 'ALL'
                            ? 'bg-cyan-500 text-slate-950 shadow-sm'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        All Data
                      </button>
                      <button
                        type="button"
                        onClick={() => setScatterYearFilter('2025')}
                        className={`px-2.5 py-1 rounded-md font-bold transition-all ${
                          scatterYearFilter === '2025'
                            ? 'bg-cyan-500 text-slate-950 shadow-sm'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        2025
                      </button>
                      <button
                        type="button"
                        onClick={() => setScatterYearFilter('2026')}
                        className={`px-2.5 py-1 rounded-md font-bold transition-all ${
                          scatterYearFilter === '2026'
                            ? 'bg-cyan-500 text-slate-950 shadow-sm'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        2026
                      </button>
                    </div>

                    <span className="text-[11px] font-semibold text-rose-300 bg-rose-500/10 px-2.5 py-1 rounded border border-rose-500/20">
                      ● Event Value
                    </span>
                  </div>
                }
                chartHeight="h-[320px]"
              >
                <div className="flex-1 w-full min-h-0 flex flex-col justify-between">
                  <div className="flex-1 w-full min-h-[280px]">
                    {scatterLoading ? (
                      <div className="flex items-center justify-center h-full">
                        <div className="w-6 h-6 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin"></div>
                      </div>
                    ) : (
                      <Scatter data={scatterChartData} options={scatterChartOptions} />
                    )}
                  </div>
                  <div className="text-center pt-2 text-[11px] text-slate-500 italic flex-shrink-0">
                    "Correlation does not establish causation. Process parameters must be verified with physical reaction chemistry."
                  </div>
                </div>
              </ChartCard>
            </div>
          )}

          {/* 9. Context Window: Timeline (±7 Days around Event) */}
          <ChartCard
            title="Event Context Timeline (±7 Days Window)"
            subtitle={`Tracking ${currentParamObj?.name || 'Parameter'} and Recovery % from ${analysisData?.timeline_context?.window_start} to ${analysisData?.timeline_context?.window_end}`}
            icon="fa-solid fa-clock-rotate-left text-emerald-400"
            className="glass-card p-5 border-white/10"
            headerRight={
              <span className="text-xs text-slate-400 font-semibold">
                Selected Event: <strong className="text-rose-400">{selectedEvent.date} ({selectedEvent.shift})</strong>
              </span>
            }
            chartHeight="h-[340px]"
          >
            <Chart type="line" data={contextChartData} options={contextChartOptions} />
          </ChartCard>
        </div>
      )}

      {/* 🌟 7. GEMINI AI FLEET-WIDE & SHIFT-WISE ROOT CAUSE INTELLIGENCE CARD (GLOBAL & STANDALONE) 🌟 */}
      <div id="ai-rca-section" className="glass-card p-7 border-purple-500/40 relative overflow-hidden bg-gradient-to-b from-purple-950/30 via-slate-900/90 to-slate-950/98 shadow-2xl rounded-2xl">
        {/* Ambient background glow */}
        <div className="absolute -right-20 -top-20 w-96 h-96 bg-purple-600/15 rounded-full blur-3xl pointer-events-none"></div>

        {/* AI Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-purple-500/20 relative z-10">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-purple-600 to-indigo-500 flex items-center justify-center text-white text-xl font-bold shadow-lg shadow-purple-500/30 animate-pulse shrink-0">
              <i className="fa-solid fa-brain"></i>
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h3 className="text-lg font-extrabold text-white tracking-wide">
                  Gemini AI Root Cause Intelligence &amp; Shift Diagnosis
                </h3>
                <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/40">
                  Regime: {selectedRegime}
                </span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-white/10">
                  {aiAnalysis?.model_used || 'Gemini Flash'}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Stoichiometric reaction kinetics, column hydraulics, and diurnal shift-by-shift failure synthesis
              </p>
            </div>
          </div>

          {/* Top Scope Selector & Action Controls */}
          <div className="flex flex-wrap items-center gap-2.5 relative z-20">
            {/* Scope Selection Pill Group */}
            <div className="flex items-center bg-slate-950/90 p-1 rounded-xl border border-white/10 text-xs shadow-inner">
              <button
                type="button"
                onClick={() => {
                  setAiAnalysisScope('ALL_WORST')
                  handleGenerateAI('ALL_WORST')
                }}
                disabled={aiLoading}
                className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  aiAnalysisScope === 'ALL_WORST'
                    ? 'bg-rose-500 text-white shadow-md shadow-rose-500/30 scale-[1.02]'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <i className="fa-solid fa-triangle-exclamation text-[10px]"></i>
                <span>All Worst Batches</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setAiAnalysisScope('WORST_VS_BEST')
                  handleGenerateAI('WORST_VS_BEST')
                }}
                disabled={aiLoading}
                className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  aiAnalysisScope === 'WORST_VS_BEST'
                    ? 'bg-cyan-500 text-slate-950 font-black shadow-md shadow-cyan-500/30 scale-[1.02]'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <i className="fa-solid fa-code-compare text-[10px]"></i>
                <span>Worst vs Best</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setAiAnalysisScope('BEST_BENCHMARK')
                  handleGenerateAI('BEST_BENCHMARK')
                }}
                disabled={aiLoading}
                className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  aiAnalysisScope === 'BEST_BENCHMARK'
                    ? 'bg-emerald-500 text-slate-950 font-black shadow-md shadow-emerald-500/30 scale-[1.02]'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <i className="fa-solid fa-trophy text-[10px]"></i>
                <span>Golden Recipe</span>
              </button>

              {selectedEvent && (
                <button
                  type="button"
                  onClick={() => {
                    setAiAnalysisScope('SINGLE_EVENT')
                    handleGenerateAI('SINGLE_EVENT')
                  }}
                  disabled={aiLoading}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                    aiAnalysisScope === 'SINGLE_EVENT'
                      ? 'bg-purple-500 text-white shadow-md shadow-purple-500/30 scale-[1.02]'
                      : 'text-purple-300 hover:text-white hover:bg-purple-500/10'
                  }`}
                >
                  <i className="fa-solid fa-crosshairs text-[10px]"></i>
                  <span>Selected Event</span>
                </button>
              )}
            </div>

            {/* Primary Action Button */}
            <button
              type="button"
              onClick={() => handleGenerateAI(aiAnalysisScope || 'ALL_WORST')}
              disabled={aiLoading}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white transition-all shadow-lg cursor-pointer ${
                aiLoading
                  ? 'bg-purple-900/60 border border-purple-500/30 cursor-not-allowed opacity-75'
                  : 'bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 shadow-purple-600/30 border border-purple-400/40 hover:scale-[1.02]'
              }`}
            >
              {aiLoading ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>Analyzing Telemetry...</span>
                </>
              ) : (
                <>
                  <i className="fa-solid fa-wand-magic-sparkles text-amber-300"></i>
                  <span>{aiAnalysis ? 'Regenerate Analysis' : 'Run AI Analysis'}</span>
                </>
              )}
            </button>

            {aiAnalysis && (
              <button
                type="button"
                onClick={handleCopyReport}
                className="px-3 py-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 text-slate-300 hover:text-white border border-white/10 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
                title="Copy formatted diagnostic report to clipboard"
              >
                <i className={`fa-solid ${copiedReport ? 'fa-check text-emerald-400' : 'fa-copy'}`}></i>
                <span>{copiedReport ? 'Copied' : 'Copy'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowApiKeyModal(true)}
              className="p-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 text-slate-400 hover:text-purple-300 border border-white/10 text-xs transition-all cursor-pointer"
              title="Configure Gemini API Key"
            >
              <i className="fa-solid fa-key"></i>
            </button>
          </div>
        </div>

        {/* AI Error Alert */}
        {aiError && (
          <div className="mt-5 p-4 rounded-xl bg-rose-950/40 border border-rose-500/40 text-sm text-rose-300 flex items-start gap-3">
            <i className="fa-solid fa-triangle-exclamation text-rose-400 text-lg mt-0.5 shrink-0"></i>
            <div className="flex-1">
              <div className="font-bold text-white mb-1">AI Diagnostic Engine Notice</div>
              <div className="text-xs leading-relaxed">{aiError}</div>
            </div>
          </div>
        )}

        {/* Initial Prompt State */}
        {!aiAnalysis && !aiLoading && !aiError && (
          <div className="py-10 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400 text-2xl mx-auto">
              <i className="fa-solid fa-microchip"></i>
            </div>
            <div className="max-w-xl mx-auto space-y-2">
              <h4 className="text-base font-bold text-slate-200">Industrial Chemistry Root Cause &amp; Shift Synthesis</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Click <strong>"All Worst Batches"</strong>, <strong>"Worst vs Best"</strong>, or <strong>"Golden Recipe"</strong> above to perform a physics-informed AI diagnosis across the active <strong>{selectedRegime}</strong> regime.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => handleGenerateAI('ALL_WORST')}
                  className="px-5 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-purple-600/30 transition-all cursor-pointer"
                >
                  <i className="fa-solid fa-play mr-1.5 text-amber-300"></i> Run Fleet AI Analysis ({selectedRegime})
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Loading Skeleton */}
        {aiLoading && (
          <div className="py-10 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-6 h-6 border-2 border-purple-400 border-t-transparent rounded-full animate-spin"></div>
              <span className="text-sm text-purple-300 font-semibold animate-pulse">
                Evaluating chemical reaction stoichiometry, column hydraulics, and diurnal shift variations...
              </span>
            </div>
            <div className="h-4 bg-purple-900/20 rounded animate-pulse w-3/4"></div>
            <div className="h-4 bg-purple-900/20 rounded animate-pulse w-5/6"></div>
            <div className="h-4 bg-purple-900/20 rounded animate-pulse w-2/3"></div>
          </div>
        )}

        {/* Loaded AI Analysis Results */}
        {aiAnalysis && (
          <div className="mt-6 space-y-6">
            {/* Sub-View Navigation Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-white/5">
              <div className="flex items-center bg-slate-950/80 p-1 rounded-xl border border-white/10 text-xs">
                <button
                  type="button"
                  onClick={() => setAiActiveTab('ALL')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                    aiActiveTab === 'ALL'
                      ? 'bg-purple-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <span>Full Synthesis</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAiActiveTab('FUNDAMENTAL')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                    aiActiveTab === 'FUNDAMENTAL'
                      ? 'bg-purple-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <span>Fundamental Cause</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAiActiveTab('SHIFT_WISE')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                    aiActiveTab === 'SHIFT_WISE'
                      ? 'bg-purple-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <span>Shift-by-Shift</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAiActiveTab('EVIDENCE')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                    aiActiveTab === 'EVIDENCE'
                      ? 'bg-purple-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <span>Parameter Evidence</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAiActiveTab('RECOMMENDATIONS')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                    aiActiveTab === 'RECOMMENDATIONS'
                      ? 'bg-purple-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <span>Recommendations</span>
                </button>
              </div>

              {/* Headline Yield Benchmark Badges */}
              <div className="flex items-center gap-2 text-xs flex-wrap">
                <span className="px-2.5 py-1 rounded-md bg-rose-500/20 text-rose-300 border border-rose-500/30 font-bold">
                  Worst Mean: {aiAnalysis.recovery_benchmarks?.worst_mean || 0}%
                </span>
                <span className="px-2.5 py-1 rounded-md bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 font-bold">
                  Baseline Mean: {aiAnalysis.recovery_benchmarks?.baseline_mean || 0}%
                </span>
                <span className="px-2.5 py-1 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold">
                  Best Mean: {aiAnalysis.recovery_benchmarks?.best_mean || 0}%
                </span>
              </div>
            </div>

            {/* 1. Headline & Executive Summary */}
            {(aiActiveTab === 'ALL' || aiActiveTab === 'FUNDAMENTAL') && (
              <div className="p-5 rounded-2xl bg-purple-950/40 border border-purple-500/30 space-y-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-purple-300 px-2.5 py-0.5 rounded-md bg-purple-500/20 border border-purple-500/30">
                    Diagnostic Headline
                  </span>
                  <span className="text-xs text-slate-400 font-semibold">
                    Scope: {aiAnalysisScope}
                  </span>
                </div>
                <h4 className="text-lg font-black text-white leading-snug">
                  {(aiAnalysis.headline || aiAnalysis.primary_root_cause || '').replace(/\*/g, '')}
                </h4>
                {aiAnalysis.executive_summary && (
                  <p className="text-xs text-slate-300 leading-relaxed pt-1 whitespace-pre-line border-t border-white/5">
                    {aiAnalysis.executive_summary.replace(/\*/g, '')}
                  </p>
                )}
              </div>
            )}

            {/* 2. 🌟 FUNDAMENTAL SCIENTIFIC ROOT CAUSE 🌟 */}
            {(aiActiveTab === 'ALL' || aiActiveTab === 'FUNDAMENTAL') && (
              <div className="p-6 rounded-2xl bg-gradient-to-r from-rose-950/40 via-purple-950/40 to-slate-900/80 border border-rose-500/30 space-y-2.5">
                <div className="flex items-center gap-2 text-rose-300 font-bold text-xs uppercase tracking-wider">
                  <i className="fa-solid fa-atom text-rose-400 text-sm"></i>
                  <span>Main Fundamental Root Cause (Chemical Stoichiometry &amp; Column Kinetics)</span>
                </div>
                <p className="text-sm text-slate-200 leading-relaxed font-medium">
                  {(aiAnalysis.fundamental_root_cause || aiAnalysis.primary_root_cause || '').replace(/\*/g, '')}
                </p>
              </div>
            )}

            {/* 3. 🌟 SHIFT-WISE ROOT CAUSE DIAGNOSTIC GRID (Shift 1 vs Shift 2 vs Shift 3) 🌟 */}
            {(aiActiveTab === 'ALL' || aiActiveTab === 'SHIFT_WISE') && aiAnalysis.shift_wise_analysis && (
              <div className="space-y-4 pt-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                    <i className="fa-solid fa-clock-rotate-left text-amber-400"></i>
                    Shift-by-Shift Root Cause Diagnosis &amp; Variability (Shift 1 vs Shift 2 vs Shift 3)
                  </h4>
                  <span className="text-[11px] text-slate-400">
                    Operational &amp; thermal dynamics across 8-hour operating cycles
                  </span>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  {/* SHIFT 1 CARD */}
                  {aiAnalysis.shift_wise_analysis.shift_1 && (
                    <div className="p-5 rounded-2xl bg-slate-900/80 border border-amber-500/30 space-y-3 flex flex-col justify-between hover:border-amber-400/50 transition-all">
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black px-2.5 py-1 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/40 uppercase">
                            Shift 1 (Morning)
                          </span>
                          <span className="text-[11px] font-bold text-slate-400">
                            {aiAnalysis.shift_wise_analysis.shift_1.batch_count} Worst Shifts ({aiAnalysis.shift_wise_analysis.shift_1.failure_rate_pct}% Fail Rate)
                          </span>
                        </div>

                        <div className="flex items-center justify-between p-2 rounded-xl bg-slate-950/60 border border-white/5 text-xs">
                          <span>Avg Yield: <strong className="text-amber-300">{aiAnalysis.shift_wise_analysis.shift_1.avg_recovery_pct}%</strong></span>
                          <span>Total Loss: <strong className="text-rose-400">{aiAnalysis.shift_wise_analysis.shift_1.loss_mt} MT</strong></span>
                        </div>

                        <div>
                          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                            Primary Failure Mechanism:
                          </div>
                          <p className="text-xs text-slate-200 leading-relaxed">
                            {aiAnalysis.shift_wise_analysis.shift_1.primary_failure_reason}
                          </p>
                        </div>

                        {aiAnalysis.shift_wise_analysis.shift_1.contributing_parameters && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {aiAnalysis.shift_wise_analysis.shift_1.contributing_parameters.map((p, idx) => (
                              <span key={`s1-param-${idx}`} className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-white/5">
                                {p}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="p-2.5 rounded-xl bg-amber-950/20 border border-amber-500/20 text-[11px] text-amber-200 mt-2">
                        <strong className="text-amber-300 block mb-0.5 flex items-center gap-1">
                          <i className="fa-solid fa-circle-check text-[10px]"></i> Shift 1 Corrective Action:
                        </strong>
                        {aiAnalysis.shift_wise_analysis.shift_1.shift_specific_action}
                      </div>
                    </div>
                  )}

                  {/* SHIFT 2 CARD */}
                  {aiAnalysis.shift_wise_analysis.shift_2 && (
                    <div className="p-5 rounded-2xl bg-slate-900/80 border border-rose-500/30 space-y-3 flex flex-col justify-between ring-1 ring-rose-500/20 hover:border-rose-400/50 transition-all">
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black px-2.5 py-1 rounded-md bg-rose-500/20 text-rose-300 border border-rose-500/40 uppercase">
                            Shift 2 (Afternoon / Day)
                          </span>
                          <span className="text-[11px] font-bold text-rose-400">
                            {aiAnalysis.shift_wise_analysis.shift_2.batch_count} Worst Shifts ({aiAnalysis.shift_wise_analysis.shift_2.failure_rate_pct}% Fail Rate)
                          </span>
                        </div>

                        <div className="flex items-center justify-between p-2 rounded-xl bg-slate-950/60 border border-white/5 text-xs">
                          <span>Avg Yield: <strong className="text-rose-300">{aiAnalysis.shift_wise_analysis.shift_2.avg_recovery_pct}%</strong></span>
                          <span>Total Loss: <strong className="text-rose-400">{aiAnalysis.shift_wise_analysis.shift_2.loss_mt} MT</strong></span>
                        </div>

                        <div>
                          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                            Primary Failure Mechanism:
                          </div>
                          <p className="text-xs text-slate-200 leading-relaxed">
                            {aiAnalysis.shift_wise_analysis.shift_2.primary_failure_reason}
                          </p>
                        </div>

                        {aiAnalysis.shift_wise_analysis.shift_2.contributing_parameters && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {aiAnalysis.shift_wise_analysis.shift_2.contributing_parameters.map((p, idx) => (
                              <span key={`s2-param-${idx}`} className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-white/5">
                                {p}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="p-2.5 rounded-xl bg-rose-950/20 border border-rose-500/20 text-[11px] text-rose-200 mt-2">
                        <strong className="text-rose-300 block mb-0.5 flex items-center gap-1">
                          <i className="fa-solid fa-circle-check text-[10px]"></i> Shift 2 Corrective Action:
                        </strong>
                        {aiAnalysis.shift_wise_analysis.shift_2.shift_specific_action}
                      </div>
                    </div>
                  )}

                  {/* SHIFT 3 CARD */}
                  {aiAnalysis.shift_wise_analysis.shift_3 && (
                    <div className="p-5 rounded-2xl bg-slate-900/80 border border-indigo-500/30 space-y-3 flex flex-col justify-between hover:border-indigo-400/50 transition-all">
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black px-2.5 py-1 rounded-md bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 uppercase">
                            Shift 3 (Night)
                          </span>
                          <span className="text-[11px] font-bold text-slate-400">
                            {aiAnalysis.shift_wise_analysis.shift_3.batch_count} Worst Shifts ({aiAnalysis.shift_wise_analysis.shift_3.failure_rate_pct}% Fail Rate)
                          </span>
                        </div>

                        <div className="flex items-center justify-between p-2 rounded-xl bg-slate-950/60 border border-white/5 text-xs">
                          <span>Avg Yield: <strong className="text-indigo-300">{aiAnalysis.shift_wise_analysis.shift_3.avg_recovery_pct}%</strong></span>
                          <span>Total Loss: <strong className="text-rose-400">{aiAnalysis.shift_wise_analysis.shift_3.loss_mt} MT</strong></span>
                        </div>

                        <div>
                          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                            Primary Failure Mechanism:
                          </div>
                          <p className="text-xs text-slate-200 leading-relaxed">
                            {aiAnalysis.shift_wise_analysis.shift_3.primary_failure_reason}
                          </p>
                        </div>

                        {aiAnalysis.shift_wise_analysis.shift_3.contributing_parameters && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {aiAnalysis.shift_wise_analysis.shift_3.contributing_parameters.map((p, idx) => (
                              <span key={`s3-param-${idx}`} className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-white/5">
                                {p}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="p-2.5 rounded-xl bg-indigo-950/20 border border-indigo-500/20 text-[11px] text-indigo-200 mt-2">
                        <strong className="text-indigo-300 block mb-0.5 flex items-center gap-1">
                          <i className="fa-solid fa-circle-check text-[10px]"></i> Shift 3 Corrective Action:
                        </strong>
                        {aiAnalysis.shift_wise_analysis.shift_3.shift_specific_action}
                      </div>
                    </div>
                  )}
                </div>

                {/* Cross-Shift Variability Callout */}
                {aiAnalysis.shift_wise_analysis.cross_shift_variability_summary && (
                  <div className="p-4 rounded-xl bg-slate-950/80 border border-white/10 text-xs text-slate-300 flex items-start gap-2.5">
                    <i className="fa-solid fa-scale-balanced text-cyan-400 text-sm mt-0.5 shrink-0"></i>
                    <div>
                      <strong className="text-white block mb-0.5">Cross-Shift Operational &amp; Diurnal Variability Synthesis:</strong>
                      <span>{aiAnalysis.shift_wise_analysis.cross_shift_variability_summary}</span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 4. Parameter Evidence Table */}
            {(aiActiveTab === 'ALL' || aiActiveTab === 'EVIDENCE') && aiAnalysis.parameter_evidence && aiAnalysis.parameter_evidence.length > 0 && (
              <div className="space-y-3 pt-2">
                <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <i className="fa-solid fa-magnifying-glass-chart text-cyan-400"></i>
                  Parameter Benchmark Evidence Across Cohorts
                </h4>

                <div className="overflow-x-auto rounded-xl border border-white/10">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-950/90 text-slate-400 font-semibold border-b border-white/10">
                      <tr>
                        <th className="py-2.5 px-3">Parameter</th>
                        <th className="py-2.5 px-3 text-right text-rose-300">Worst Avg</th>
                        <th className="py-2.5 px-3 text-right text-cyan-300">Baseline Avg</th>
                        <th className="py-2.5 px-3 text-right text-emerald-300">Best Avg</th>
                        <th className="py-2.5 px-3 text-right">Deviation</th>
                        <th className="py-2.5 px-3">Physical / Chemical Impact</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5 font-mono">
                      {aiAnalysis.parameter_evidence.map((row, idx) => (
                        <tr key={`ai-ev-${idx}`} className="hover:bg-white/5 transition-colors">
                          <td className="py-2 px-3 font-sans text-white font-medium">{row.parameter}</td>
                          <td className="py-2 px-3 text-right text-rose-300 font-bold">{row.observed_value}</td>
                          <td className="py-2 px-3 text-right text-cyan-300 font-bold">{row.normal_benchmark}</td>
                          <td className="py-2 px-3 text-right text-emerald-300 font-bold">{row.best_benchmark || '—'}</td>
                          <td className="py-2 px-3 text-right">
                            <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                              row.deviation?.startsWith('+') ? 'bg-rose-500/20 text-rose-300' : 'bg-amber-500/20 text-amber-300'
                            }`}>
                              {row.deviation}
                            </span>
                          </td>
                          <td className="py-2 px-3 font-sans text-slate-300 text-xs">{row.impact_explanation}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 5. Actionable Recommendations & Operator Guidelines */}
            {(aiActiveTab === 'ALL' || aiActiveTab === 'RECOMMENDATIONS') && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div className="p-5 rounded-2xl bg-slate-900/80 border border-emerald-500/30 space-y-3">
                  <h5 className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-2">
                    <i className="fa-solid fa-list-check"></i>
                    Prioritized Corrective Recommendations
                  </h5>
                  <ul className="space-y-2 text-xs text-slate-200">
                    {(aiAnalysis.actionable_recommendations || []).map((rec, idx) => (
                      <li key={`rec-${idx}`} className="flex items-start gap-2">
                        <span className="w-4 h-4 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                          {idx + 1}
                        </span>
                        <span>{rec.replace(/\*/g, '')}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-5 rounded-2xl bg-slate-900/80 border border-cyan-500/30 space-y-3">
                  <h5 className="text-xs font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-2">
                    <i className="fa-solid fa-users-gear"></i>
                    Operational &amp; Control Guidelines
                  </h5>
                  <div className="space-y-2.5 text-xs text-slate-200">
                    <div className="p-2.5 rounded-xl bg-slate-950/60 border border-white/5">
                      <strong className="text-cyan-300 block mb-0.5">Shift Supervisor Protocol:</strong>
                      <span>{(aiAnalysis.operator_feedback?.shift_supervisor || '—').replace(/\*/g, '')}</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-950/60 border border-white/5">
                      <strong className="text-cyan-300 block mb-0.5">Field Operator Setpoints:</strong>
                      <span>{(aiAnalysis.operator_feedback?.field_operator || '—').replace(/\*/g, '')}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>



      {/* 12. Traceability Modal (Audit Underlying MySQL Records) */}
      {showTraceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="glass-card max-w-6xl w-full max-h-[85vh] flex flex-col p-6 border-cyan-500/30 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <i className="fa-solid fa-database text-cyan-400"></i>
                  Data Traceability — Historical Database Records
                </h3>
                <p className="text-xs text-slate-400">
                  Direct audit of {traceabilityRecords?.total_matching || 0} underlying records loaded from MySQL for this calculation (All quantities in MT)
                </p>
              </div>
              <button
                onClick={() => setShowTraceModal(false)}
                className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center"
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>

            <div className="overflow-auto flex-1 my-4 custom-scrollbar border border-white/5 rounded-xl">
              {traceLoading ? (
                <div className="flex items-center justify-center py-20">
                  <div className="w-8 h-8 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin"></div>
                </div>
              ) : (
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-900 sticky top-0 z-10 text-slate-400 font-semibold border-b border-white/10">
                    <tr>
                      <th className="p-2.5">Date</th>
                      <th className="p-2.5">Plant</th>
                      <th className="p-2.5">Shift</th>
                      <th className="p-2.5 text-right">Recovery %</th>
                      <th className="p-2.5 text-right">Available Br₂ (MT)</th>
                      <th className="p-2.5 text-right">Produced Br₂ (MT)</th>
                      <th className="p-2.5 text-right">Bittern GPL</th>
                      <th className="p-2.5 text-right">Bittern Feed (MT)</th>
                      <th className="p-2.5 text-right">Chlorine Cons. (MT)</th>
                      <th className="p-2.5">Cohort</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {(traceabilityRecords?.records || []).map((row, idx) => (
                      <tr key={idx} className="hover:bg-white/5 text-slate-300">
                        <td className="p-2.5 font-medium text-white">{row.date}</td>
                        <td className="p-2.5 font-bold text-cyan-400">{row.plant_id}</td>
                        <td className="p-2.5">{row.shift}</td>
                        <td className="p-2.5 text-right font-bold text-white">{row.recovery_pct}%</td>
                        <td className="p-2.5 text-right text-sky-300">{Number(row.available_bromine_mt).toFixed(2)} MT</td>
                        <td className="p-2.5 text-right text-emerald-300">{Number(row.bromine_produced_mt).toFixed(2)} MT</td>
                        <td className="p-2.5 text-right">{row.bittern_gpl}</td>
                        <td className="p-2.5 text-right">{Number(row.bittern_consumption_mt).toFixed(2)} MT</td>
                        <td className="p-2.5 text-right">{Number(row.chlorine_consumption_mt).toFixed(2)} MT</td>
                        <td className="p-2.5">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            row.classification === 'WORST'
                              ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                              : (row.classification === 'BEST'
                                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                                  : 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40')
                          }`}>
                            {row.classification || 'NORMAL'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-white/10 text-xs text-slate-400">
              <span>Showing {traceabilityRecords?.records?.length || 0} of {traceabilityRecords?.total_matching || 0} observations</span>
              <button
                onClick={() => setShowTraceModal(false)}
                className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-lg font-semibold"
              >
                Close Audit View
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 13. API Key Configuration Modal */}
      {showApiKeyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="glass-card max-w-md w-full p-6 border-purple-500/30 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <i className="fa-solid fa-key text-purple-400"></i>
                Configure Gemini API Key
              </h3>
              <button
                onClick={() => setShowApiKeyModal(false)}
                className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center"
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>

            <p className="text-xs text-slate-400">
              Enter your Google Gemini API Key to enable real-time Chemical Process Root Cause Analysis and Expert Operator Guidance:
            </p>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                Google Gemini API Key
              </label>
              <input
                type="password"
                defaultValue={aiApiKey}
                id="gemini_key_input"
                placeholder="AIzaSy..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-white/10 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
              />
              <span className="text-[10px] text-slate-500 block mt-1">
                Tip: You can also set <code>GEMINI_API_KEY=your_key</code> in <code>.env</code>.
              </span>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setShowApiKeyModal(false)}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  const val = document.getElementById('gemini_key_input')?.value || ''
                  handleSaveApiKey(val.trim())
                }}
                className="px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-xs font-bold text-white shadow-lg shadow-purple-600/30"
              >
                Save &amp; Activate
              </button>
            </div>
          </div>
        </div>
      )}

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
