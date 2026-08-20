import React, { useState, useEffect } from 'react'

export default function DiagnosticsPage() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/diagnostics')
      .then(res => res.json())
      .then(d => {
        setData(d)
        setLoading(false)
      })
      .catch(err => {
        console.error('Diagnostics API Error:', err)
        setLoading(false)
      })
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[300px]">
        <div className="w-8 h-8 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="glass-card p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <i className="fa-solid fa-stethoscope text-emerald-400"></i>
            AI Root Cause Diagnostic &amp; Troubleshooting Engine
          </h2>
          <p className="text-xs text-slate-400">Automated chemical yield anomaly detection &amp; operational alerts</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="px-3 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-bold">
            Health Score: {data?.diagnostic_summary?.health_score}%
          </div>
        </div>
      </div>

      {/* Alert Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {(data?.alerts || []).map((alert, idx) => (
          <div key={idx} className="glass-card p-5 border-l-4 border-l-amber-500">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                {alert.severity} SEVERITY • PLANT {alert.plant}
              </span>
              <i className="fa-solid fa-triangle-exclamation text-amber-400"></i>
            </div>
            <h3 className="text-sm font-bold text-white mb-2">{alert.issue}</h3>
            <p className="text-xs text-slate-300 bg-slate-900/60 p-3 rounded-lg border border-white/5">
              <span className="font-semibold text-emerald-400">Recommended Action:</span> {alert.recommendation}
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}
