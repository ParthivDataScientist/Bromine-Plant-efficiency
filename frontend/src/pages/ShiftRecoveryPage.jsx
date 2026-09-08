import React, { useState, useEffect, useMemo } from 'react'
import { Line, Bar } from 'react-chartjs-2'
import ChartDataLabels from 'chartjs-plugin-datalabels'
import ChartCard from '../components/ChartCard'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js'

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler,
  ChartDataLabels
)

export default function ShiftRecoveryPage() {
  const ALL_PLANTS = ['S-3', 'S-4', 'S-5', 'S-6', 'S-7', 'S-8', 'S-9', 'S-10']

  // Filters State
  const [filters, setFilters] = useState({
    date_from: '2025-04-01',
    date_to: '2025-06-30',
    plant: 'S-3',
    threshold: 5.0,
    pattern_filter: 'ALL',
    regime: 'STEADY_STATE'
  })

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [data, setData] = useState(null)

  // UI state
  const [chartMode, setChartMode] = useState('overlay') // 'overlay' | 'timeline'
  const [sortField, setSortField] = useState('max_abs_change')
  const [sortDirection, setSortDirection] = useState('desc')
  const [expandedDate, setExpandedDate] = useState(null)
  const [searchQuery, setSearchQuery] = useState('')

  // Plant-Level Recovery Extremes State (Bottom 10% vs Top 10%)
  const [percentileData, setPercentileData] = useState(null)
  const [percentileLoading, setPercentileLoading] = useState(false)
  const [percentileError, setPercentileError] = useState(null)
  const [percentileMode, setPercentileMode] = useState('WORST') // 'WORST' | 'BEST' | 'COMPARE'
  const [percentileStackByShift, setPercentileStackByShift] = useState(true)
  const [percentileDataLabels, setPercentileDataLabels] = useState(true)

  // Fetch Plant Percentiles
  const fetchPlantPercentiles = async () => {
    setPercentileLoading(true)
    setPercentileError(null)
    try {
      const params = new URLSearchParams({
        date_from: filters.date_from,
        date_to: filters.date_to,
        regime: filters.regime,
        percentile: '10.0'
      })
      const res = await fetch(`/api/shift-recovery-plant-percentiles?${params.toString()}`)
      if (!res.ok) {
        throw new Error(`Server returned ${res.status}: ${res.statusText}`)
      }
      const json = await res.json()
      setPercentileData(json)
    } catch (err) {
      console.error('Failed to load plant percentile data:', err)
      setPercentileError(err.message || 'Error fetching percentile data')
    } finally {
      setPercentileLoading(false)
    }
  }

  // Fetch data
  const fetchData = async () => {
    setLoading(true)
    setError(null)
    fetchPlantPercentiles()
    try {
      const params = new URLSearchParams({
        date_from: filters.date_from,
        date_to: filters.date_to,
        plant: filters.plant,
        threshold: filters.threshold.toString(),
        pattern_filter: filters.pattern_filter,
        regime: filters.regime
      })
      const res = await fetch(`/api/shift-recovery-patterns?${params.toString()}`)
      if (!res.ok) {
        throw new Error(`Server returned ${res.status}: ${res.statusText}`)
      }
      const json = await res.json()
      setData(json)
    } catch (err) {
      console.error('Failed to load shift pattern data:', err)
      setError(err.message || 'Error fetching data from server')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [filters.date_from, filters.date_to, filters.plant, filters.threshold, filters.pattern_filter, filters.regime])

  useEffect(() => {
    fetchPlantPercentiles()
  }, [filters.date_from, filters.date_to, filters.regime])

  // Presets
  const applyPreset = (preset) => {
    if (preset === 'Q1_2025') {
      setFilters(prev => ({ ...prev, date_from: '2025-04-01', date_to: '2025-06-30' }))
    } else if (preset === 'Q2_2025') {
      setFilters(prev => ({ ...prev, date_from: '2025-07-01', date_to: '2025-09-30' }))
    } else if (preset === 'FULL_YEAR') {
      setFilters(prev => ({ ...prev, date_from: '2025-04-01', date_to: '2026-03-31' }))
    } else if (preset === 'LAST_30') {
      setFilters(prev => ({ ...prev, date_from: '2025-06-01', date_to: '2025-06-30' }))
    }
  }

  // Sorting
  const sortedDates = useMemo(() => {
    if (!data || !data.dates) return []
    let list = [...data.dates]

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      list = list.filter(d => 
        d.date.toLowerCase().includes(q) || 
        d.pattern.toLowerCase().includes(q) ||
        d.plant_id.toLowerCase().includes(q)
      )
    }

    list.sort((a, b) => {
      let aVal = a[sortField]
      let bVal = b[sortField]

      if (aVal === null || aVal === undefined) aVal = -Infinity
      if (bVal === null || bVal === undefined) bVal = -Infinity

      if (typeof aVal === 'string') {
        return sortDirection === 'asc' ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal)
      }
      return sortDirection === 'asc' ? aVal - bVal : bVal - aVal
    })

    return list
  }, [data, sortField, sortDirection, searchQuery])

  const handleSort = (field) => {
    if (sortField === field) {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc')
    } else {
      setSortField(field)
      setSortDirection('desc')
    }
  }

  // Chart Data Preparation
  const chartConfig = useMemo(() => {
    if (!data || !data.dates || data.dates.length === 0) return null

    if (chartMode === 'overlay') {
      const labels = data.dates.map(d => d.date)
      const s1Data = data.dates.map(d => d.s1_recovery)
      const s2Data = data.dates.map(d => d.s2_recovery)
      const s3Data = data.dates.map(d => d.s3_recovery)

      return {
        data: {
          labels,
          datasets: [
            {
              label: 'Shift 1 Recovery (%)',
              data: s1Data,
              borderColor: '#38bdf8', // sky 400
              backgroundColor: 'rgba(56, 189, 248, 0.1)',
              borderWidth: 2,
              pointRadius: 3,
              pointHoverRadius: 6,
              tension: 0.15
            },
            {
              label: 'Shift 2 Recovery (%)',
              data: s2Data,
              borderColor: '#fbbf24', // amber 400
              backgroundColor: 'rgba(251, 191, 36, 0.1)',
              borderWidth: 2,
              pointRadius: 3,
              pointHoverRadius: 6,
              tension: 0.15
            },
            {
              label: 'Shift 3 Recovery (%)',
              data: s3Data,
              borderColor: '#c084fc', // purple 400
              backgroundColor: 'rgba(192, 132, 252, 0.1)',
              borderWidth: 2,
              pointRadius: 3,
              pointHoverRadius: 6,
              tension: 0.15
            }
          ]
        },
        options: {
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
                boxWidth: 12
              }
            },
            tooltip: {
              backgroundColor: '#0f172a',
              borderColor: '#334155',
              borderWidth: 1,
              titleColor: '#38bdf8',
              bodyColor: '#f1f5f9',
              padding: 12,
              displayColors: false,
              callbacks: {
                title: (context) => {
                  const idx = context[0]?.dataIndex
                  const dObj = data.dates[idx]
                  return dObj ? `Date: ${dObj.date} (Plant ${dObj.plant_id})` : ''
                },
                afterTitle: (context) => {
                  const idx = context[0]?.dataIndex
                  const dObj = data.dates[idx]
                  if (!dObj) return ''
                  return `Pattern: ${dObj.pattern} [Severity: ${dObj.severity}]`
                },
                label: (context) => {
                  const idx = context.dataIndex
                  const dObj = data.dates[idx]
                  if (!dObj) return ''

                  if (context.datasetIndex === 0) {
                    return `Shift 1 Recovery: ${dObj.s1_recovery != null ? dObj.s1_recovery + '%' : 'N/A'}`
                  } else if (context.datasetIndex === 1) {
                    const deltaStr = dObj.delta_12 != null ? (dObj.delta_12 > 0 ? `+${dObj.delta_12}` : `${dObj.delta_12}`) : 'N/A'
                    return [
                      `Shift 2 Recovery: ${dObj.s2_recovery != null ? dObj.s2_recovery + '%' : 'N/A'}`,
                      `  ↳ S1 → S2 Change: ${deltaStr} % pts (${dObj.t12_classification})`
                    ]
                  } else if (context.datasetIndex === 2) {
                    const deltaStr = dObj.delta_23 != null ? (dObj.delta_23 > 0 ? `+${dObj.delta_23}` : `${dObj.delta_23}`) : 'N/A'
                    return [
                      `Shift 3 Recovery: ${dObj.s3_recovery != null ? dObj.s3_recovery + '%' : 'N/A'}`,
                      `  ↳ S2 → S3 Change: ${deltaStr} % pts (${dObj.t23_classification})`
                    ]
                  }
                  return ''
                }
              }
            }
          },
          scales: {
            x: {
              grid: { color: '#1e293b' },
              ticks: { color: '#64748b', maxTicksLimit: 20, font: { size: 10 } }
            },
            y: {
              title: { display: true, text: 'Recovery %', color: '#64748b', font: { size: 11 } },
              grid: { color: '#1e293b' },
              ticks: { color: '#64748b', font: { size: 10 } },
              suggestedMin: 30,
              suggestedMax: 100
            }
          }
        }
      }
    } else {
      // Continuous Chronological Shift Timeline
      const labels = []
      const points = []
      const pointColors = []
      const pointRadii = []

      data.dates.forEach(d => {
        ['Shift 1', 'Shift 2', 'Shift 3'].forEach(sh => {
          labels.push(`${d.date} ${sh.replace('Shift ', 'S')}`)
          const rec = sh === 'Shift 1' ? d.s1_recovery : (sh === 'Shift 2' ? d.s2_recovery : d.s3_recovery)
          points.push(rec)

          if (sh === 'Shift 2') {
            if (d.t12_classification === 'IMPROVEMENT') pointColors.push('#10b981')
            else if (d.t12_classification === 'DECLINE') pointColors.push('#f43f5e')
            else pointColors.push('#64748b')
            pointRadii.push(4)
          } else if (sh === 'Shift 3') {
            if (d.t23_classification === 'IMPROVEMENT') pointColors.push('#10b981')
            else if (d.t23_classification === 'DECLINE') pointColors.push('#f43f5e')
            else pointColors.push('#64748b')
            pointRadii.push(4)
          } else {
            pointColors.push('#38bdf8')
            pointRadii.push(3)
          }
        })
      })

      return {
        data: {
          labels,
          datasets: [
            {
              label: 'Shift-to-Shift Recovery Sequence',
              data: points,
              borderColor: '#0284c7',
              backgroundColor: 'rgba(2, 132, 199, 0.05)',
              pointBackgroundColor: pointColors,
              pointBorderColor: pointColors,
              pointRadius: pointRadii,
              borderWidth: 1.5,
              tension: 0.1
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: '#0f172a',
              borderColor: '#334155',
              borderWidth: 1,
              titleColor: '#38bdf8',
              bodyColor: '#f1f5f9',
              callbacks: {
                label: (ctx) => `Recovery: ${ctx.parsed.y != null ? ctx.parsed.y + '%' : 'N/A'}`
              }
            }
          },
          scales: {
            x: {
              grid: { color: '#1e293b' },
              ticks: { color: '#64748b', maxTicksLimit: 25, font: { size: 9 } }
            },
            y: {
              grid: { color: '#1e293b' },
              ticks: { color: '#64748b', font: { size: 10 } },
              suggestedMin: 30,
              suggestedMax: 100
            }
          }
        }
      }
    }
  }, [data, chartMode])

  // Helper Badge Color
  const getPatternBadgeClass = (code) => {
    switch (code) {
      case 'DROP_RECOVERY':
        return 'bg-amber-500/10 text-amber-400 border-amber-500/30'
      case 'SPIKE_DROP':
        return 'bg-purple-500/10 text-purple-400 border-purple-500/30'
      case 'CONTINUOUS_IMPROVEMENT':
        return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
      case 'CONTINUOUS_DECLINE':
        return 'bg-rose-500/10 text-rose-400 border-rose-500/30'
      case 'S1_LOW_S2_REC':
        return 'bg-teal-500/10 text-teal-400 border-teal-500/30'
      case 'S2_DROP_S3_LOW':
        return 'bg-orange-500/10 text-orange-400 border-orange-500/30'
      case 'S3_MAJOR_DROP':
        return 'bg-red-500/10 text-red-400 border-red-500/30'
      case 'S3_MAJOR_REC':
        return 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30'
      default:
        return 'bg-slate-800 text-slate-400 border-slate-700'
    }
  }

  const getDeltaBadgeClass = (delta, threshold) => {
    if (delta == null) return 'text-slate-500'
    if (delta >= threshold) return 'text-emerald-400 font-semibold'
    if (delta <= -threshold) return 'text-rose-400 font-semibold'
    return 'text-slate-400'
  }

  // Export CSV
  const exportCsv = () => {
    if (!sortedDates.length) return
    const headers = [
      'Date',
      'Plant',
      'Shift 1 Recovery (%)',
      'Shift 2 Recovery (%)',
      'Shift 3 Recovery (%)',
      'S1->S2 Delta (% pts)',
      'S2->S3 Delta (% pts)',
      'Largest Change (% pts)',
      'Pattern',
      'Severity',
      'S1 Prod (kg)',
      'S2 Prod (kg)',
      'S3 Prod (kg)'
    ]
    const rows = sortedDates.map(d => [
      d.date,
      d.plant_id,
      d.s1_recovery ?? '',
      d.s2_recovery ?? '',
      d.s3_recovery ?? '',
      d.delta_12 ?? '',
      d.delta_23 ?? '',
      d.largest_change ?? '',
      d.pattern,
      d.severity,
      d.s1_prod ?? '',
      d.s2_prod ?? '',
      d.s3_prod ?? ''
    ])
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n')
    const encodedUri = encodeURI(csvContent)
    const link = document.createElement('a')
    link.setAttribute('href', encodedUri)
    link.setAttribute('download', `shift_recovery_patterns_${filters.plant}_${filters.date_from}_${filters.date_to}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  // Bar Chart Data for Plant-Level Shift Recovery Extremes (Bottom 10% vs Top 10%)
  const percentileChartData = useMemo(() => {
    if (!percentileData || !percentileData.plants || percentileData.plants.length === 0) {
      return { labels: [], datasets: [] }
    }

    const plants = percentileData.plants
    const labels = plants.map(p => `Plant ${p.plant_id}`)

    const createShiftDataLabel = (isStacked = true) => ({
      display: (ctx) => {
        if (!percentileDataLabels) return false
        const val = ctx.dataset.data[ctx.dataIndex]
        return val != null && val > 0
      },
      anchor: isStacked ? 'center' : 'end',
      align: isStacked ? 'center' : 'top',
      offset: isStacked ? 0 : 3,
      color: '#ffffff',
      font: { size: 10, weight: 'bold' },
      formatter: (val) => val,
      backgroundColor: 'rgba(15, 23, 42, 0.85)',
      borderColor: 'rgba(255, 255, 255, 0.2)',
      borderWidth: 1,
      borderRadius: 3,
      padding: { top: 1, bottom: 1, left: 3, right: 3 },
      clip: false
    })

    if (percentileMode === 'WORST') {
      if (percentileStackByShift) {
        return {
          labels,
          datasets: [
            {
              label: 'Shift 1 (≤ Bottom 10%)',
              data: plants.map(p => p.worst_by_shift?.['Shift 1'] || 0),
              backgroundColor: 'rgba(56, 189, 248, 0.85)',
              borderColor: '#38bdf8',
              hoverBackgroundColor: 'rgba(56, 189, 248, 1)',
              borderWidth: 1,
              borderRadius: 3,
              datalabels: createShiftDataLabel(true)
            },
            {
              label: 'Shift 2 (≤ Bottom 10%)',
              data: plants.map(p => p.worst_by_shift?.['Shift 2'] || 0),
              backgroundColor: 'rgba(245, 158, 11, 0.85)',
              borderColor: '#f59e0b',
              hoverBackgroundColor: 'rgba(245, 158, 11, 1)',
              borderWidth: 1,
              borderRadius: 3,
              datalabels: createShiftDataLabel(true)
            },
            {
              label: 'Shift 3 (≤ Bottom 10%)',
              data: plants.map(p => p.worst_by_shift?.['Shift 3'] || 0),
              backgroundColor: 'rgba(168, 85, 247, 0.85)',
              borderColor: '#a855f7',
              hoverBackgroundColor: 'rgba(168, 85, 247, 1)',
              borderWidth: 1,
              borderRadius: 3,
              datalabels: createShiftDataLabel(true)
            }
          ]
        }
      } else {
        return {
          labels,
          datasets: [
            {
              label: `Total Bad Shifts (≤ ${percentileData.bottom_threshold}%)`,
              data: plants.map(p => p.worst_count),
              backgroundColor: plants.map(p => p.plant_id === filters.plant ? 'rgba(244, 63, 94, 0.95)' : 'rgba(244, 63, 94, 0.65)'),
              borderColor: '#f43f5e',
              borderWidth: 1.5,
              borderRadius: 6,
              datalabels: createShiftDataLabel(false)
            }
          ]
        }
      }
    } else if (percentileMode === 'BEST') {
      if (percentileStackByShift) {
        return {
          labels,
          datasets: [
            {
              label: 'Shift 1 (≥ Top 10%)',
              data: plants.map(p => p.best_by_shift?.['Shift 1'] || 0),
              backgroundColor: 'rgba(56, 189, 248, 0.85)',
              borderColor: '#38bdf8',
              hoverBackgroundColor: 'rgba(56, 189, 248, 1)',
              borderWidth: 1,
              borderRadius: 3,
              datalabels: createShiftDataLabel(true)
            },
            {
              label: 'Shift 2 (≥ Top 10%)',
              data: plants.map(p => p.best_by_shift?.['Shift 2'] || 0),
              backgroundColor: 'rgba(245, 158, 11, 0.85)',
              borderColor: '#f59e0b',
              hoverBackgroundColor: 'rgba(245, 158, 11, 1)',
              borderWidth: 1,
              borderRadius: 3,
              datalabels: createShiftDataLabel(true)
            },
            {
              label: 'Shift 3 (≥ Top 10%)',
              data: plants.map(p => p.best_by_shift?.['Shift 3'] || 0),
              backgroundColor: 'rgba(168, 85, 247, 0.85)',
              borderColor: '#a855f7',
              hoverBackgroundColor: 'rgba(168, 85, 247, 1)',
              borderWidth: 1,
              borderRadius: 3,
              datalabels: createShiftDataLabel(true)
            }
          ]
        }
      } else {
        return {
          labels,
          datasets: [
            {
              label: `Total Best Shifts (≥ ${percentileData.top_threshold}%)`,
              data: plants.map(p => p.best_count),
              backgroundColor: plants.map(p => p.plant_id === filters.plant ? 'rgba(16, 185, 129, 0.95)' : 'rgba(16, 185, 129, 0.65)'),
              borderColor: '#10b981',
              borderWidth: 1.5,
              borderRadius: 6,
              datalabels: createShiftDataLabel(false)
            }
          ]
        }
      }
    } else {
      // COMPARE
      return {
        labels,
        datasets: [
          {
            label: `Bad Shifts (≤ ${percentileData.bottom_threshold}%)`,
            data: plants.map(p => p.worst_count),
            backgroundColor: 'rgba(244, 63, 94, 0.75)',
            borderColor: '#f43f5e',
            borderWidth: 1,
            borderRadius: 4,
            datalabels: createShiftDataLabel(false)
          },
          {
            label: `Best Shifts (≥ ${percentileData.top_threshold}%)`,
            data: plants.map(p => p.best_count),
            backgroundColor: 'rgba(16, 185, 129, 0.75)',
            borderColor: '#10b981',
            borderWidth: 1,
            borderRadius: 4,
            datalabels: createShiftDataLabel(false)
          }
        ]
      }
    }
  }, [percentileData, percentileMode, percentileStackByShift, percentileDataLabels, filters.plant])

  // Bar Chart Options for Plant Shift Recovery Extremes
  const percentileChartOptions = useMemo(() => {
    const isStacked = percentileMode !== 'COMPARE' && percentileStackByShift
    return {
      responsive: true,
      maintainAspectRatio: false,
      onClick: (event, elements) => {
        if (elements && elements.length > 0) {
          const index = elements[0].index
          if (percentileData?.plants?.[index]) {
            const selectedP = percentileData.plants[index].plant_id
            setFilters(prev => ({ ...prev, plant: selectedP }))
          }
        }
      },
      scales: {
        x: {
          stacked: isStacked,
          grid: { color: 'rgba(255, 255, 255, 0.05)' },
          ticks: { color: '#94a3b8', font: { size: 11, weight: 'bold' } }
        },
        y: {
          stacked: isStacked,
          beginAtZero: true,
          grace: '8%',
          title: {
            display: true,
            text: percentileMode === 'WORST'
              ? 'Bad Recovery Shifts Count (≤ Bottom 10%)'
              : percentileMode === 'BEST'
              ? 'Best Recovery Shifts Count (≥ Top 10%)'
              : 'Shift Counts (Extremes)',
            color: '#94a3b8',
            font: { size: 11, weight: 'bold' }
          },
          grid: { color: 'rgba(255, 255, 255, 0.05)' },
          ticks: { color: '#94a3b8', precision: 0 }
        }
      },
      plugins: {
        datalabels: {
          display: (ctx) => {
            if (!percentileDataLabels) return false
            const val = ctx.dataset.data[ctx.dataIndex]
            return val != null && val > 0
          },
          color: '#ffffff',
          font: {
            size: 11,
            weight: 'bold',
            family: "'Inter', sans-serif"
          },
          anchor: isStacked ? 'center' : 'end',
          align: isStacked ? 'center' : 'top',
          offset: isStacked ? 0 : 2,
          formatter: (val) => val,
          textShadowColor: 'rgba(0, 0, 0, 0.95)',
          textShadowBlur: 4
        },
        legend: {
          display: true,
          position: 'top',
          labels: {
            color: '#cbd5e1',
            font: { size: 11, weight: '600' },
            boxWidth: 12,
            boxHeight: 12
          }
        },
        tooltip: {
          backgroundColor: 'rgba(15, 23, 42, 0.96)',
          borderColor: 'rgba(255, 255, 255, 0.12)',
          borderWidth: 1,
          titleColor: '#38bdf8',
          bodyColor: '#e2e8f0',
          padding: 10,
          callbacks: {
            afterBody: (context) => {
              if (!context || !context[0] || !percentileData?.plants) return []
              const idx = context[0].dataIndex
              const p = percentileData.plants[idx]
              if (!p) return []
              return [
                `Total Shifts: ${p.total_shifts}`,
                `Mean Plant Recovery: ${p.mean_recovery}%`,
                `Bad Shifts (≤ P10): ${p.worst_count} (${p.worst_pct}%)`,
                `Best Shifts (≥ P90): ${p.best_count} (${p.best_pct}%)`,
                'Tip: Click bar to filter page by this plant'
              ]
            }
          }
        }
      }
    }
  }, [percentileMode, percentileStackByShift, percentileData, percentileDataLabels])

  const summary = data?.summary || {}

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
              <i className="fa-solid fa-arrows-split-up-and-left text-sm"></i>
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-100 tracking-tight">
                Shift-to-Shift Recovery Pattern Analysis
              </h1>
              <p className="text-xs text-slate-400">
                Identify intra-day recovery shifts, performance drops corrected in subsequent shifts, and root-cause candidates
              </p>
            </div>
          </div>
        </div>

        {/* Quick Config Badges */}
        <div className="flex items-center gap-2">
          <span className="text-[11px] px-2.5 py-1 rounded-md bg-slate-800/80 border border-slate-700 text-slate-300">
            <span className="text-slate-400 mr-1">Current Threshold:</span>
            <strong className="text-cyan-300 font-semibold">±{filters.threshold.toFixed(1)}% pts</strong>
          </span>
          <span className="text-[11px] px-2.5 py-1 rounded-md bg-slate-800/80 border border-slate-700 text-slate-300">
            <span className="text-slate-400 mr-1">Plant:</span>
            <strong className="text-slate-100 font-semibold">{filters.plant}</strong>
          </span>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 shadow-md backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          {/* Left Group: Dates & Presets */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 bg-slate-950 px-2.5 py-1.5 rounded-lg border border-slate-800">
              <span className="text-slate-400 font-medium">From:</span>
              <input
                type="date"
                value={filters.date_from}
                onChange={(e) => setFilters(prev => ({ ...prev, date_from: e.target.value }))}
                className="bg-transparent text-slate-200 focus:outline-none text-xs cursor-pointer"
              />
            </div>

            <div className="flex items-center gap-2 bg-slate-950 px-2.5 py-1.5 rounded-lg border border-slate-800">
              <span className="text-slate-400 font-medium">To:</span>
              <input
                type="date"
                value={filters.date_to}
                onChange={(e) => setFilters(prev => ({ ...prev, date_to: e.target.value }))}
                className="bg-transparent text-slate-200 focus:outline-none text-xs cursor-pointer"
              />
            </div>

            {/* Quick Presets */}
            <div className="flex items-center bg-slate-950 p-1 rounded-lg border border-slate-800">
              <button
                type="button"
                onClick={() => applyPreset('Q1_2025')}
                className="px-2 py-0.5 rounded text-[11px] font-medium text-slate-400 hover:text-cyan-300 transition-colors"
              >
                Q1 2025
              </button>
              <button
                type="button"
                onClick={() => applyPreset('Q2_2025')}
                className="px-2 py-0.5 rounded text-[11px] font-medium text-slate-400 hover:text-cyan-300 transition-colors"
              >
                Q2 2025
              </button>
              <button
                type="button"
                onClick={() => applyPreset('FULL_YEAR')}
                className="px-2 py-0.5 rounded text-[11px] font-medium text-slate-400 hover:text-cyan-300 transition-colors"
              >
                FY 25-26
              </button>
            </div>
          </div>

          {/* Right Group: Plant, Threshold, Pattern, Regime */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Plant Dropdown */}
            <div className="flex items-center gap-1.5 bg-slate-950 px-2.5 py-1.5 rounded-lg border border-slate-800">
              <span className="text-slate-400 font-medium">Plant:</span>
              <select
                value={filters.plant}
                onChange={(e) => setFilters(prev => ({ ...prev, plant: e.target.value }))}
                className="bg-transparent text-slate-200 font-medium focus:outline-none cursor-pointer text-xs"
              >
                {ALL_PLANTS.map(p => (
                  <option key={p} value={p} className="bg-slate-900 text-slate-200">Plant {p}</option>
                ))}
              </select>
            </div>

            {/* Configurable Threshold */}
            <div className="flex items-center gap-2 bg-slate-950 px-2.5 py-1.5 rounded-lg border border-slate-800">
              <span className="text-slate-400 font-medium" title="Recovery Change Threshold in percentage points">Threshold:</span>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  step="0.5"
                  min="1"
                  max="30"
                  value={filters.threshold}
                  onChange={(e) => setFilters(prev => ({ ...prev, threshold: parseFloat(e.target.value) || 5.0 }))}
                  className="w-12 bg-slate-900 border border-slate-700 px-1.5 py-0.5 rounded text-center text-cyan-300 font-semibold text-xs focus:outline-none focus:border-cyan-500"
                />
                <span className="text-slate-500 text-[11px]">% pts</span>
              </div>
            </div>

            {/* Pattern Filter */}
            <div className="flex items-center gap-1.5 bg-slate-950 px-2.5 py-1.5 rounded-lg border border-slate-800">
              <span className="text-slate-400 font-medium">Pattern:</span>
              <select
                value={filters.pattern_filter}
                onChange={(e) => setFilters(prev => ({ ...prev, pattern_filter: e.target.value }))}
                className="bg-transparent text-slate-200 font-medium focus:outline-none cursor-pointer text-xs"
              >
                <option value="ALL" className="bg-slate-900 text-slate-200">All Patterns</option>
                <option value="SIGNIFICANT_ANY" className="bg-slate-900 text-slate-200">Any Significant (≥ threshold)</option>
                <option value="DROP_RECOVERY" className="bg-slate-900 text-slate-200">Drop → Recovery (Key RCA)</option>
                <option value="SPIKE_DROP" className="bg-slate-900 text-slate-200">Spike → Drop</option>
                <option value="CONTINUOUS_IMPROVEMENT" className="bg-slate-900 text-slate-200">Continuous Improvement</option>
                <option value="CONTINUOUS_DECLINE" className="bg-slate-900 text-slate-200">Continuous Decline</option>
                <option value="S1_LOW_S2_REC" className="bg-slate-900 text-slate-200">S1 Low → S2 Recovery</option>
                <option value="S2_DROP_S3_LOW" className="bg-slate-900 text-slate-200">S2 Drop → S3 Low</option>
                <option value="S3_MAJOR_DROP" className="bg-slate-900 text-slate-200">S3 Major Drop</option>
                <option value="S3_MAJOR_REC" className="bg-slate-900 text-slate-200">S3 Major Recovery</option>
                <option value="STABLE" className="bg-slate-900 text-slate-200">Stable Intra-day</option>
              </select>
            </div>

            {/* Regime */}
            <div className="flex items-center gap-1.5 bg-slate-950 px-2.5 py-1.5 rounded-lg border border-slate-800">
              <span className="text-slate-400 font-medium">Regime:</span>
              <select
                value={filters.regime}
                onChange={(e) => setFilters(prev => ({ ...prev, regime: e.target.value }))}
                className="bg-transparent text-slate-200 font-medium focus:outline-none cursor-pointer text-xs"
              >
                <option value="STEADY_STATE" className="bg-slate-900 text-slate-200">Steady State</option>
                <option value="ALL_VALID" className="bg-slate-900 text-slate-200">All Valid</option>
                <option value="ALL_RECORDS" className="bg-slate-900 text-slate-200">All Records</option>
              </select>
            </div>

            {/* Refresh Button */}
            <button
              type="button"
              onClick={fetchData}
              disabled={loading}
              className="px-3.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-semibold text-xs transition-colors shadow-sm disabled:opacity-50 flex items-center gap-1.5"
            >
              <i className={`fa-solid fa-rotate ${loading ? 'animate-spin' : ''}`}></i>
              <span>{loading ? 'Analyzing...' : 'Update'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Error state */}
      {error && (
        <div className="bg-rose-500/10 border border-rose-500/30 rounded-xl p-4 text-rose-300 text-xs flex items-center gap-3">
          <i className="fa-solid fa-triangle-exclamation text-rose-400 text-base"></i>
          <div>
            <strong>Error loading data:</strong> {error}
          </div>
        </div>
      )}

      {/* Pattern Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        {/* Card 1: Significant Dates */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 shadow-sm hover:border-slate-700 transition-colors">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-1.5">
            <span>Significant Shift Changes</span>
            <i className="fa-solid fa-arrows-up-down text-cyan-400 text-xs"></i>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-100 tracking-tight">
              {summary.dates_with_significant_change ?? 0}
            </span>
            <span className="text-xs text-slate-400">
              / {summary.total_dates_analyzed ?? 0} dates
            </span>
          </div>
          <div className="mt-2 text-[11px] text-cyan-400 font-medium">
            {summary.significant_dates_pct ?? 0}% of analyzed days (≥ ±{filters.threshold}% pts)
          </div>
        </div>

        {/* Card 2: Drop Followed by Recovery (High priority RCA) */}
        <div className="bg-slate-900/80 border border-amber-500/30 rounded-xl p-4 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 right-0 w-16 h-16 bg-amber-500/5 rounded-bl-full pointer-events-none"></div>
          <div className="flex items-center justify-between text-slate-400 text-xs mb-1.5">
            <span className="text-amber-300 font-semibold flex items-center gap-1.5">
              <i className="fa-solid fa-rotate-left text-amber-400"></i>
              Drop → Recovery
            </span>
            <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
              Key RCA
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-amber-300 tracking-tight">
              {summary.drop_then_recovery_count ?? 0}
            </span>
            <span className="text-xs text-slate-400">occurrences</span>
          </div>
          <div className="mt-2 text-[11px] text-slate-400">
            S2 dip corrected operationally in Shift 3
          </div>
        </div>

        {/* Card 3: Major Improvements */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 shadow-sm hover:border-slate-700 transition-colors">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-1.5">
            <span>Major Recovery Improvements</span>
            <i className="fa-solid fa-arrow-trend-up text-emerald-400 text-xs"></i>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-emerald-400 tracking-tight">
              {summary.major_improvements_count ?? 0}
            </span>
            <span className="text-xs text-slate-400">transitions</span>
          </div>
          <div className="mt-2 text-[11px] text-slate-400">
            Consecutive shift jumps ≥ +{filters.threshold}% pts
          </div>
        </div>

        {/* Card 4: Major Recovery Drops */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 shadow-sm hover:border-slate-700 transition-colors">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-1.5">
            <span>Major Recovery Drops</span>
            <i className="fa-solid fa-arrow-trend-down text-rose-400 text-xs"></i>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-rose-400 tracking-tight">
              {summary.major_drops_count ?? 0}
            </span>
            <span className="text-xs text-slate-400">transitions</span>
          </div>
          <div className="mt-2 text-[11px] text-slate-400">
            Consecutive shift drops ≤ -{filters.threshold}% pts
          </div>
        </div>

        {/* Card 5: Shift Benchmark */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 shadow-sm hover:border-slate-700 transition-colors">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-1.5">
            <span>Shift Baseline Averages</span>
            <i className="fa-solid fa-chart-simple text-purple-400 text-xs"></i>
          </div>
          <div className="flex items-center justify-between text-xs mt-1">
            <div className="text-center">
              <span className="text-[10px] text-slate-400 block">S1</span>
              <strong className="text-sky-300 font-semibold">{summary.average_s1_recovery ?? 0}%</strong>
            </div>
            <div className="text-slate-600 text-xs">→</div>
            <div className="text-center">
              <span className="text-[10px] text-slate-400 block">S2</span>
              <strong className="text-amber-300 font-semibold">{summary.average_s2_recovery ?? 0}%</strong>
            </div>
            <div className="text-slate-600 text-xs">→</div>
            <div className="text-center">
              <span className="text-[10px] text-slate-400 block">S3</span>
              <strong className="text-purple-300 font-semibold">{summary.average_s3_recovery ?? 0}%</strong>
            </div>
          </div>
          <div className="mt-2 text-[10px] text-slate-400 text-center">
            Net drift S1→S3: <span className={((summary.average_s3_recovery ?? 0) - (summary.average_s1_recovery ?? 0)) >= 0 ? 'text-emerald-400 font-medium' : 'text-rose-400 font-medium'}>
              {(((summary.average_s3_recovery ?? 0) - (summary.average_s1_recovery ?? 0))).toFixed(1)}% pts
            </span>
          </div>
        </div>
      </div>

      {/* ── Plant-by-Plant Shift Recovery Extremes (Bottom 10% vs Top 10%) ── */}
      <ChartCard
        className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 shadow-sm"
        title="Plant-Level Shift Recovery Extremes (Bottom 10% vs Top 10% Percentiles)"
        subtitle={`Fleet-wide benchmark across all plants. Click any bar to inspect that plant below. Total analyzed: ${percentileData?.total_shifts_analyzed ?? 0} shifts.`}
        icon="fa-chart-column"
        iconColor={percentileMode === 'WORST' ? 'text-rose-400' : percentileMode === 'BEST' ? 'text-emerald-400' : 'text-cyan-400'}
        chartHeight="h-[360px]"
        headerRight={
          <div className="flex items-center gap-2 flex-wrap">
            {/* View Mode: Bad (Bottom 10%) vs Best (Top 10%) vs Compare */}
            <div className="flex items-center bg-slate-950 p-1 rounded-lg border border-slate-800 text-xs">
              <button
                type="button"
                onClick={() => setPercentileMode('WORST')}
                className={`px-3 py-1 rounded text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  percentileMode === 'WORST'
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="Count of shifts in bottom 10th percentile (lowest recovery)"
              >
                <i className="fa-solid fa-triangle-exclamation text-rose-400 text-[11px]"></i>
                Bad Shifts (Bottom 10%)
              </button>
              <button
                type="button"
                onClick={() => setPercentileMode('BEST')}
                className={`px-3 py-1 rounded text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  percentileMode === 'BEST'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="Count of shifts in top 10th percentile (highest recovery)"
              >
                <i className="fa-solid fa-trophy text-emerald-400 text-[11px]"></i>
                Best Shifts (Top 10%)
              </button>
              <button
                type="button"
                onClick={() => setPercentileMode('COMPARE')}
                className={`px-3 py-1 rounded text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  percentileMode === 'COMPARE'
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="Side-by-side comparison of bad vs best shifts"
              >
                <i className="fa-solid fa-code-compare text-cyan-400 text-[11px]"></i>
                Compare Both
              </button>
            </div>

            {/* Shift Breakdown Toggle */}
            {percentileMode !== 'COMPARE' && (
              <button
                type="button"
                onClick={() => setPercentileStackByShift(!percentileStackByShift)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border flex items-center gap-1.5 cursor-pointer ${
                  percentileStackByShift
                    ? 'bg-slate-800 text-cyan-300 border-cyan-500/40 shadow-sm'
                    : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
                }`}
                title="Toggle breakdown by Shift 1, Shift 2, Shift 3"
              >
                <i className={`fa-solid ${percentileStackByShift ? 'fa-layer-group text-cyan-400' : 'fa-bars text-slate-500'}`}></i>
                <span>{percentileStackByShift ? 'Stacked (S1 / S2 / S3)' : 'Total Plant Count'}</span>
              </button>
            )}

            {/* Data Labels Toggle */}
            <button
              type="button"
              onClick={() => setPercentileDataLabels(!percentileDataLabels)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all border flex items-center gap-1.5 cursor-pointer ${
                percentileDataLabels
                  ? 'bg-cyan-950/60 text-cyan-300 border-cyan-500/40 shadow-sm'
                  : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
              }`}
              title="Toggle data labels on bars"
            >
              <i className={`fa-solid ${percentileDataLabels ? 'fa-tag text-cyan-400' : 'fa-tag text-slate-500'}`}></i>
              <span>{percentileDataLabels ? 'Labels ON' : 'Labels OFF'}</span>
            </button>
          </div>
        }
      >
        {/* KPI & Thresholds Banner */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs bg-slate-950/70 p-3 rounded-xl border border-slate-800/80 mb-3 flex-shrink-0">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-300">
              <span className="text-slate-400">Bottom 10% Cutoff:</span>
              <strong className="font-mono font-bold">≤ {percentileData?.bottom_threshold ?? 0}%</strong>
              <span className="text-[10px] text-slate-500">({percentileData?.summary?.total_worst_shifts ?? 0} shifts)</span>
            </div>

            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-300">
              <span className="text-slate-400">Top 10% Cutoff:</span>
              <strong className="font-mono font-bold">≥ {percentileData?.top_threshold ?? 0}%</strong>
              <span className="text-[10px] text-slate-500">({percentileData?.summary?.total_best_shifts ?? 0} shifts)</span>
            </div>

            {percentileData?.summary?.worst_plant && (
              <div className="hidden md:flex items-center gap-1.5 text-slate-300">
                <span className="text-slate-500">Most Vulnerable:</span>
                <span className="font-bold text-rose-400">Plant {percentileData.summary.worst_plant}</span>
                <span className="text-slate-400 font-mono">({percentileData.summary.worst_plant_count} bad shifts, {percentileData.summary.worst_plant_pct}%)</span>
              </div>
            )}

            {percentileData?.summary?.best_plant && (
              <div className="hidden lg:flex items-center gap-1.5 text-slate-300">
                <span className="text-slate-500">Top Performer:</span>
                <span className="font-bold text-emerald-400">Plant {percentileData.summary.best_plant}</span>
                <span className="text-slate-400 font-mono">({percentileData.summary.best_plant_count} best shifts, {percentileData.summary.best_plant_pct}%)</span>
              </div>
            )}
          </div>

          <div className="text-[11px] text-slate-400 flex items-center gap-1">
            <i className="fa-solid fa-filter text-cyan-400"></i>
            <span>Active Plant: <strong className="text-cyan-300 font-semibold">{filters.plant}</strong></span>
          </div>
        </div>

        {/* Bar Chart Canvas */}
        <div className="flex-1 w-full min-h-[290px]">
          {percentileLoading ? (
            <div className="h-full flex items-center justify-center text-slate-400 text-xs gap-2">
              <div className="w-5 h-5 border-2 border-slate-600 border-t-cyan-400 rounded-full animate-spin"></div>
              Calculating plant shift percentiles...
            </div>
          ) : percentileChartData.datasets.length > 0 ? (
            <Bar data={percentileChartData} options={percentileChartOptions} plugins={[ChartDataLabels]} />
          ) : (
            <div className="h-full flex items-center justify-center text-slate-500 text-xs">
              No shift percentile records available for this period.
            </div>
          )}
        </div>
      </ChartCard>

      {/* Main Graph: Shift Recovery Transition Chart */}
      <ChartCard
        className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 shadow-sm"
        title="Shift Recovery Transition Chart"
        subtitle="Chronological transition curves tracking recovery across Shift 1, Shift 2, and Shift 3 on each date"
        icon="fa-chart-line"
        iconColor="text-cyan-400"
        chartHeight="h-[340px]"
        headerRight={
          <div className="flex items-center bg-slate-950 p-1 rounded-lg border border-slate-800 text-xs">
            <button
              type="button"
              onClick={() => setChartMode('overlay')}
              className={`px-3 py-1 rounded text-xs font-medium transition-colors ${
                chartMode === 'overlay' ? 'bg-slate-800 text-cyan-300 font-semibold shadow-sm' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <i className="fa-solid fa-layer-group mr-1.5 text-[11px]"></i>
              3-Shift Overlay
            </button>
            <button
              type="button"
              onClick={() => setChartMode('timeline')}
              className={`px-3 py-1 rounded text-xs font-medium transition-colors ${
                chartMode === 'timeline' ? 'bg-slate-800 text-cyan-300 font-semibold shadow-sm' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <i className="fa-solid fa-timeline mr-1.5 text-[11px]"></i>
              Sequential Timeline (S1→S2→S3)
            </button>
          </div>
        }
      >
        {chartConfig ? (
          <Line data={chartConfig.data} options={chartConfig.options} />
        ) : (
          <div className="h-full flex items-center justify-center text-slate-500 text-xs">
            {loading ? 'Calculating transitions...' : 'No shift transition data available for selected criteria'}
          </div>
        )}
      </ChartCard>

      {/* Abnormal Date Investigation Table */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl shadow-sm overflow-hidden">
        {/* Table Header Controls */}
        <div className="p-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <i className="fa-solid fa-table-list text-cyan-400"></i>
              <span>Intra-Day Shift Recovery Investigation Table</span>
            </h2>
            <p className="text-xs text-slate-400">
              Sorted by largest absolute shift change to surface operational drop-and-recovery anomalies
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Search filter */}
            <div className="relative">
              <i className="fa-solid fa-magnifying-glass absolute left-2.5 top-2 text-slate-500 text-xs"></i>
              <input
                type="text"
                placeholder="Search date or pattern..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-lg pl-8 pr-3 py-1 text-xs text-slate-200 focus:outline-none focus:border-slate-700 w-48"
              />
            </div>

            {/* Export CSV */}
            <button
              type="button"
              onClick={exportCsv}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium transition-colors"
            >
              <i className="fa-solid fa-file-arrow-down text-cyan-400 text-xs"></i>
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* Table Content */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-950/80 text-[11px] text-slate-400 uppercase tracking-wider border-b border-slate-800">
              <tr>
                <th
                  className="px-3.5 py-3 font-semibold cursor-pointer hover:text-slate-200"
                  onClick={() => handleSort('date')}
                >
                  <div className="flex items-center gap-1">
                    <span>Date</span>
                    {sortField === 'date' && <i className={`fa-solid fa-arrow-${sortDirection === 'asc' ? 'up' : 'down'} text-cyan-400 text-[9px]`}></i>}
                  </div>
                </th>
                <th className="px-3 py-3 font-semibold">Plant</th>
                <th
                  className="px-3 py-3 font-semibold cursor-pointer hover:text-slate-200"
                  onClick={() => handleSort('s1_recovery')}
                >
                  <div className="flex items-center gap-1">
                    <span>Shift 1 Rec %</span>
                    {sortField === 's1_recovery' && <i className={`fa-solid fa-arrow-${sortDirection === 'asc' ? 'up' : 'down'} text-cyan-400 text-[9px]`}></i>}
                  </div>
                </th>
                <th
                  className="px-3 py-3 font-semibold cursor-pointer hover:text-slate-200"
                  onClick={() => handleSort('s2_recovery')}
                >
                  <div className="flex items-center gap-1">
                    <span>Shift 2 Rec %</span>
                    {sortField === 's2_recovery' && <i className={`fa-solid fa-arrow-${sortDirection === 'asc' ? 'up' : 'down'} text-cyan-400 text-[9px]`}></i>}
                  </div>
                </th>
                <th
                  className="px-3 py-3 font-semibold cursor-pointer hover:text-slate-200"
                  onClick={() => handleSort('s3_recovery')}
                >
                  <div className="flex items-center gap-1">
                    <span>Shift 3 Rec %</span>
                    {sortField === 's3_recovery' && <i className={`fa-solid fa-arrow-${sortDirection === 'asc' ? 'up' : 'down'} text-cyan-400 text-[9px]`}></i>}
                  </div>
                </th>
                <th
                  className="px-3 py-3 font-semibold cursor-pointer hover:text-slate-200"
                  onClick={() => handleSort('delta_12')}
                >
                  <div className="flex items-center gap-1">
                    <span>S1 → S2 Change</span>
                    {sortField === 'delta_12' && <i className={`fa-solid fa-arrow-${sortDirection === 'asc' ? 'up' : 'down'} text-cyan-400 text-[9px]`}></i>}
                  </div>
                </th>
                <th
                  className="px-3 py-3 font-semibold cursor-pointer hover:text-slate-200"
                  onClick={() => handleSort('delta_23')}
                >
                  <div className="flex items-center gap-1">
                    <span>S2 → S3 Change</span>
                    {sortField === 'delta_23' && <i className={`fa-solid fa-arrow-${sortDirection === 'asc' ? 'up' : 'down'} text-cyan-400 text-[9px]`}></i>}
                  </div>
                </th>
                <th
                  className="px-3 py-3 font-semibold cursor-pointer hover:text-slate-200"
                  onClick={() => handleSort('max_abs_change')}
                >
                  <div className="flex items-center gap-1">
                    <span>Largest Change</span>
                    {sortField === 'max_abs_change' && <i className={`fa-solid fa-arrow-${sortDirection === 'asc' ? 'up' : 'down'} text-cyan-400 text-[9px]`}></i>}
                  </div>
                </th>
                <th className="px-3.5 py-3 font-semibold">Pattern Classification</th>
                <th className="px-3 py-3 font-semibold text-center">Severity</th>
                <th className="px-3 py-3 font-semibold text-center">RCA Drilldown</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {sortedDates.length === 0 ? (
                <tr>
                  <td colSpan={11} className="px-4 py-8 text-center text-slate-500">
                    No matching dates found for current filter criteria.
                  </td>
                </tr>
              ) : (
                sortedDates.map((row) => {
                  const isExpanded = expandedDate === row.date
                  return (
                    <React.Fragment key={`${row.plant_id}-${row.date}`}>
                      <tr
                        onClick={() => setExpandedDate(isExpanded ? null : row.date)}
                        className={`hover:bg-slate-800/40 cursor-pointer transition-colors ${
                          isExpanded ? 'bg-slate-800/50 border-l-2 border-cyan-400' : ''
                        }`}
                      >
                        <td className="px-3.5 py-2.5 font-medium text-slate-200">
                          {row.date}
                        </td>
                        <td className="px-3 py-2.5 font-medium text-slate-300">
                          {row.plant_id}
                        </td>
                        <td className="px-3 py-2.5 font-medium text-sky-400">
                          {row.s1_recovery != null ? `${row.s1_recovery}%` : '—'}
                        </td>
                        <td className="px-3 py-2.5 font-medium text-amber-400">
                          {row.s2_recovery != null ? `${row.s2_recovery}%` : '—'}
                        </td>
                        <td className="px-3 py-2.5 font-medium text-purple-400">
                          {row.s3_recovery != null ? `${row.s3_recovery}%` : '—'}
                        </td>
                        <td className="px-3 py-2.5">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs ${getDeltaBadgeClass(row.delta_12, filters.threshold)}`}>
                            {row.delta_12 != null ? (row.delta_12 > 0 ? `+${row.delta_12}%` : `${row.delta_12}%`) : '—'}
                            {row.t12_classification === 'IMPROVEMENT' && <i className="fa-solid fa-arrow-up text-[10px]"></i>}
                            {row.t12_classification === 'DECLINE' && <i className="fa-solid fa-arrow-down text-[10px]"></i>}
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs ${getDeltaBadgeClass(row.delta_23, filters.threshold)}`}>
                            {row.delta_23 != null ? (row.delta_23 > 0 ? `+${row.delta_23}%` : `${row.delta_23}%`) : '—'}
                            {row.t23_classification === 'IMPROVEMENT' && <i className="fa-solid fa-arrow-up text-[10px]"></i>}
                            {row.t23_classification === 'DECLINE' && <i className="fa-solid fa-arrow-down text-[10px]"></i>}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 font-semibold text-slate-200">
                          {row.largest_change != null ? (row.largest_change > 0 ? `+${row.largest_change}%` : `${row.largest_change}%`) : '—'}
                        </td>
                        <td className="px-3.5 py-2.5">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${getPatternBadgeClass(row.pattern_code)}`}>
                            <span>{row.pattern}</span>
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                            row.severity === 'HIGH'
                              ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                              : (row.severity === 'MEDIUM'
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                : 'bg-slate-800 text-slate-400')
                          }`}>
                            {row.severity}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-center text-slate-400">
                          <button
                            type="button"
                            className="text-xs hover:text-cyan-400 transition-colors p-1"
                            title="Inspect Shift Operating Parameters"
                          >
                            <i className={`fa-solid fa-chevron-${isExpanded ? 'up text-cyan-400' : 'down'}`}></i>
                          </button>
                        </td>
                      </tr>

                      {/* Expandable RCA Process Parameter Comparison */}
                      {isExpanded && (
                        <tr className="bg-slate-950/90">
                          <td colSpan={11} className="p-4 border-l-2 border-cyan-400">
                            <div className="space-y-3">
                              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
                                <div className="flex items-center gap-2">
                                  <span className="font-semibold text-slate-200 text-xs">
                                    Intra-Day Shift Operating Parameters: {row.date} (Plant {row.plant_id})
                                  </span>
                                  <span className={`text-[10px] px-2 py-0.5 rounded border ${getPatternBadgeClass(row.pattern_code)}`}>
                                    {row.pattern}
                                  </span>
                                </div>
                                <span className="text-[11px] text-slate-400">
                                  {row.pattern_desc}
                                </span>
                              </div>

                              {/* Process Parameter Matrix */}
                              <div className="overflow-x-auto">
                                <table className="w-full text-left text-[11px] text-slate-300">
                                  <thead className="bg-slate-900 text-slate-400">
                                    <tr>
                                      <th className="px-2.5 py-1.5">Process Parameter</th>
                                      <th className="px-2.5 py-1.5 text-sky-400 font-semibold">Shift 1</th>
                                      <th className="px-2.5 py-1.5 text-amber-400 font-semibold">Shift 2</th>
                                      <th className="px-2.5 py-1.5 text-purple-400 font-semibold">Shift 3</th>
                                      <th className="px-2.5 py-1.5">S1 → S2 Delta</th>
                                      <th className="px-2.5 py-1.5">S2 → S3 Delta</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-800/40">
                                    <tr>
                                      <td className="px-2.5 py-1 font-medium text-slate-300">Recovery Efficiency (%)</td>
                                      <td className="px-2.5 py-1 text-sky-300 font-bold">{row.s1_recovery != null ? `${row.s1_recovery}%` : '—'}</td>
                                      <td className="px-2.5 py-1 text-amber-300 font-bold">{row.s2_recovery != null ? `${row.s2_recovery}%` : '—'}</td>
                                      <td className="px-2.5 py-1 text-purple-300 font-bold">{row.s3_recovery != null ? `${row.s3_recovery}%` : '—'}</td>
                                      <td className={`px-2.5 py-1 font-medium ${getDeltaBadgeClass(row.delta_12, filters.threshold)}`}>
                                        {row.delta_12 != null ? `${row.delta_12 > 0 ? '+' : ''}${row.delta_12}%` : '—'}
                                      </td>
                                      <td className={`px-2.5 py-1 font-medium ${getDeltaBadgeClass(row.delta_23, filters.threshold)}`}>
                                        {row.delta_23 != null ? `${row.delta_23 > 0 ? '+' : ''}${row.delta_23}%` : '—'}
                                      </td>
                                    </tr>

                                    {/* Bromine Produced */}
                                    <tr>
                                      <td className="px-2.5 py-1 font-medium text-slate-300">Bromine Produced (kg)</td>
                                      <td className="px-2.5 py-1">{row.shift_details?.['Shift 1']?.bromine_produced_kg?.toLocaleString() ?? '—'}</td>
                                      <td className="px-2.5 py-1">{row.shift_details?.['Shift 2']?.bromine_produced_kg?.toLocaleString() ?? '—'}</td>
                                      <td className="px-2.5 py-1">{row.shift_details?.['Shift 3']?.bromine_produced_kg?.toLocaleString() ?? '—'}</td>
                                      <td className="px-2.5 py-1 text-slate-400">
                                        {row.shift_details?.['Shift 1'] && row.shift_details?.['Shift 2']
                                          ? `${((row.shift_details['Shift 2'].bromine_produced_kg || 0) - (row.shift_details['Shift 1'].bromine_produced_kg || 0)).toFixed(1)} kg`
                                          : '—'}
                                      </td>
                                      <td className="px-2.5 py-1 text-slate-400">
                                        {row.shift_details?.['Shift 2'] && row.shift_details?.['Shift 3']
                                          ? `${((row.shift_details['Shift 3'].bromine_produced_kg || 0) - (row.shift_details['Shift 2'].bromine_produced_kg || 0)).toFixed(1)} kg`
                                          : '—'}
                                      </td>
                                    </tr>

                                    {/* Available Bromine */}
                                    <tr>
                                      <td className="px-2.5 py-1 font-medium text-slate-300">Available Bromine in Feed (kg)</td>
                                      <td className="px-2.5 py-1">{row.shift_details?.['Shift 1']?.available_bromine_kg?.toLocaleString() ?? '—'}</td>
                                      <td className="px-2.5 py-1">{row.shift_details?.['Shift 2']?.available_bromine_kg?.toLocaleString() ?? '—'}</td>
                                      <td className="px-2.5 py-1">{row.shift_details?.['Shift 3']?.available_bromine_kg?.toLocaleString() ?? '—'}</td>
                                      <td className="px-2.5 py-1 text-slate-400">
                                        {row.shift_details?.['Shift 1'] && row.shift_details?.['Shift 2']
                                          ? `${((row.shift_details['Shift 2'].available_bromine_kg || 0) - (row.shift_details['Shift 1'].available_bromine_kg || 0)).toFixed(1)} kg`
                                          : '—'}
                                      </td>
                                      <td className="px-2.5 py-1 text-slate-400">
                                        {row.shift_details?.['Shift 2'] && row.shift_details?.['Shift 3']
                                          ? `${((row.shift_details['Shift 3'].available_bromine_kg || 0) - (row.shift_details['Shift 2'].available_bromine_kg || 0)).toFixed(1)} kg`
                                          : '—'}
                                      </td>
                                    </tr>

                                    {/* Bittern GPL */}
                                    <tr>
                                      <td className="px-2.5 py-1 font-medium text-slate-300">Bittern GPL (g/L)</td>
                                      <td className="px-2.5 py-1">{row.shift_details?.['Shift 1']?.bittern_gpl ?? '—'}</td>
                                      <td className="px-2.5 py-1">{row.shift_details?.['Shift 2']?.bittern_gpl ?? '—'}</td>
                                      <td className="px-2.5 py-1">{row.shift_details?.['Shift 3']?.bittern_gpl ?? '—'}</td>
                                      <td className="px-2.5 py-1 text-slate-400">
                                        {row.shift_details?.['Shift 1'] && row.shift_details?.['Shift 2']
                                          ? `${((row.shift_details['Shift 2'].bittern_gpl || 0) - (row.shift_details['Shift 1'].bittern_gpl || 0)).toFixed(3)}`
                                          : '—'}
                                      </td>
                                      <td className="px-2.5 py-1 text-slate-400">
                                        {row.shift_details?.['Shift 2'] && row.shift_details?.['Shift 3']
                                          ? `${((row.shift_details['Shift 3'].bittern_gpl || 0) - (row.shift_details['Shift 2'].bittern_gpl || 0)).toFixed(3)}`
                                          : '—'}
                                      </td>
                                    </tr>

                                    {/* Chlorine Cons */}
                                    <tr>
                                      <td className="px-2.5 py-1 font-medium text-slate-300">Chlorine Consumption (kg)</td>
                                      <td className="px-2.5 py-1">{row.shift_details?.['Shift 1']?.chlorine_consumption_kg?.toLocaleString() ?? '—'}</td>
                                      <td className="px-2.5 py-1">{row.shift_details?.['Shift 2']?.chlorine_consumption_kg?.toLocaleString() ?? '—'}</td>
                                      <td className="px-2.5 py-1">{row.shift_details?.['Shift 3']?.chlorine_consumption_kg?.toLocaleString() ?? '—'}</td>
                                      <td className="px-2.5 py-1 text-slate-400">
                                        {row.shift_details?.['Shift 1'] && row.shift_details?.['Shift 2']
                                          ? `${((row.shift_details['Shift 2'].chlorine_consumption_kg || 0) - (row.shift_details['Shift 1'].chlorine_consumption_kg || 0)).toFixed(1)} kg`
                                          : '—'}
                                      </td>
                                      <td className="px-2.5 py-1 text-slate-400">
                                        {row.shift_details?.['Shift 2'] && row.shift_details?.['Shift 3']
                                          ? `${((row.shift_details['Shift 3'].chlorine_consumption_kg || 0) - (row.shift_details['Shift 2'].chlorine_consumption_kg || 0)).toFixed(1)} kg`
                                          : '—'}
                                      </td>
                                    </tr>

                                    {/* Flow & Pressures (Telemetry) */}
                                    <tr>
                                      <td className="px-2.5 py-1 font-medium text-slate-300">Avg Chlorine Flow (kg/hr)</td>
                                      <td className="px-2.5 py-1">{row.shift_details?.['Shift 1']?.avg_chlorine_flow || '—'}</td>
                                      <td className="px-2.5 py-1">{row.shift_details?.['Shift 2']?.avg_chlorine_flow || '—'}</td>
                                      <td className="px-2.5 py-1">{row.shift_details?.['Shift 3']?.avg_chlorine_flow || '—'}</td>
                                      <td className="px-2.5 py-1 text-slate-400" colSpan={2}>DCS Telemetry Average</td>
                                    </tr>

                                    <tr>
                                      <td className="px-2.5 py-1 font-medium text-slate-300">Avg Bittern Flow (m³/hr)</td>
                                      <td className="px-2.5 py-1">{row.shift_details?.['Shift 1']?.avg_bittern_flow || '—'}</td>
                                      <td className="px-2.5 py-1">{row.shift_details?.['Shift 2']?.avg_bittern_flow || '—'}</td>
                                      <td className="px-2.5 py-1">{row.shift_details?.['Shift 3']?.avg_bittern_flow || '—'}</td>
                                      <td className="px-2.5 py-1 text-slate-400" colSpan={2}>DCS Telemetry Average</td>
                                    </tr>

                                    <tr>
                                      <td className="px-2.5 py-1 font-medium text-slate-300">Avg pH 1 (Reaction)</td>
                                      <td className="px-2.5 py-1">{row.shift_details?.['Shift 1']?.avg_ph_1 || '—'}</td>
                                      <td className="px-2.5 py-1">{row.shift_details?.['Shift 2']?.avg_ph_1 || '—'}</td>
                                      <td className="px-2.5 py-1">{row.shift_details?.['Shift 3']?.avg_ph_1 || '—'}</td>
                                      <td className="px-2.5 py-1 text-slate-400" colSpan={2}>DCS Telemetry Average</td>
                                    </tr>

                                    <tr>
                                      <td className="px-2.5 py-1 font-medium text-slate-300">Bittern Temperature (°C)</td>
                                      <td className="px-2.5 py-1">{row.shift_details?.['Shift 1']?.avg_bittern_temp || '—'}</td>
                                      <td className="px-2.5 py-1">{row.shift_details?.['Shift 2']?.avg_bittern_temp || '—'}</td>
                                      <td className="px-2.5 py-1">{row.shift_details?.['Shift 3']?.avg_bittern_temp || '—'}</td>
                                      <td className="px-2.5 py-1 text-slate-400" colSpan={2}>DCS Telemetry Average</td>
                                    </tr>
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
