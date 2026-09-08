import React, { useState, useRef, useEffect } from 'react'
import Telemetry5MinModal from './Telemetry5MinModal'

export default function FilterBar({ filters, setFilters, onFilterChange, onApply, regime, onRegimeChange, gpl, onGplChange }) {
  const ALL_PLANTS = ['S-3', 'S-4', 'S-5', 'S-6', 'S-7', 'S-8', 'S-9', 'S-10']
  const ALL_SHIFTS = ['Shift 1', 'Shift 2', 'Shift 3']
  const [plantDropdownOpen, setPlantDropdownOpen] = useState(false)
  const [shiftDropdownOpen, setShiftDropdownOpen] = useState(false)
  const [isTelemetryModalOpen, setIsTelemetryModalOpen] = useState(false)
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
    <>
      <div className="relative z-30 bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 mb-6 shadow-md backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          
          {/* Left Group: Dates & Granularity */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Date From */}
            <div className="flex items-center gap-2 bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800">
              <span className="text-slate-400 font-medium">From:</span>
              <input
                type="date"
                value={filters.date_from || '2026-04-01'}
                onChange={(e) => setFilters({ ...filters, date_from: e.target.value })}
                className="bg-transparent text-slate-200 focus:outline-none text-xs cursor-pointer"
              />
            </div>

            {/* Date To */}
            <div className="flex items-center gap-2 bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800">
              <span className="text-slate-400 font-medium">To:</span>
              <input
                type="date"
                value={filters.date_to || '2026-04-30'}
                onChange={(e) => setFilters({ ...filters, date_to: e.target.value })}
                className="bg-transparent text-slate-200 focus:outline-none text-xs cursor-pointer"
              />
            </div>

            {/* Granularity Toggle */}
            <div className="flex items-center bg-slate-950 p-1 rounded-lg border border-slate-800">
              <button
                type="button"
                onClick={() => setFilters({ ...filters, granularity: 'day' })}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                  filters.granularity === 'day' ? 'bg-slate-800 text-cyan-300 font-semibold' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Daily
              </button>
              <button
                type="button"
                onClick={() => setFilters({ ...filters, granularity: 'month' })}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                  filters.granularity === 'month' ? 'bg-slate-800 text-cyan-300 font-semibold' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Monthly
              </button>
            </div>

            {/* Dedicated 15-Min Telemetry Button */}
            <button
              type="button"
              onClick={() => setIsTelemetryModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium transition-colors shadow-sm"
              title="Open single-day 15-minute DCS telemetry view"
            >
              <i className="fa-solid fa-clock-rotate-left text-cyan-400 text-[11px]"></i>
              <span>15-Min Telemetry</span>
            </button>
          </div>

          {/* Right Group: Plants, Shifts, Regime & Apply */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Plant Dropdown */}
            <div className="relative" ref={dropdownRef}>
              <div className="flex items-center gap-1.5">
                <span className="text-slate-400 font-medium">Plant:</span>
                <button
                  type="button"
                  onClick={() => setPlantDropdownOpen(!plantDropdownOpen)}
                  className="flex items-center gap-2 bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800 text-xs text-slate-200 hover:border-slate-700 transition-colors shadow-sm font-medium"
                >
                  <i className="fa-solid fa-industry text-slate-400 text-[11px]"></i>
                  <span>{getPlantButtonLabel()}</span>
                  <i className={`fa-solid fa-chevron-down text-slate-500 text-[9px] transition-transform ${plantDropdownOpen ? 'rotate-180' : ''}`}></i>
                </button>
              </div>

              {plantDropdownOpen && (
                <div className="absolute right-0 lg:left-0 top-full mt-1.5 w-56 bg-slate-900 border border-slate-700/90 rounded-xl shadow-2xl p-2 z-50 ring-1 ring-black/50">
                  <div className="flex items-center justify-between px-2 py-1 border-b border-slate-800 mb-1">
                    <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Select Plants</span>
                    <button
                      type="button"
                      onClick={handleSelectAllPlants}
                      className="text-[11px] font-medium text-cyan-400 hover:underline"
                    >
                      {isAllPlantsSelected ? 'Deselect All' : 'Select All'}
                    </button>
                  </div>

                  <div className="max-h-52 overflow-y-auto space-y-0.5 custom-scrollbar">
                    {ALL_PLANTS.map(p => {
                      const isChecked = selectedPlants.includes(p)
                      return (
                        <label
                          key={p}
                          className={`flex items-center justify-between px-2 py-1 rounded-md text-xs cursor-pointer transition-colors ${
                            isChecked ? 'bg-slate-800 text-slate-100 font-medium' : 'text-slate-400 hover:bg-slate-800/40 hover:text-slate-300'
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <i className={`fa-solid ${isChecked ? 'fa-square-check text-cyan-400' : 'fa-square text-slate-600'}`}></i>
                            <span>Plant {p}</span>
                          </span>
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

            {/* Shift Dropdown */}
            <div className="relative" ref={shiftDropdownRef}>
              <div className="flex items-center gap-1.5">
                <span className="text-slate-400 font-medium">Shift:</span>
                <button
                  type="button"
                  onClick={() => setShiftDropdownOpen(!shiftDropdownOpen)}
                  className="flex items-center gap-2 bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800 text-xs text-slate-200 hover:border-slate-700 transition-colors shadow-sm font-medium"
                >
                  <i className="fa-solid fa-clock text-slate-400 text-[11px]"></i>
                  <span>{getShiftButtonLabel()}</span>
                  <i className={`fa-solid fa-chevron-down text-slate-500 text-[9px] transition-transform ${shiftDropdownOpen ? 'rotate-180' : ''}`}></i>
                </button>
              </div>

              {shiftDropdownOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-52 bg-slate-900 border border-slate-700/90 rounded-xl shadow-2xl p-2 z-50 ring-1 ring-black/50">
                  <div className="flex items-center justify-between px-2 py-1 border-b border-slate-800 mb-1">
                    <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Select Shifts</span>
                    <button
                      type="button"
                      onClick={handleSelectAllShifts}
                      className="text-[11px] font-medium text-cyan-400 hover:underline"
                    >
                      {isAllShiftsSelected ? 'Deselect All' : 'Select All'}
                    </button>
                  </div>

                  <div className="max-h-52 overflow-y-auto space-y-0.5 custom-scrollbar">
                    {ALL_SHIFTS.map(s => {
                      const isChecked = selectedShifts.includes(s)
                      return (
                        <label
                          key={s}
                          className={`flex items-center justify-between px-2 py-1 rounded-md text-xs cursor-pointer transition-colors ${
                            isChecked ? 'bg-slate-800 text-slate-100 font-medium' : 'text-slate-400 hover:bg-slate-800/40 hover:text-slate-300'
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <i className={`fa-solid ${isChecked ? 'fa-square-check text-cyan-400' : 'fa-square text-slate-600'}`}></i>
                            <span>{s}</span>
                          </span>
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

            {/* GPL Filter */}
            {onGplChange && (
              <div className="flex items-center gap-1.5 bg-slate-950 px-2.5 py-1.5 rounded-lg border border-slate-800">
                <span className="text-slate-400 font-medium">GPL:</span>
                <select
                  value={gpl || 'All'}
                  onChange={(e) => onGplChange(e.target.value)}
                  className="bg-transparent text-slate-200 font-medium focus:outline-none cursor-pointer text-xs"
                >
                  <option value="All" className="bg-slate-900 text-slate-200">All GPL</option>
                  <option value="0.2" className="bg-slate-900 text-slate-200">0.2 GPL</option>
                  <option value="0.3" className="bg-slate-900 text-slate-200">0.3 GPL</option>
                  <option value="0.4" className="bg-slate-900 text-slate-200">0.4 GPL</option>
                  <option value="0.5" className="bg-slate-900 text-slate-200">0.5 GPL</option>
                  <option value="0.6" className="bg-slate-900 text-slate-200">0.6 GPL</option>
                  <option value="0.7" className="bg-slate-900 text-slate-200">0.7 GPL</option>
                </select>
              </div>
            )}

            {/* Regime Selector */}
            {onRegimeChange && (
              <div className="flex items-center gap-1.5 bg-slate-950 px-2.5 py-1.5 rounded-lg border border-slate-800">
                <span className="text-slate-400 font-medium">Regime:</span>
                <select
                  value={regime || 'STEADY_STATE'}
                  onChange={(e) => onRegimeChange(e.target.value)}
                  className="bg-transparent text-slate-200 font-medium focus:outline-none cursor-pointer text-xs"
                >
                  <option value="STEADY_STATE" className="bg-slate-900 text-slate-200">Steady State (Nominal)</option>
                  <option value="ALL_VALID" className="bg-slate-900 text-slate-200">All Valid Shifts</option>
                  <option value="CARRYOVER" className="bg-slate-900 text-slate-200">Carryover &amp; Drainage</option>
                  <option value="ALL_RECORDS" className="bg-slate-900 text-slate-200">All Historical Records</option>
                </select>
              </div>
            )}

            {/* Apply Button */}
            <button
              type="button"
              onClick={onApply}
              className="px-4 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-semibold text-xs transition-colors shadow-sm"
            >
              Apply
            </button>
          </div>

        </div>
      </div>

      {/* Universal 5-Min Telemetry Modal */}
      <Telemetry5MinModal
        isOpen={isTelemetryModalOpen}
        onClose={() => setIsTelemetryModalOpen(false)}
        initialDate={filters.date_to || filters.date_from || '2026-04-15'}
        initialPlant={selectedPlants[0] || 'S-3'}
      />
    </>
  )
}
