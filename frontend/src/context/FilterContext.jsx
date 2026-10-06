import React, { createContext, useContext, useState, useCallback } from 'react'

export const DEFAULT_FILTERS = {
  // Global / Executive Dashboard / RCA
  date_from: '2026-04-01',
  date_to: '2026-04-30',
  plants: 'S-3,S-4,S-5,S-6,S-7,S-8,S-9,S-10',
  shifts: 'Shift 1,Shift 2,Shift 3',
  granularity: 'day',
  status: 'All',
  regime: 'STEADY_STATE',

  // Timeline Comparison (/compare)
  period_a_from: '2025-05-01',
  period_a_to: '2025-05-31',
  period_b_from: '2026-05-01',
  period_b_to: '2026-05-31',
  compare_preset: 'yoy',
  compare_gpl_preset: 'ALL',
  compare_gpl_min: '',
  compare_gpl_max: '',

  // 15-Min Telemetry (/graphs)
  telemetry_mode: 'single', // 'single' | 'range'
  telemetry_date: '2026-04-15',
  telemetry_date_from: '2026-04-10',
  telemetry_date_to: '2026-04-15',
  telemetry_plant: 'S-3',
  telemetry_shift: 'All',

  // Shift Transitions (/shift-patterns)
  shift_plant: 'S-3',
  shift_threshold: 5.0,
  shift_pattern_filter: 'ALL',

  // AI Diagnostics (/diagnostics)
  diag_plant: 'All',
  diag_domain: 'ALL',
  diag_cohort: 'WORST',
  diag_regime: 'STEADY_STATE',

  // AI & ML Optimizer & Performance (/ml, /ml/performance)
  ml_plant: 'S-3',
  ml_shift: 'Shift 1',
  ml_regime: 'STEADY_STATE',
  ml_split: 'ALL',
}

const STORAGE_KEY = 'bromine_universal_filters_v2'

const getPersistedFilters = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return { ...DEFAULT_FILTERS, ...JSON.parse(raw) }
  } catch (_) {}
  return DEFAULT_FILTERS
}

const FilterContext = createContext(null)

export function FilterProvider({ children }) {
  // appliedFilters = committed state that pages react to and fetch with
  const [appliedFilters, setAppliedFilters] = useState(getPersistedFilters)
  // pendingFilters = draft state inside the universal filter bar
  const [pendingFilters, setPendingFilters] = useState(getPersistedFilters)

  const applyFilters = useCallback((overrides) => {
    const next = overrides !== undefined ? overrides : pendingFilters
    setAppliedFilters(next)
    setPendingFilters(next)
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)) } catch (_) {}
  }, [pendingFilters])

  const resetFilters = useCallback(() => {
    setAppliedFilters(DEFAULT_FILTERS)
    setPendingFilters(DEFAULT_FILTERS)
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_FILTERS)) } catch (_) {}
  }, [])

  // Legacy compat: pages that call setFilters(x) directly treat it as immediate apply
  const setFilters = useCallback((newFilters) => {
    const next = typeof newFilters === 'function' ? newFilters(appliedFilters) : { ...appliedFilters, ...newFilters }
    setAppliedFilters(next)
    setPendingFilters(next)
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)) } catch (_) {}
  }, [appliedFilters])

  const plantList = appliedFilters.plants ? appliedFilters.plants.split(',').filter(Boolean) : []
  const shiftList = appliedFilters.shifts ? appliedFilters.shifts.split(',').filter(Boolean) : []
  const primaryPlant = plantList.length === 1 ? plantList[0] : (plantList[0] || 'S-3')

  return (
    <FilterContext.Provider value={{
      // applied (committed) state — pages read this
      filters: appliedFilters,
      setFilters,
      // pending (draft) state — filter bar reads/writes this
      pendingFilters,
      setPendingFilters,
      applyFilters,
      resetFilters,
      // derived
      plantList,
      shiftList,
      primaryPlant,
    }}>
      {children}
    </FilterContext.Provider>
  )
}

export function useFilters() {
  const ctx = useContext(FilterContext)
  if (!ctx) throw new Error('useFilters must be used within a FilterProvider')
  return ctx
}
