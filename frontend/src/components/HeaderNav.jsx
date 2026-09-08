import React from 'react'
import { NavLink } from 'react-router-dom'

export default function HeaderNav() {
  const navItems = [
    { path: '/', label: 'Executive Dashboard', icon: 'fa-solid fa-gauge-high' },
    { path: '/graphs', label: '15-Min Telemetry', icon: 'fa-solid fa-chart-line' },
    { path: '/compare', label: 'Timeline Comparison', icon: 'fa-solid fa-code-compare' },
    { path: '/shift-patterns', label: 'Shift Transitions', icon: 'fa-solid fa-arrows-split-up-and-left' },
    { path: '/rca', label: 'Root Cause Analysis', icon: 'fa-solid fa-magnifying-glass-chart' },
    { path: '/ml', label: 'AI & ML Optimizer', icon: 'fa-solid fa-wand-magic-sparkles' },
    { path: '/ml/performance', label: 'Model Performance', icon: 'fa-solid fa-chart-pie' },
    { path: '/diagnostics', label: 'AI Diagnostics', icon: 'fa-solid fa-stethoscope' },
    { path: '/extractor', label: 'Raw Data Extractor', icon: 'fa-solid fa-file-import' },
  ]

  return (
    <header className="relative z-30 bg-slate-900 border-b border-slate-800 px-6 py-2.5 mb-5 shadow-sm">
      <div className="max-w-[1700px] mx-auto flex flex-wrap items-center justify-between gap-4">
        
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 text-cyan-400 flex items-center justify-center font-bold text-sm">
            <i className="fa-solid fa-flask text-cyan-400 text-xs"></i>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-bold text-slate-100 tracking-tight">
                Bromine Process Analytics
              </h1>
              <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                Enterprise Suite
              </span>
            </div>
          </div>
        </div>

        {/* Unified Navigation Items - Seamless single bar without isolated inner card boxes */}
        <nav className="flex items-center gap-1 flex-wrap">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/ml'}
              className={({ isActive }) =>
                `flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-slate-800 text-cyan-300 font-semibold border border-slate-700 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                }`
              }
            >
              <i className={`${item.icon} text-[11px]`}></i>
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

      </div>
    </header>
  )
}
