import React from 'react'
import { NavLink } from 'react-router-dom'

export default function HeaderNav() {
  const navItems = [
    { path: '/', label: 'Executive Dashboard', icon: 'fa-solid fa-gauge-high' },
    { path: '/compare', label: 'Timeline Comparison', icon: 'fa-solid fa-code-compare' },
    { path: '/rca', label: 'Root Cause Analysis', icon: 'fa-solid fa-magnifying-glass-chart' },
    { path: '/ml', label: 'Prediction & Advisory', icon: 'fa-solid fa-wand-magic-sparkles' },
    { path: '/ml/performance', label: 'Model Performance', icon: 'fa-solid fa-chart-line' },
    { path: '/diagnostics', label: 'AI Diagnostics', icon: 'fa-solid fa-stethoscope' },
  ]

  return (
    <header className="sticky top-0 z-50 glass-card rounded-none border-t-0 border-x-0 border-b border-white/10 px-6 py-3.5 mb-6">
      <div className="max-w-[1700px] mx-auto flex flex-wrap items-center justify-between gap-4">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-500 to-emerald-400 flex items-center justify-center text-slate-950 font-black text-xl shadow-lg shadow-cyan-500/20">
            Br
          </div>
          <div>
            <h1 className="text-lg font-bold text-white tracking-wide flex items-center gap-2">
              Bromine Plant Analytics
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                v2.0 Decision Support
              </span>
            </h1>
            <p className="text-xs text-slate-400">Enterprise Yield, Chemical Efficiency & Prescriptive Optimization Suite</p>
          </div>
        </div>

        {/* Route Links */}
        <nav className="flex items-center gap-1 bg-slate-900/60 p-1.5 rounded-xl border border-white/5">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/ml'}
              className={({ isActive }) =>
                `flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                  isActive
                    ? 'bg-gradient-to-r from-cyan-500 to-emerald-500 text-slate-950 shadow-md shadow-cyan-500/20'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`
              }
            >
              <i className={item.icon}></i>
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Live Status Indicator */}
        <div className="flex items-center gap-3 text-xs">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span>Live ML Engine</span>
          </div>
        </div>
      </div>
    </header>
  )
}
