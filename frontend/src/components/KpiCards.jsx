import React from 'react'

export default function KpiCards({ kpi }) {
  if (!kpi) return null

  const formatNum = (v, dec = 1) => {
    if (v === null || v === undefined || isNaN(v)) return '—'
    return Number(v).toLocaleString('en-IN', { maximumFractionDigits: dec, minimumFractionDigits: dec })
  }

  const formatMT = (kg) => formatNum((kg || 0) / 1000, 2)

  const cards = [
    {
      title: 'Bromine Available in Bittern',
      value: `${formatMT(kpi.available_bromine_kg)} MT`,
      subtitle: `${formatNum(kpi.available_bromine_kg, 0)} kg total input`,
      icon: 'fa-solid fa-flask-vial',
      color: 'text-cyan-400',
      badge: 'Available',
    },
    {
      title: 'Bromine Produced',
      value: `${formatMT(kpi.bromine_produced_kg)} MT`,
      subtitle: `${formatNum(kpi.bromine_produced_kg, 0)} kg actual yield`,
      icon: 'fa-solid fa-atom',
      color: 'text-emerald-400',
      badge: 'Produced',
    },
    {
      title: 'Recovery Efficiency',
      value: `${formatNum(kpi.recovery_efficiency_pct, 1)}%`,
      subtitle: 'Target Benchmark: > 60.0%',
      icon: 'fa-solid fa-chart-pie',
      color: kpi.recovery_efficiency_pct >= 60 ? 'text-emerald-400' : 'text-amber-400',
      badge: 'Yield %',
    },
    {
      title: 'Unrecovered Bromine Loss',
      value: `${formatMT(kpi.bromine_loss_kg)} MT`,
      subtitle: 'Effluent + Unaccounted loss',
      icon: 'fa-solid fa-triangle-exclamation',
      color: 'text-rose-400',
      badge: 'Loss',
    },
    {
      title: 'Plant Uptime Availability',
      value: `${formatNum(kpi.plant_availability_pct, 1)}%`,
      subtitle: 'Running time / shift minutes',
      icon: 'fa-solid fa-clock',
      color: 'text-purple-400',
      badge: 'Uptime',
    },
    {
      title: 'Bittern Feed Processed',
      value: `${formatMT(kpi.bittern_consumption_kg)} MT`,
      subtitle: `Avg Feed GPL: ${formatNum(kpi.avg_bittern_gpl, 3)} g/L`,
      icon: 'fa-solid fa-droplet',
      color: 'text-indigo-400',
      badge: 'Bittern',
    },
  ]

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 mb-6">
      {cards.map((card, idx) => (
        <div key={idx} className="glass-card p-4 hover:border-white/20 transition-all">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-white/5 text-slate-400">
              {card.badge}
            </span>
            <i className={`${card.icon} ${card.color} text-lg`}></i>
          </div>
          <div className="text-xs text-slate-400 mb-1">{card.title}</div>
          <div className={`text-xl font-extrabold ${card.color} tracking-tight`}>{card.value}</div>
          <div className="text-[11px] text-slate-500 mt-1">{card.subtitle}</div>
        </div>
      ))}
    </div>
  )
}
