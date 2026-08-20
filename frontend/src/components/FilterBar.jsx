import React, { useState, useRef, useEffect } from 'react'

export default function FilterBar({ filters, setFilters, onFilterChange, onApply, regime, onRegimeChange, gpl, onGplChange }) {
  const ALL_PLANTS = ['S-3', 'S-4', 'S-5', 'S-6', 'S-7', 'S-8', 'S-9', 'S-10']
  const ALL_SHIFTS = ['Shift 1', 'Shift 2', 'Shift 3']
  const [plantDropdownOpen, setPlantDropdownOpen] = useState(false)
  const [shiftDropdownOpen, setShiftDropdownOpen] = useState(false)
  const dropdownRef = useRef(null)
  const shiftDropdownRef = useRef(null)

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setPlantDropdownOpen(false)
      }
      if (shiftDropdownRef.current && !shiftDropdownRef.current.contains(event.target)) {
        setShiftDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Plant Selection Logic
  const selectedPlants = filters.plants ? filters.plants.split(',').filter(Boolean) : ALL_PLANTS
  const isAllPlantsSelected = selectedPlants.length === ALL_PLANTS.length

  const handleSelectAllPlants = () => {
    if (isAllPlantsSelected) {
      setFilters({ ...filters, plants: '' })
    } else {
      setFilters({ ...filters, plants: ALL_PLANTS.join(',') })
    }
  }

  const handlePlantToggle = (plant) => {
    let current = filters.plants !== undefined && filters.plants !== null ? (filters.plants ? filters.plants.split(',').filter(Boolean) : []) : ALL_PLANTS
    if (current.includes(plant)) {
      current = current.filter(p => p !== plant)
    } else {
      current = [...current, plant]
    }
    setFilters({ ...filters, plants: current.join(',') })
  }

  const getPlantButtonLabel = () => {
    if (selectedPlants.length === 0) return 'No Plants Selected'
    if (selectedPlants.length === ALL_PLANTS.length) return 'All Plants (8)'
    if (selectedPlants.length <= 3) return selectedPlants.join(', ')
    return `${selectedPlants.length} Plants Selected`
  }

  // Shift Selection Logic
  const selectedShifts = filters.shifts ? filters.shifts.split(',').filter(Boolean) : ALL_SHIFTS
  const isAllShiftsSelected = selectedShifts.length === ALL_SHIFTS.length

  const handleSelectAllShifts = () => {
    if (isAllShiftsSelected) {
      setFilters({ ...filters, shifts: '' })
    } else {
      setFilters({ ...filters, shifts: ALL_SHIFTS.join(',') })
    }
  }

  const handleShiftToggle = (shift) => {
    let current = filters.shifts !== undefined && filters.shifts !== null ? (filters.shifts ? filters.shifts.split(',').filter(Boolean) : []) : ALL_SHIFTS
    if (current.includes(shift)) {
      current = current.filter(s => s !== shift)
    } else {
      current = [...current, shift]
    }
    setFilters({ ...filters, shifts: current.join(',') })
  }

  const getShiftButtonLabel = () => {
    if (selectedShifts.length === 0) return 'No Shifts Selected'
    if (selectedShifts.length === ALL_SHIFTS.length) return 'All Shifts (3)'
    return selectedShifts.join(', ')
  }

  return (
    <div className="glass-card p-4 mb-6 relative z-50">
      <div className="flex flex-wrap items-center justify-between gap-4">
        {/* Date Inputs */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 bg-slate-900/80 px-3 py-1.5 rounded-lg border border-white/10 text-xs">
            <span className="text-slate-400">From:</span>
            <input
              type="date"
              value={filters.date_from || '2026-04-01'}
              onChange={(e) => setFilters({ ...filters, date_from: e.target.value })}
              className="bg-transparent text-white focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2 bg-slate-900/80 px-3 py-1.5 rounded-lg border border-white/10 text-xs">
            <span className="text-slate-400">To:</span>
            <input
              type="date"
              value={filters.date_to || '2026-04-30'}
              onChange={(e) => setFilters({ ...filters, date_to: e.target.value })}
              className="bg-transparent text-white focus:outline-none"
            />
          </div>

          {/* Granularity Toggle */}
          <div className="flex items-center bg-slate-900/80 p-1 rounded-lg border border-white/10 text-xs">
            <button
              onClick={() => setFilters({ ...filters, granularity: 'day' })}
              className={`px-3 py-1 rounded-md font-medium transition-all ${
                filters.granularity === 'day' ? 'bg-cyan-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'
              }`}
            >
              Daily
            </button>
            <button
              onClick={() => setFilters({ ...filters, granularity: 'month' })}
              className={`px-3 py-1 rounded-md font-medium transition-all ${
                filters.granularity === 'month' ? 'bg-cyan-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'
              }`}
            >
              Monthly
            </button>
          </div>
        </div>

        {/* Dropdowns Group: Plants & Shifts */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Plant List Dropdown */}
          <div className="relative" ref={dropdownRef}>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400 font-medium">Plants:</span>
              <button
                type="button"
                onClick={() => setPlantDropdownOpen(!plantDropdownOpen)}
                className="flex items-center gap-2 bg-slate-900/80 px-3 py-1.5 rounded-lg border border-cyan-500/30 text-xs font-semibold text-white hover:border-cyan-400 transition-all shadow-sm"
              >
                <i className="fa-solid fa-industry text-cyan-400"></i>
                <span>{getPlantButtonLabel()}</span>
                <i className={`fa-solid fa-chevron-down text-slate-400 text-[10px] transition-transform ${plantDropdownOpen ? 'rotate-180' : ''}`}></i>
              </button>
            </div>

            {/* Plant List Dropdown Menu */}
            {plantDropdownOpen && (
              <div className="absolute right-0 lg:left-0 top-full mt-1.5 w-56 bg-slate-900/95 backdrop-blur-xl border border-white/15 rounded-xl shadow-2xl p-2 z-50">
                <div className="flex items-center justify-between px-2 py-1.5 border-b border-white/10 mb-1">
                  <span className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">Select Plants</span>
                  <button
                    type="button"
                    onClick={handleSelectAllPlants}
                    className="text-[11px] font-semibold text-cyan-400 hover:text-cyan-300 transition-colors"
                  >
                    {isAllPlantsSelected ? 'Deselect All' : 'Select All'}
                  </button>
                </div>

                <div className="max-h-56 overflow-y-auto space-y-0.5 custom-scrollbar">
                  {ALL_PLANTS.map(p => {
                    const isChecked = selectedPlants.includes(p)
                    return (
                      <label
                        key={p}
                        className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-all ${
                          isChecked
                            ? 'bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/25'
                            : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <i className={`fa-solid ${isChecked ? 'fa-square-check text-cyan-400' : 'fa-square text-slate-600'}`}></i>
                          <span>Plant {p}</span>
                        </span>
                        {isChecked && <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">Active</span>}
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handlePlantToggle(p)}
                          className="sr-only"
                        />
                      </label>
                    )
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Shift List Dropdown */}
          <div className="relative" ref={shiftDropdownRef}>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400 font-medium">Shifts:</span>
              <button
                type="button"
                onClick={() => setShiftDropdownOpen(!shiftDropdownOpen)}
                className="flex items-center gap-2 bg-slate-900/80 px-3 py-1.5 rounded-lg border border-cyan-500/30 text-xs font-semibold text-white hover:border-cyan-400 transition-all shadow-sm"
              >
                <i className="fa-solid fa-clock text-cyan-400"></i>
                <span>{getShiftButtonLabel()}</span>
                <i className={`fa-solid fa-chevron-down text-slate-400 text-[10px] transition-transform ${shiftDropdownOpen ? 'rotate-180' : ''}`}></i>
              </button>
            </div>

            {/* Shift List Dropdown Menu */}
            {shiftDropdownOpen && (
              <div className="absolute right-0 top-full mt-1.5 w-52 bg-slate-900/95 backdrop-blur-xl border border-white/15 rounded-xl shadow-2xl p-2 z-50">
                <div className="flex items-center justify-between px-2 py-1.5 border-b border-white/10 mb-1">
                  <span className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">Select Shifts</span>
                  <button
                    type="button"
                    onClick={handleSelectAllShifts}
                    className="text-[11px] font-semibold text-cyan-400 hover:text-cyan-300 transition-colors"
                  >
                    {isAllShiftsSelected ? 'Deselect All' : 'Select All'}
                  </button>
                </div>

                <div className="max-h-56 overflow-y-auto space-y-0.5 custom-scrollbar">
                  {ALL_SHIFTS.map(s => {
                    const isChecked = selectedShifts.includes(s)
                    return (
                      <label
                        key={s}
                        className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-all ${
                          isChecked
                            ? 'bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/25'
                            : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <i className={`fa-solid ${isChecked ? 'fa-square-check text-cyan-400' : 'fa-square text-slate-600'}`}></i>
                          <span>{s}</span>
                        </span>
                        {isChecked && <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">Active</span>}
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleShiftToggle(s)}
                          className="sr-only"
                        />
                      </label>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

                {/* Global GPL Concentration Category Filter */}
        {onGplChange && (
          <div className="flex items-center gap-2 bg-slate-900/90 px-3 py-1.5 rounded-lg border border-cyan-500/40 text-xs shadow-sm">
            <span className="text-xs text-slate-300 font-bold flex items-center gap-1.5">
              <i className="fa-solid fa-vial text-cyan-400"></i> GPL:
            </span>
            <select
              value={gpl || 'All'}
              onChange={(e) => onGplChange(e.target.value)}
              className="bg-slate-950 border border-white/15 rounded-md px-2.5 py-1 text-xs text-cyan-300 font-bold focus:outline-none focus:border-cyan-500 cursor-pointer"
            >
              <option value="All">All GPL</option>
              <option value="0.2">0.2 GPL</option>
              <option value="0.3">0.3 GPL</option>
              <option value="0.4">0.4 GPL</option>
              <option value="0.5">0.5 GPL</option>
              <option value="0.6">0.6 GPL</option>
              <option value="0.7">0.7 GPL</option>
            </select>
          </div>
        )}

        {/* Global Operating Regime Selector */}
        {onRegimeChange && (
          <div className="flex items-center gap-2 bg-slate-900/90 px-3 py-1.5 rounded-lg border border-cyan-500/40 text-xs shadow-sm">
            <span className="text-xs text-slate-300 font-bold flex items-center gap-1.5">
              <i className="fa-solid fa-shield-halved text-cyan-400"></i> Regime:
            </span>
            <select
              value={regime || 'STEADY_STATE'}
              onChange={(e) => onRegimeChange(e.target.value)}
              className="bg-slate-950 border border-white/15 rounded-md px-2.5 py-1 text-xs text-cyan-300 font-bold focus:outline-none focus:border-cyan-500 cursor-pointer"
            >
              <option value="STEADY_STATE">Steady State (Nominal Envelope)</option>
              <option value="ALL_VALID">All Valid Shifts (Steady + Carryover)</option>
              <option value="CARRYOVER">Carryover &amp; Drainage (&gt;70% Rec)</option>
              <option value="ALL_RECORDS">All Historical Records (Audit)</option>
            </select>
          </div>
        )}

        {/* Apply Filters Button */}
        <button
          onClick={onApply}
          className="px-5 py-2 rounded-lg bg-gradient-to-r from-cyan-500 to-emerald-500 text-slate-950 text-xs font-bold shadow-lg shadow-cyan-500/20 hover:brightness-110 transition-all"
        >
          <i className="fa-solid fa-filter mr-1.5"></i>
          Apply Filters
        </button>
      </div>
    </div>
  )
}
