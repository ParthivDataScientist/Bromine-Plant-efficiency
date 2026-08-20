import React, { useState, useEffect } from 'react'
import FilterBar from '../components/FilterBar'
import KpiCards from '../components/KpiCards'
import { Chart, Line, Bar } from 'react-chartjs-2'

export default function DashboardPage() {
  const [filters, setFilters] = useState({
    date_from: '2026-04-01',
    date_to: '2026-04-30',
    plants: 'S-3,S-4,S-5,S-6,S-7,S-8,S-9,S-10',
    shifts: 'Shift 1,Shift 2,Shift 3',
    granularity: 'day',
    status: 'All'
  })

  const [inputMode, setInputMode] = useState('daily') // 'daily' | 'spec'
  const [hoveredCell, setHoveredCell] = useState(null)
  const [corrCategory, setCorrCategory] = useState('All')
  const [corrSearch, setCorrSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)

  const fetchData = () => {
    setLoading(true)
    setError(null)
    const query = new URLSearchParams(filters).toString()
    fetch(`/api/dashboard?${query}`)
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`)
        return res.json()
      })
      .then(d => {
        if (d.error) throw new Error(d.error)
        if (!d.section1) throw new Error("No database records available for selected filters.")
        setData(d)
        setLoading(false)
      })
      .catch(err => {
        console.error('API Error:', err)
        setError(err.message || 'Failed to fetch dashboard data')
        setLoading(false)
      })
  }

  useEffect(() => {
    fetchData()
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-xs text-slate-400 font-medium">Loading Executive Dashboard Data from FastAPI Engine...</p>
        </div>
      </div>
    )
  }

  if (error || !data || !data.section1) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="glass-card p-6 max-w-md w-full text-center space-y-4 border border-rose-500/30">
          <div className="w-12 h-12 rounded-full bg-rose-500/10 text-rose-400 flex items-center justify-center mx-auto text-xl">
            <i className="fa-solid fa-triangle-exclamation"></i>
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-200">Unable to Load Dashboard Data</h3>
            <p className="text-xs text-rose-400 mt-1">{error || 'No data available in database for selected criteria.'}</p>
          </div>
          <button 
            onClick={fetchData} 
            className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg text-xs font-semibold transition-all">
            <i className="fa-solid fa-rotate-right mr-2"></i>Retry Connection
          </button>
        </div>
      </div>
    )
  }

  const { kpi, section1, section5, correlation_matrix } = data
  const labels = section1.dates || []

  // Correlation Matrix Helpers
  const corrDrivers = correlation_matrix?.drivers || []
  const corrDataMatrix = correlation_matrix?.matrix || []
  const corrCategories = correlation_matrix?.categories || {}
  const corrRecoveryRanking = correlation_matrix?.recovery_ranking || []

  const CORE_ANCHORS = ['Recovery (%)', 'Produced Br₂']

  // Filter visible drivers based on Category and Search (Recovery % & Produced Br2 anchored in all groups)
  const visibleIndices = corrDrivers
    .map((driver, idx) => ({ driver, idx }))
    .filter(({ driver }) => {
      const isAnchor = CORE_ANCHORS.includes(driver)
      const matchesCategory = (corrCategory === 'All') || isAnchor || (corrCategories[corrCategory]?.includes(driver))
      const matchesSearch = !corrSearch || driver.toLowerCase().includes(corrSearch.toLowerCase())
      return matchesCategory && matchesSearch
    })

  const getCorrelationColor = (val) => {
    if (val == null) return { bg: 'bg-slate-800/40', text: 'text-slate-500' }
    if (val === 1.0) return { bg: 'bg-cyan-500/30 font-bold border border-cyan-500/40', text: 'text-cyan-300' }
    if (val >= 0.70) return { bg: 'bg-emerald-500/80 font-bold text-white', text: 'text-white' }
    if (val >= 0.40) return { bg: 'bg-emerald-500/40 text-emerald-200', text: 'text-emerald-200' }
    if (val >= 0.15) return { bg: 'bg-emerald-500/20 text-emerald-300', text: 'text-emerald-300' }
    if (val > -0.15) return { bg: 'bg-slate-800/50 text-slate-400', text: 'text-slate-400' }
    if (val > -0.40) return { bg: 'bg-rose-500/20 text-rose-300', text: 'text-rose-300' }
    if (val > -0.70) return { bg: 'bg-rose-500/40 text-rose-200', text: 'text-rose-200' }
    return { bg: 'bg-rose-500/80 font-bold text-white', text: 'text-white' }
  }

  const getCorrelationLabel = (val) => {
    if (val == null) return 'No Data'
    if (val === 1.0) return 'Identical (1.00)'
    if (val >= 0.70) return `Strong Positive (+${val.toFixed(2)})`
    if (val >= 0.40) return `Moderate Positive (+${val.toFixed(2)})`
    if (val >= 0.15) return `Weak Positive (+${val.toFixed(2)})`
    if (val > -0.15) return `No Correlation (${val.toFixed(2)})`
    if (val > -0.40) return `Weak Inverse (${val.toFixed(2)})`
    if (val > -0.70) return `Moderate Inverse (${val.toFixed(2)})`
    return `Strong Inverse (${val.toFixed(2)})`
  }

  // 1. Primary Executive 4-in-1 Combo Chart: Bromine Produced (Bar), Bromine Available (Bar), Recovery Index (Line) & Bittern GPL (Line)
  const yieldAndGplComboData = {
    labels,
    datasets: [
      {
        type: 'bar',
        label: 'Bromine Available (MT)',
        data: (section1.available_bromine || []).map(v => v ? +(v / 1000).toFixed(2) : 0),
        backgroundColor: 'rgba(56, 189, 248, 0.75)',
        borderColor: '#38bdf8',
        borderWidth: 1.5,
        borderRadius: 4,
        yAxisID: 'y_mt',
        order: 3,
        datalabels: {
          display: (ctx) => ctx.dataset.data[ctx.dataIndex] > 0,
          anchor: 'end',
          align: 'top',
          color: '#eef0f7',
          font: { size: 9, weight: '700' },
          formatter: (v) => v != null && v > 0 ? v.toFixed(1) + ' MT' : '',
          backgroundColor: 'rgba(15, 20, 35, 0.85)',
          borderRadius: 3,
          padding: { top: 1, bottom: 1, left: 3, right: 3 }
        }
      },
      {
        type: 'bar',
        label: 'Bromine Produced (MT)',
        data: (section1.produced_bromine || []).map(v => v ? +(v / 1000).toFixed(2) : 0),
        backgroundColor: 'rgba(52, 211, 153, 0.75)',
        borderColor: '#34d399',
        borderWidth: 1.5,
        borderRadius: 4,
        yAxisID: 'y_mt',
        order: 3,
        datalabels: {
          display: (ctx) => ctx.dataset.data[ctx.dataIndex] > 0,
          anchor: 'end',
          align: 'top',
          color: '#eef0f7',
          font: { size: 9, weight: '700' },
          formatter: (v) => v != null && v > 0 ? v.toFixed(1) + ' MT' : '',
          backgroundColor: 'rgba(15, 20, 35, 0.85)',
          borderRadius: 3,
          padding: { top: 1, bottom: 1, left: 3, right: 3 }
        }
      },
      {
        type: 'line',
        label: 'Recovery Index (%)',
        data: (section1.recovery_pct || []).map(v => v ? +v.toFixed(1) : 0),
        borderColor: '#fbbf24',
        backgroundColor: '#fbbf24',
        fill: false,
        tension: 0.3,
        borderWidth: 2.5,
        pointStyle: 'circle',
        pointRadius: 4,
        pointBackgroundColor: '#fbbf24',
        pointBorderColor: '#ffffff',
        pointBorderWidth: 1.5,
        yAxisID: 'y_rec',
        order: 1,
        datalabels: {
          display: (ctx) => ctx.dataset.data[ctx.dataIndex] > 0,
          anchor: 'end',
          align: 'top',
          offset: 6,
          color: '#ffffff',
          font: { size: 9, weight: '700' },
          formatter: (val) => val != null && val > 0 ? Number(val).toFixed(1) + '%' : '',
          backgroundColor: 'rgba(120, 53, 15, 0.9)',
          borderColor: '#fbbf24',
          borderWidth: 1,
          borderRadius: 4,
          padding: { top: 2, bottom: 2, left: 4, right: 4 }
        }
      },
      {
        type: 'line',
        label: 'Bittern GPL (g/L)',
        data: (section1.bittern_gpl || []).map(v => v ? +v.toFixed(3) : 0),
        borderColor: '#a78bfa',
        backgroundColor: '#a78bfa',
        fill: false,
        tension: 0.3,
        borderWidth: 2.5,
        pointStyle: 'rectRot',
        pointRadius: 4,
        pointBackgroundColor: '#a78bfa',
        pointBorderColor: '#ffffff',
        pointBorderWidth: 1.5,
        yAxisID: 'y_gpl',
        order: 2,
        datalabels: {
          display: (ctx) => ctx.dataset.data[ctx.dataIndex] > 0,
          anchor: 'end',
          align: 'bottom',
          offset: 4,
          color: '#e9d5ff',
          font: { size: 9, weight: '800' },
          formatter: (val) => val != null && val > 0 ? Number(val).toFixed(2) + ' g/L' : '',
          backgroundColor: null,
          borderColor: null,
          borderWidth: 0,
          padding: 0
        }
      }
    ]
  }

  const yieldAndGplComboOptions = {
    responsive: true,
    maintainAspectRatio: false,
    layout: { padding: { top: 36, bottom: 24, right: 20 } },
    plugins: {
      legend: {
        display: true,
        position: 'top',
        labels: { color: '#eef0f7', font: { size: 11, weight: '600' }, usePointStyle: true }
      },
      tooltip: {
        backgroundColor: 'rgba(8,11,18,0.95)',
        borderColor: 'rgba(255,255,255,0.12)',
        borderWidth: 1,
        padding: 12,
        callbacks: {
          label: (ctx) => {
            if (ctx.dataset.yAxisID === 'y_rec') {
              return ` ${ctx.dataset.label}: ${Number(ctx.raw).toFixed(2)}%`
            }
            if (ctx.dataset.yAxisID === 'y_gpl') {
              return ` ${ctx.dataset.label}: ${Number(ctx.raw).toFixed(3)} g/L`
            }
            return ` ${ctx.dataset.label}: ${Number(ctx.raw).toLocaleString()} MT`
          }
        }
      }
    },
    scales: {
      x: { ticks: { color: '#8b95b0', font: { weight: '600' }, maxTicksLimit: 15 }, grid: { color: 'rgba(255,255,255,0.05)' } },
      y_mt: {
        type: 'linear',
        position: 'left',
        ticks: { color: '#8b95b0', callback: (val) => val + ' MT' },
        grid: { color: 'rgba(255,255,255,0.05)' },
        title: { display: true, text: 'Bromine Volume (MT)', color: '#8b95b0', font: { size: 11, weight: '600' } }
      },
      y_rec: {
        type: 'linear',
        position: 'right',
        min: 0,
        max: 105,
        ticks: { color: '#fbbf24', callback: (val) => val + '%' },
        grid: { drawOnChartArea: false },
        title: { display: true, text: 'Recovery Index (%)', color: '#fbbf24', font: { size: 11, weight: '600' } }
      },
      y_gpl: {
        type: 'linear',
        position: 'right',
        ticks: { color: '#a78bfa', callback: (val) => val.toFixed(2) + ' g/L' },
        grid: { drawOnChartArea: false },
        title: { display: true, text: 'Bittern GPL (g/L)', color: '#a78bfa', font: { size: 11, weight: '600' } }
      }
    }
  }

  // 2. Available vs Produced Data
  const availVSprodData = {
    labels,
    datasets: [
      {
        label: 'Bromine Available in Bittern (MT)',
        data: (section1.available_bromine || []).map(v => v ? +(v / 1000).toFixed(2) : 0),
        borderColor: '#38bdf8',
        backgroundColor: 'rgba(56, 189, 248, 0.08)',
        fill: true,
        tension: 0.35,
        borderWidth: 2,
        pointRadius: 2,
      },
      {
        label: 'Bromine Produced (MT)',
        data: (section1.produced_bromine || []).map(v => v ? +(v / 1000).toFixed(2) : 0),
        borderColor: '#34d399',
        backgroundColor: 'rgba(52, 211, 153, 0.08)',
        fill: true,
        tension: 0.35,
        borderWidth: 2,
        pointRadius: 2,
      }
    ]
  }

  // 3. Specific Consumptions per MT Bromine & Recovery % Overlay Data
  const prodKg  = section1.produced_bromine || []
  const clKg    = section1.chlorine_consumption || []
  const acidKg  = section1.acid_consumption || []
  const so2Kg   = section1.so2_consumption || []
  const waterM3 = section1.water_consumption || []
  const recov   = section1.recovery_pct || []

  const specCl    = clKg.map((v, i) => (prodKg[i] > 0) ? +((v / (prodKg[i] / 1000)).toFixed(1)) : 0)
  const specAcid  = acidKg.map((v, i) => (prodKg[i] > 0) ? +((v / (prodKg[i] / 1000)).toFixed(1)) : 0)
  const specSo2   = so2Kg.map((v, i) => (prodKg[i] > 0) ? +((v / (prodKg[i] / 1000)).toFixed(1)) : 0)
  const specWater = waterM3.map((v, i) => (prodKg[i] > 0) ? +((v / (prodKg[i] / 1000)).toFixed(1)) : 0)

  const singleComboData = {
    labels,
    datasets: [
      {
        type: 'bar',
        label: 'Chlorine (kg / MT Br₂)',
        data: specCl,
        backgroundColor: 'rgba(56, 189, 248, 0.85)',
        borderColor: '#38bdf8',
        borderWidth: 1.5,
        borderRadius: 4,
        yAxisID: 'y_cons',
        order: 2,
        datalabels: {
          display: (ctx) => ctx.dataset.data[ctx.dataIndex] > 0,
          anchor: 'end',
          align: 'top',
          color: '#eef0f7',
          font: { size: 9, weight: '700' },
          formatter: (v) => v != null && v > 0 ? (v >= 1000 ? (v / 1000).toFixed(1) + 'k' : v.toFixed(0)) : '',
          backgroundColor: 'rgba(15, 20, 35, 0.85)',
          borderRadius: 3,
          padding: { top: 1, bottom: 1, left: 3, right: 3 }
        }
      },
      {
        type: 'bar',
        label: 'Acid (kg / MT Br₂)',
        data: specAcid,
        backgroundColor: 'rgba(167, 139, 250, 0.85)',
        borderColor: '#a78bfa',
        borderWidth: 1.5,
        borderRadius: 4,
        yAxisID: 'y_cons',
        order: 2,
        datalabels: {
          display: (ctx) => ctx.dataset.data[ctx.dataIndex] > 0,
          anchor: 'end',
          align: 'top',
          color: '#eef0f7',
          font: { size: 9, weight: '700' },
          formatter: (v) => v != null && v > 0 ? (v >= 1000 ? (v / 1000).toFixed(1) + 'k' : v.toFixed(0)) : '',
          backgroundColor: 'rgba(15, 20, 35, 0.85)',
          borderRadius: 3,
          padding: { top: 1, bottom: 1, left: 3, right: 3 }
        }
      },
      {
        type: 'bar',
        label: 'SO₂ (kg / MT Br₂)',
        data: specSo2,
        backgroundColor: 'rgba(245, 158, 11, 0.85)',
        borderColor: '#f59e0b',
        borderWidth: 1.5,
        borderRadius: 4,
        yAxisID: 'y_cons',
        order: 2,
        datalabels: {
          display: (ctx) => ctx.dataset.data[ctx.dataIndex] > 0,
          anchor: 'end',
          align: 'top',
          color: '#eef0f7',
          font: { size: 9, weight: '700' },
          formatter: (v) => v != null && v > 0 ? (v >= 1000 ? (v / 1000).toFixed(1) + 'k' : v.toFixed(0)) : '',
          backgroundColor: 'rgba(15, 20, 35, 0.85)',
          borderRadius: 3,
          padding: { top: 1, bottom: 1, left: 3, right: 3 }
        }
      },
      {
        type: 'bar',
        label: 'Water (m³ / MT Br₂)',
        data: specWater,
        backgroundColor: 'rgba(99, 102, 241, 0.85)',
        borderColor: '#6366f1',
        borderWidth: 1.5,
        borderRadius: 4,
        yAxisID: 'y_cons',
        order: 2,
        datalabels: {
          display: (ctx) => ctx.dataset.data[ctx.dataIndex] > 0,
          anchor: 'end',
          align: 'top',
          color: '#eef0f7',
          font: { size: 9, weight: '700' },
          formatter: (v) => v != null && v > 0 ? (v >= 1000 ? (v / 1000).toFixed(1) + 'k' : v.toFixed(0)) : '',
          backgroundColor: 'rgba(15, 20, 35, 0.85)',
          borderRadius: 3,
          padding: { top: 1, bottom: 1, left: 3, right: 3 }
        }
      },
      {
        type: 'line',
        label: 'Recovery Efficiency (%)',
        data: recov,
        borderColor: '#34d399',
        backgroundColor: '#34d399',
        fill: false,
        tension: 0.3,
        borderWidth: 3,
        pointStyle: 'circle',
        pointRadius: 4,
        pointBackgroundColor: '#34d399',
        pointBorderColor: '#ffffff',
        pointBorderWidth: 1.5,
        yAxisID: 'y_rec',
        order: 1,
        datalabels: {
          display: (ctx) => ctx.dataset.data[ctx.dataIndex] > 0,
          anchor: 'end',
          align: 'top',
          offset: 6,
          color: '#ffffff',
          font: { size: 9, weight: '700' },
          formatter: (val) => val != null && val > 0 ? Number(val).toFixed(1) + '%' : '',
          backgroundColor: 'rgba(6, 78, 59, 0.9)',
          borderColor: '#34d399',
          borderWidth: 1,
          borderRadius: 4,
          padding: { top: 2, bottom: 2, left: 4, right: 4 }
        }
      }
    ]
  }

  const singleComboOptions = {
    responsive: true,
    maintainAspectRatio: false,
    layout: { padding: { top: 36, bottom: 24, right: 16 } },
    plugins: {
      legend: {
        display: true,
        position: 'top',
        labels: { color: '#eef0f7', font: { size: 11, weight: '600' }, usePointStyle: true }
      },
      tooltip: {
        backgroundColor: 'rgba(8,11,18,0.95)',
        borderColor: 'rgba(255,255,255,0.12)',
        borderWidth: 1,
        padding: 12,
        callbacks: {
          label: (ctx) => {
            if (ctx.dataset.yAxisID === 'y_rec') {
              return ` ${ctx.dataset.label}: ${Number(ctx.raw).toFixed(2)}%`
            }
            return ` ${ctx.dataset.label}: ${Number(ctx.raw).toLocaleString()} per MT Br₂`
          }
        }
      }
    },
    scales: {
      x: { ticks: { color: '#8b95b0', font: { weight: '600' }, maxTicksLimit: 15 }, grid: { color: 'rgba(255,255,255,0.05)' } },
      y_cons: {
        type: 'linear',
        position: 'left',
        ticks: {
          color: '#8b95b0',
          callback: (val) => val >= 1000 ? (val / 1000).toFixed(0) + 'k' : val
        },
        grid: { color: 'rgba(255,255,255,0.05)' },
        title: { display: true, text: 'Consumption per MT Bromine (kg/MT & m³/MT)', color: '#8b95b0', font: { size: 11, weight: '600' } }
      },
      y_rec: {
        type: 'linear',
        position: 'right',
        min: 0,
        max: 105,
        ticks: { color: '#34d399', callback: (val) => val + '%' },
        grid: { drawOnChartArea: false },
        title: { display: true, text: 'Recovery Efficiency (%)', color: '#34d399', font: { size: 11, weight: '600' } }
      }
    }
  }

  // 4. All Input Elements Consumptions & Process Recovery Correlation Data
  const isInputDaily = inputMode === 'daily'
  const clData    = isInputDaily ? clKg : specCl
  const acidData  = isInputDaily ? acidKg : specAcid
  const so2Data   = isInputDaily ? so2Kg : specSo2
  const waterData = isInputDaily ? waterM3 : specWater
  const unitSuffix = isInputDaily ? ' (kg)' : ' (kg/MT Br₂)'
  const waterSuffix = isInputDaily ? ' (m³)' : ' (m³/MT Br₂)'
  const leftAxisTitle = isInputDaily ? 'Daily Input Consumptions (kg / m³)' : 'Consumption per MT Bromine (kg/MT & m³/MT)'

  const inputElementsComboData = {
    labels,
    datasets: [
      {
        type: 'bar',
        label: `Chlorine${unitSuffix}`,
        data: clData,
        backgroundColor: 'rgba(56, 189, 248, 0.8)',
        borderColor: '#38bdf8',
        borderWidth: 1.5,
        borderRadius: 4,
        yAxisID: 'y_cons',
        order: 3,
        datalabels: {
          display: (ctx) => ctx.dataset.data[ctx.dataIndex] > 0,
          anchor: 'end',
          align: 'top',
          color: '#eef0f7',
          font: { size: 9, weight: '700' },
          formatter: (v) => v != null && v > 0 ? (v >= 1000 ? (v / 1000).toFixed(1) + 'k' : Number(v).toFixed(0)) : '',
          backgroundColor: 'rgba(15, 20, 35, 0.85)',
          borderRadius: 3,
          padding: { top: 1, bottom: 1, left: 3, right: 3 }
        }
      },
      {
        type: 'bar',
        label: `Acid${unitSuffix}`,
        data: acidData,
        backgroundColor: 'rgba(167, 139, 250, 0.8)',
        borderColor: '#a78bfa',
        borderWidth: 1.5,
        borderRadius: 4,
        yAxisID: 'y_cons',
        order: 3,
        datalabels: {
          display: (ctx) => ctx.dataset.data[ctx.dataIndex] > 0,
          anchor: 'end',
          align: 'top',
          color: '#eef0f7',
          font: { size: 9, weight: '700' },
          formatter: (v) => v != null && v > 0 ? (v >= 1000 ? (v / 1000).toFixed(1) + 'k' : Number(v).toFixed(0)) : '',
          backgroundColor: 'rgba(15, 20, 35, 0.85)',
          borderRadius: 3,
          padding: { top: 1, bottom: 1, left: 3, right: 3 }
        }
      },
      {
        type: 'bar',
        label: `SO₂${unitSuffix}`,
        data: so2Data,
        backgroundColor: 'rgba(245, 158, 11, 0.8)',
        borderColor: '#f59e0b',
        borderWidth: 1.5,
        borderRadius: 4,
        yAxisID: 'y_cons',
        order: 3,
        datalabels: {
          display: (ctx) => ctx.dataset.data[ctx.dataIndex] > 0,
          anchor: 'end',
          align: 'top',
          color: '#eef0f7',
          font: { size: 9, weight: '700' },
          formatter: (v) => v != null && v > 0 ? (v >= 1000 ? (v / 1000).toFixed(1) + 'k' : Number(v).toFixed(0)) : '',
          backgroundColor: 'rgba(15, 20, 35, 0.85)',
          borderRadius: 3,
          padding: { top: 1, bottom: 1, left: 3, right: 3 }
        }
      },
      {
        type: 'bar',
        label: `Water${waterSuffix}`,
        data: waterData,
        backgroundColor: 'rgba(45, 212, 191, 0.8)',
        borderColor: '#2dd4bf',
        borderWidth: 1.5,
        borderRadius: 4,
        yAxisID: 'y_cons',
        order: 3,
        datalabels: {
          display: (ctx) => ctx.dataset.data[ctx.dataIndex] > 0,
          anchor: 'end',
          align: 'top',
          color: '#eef0f7',
          font: { size: 9, weight: '700' },
          formatter: (v) => v != null && v > 0 ? (v >= 1000 ? (v / 1000).toFixed(1) + 'k' : Number(v).toFixed(0)) : '',
          backgroundColor: 'rgba(15, 20, 35, 0.85)',
          borderRadius: 3,
          padding: { top: 1, bottom: 1, left: 3, right: 3 }
        }
      },
      {
        type: 'line',
        label: 'Recovery Efficiency (%)',
        data: (section1.recovery_pct || []).map(v => v ? +v.toFixed(1) : 0),
        borderColor: '#34d399',
        backgroundColor: '#34d399',
        fill: false,
        tension: 0.3,
        borderWidth: 3,
        pointStyle: 'circle',
        pointRadius: 4,
        pointBackgroundColor: '#34d399',
        pointBorderColor: '#ffffff',
        pointBorderWidth: 1.5,
        yAxisID: 'y_rec',
        order: 1,
        datalabels: {
          display: (ctx) => ctx.dataset.data[ctx.dataIndex] > 0,
          anchor: 'end',
          align: 'top',
          offset: 6,
          color: '#ffffff',
          font: { size: 9, weight: '700' },
          formatter: (val) => val != null && val > 0 ? Number(val).toFixed(1) + '%' : '',
          backgroundColor: 'rgba(6, 78, 59, 0.9)',
          borderColor: '#34d399',
          borderWidth: 1,
          borderRadius: 4,
          padding: { top: 2, bottom: 2, left: 4, right: 4 }
        }
      },
      {
        type: 'line',
        label: 'Bittern GPL (g/L)',
        data: (section1.bittern_gpl || []).map(v => v ? +v.toFixed(3) : 0),
        borderColor: '#fb923c',
        backgroundColor: '#fb923c',
        fill: false,
        borderDash: [5, 4],
        tension: 0.3,
        borderWidth: 2.5,
        pointStyle: 'rectRot',
        pointRadius: 4,
        pointBackgroundColor: '#fb923c',
        pointBorderColor: '#ffffff',
        pointBorderWidth: 1.5,
        yAxisID: 'y_gpl',
        order: 2,
        datalabels: {
          display: (ctx) => ctx.dataset.data[ctx.dataIndex] > 0,
          anchor: 'start',
          align: 'bottom',
          offset: 6,
          color: '#ffffff',
          font: { size: 9, weight: '700' },
          formatter: (val) => val != null && val > 0 ? Number(val).toFixed(3) : '',
          backgroundColor: 'rgba(124, 45, 18, 0.9)',
          borderColor: '#fb923c',
          borderWidth: 1,
          borderRadius: 4,
          padding: { top: 2, bottom: 2, left: 4, right: 4 }
        }
      }
    ]
  }

  const inputElementsComboOptions = {
    responsive: true,
    maintainAspectRatio: false,
    layout: { padding: { top: 36, bottom: 24, right: 20 } },
    plugins: {
      legend: {
        display: true,
        position: 'top',
        labels: { color: '#eef0f7', font: { size: 11, weight: '600' }, usePointStyle: true, boxWidth: 8 }
      },
      tooltip: {
        backgroundColor: 'rgba(8,11,18,0.95)',
        borderColor: 'rgba(255,255,255,0.12)',
        borderWidth: 1,
        padding: 12,
        callbacks: {
          label: (ctx) => {
            if (ctx.dataset.yAxisID === 'y_rec') return ` ${ctx.dataset.label}: ${Number(ctx.raw).toFixed(2)}%`
            if (ctx.dataset.yAxisID === 'y_gpl') return ` ${ctx.dataset.label}: ${Number(ctx.raw).toFixed(3)} g/L`
            return ` ${ctx.dataset.label}: ${Number(ctx.raw).toLocaleString()}`
          }
        }
      }
    },
    scales: {
      x: { ticks: { color: '#8b95b0', font: { weight: '600' }, maxTicksLimit: 15 }, grid: { color: 'rgba(255,255,255,0.05)' } },
      y_cons: {
        type: 'linear',
        position: 'left',
        ticks: {
          color: '#8b95b0',
          callback: (val) => {
            if (val >= 1000000) return (val / 1000000).toFixed(1) + 'M'
            if (val >= 1000) return (val / 1000).toFixed(0) + 'k'
            return val
          }
        },
        grid: { color: 'rgba(255,255,255,0.05)' },
        title: { display: true, text: leftAxisTitle, color: '#8b95b0', font: { size: 11, weight: '600' } }
      },
      y_rec: {
        type: 'linear',
        position: 'right',
        min: 0,
        max: 105,
        ticks: { color: '#34d399', callback: (val) => val + '%' },
        grid: { drawOnChartArea: false },
        title: { display: true, text: 'Recovery Efficiency (%)', color: '#34d399', font: { size: 11, weight: '600' } }
      },
      y_gpl: {
        type: 'linear',
        position: 'right',
        ticks: { color: '#fb923c', callback: (val) => val.toFixed(2) + ' g/L' },
        grid: { drawOnChartArea: false },
        title: { display: true, text: 'Bittern GPL (g/L)', color: '#fb923c', font: { size: 11, weight: '600' } }
      }
    }
  }

  return (
    <div>
      <FilterBar filters={filters} setFilters={setFilters} onApply={fetchData} />
      <KpiCards kpi={kpi} />

      {/* Hero Row A: Primary 4-in-1 Executive Combo Chart (Produced, Available, Recovery Index, Bittern GPL) */}
      <div className="glass-card p-5 mb-6 border-cyan-500/30">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <i className="fa-solid fa-chart-column text-cyan-400"></i>
              Executive Overview — Bromine Produced, Available, Recovery Index &amp; Bittern GPL
            </h3>
            <p className="text-xs text-slate-400">
              Bromine Available (MT) &amp; Produced (MT) [Bars, Left Axis], Recovery Index % [Amber Line, Right Axis 1] &amp; Bittern GPL [Purple Line, Right Axis 2]
            </p>
          </div>
          <span className="text-xs font-bold px-3 py-1 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">
            Primary 4-in-1 Combo
          </span>
        </div>
        <div className="h-[420px]">
          <Chart type="bar" data={yieldAndGplComboData} options={yieldAndGplComboOptions} />
        </div>
      </div>

      {/* Row A.5: All Input Elements Consumptions & Process Recovery Correlation */}
      <div className="glass-card p-5 mb-6 border-emerald-500/30">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <i className="fa-solid fa-chart-line text-emerald-400"></i>
              All Input Elements Consumptions &amp; Recovery Efficiency Correlation
            </h3>
            <p className="text-xs text-slate-400">
              Daily Chlorine (kg), Acid (kg), SO₂ (kg) &amp; Water (m³) Consumptions vs Recovery Efficiency % &amp; Bittern GPL (g/L)
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center bg-slate-900/80 p-1 rounded-lg border border-white/10 text-xs">
              <button
                type="button"
                onClick={() => setInputMode('daily')}
                className={`px-3 py-1 rounded-md font-bold transition-all ${
                  inputMode === 'daily' ? 'bg-cyan-500 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
              >
                Daily Absolute (kg/m³)
              </button>
              <button
                type="button"
                onClick={() => setInputMode('spec')}
                className={`px-3 py-1 rounded-md font-bold transition-all ${
                  inputMode === 'spec' ? 'bg-cyan-500 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
              >
                Consumption per MT Br₂
              </button>
            </div>
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
              Process Correlation
            </span>
          </div>
        </div>
        <div className="h-[420px]">
          <Chart type="bar" data={inputElementsComboData} options={inputElementsComboOptions} />
        </div>
      </div>

      {/* Row B: Available vs Produced & Recovery Line */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="glass-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <i className="fa-solid fa-chart-area text-cyan-400"></i>
                Bromine Available vs Produced Trend
              </h3>
              <p className="text-xs text-slate-400">Metric Tons of Bromine available in Bittern vs actual yield</p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
              Yield Trend
            </span>
          </div>
          <div className="h-[300px]">
            <Line data={availVSprodData} options={{ responsive: true, maintainAspectRatio: false }} />
          </div>
        </div>

        {/* Plant Summary Table */}
        <div className="glass-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <i className="fa-solid fa-list-check text-emerald-400"></i>
                Plant Performance Summary Rankings
              </h3>
              <p className="text-xs text-slate-400">Ranked by Recovery Efficiency (%) across selected period</p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              8 Plants
            </span>
          </div>
          <div className="overflow-x-auto max-h-[300px]">
            <table className="w-full text-left text-xs">
              <thead className="text-slate-400 bg-slate-900/60 uppercase text-[10px] sticky top-0">
                <tr>
                  <th className="p-2.5">Plant</th>
                  <th className="p-2.5">Recovery %</th>
                  <th className="p-2.5">Produced (MT)</th>
                  <th className="p-2.5">Uptime %</th>
                  <th className="p-2.5">Bittern GPL</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {(section5 || []).map((p) => (
                  <tr key={p.plant_id} className="hover:bg-white/5 transition-colors">
                    <td className="p-2.5 font-bold text-white">{p.plant_id}</td>
                    <td className={`p-2.5 font-bold ${p.recovery_pct >= 60 ? 'text-emerald-400' : 'text-amber-400'}`}>
                      {p.recovery_pct.toFixed(1)}%
                    </td>
                    <td className="p-2.5 font-semibold text-slate-300">{(p.production_kg / 1000).toFixed(2)} MT</td>
                    <td className="p-2.5 text-slate-400">{p.availability_pct.toFixed(1)}%</td>
                    <td className="p-2.5 text-slate-400">{p.avg_bittern_gpl.toFixed(3)} g/L</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Row C: Single Daily Combo Chart (Consumptions per MT Bromine + Recovery %) */}
      <div className="glass-card p-5 mb-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <i className="fa-solid fa-chart-line text-emerald-400"></i>
              Consumptions per MT Bromine &amp; Recovery Efficiency % Trend Overlay
            </h3>
            <p className="text-xs text-slate-400">
              Chlorine (kg/MT), Acid (kg/MT), SO₂ (kg/MT) &amp; Water (m³/MT) Consumptions per MT Br₂ (Bars, Left Y-Axis) &amp; Recovery Efficiency % (Plain Line, Right Y-Axis)
            </p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            Single Combo
          </span>
        </div>
        <div className="h-[380px]">
          <Chart type="bar" data={singleComboData} options={singleComboOptions} />
        </div>
      </div>

      {/* Row D: Comprehensive Operational Driver Correlation Heatmap & Statistical Evidence Matrix */}
      {corrDrivers.length > 0 && (
        <div className="glass-card p-5 mb-6 border-purple-500/30">
          {/* Header & Controls */}
          <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <i className="fa-solid fa-table-cells text-purple-400"></i>
                Comprehensive Operational &amp; Sensor Correlation Matrix
              </h3>
              <p className="text-xs text-slate-400">
                Pearson Correlation Coefficient ($r \in [-1.0, +1.0]$) computed directly across all 33+ DCS pressures, flows, pH, temperatures &amp; chemical metrics
              </p>
            </div>

            <div className="flex items-center gap-3">
              {hoveredCell ? (
                <div className="px-3 py-1.5 rounded-lg bg-slate-900/90 border border-cyan-500/40 text-xs text-slate-200 shadow-lg">
                  <span className="text-cyan-400 font-bold">{hoveredCell.row}</span> vs <span className="text-purple-400 font-bold">{hoveredCell.col}</span>: 
                  <span className="ml-1.5 font-extrabold text-white">{getCorrelationLabel(hoveredCell.val)}</span>
                </div>
              ) : (
                <span className="text-[11px] text-slate-400 italic">Hover over any cell to inspect Pearson $r$ coefficient</span>
              )}
              <span className="text-xs font-bold px-3 py-1 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/40">
                All Sensors
              </span>
            </div>
          </div>

          {/* Filter Bar: Category Tabs & Search */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4 p-2.5 rounded-xl bg-slate-900/80 border border-white/5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-bold text-slate-400 mr-2 flex items-center gap-1">
                <i className="fa-solid fa-filter text-purple-400"></i> Group:
              </span>
              {['All', 'Key Process KPIs', 'Pressures & Columns', 'pH & Chemistry', 'Flows & Consumptions', 'Mechanical & Electrical'].map((cat) => {
                const isActive = corrCategory === cat
                const count = cat === 'All' ? corrDrivers.length : (corrCategories[cat]?.length || 0)
                return (
                  <button
                    key={cat}
                    onClick={() => setCorrCategory(cat)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                      isActive 
                        ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30' 
                        : 'bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {cat} <span className="text-[10px] opacity-75">({count})</span>
                  </button>
                )
              })}
            </div>

            <div className="relative min-w-[200px]">
              <i className="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
              <input
                type="text"
                placeholder="Search parameter (e.g. pressure, pH)..."
                value={corrSearch}
                onChange={(e) => setCorrSearch(e.target.value)}
                className="w-full bg-slate-800/90 text-xs text-white pl-8 pr-3 py-1.5 rounded-lg border border-white/10 focus:outline-none focus:border-purple-400 transition-colors"
              />
              {corrSearch && (
                <button
                  onClick={() => setCorrSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white text-xs"
                >
                  <i className="fa-solid fa-xmark"></i>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
            {/* Heatmap Grid */}
            <div className="xl:col-span-3 overflow-x-auto max-h-[600px] border border-white/10 rounded-xl">
              <table className="w-full text-center border-collapse">
                <thead className="sticky top-0 z-20">
                  <tr>
                    <th className="p-2.5 text-left text-[11px] font-bold text-slate-300 bg-slate-950/95 border-b border-white/10 sticky left-0 z-30 min-w-[170px]">
                      Parameter / Sensor
                    </th>
                    {visibleIndices.map(({ driver }) => (
                      <th key={driver} className="p-2 text-[10px] font-bold text-slate-300 bg-slate-950/95 border-b border-white/10 whitespace-nowrap min-w-[70px]">
                        {driver}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {visibleIndices.map(({ driver: rowDriver, idx: rIdx }) => (
                    <tr key={rowDriver} className="hover:bg-white/5 transition-colors">
                      <td className="p-2.5 text-left text-xs font-bold text-slate-200 bg-slate-900/90 border-r border-white/10 sticky left-0 z-10 whitespace-nowrap shadow-md">
                        {rowDriver}
                      </td>
                      {visibleIndices.map(({ driver: colDriver, idx: cIdx }) => {
                        const val = corrDataMatrix[rIdx]?.[cIdx]
                        const colorStyle = getCorrelationColor(val)
                        const isHovered = hoveredCell && hoveredCell.rIdx === rIdx && hoveredCell.cIdx === cIdx
                        return (
                          <td
                            key={colDriver}
                            onMouseEnter={() => setHoveredCell({ row: rowDriver, col: colDriver, val, rIdx, cIdx })}
                            onMouseLeave={() => setHoveredCell(null)}
                            className={`p-1.5 text-xs transition-all cursor-pointer select-none ${colorStyle.bg} ${isHovered ? 'ring-2 ring-cyan-400 scale-105 z-20' : ''}`}
                            title={`${rowDriver} vs ${colDriver}: r = ${val != null ? val.toFixed(3) : 'N/A'}`}
                          >
                            <span className={colorStyle.text}>
                              {val != null ? (val > 0 && val < 1 ? `+${val.toFixed(2)}` : val.toFixed(2)) : '-'}
                            </span>
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Heatmap Legend & Top Recovery Drivers Leaderboard */}
            <div className="flex flex-col justify-between space-y-4 bg-slate-900/60 p-4 rounded-xl border border-white/10 text-xs">
              {/* Top Recovery Drivers Leaderboard */}
              <div>
                <h4 className="font-bold text-white mb-2.5 flex items-center gap-1.5">
                  <i className="fa-solid fa-ranking-star text-amber-400"></i> Top Drivers of Recovery Efficiency %
                </h4>
                <div className="space-y-1.5 max-h-[220px] overflow-y-auto pr-1">
                  {corrRecoveryRanking.slice(0, 8).map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between p-2 rounded bg-slate-800/80 border border-white/5">
                      <div className="flex flex-col">
                        <span className="font-semibold text-slate-200">{item.driver}</span>
                        <span className="text-[10px] text-slate-400">{item.category}</span>
                      </div>
                      <span className={`font-bold px-2 py-0.5 rounded text-xs ${
                        item.r >= 0.4 ? 'bg-emerald-500/20 text-emerald-300' :
                        item.r <= -0.4 ? 'bg-rose-500/20 text-rose-300' : 'bg-slate-700 text-slate-300'
                      }`}>
                        {item.r >= 0 ? `+${item.r.toFixed(2)}` : item.r.toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Legend */}
              <div className="pt-3 border-t border-white/10">
                <h4 className="font-bold text-white mb-2 flex items-center gap-1.5">
                  <i className="fa-solid fa-circle-info text-cyan-400"></i> Heatmap Interpretation
                </h4>
                <div className="space-y-1.5 text-[11px] text-slate-300">
                  <div className="flex items-center gap-2">
                    <span className="w-3.5 h-3.5 rounded bg-emerald-500/80 inline-block"></span>
                    <span><strong>+0.70 to +1.00</strong>: Strong Positive</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-3.5 h-3.5 rounded bg-emerald-500/40 inline-block"></span>
                    <span><strong>+0.40 to +0.70</strong>: Moderate Positive</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-3.5 h-3.5 rounded bg-slate-800/60 inline-block border border-white/10"></span>
                    <span><strong>-0.15 to +0.15</strong>: Neutral / No Association</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-3.5 h-3.5 rounded bg-rose-500/40 inline-block"></span>
                    <span><strong>-0.40 to -0.70</strong>: Moderate Inverse</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-3.5 h-3.5 rounded bg-rose-500/80 inline-block"></span>
                    <span><strong>-0.70 to -1.00</strong>: Strong Inverse</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
