import React from 'react'

export function renderFormattedInline(text) {
  if (!text) return ''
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

export function FormattedAiContent({ content }) {
  if (!content) return null

  const lines = content.split('\n').map(l => l.trim()).filter(Boolean)

  return (
    <div className="space-y-4 text-sm leading-relaxed text-slate-200">
      {lines.map((line, idx) => {
        let clean = line.replace(/^[\*\#\-\•\★]+\s*/, '')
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

        return (
          <p key={idx} className="text-sm text-slate-300 leading-relaxed">
            {renderFormattedInline(clean)}
          </p>
        )
      })}
    </div>
  )
}

export const PARAM_CATEGORIES = [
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

export const BATCH_COLORS = [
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

export const FLOW_SUBGROUPS = [
  { id: 'ALL', name: 'All Parameters', count: 12, icon: 'fa-layer-group' },
  { id: 'MASS', name: 'Mass Consumptions (MT)', count: 5, icon: 'fa-scale-balanced', ids: ['chlorine_consumption_mt', 'acid_consumption_mt', 'so2_consumption_mt', 'sulphur_consumption_mt', 'bittern_consumption_mt'] },
  { id: 'WATER', name: 'Water & Liquids (m³)', count: 2, icon: 'fa-droplet', ids: ['process_water_consumption', 'so2_water_consumption'] },
  { id: 'RATES', name: 'Flow Rates', count: 5, icon: 'fa-gauge-simple-high', ids: ['chlorine_flow', 'bittern_flow', 'water_flow', 'acid_flow', 'so2_flow'] }
]
