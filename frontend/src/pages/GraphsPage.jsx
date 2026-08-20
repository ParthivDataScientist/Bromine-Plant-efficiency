import React from 'react'

export default function GraphsPage() {
  return (
    <div className="glass-card p-8">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 flex items-center justify-center font-bold">
          <i className="fa-solid fa-chart-line text-lg"></i>
        </div>
        <div>
          <h2 className="text-lg font-bold text-white">Custom Graph Builder &amp; Parameter Studio</h2>
          <p className="text-xs text-slate-400">Interactive multi-axis time-series parameter analytics</p>
        </div>
      </div>

      <div className="p-6 rounded-xl bg-slate-900/60 border border-white/5 text-center">
        <i className="fa-solid fa-sliders text-3xl text-cyan-400 mb-3"></i>
        <h3 className="text-sm font-bold text-white mb-1">Custom Chart Builder Module</h3>
        <p className="text-xs text-slate-400 max-w-md mx-auto">
          Select any combination of 35+ DCS parameters (Bittern Flow, Chlorine Pressure, Reaction pH, Blower RPM) to overlay on custom axes.
        </p>
      </div>
    </div>
  )
}
