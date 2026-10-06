import React from 'react'
import { Routes, Route } from 'react-router-dom'
import AppShell from './components/AppShell'
import { FilterProvider } from './context/FilterContext'
import DashboardPage from './pages/DashboardPage'
import ComparePage from './pages/ComparePage'
import GraphsPage from './pages/GraphsPage'
import DiagnosticsPage from './pages/DiagnosticsPage'
import RcaPage from './pages/RcaPage'
import ShiftRecoveryPage from './pages/ShiftRecoveryPage'
import MlOperationsPage from './pages/MlOperationsPage'
import MlPerformancePage from './pages/MlPerformancePage'
export default function App() {
  return (
    <FilterProvider>
      <AppShell>
        <main className="max-w-[1700px] mx-auto px-6 pb-12">
          <Routes>
            <Route path="/"               element={<DashboardPage />} />
            <Route path="/compare"        element={<ComparePage />} />
            <Route path="/shift-patterns" element={<ShiftRecoveryPage />} />
            <Route path="/rca"            element={<RcaPage />} />
            <Route path="/ml"             element={<MlOperationsPage />} />
            <Route path="/ml/performance" element={<MlPerformancePage />} />
            <Route path="/graphs"         element={<GraphsPage />} />
            <Route path="/diagnostics"    element={<DiagnosticsPage />} />
          </Routes>
        </main>
      </AppShell>
    </FilterProvider>
  )
}

