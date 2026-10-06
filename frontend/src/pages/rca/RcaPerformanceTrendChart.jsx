import React from 'react'
import { Chart } from 'react-chartjs-2'
import ChartCard from '../../components/ChartCard'

export default function RcaPerformanceTrendChart({
  perfData,
  perfViewMode,
  thresholds,
  cohortSummary,
  selectedCohorts,
  selectedEvent,
  onPerfViewModeChange,
  onSelectAllCohorts,
  onSelectEvent,
}) {
  const isWorstActive = selectedCohorts.includes('WORST')
  const isBaselineActive = selectedCohorts.includes('BASELINE')
  const isBestActive = selectedCohorts.includes('BEST')
  const isDayMode = perfViewMode === 'DAY'

  const rawPoints = perfData?.points || []

  // If in Day mode but points are still shift-level, aggregate client-side as seamless fallback
  let points = rawPoints
  if (isDayMode && rawPoints.length > 0 && rawPoints.some(p => p.shift && p.shift.startsWith('Shift'))) {
    const dayMap = new Map()
    rawPoints.forEach(p => {
      const k = `${p.date}___${p.plant_id || ''}`
      if (!dayMap.has(k)) {
        dayMap.set(k, {
          id: `day_${p.plant_id}_${p.date}`,
          date: p.date,
          plant_id: p.plant_id,
          shifts: [],
          produced_mt: 0,
          available_mt: 0,
          loss_mt: 0,
          raw_shifts: []
        })
      }
      const g = dayMap.get(k)
      g.shifts.push(p.shift)
      g.produced_mt += Number(p.produced_mt || 0)
      g.available_mt += Number(p.available_mt || 0)
      g.loss_mt += Number(p.loss_mt || 0)
      g.raw_shifts.push(p)
    })

    points = Array.from(dayMap.values()).map(g => {
      const dayRec = g.available_mt > 0 ? Number(((g.produced_mt / g.available_mt) * 100).toFixed(2)) : 0
      let cls = 'NORMAL'
      if (dayRec <= thresholds.worst_threshold_pct) cls = 'WORST'
      else if (dayRec >= thresholds.best_threshold_pct) cls = 'BEST'
      else if (thresholds.baseline_lower_pct <= dayRec && dayRec <= thresholds.baseline_upper_pct) cls = 'BASELINE'

      const sortedRaw = [...g.raw_shifts].sort((a, b) => a.recovery_pct - b.recovery_pct)
      return {
        id: g.id,
        date: g.date,
        plant_id: g.plant_id,
        shift: `Daily (${g.shifts.length} Shifts: ${g.shifts.map(s => s.replace('Shift ', 'S')).join(', ')})`,
        shift_count: g.shifts.length,
        recovery_pct: dayRec,
        produced_mt: Number(g.produced_mt.toFixed(2)),
        available_mt: Number(g.available_mt.toFixed(2)),
        loss_mt: Number(g.loss_mt.toFixed(2)),
        classification: cls,
        worst_shift: sortedRaw[0] || null
      }
    })
  }

  const sortedPoints = [...points].sort((a, b) => (a.date + (a.shift || '')).localeCompare(b.date + (b.shift || '')))
  const perfLabels = sortedPoints.map(p => {
    if (isDayMode) {
      return `${p.date.slice(5)}`
    }
    return `${p.date.slice(5)} ${p.shift.replace('Shift ', 'S')}`
  })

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
        label: isDayMode ? 'Daily Recovery Efficiency %' : 'Recovery Efficiency %',
        data: sortedPoints.map(p => p.recovery_pct),
        borderColor: 'rgba(148, 163, 184, 0.4)',
        borderWidth: 1.5,
        fill: false,
        tension: 0.2,
        pointBackgroundColor: sortedPoints.map(p => {
          const isSel = selectedEvent && p.date === selectedEvent.date && (isDayMode ? (p.plant_id === selectedEvent.plant_id || p.plant_id === 'All') : (p.plant_id === selectedEvent.plant_id && p.shift === selectedEvent.shift))
          return getPointColor(p.classification, isSel)
        }),
        pointBorderColor: sortedPoints.map(p => {
          const isSel = selectedEvent && p.date === selectedEvent.date && (isDayMode ? (p.plant_id === selectedEvent.plant_id || p.plant_id === 'All') : (p.plant_id === selectedEvent.plant_id && p.shift === selectedEvent.shift))
          return isSel ? '#ffffff' : 'transparent'
        }),
        pointBorderWidth: sortedPoints.map(p => {
          const isSel = selectedEvent && p.date === selectedEvent.date && (isDayMode ? (p.plant_id === selectedEvent.plant_id || p.plant_id === 'All') : (p.plant_id === selectedEvent.plant_id && p.shift === selectedEvent.shift))
          return isSel ? 3 : 1
        }),
        pointRadius: sortedPoints.map(p => {
          const isSel = selectedEvent && p.date === selectedEvent.date && (isDayMode ? (p.plant_id === selectedEvent.plant_id || p.plant_id === 'All') : (p.plant_id === selectedEvent.plant_id && p.shift === selectedEvent.shift))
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
        label: `Baseline Benchmark (${thresholds?.baseline_lower_pct}% - ${thresholds?.baseline_upper_pct}%)`,
        data: sortedPoints.map(() => cohortSummary?.baseline_avg_recovery || 0),
        borderColor: 'rgba(6, 182, 212, 0.6)',
        borderDash: [6, 4],
        borderWidth: 1.5,
        pointRadius: 0,
        fill: false,
        datalabels: { display: false }
      },
      {
        type: 'line',
        label: `Worst Cutoff (≤ ${thresholds?.worst_threshold_pct}%)`,
        data: sortedPoints.map(() => thresholds?.worst_threshold_pct),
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
          const target = (isDayMode && clickedPt.worst_shift) ? clickedPt.worst_shift : clickedPt
          onSelectEvent({
            id: target.id,
            plant_id: target.plant_id,
            date: target.date,
            shift: target.shift,
            recovery_pct: target.recovery_pct,
            baseline_recovery_pct: cohortSummary?.baseline_avg_recovery || 0,
            deviation_pct: Number((target.recovery_pct - (cohortSummary?.baseline_avg_recovery || 0)).toFixed(2)),
            available_bromine_mt: target.available_mt,
            bromine_produced_mt: target.produced_mt,
            production_loss_mt: target.loss_mt,
            classification: target.classification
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
            if (isDayMode) {
              return `Plant ${pt.plant_id} • ${pt.date} (Daily Summary)`
            }
            return `Plant ${pt.plant_id} • ${pt.date} (${pt.shift})`
          },
          label: (ctx) => {
            if (ctx.datasetIndex === 0) {
              const pt = sortedPoints[ctx.dataIndex]
              if (isDayMode) {
                return [
                  ` Daily Recovery: ${Number(ctx.raw).toFixed(2)}% [${pt.classification}]`,
                  ` Total Produced: ${Number(pt.produced_mt).toFixed(2)} MT | Available: ${Number(pt.available_mt).toFixed(2)} MT`,
                  ` Total Yield Loss: ${Number(pt.loss_mt).toFixed(2)} MT (${pt.shift_count || 3} Shifts)`,
                  pt.worst_shift ? ` Worst Shift in Day: ${pt.worst_shift.shift} (${pt.worst_shift.recovery_pct}%) [Click to Drilldown]` : ''
                ].filter(Boolean)
              }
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
        title: { display: true, text: isDayMode ? 'Daily Bromine Recovery %' : 'Bromine Recovery %', color: '#94a3b8', font: { size: 11, weight: '600' } }
      }
    }
  }

  return (
    <ChartCard
      title={`Historical Performance Trend & Cohort Comparison (${perfViewMode === 'DAY' ? 'Day-wise' : 'Shift-wise'})`}
      icon="fa-solid fa-chart-line text-cyan-400"
      className="glass-card p-5 border-white/10"
      headerRight={
        <div className="flex items-center gap-3 flex-wrap">
          {/* Shift vs Day Resolution Toggle */}
          <div className="flex items-center bg-slate-900 p-0.5 rounded-lg border border-white/10 text-xs shadow-inner">
            <button
              type="button"
              onClick={() => onPerfViewModeChange('SHIFT')}
              className={`px-3 py-1 rounded-md font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                perfViewMode === 'SHIFT'
                  ? 'bg-cyan-500 text-slate-950 shadow-md font-black'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
              title="View individual 8-hour shift recovery points"
            >
              <i className="fa-solid fa-clock text-[10px]"></i>
              <span>Shift-wise</span>
            </button>
            <button
              type="button"
              onClick={() => onPerfViewModeChange('DAY')}
              className={`px-3 py-1 rounded-md font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                perfViewMode === 'DAY'
                  ? 'bg-cyan-500 text-slate-950 shadow-md font-black'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
              title="View combined 24-hour daily recovery points"
            >
              <i className="fa-solid fa-calendar-day text-[10px]"></i>
              <span>Day-wise</span>
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-300 bg-slate-900/80 px-3 py-1.5 rounded-lg border border-white/5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500"></span>
            <span>Worst ({isWorstActive ? 'Active' : 'Hidden'})</span>
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-500 ml-2"></span>
            <span>Baseline ({isBaselineActive ? 'Active' : 'Hidden'})</span>
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 ml-2"></span>
            <span>Best ({isBestActive ? 'Active' : 'Hidden'})</span>
          </div>
          <button
            onClick={onSelectAllCohorts}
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
  )
}
