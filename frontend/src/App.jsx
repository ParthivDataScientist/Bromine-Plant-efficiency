import React from 'react'
import { Routes, Route } from 'react-router-dom'
import HeaderNav from './components/HeaderNav'
import DashboardPage from './pages/DashboardPage'
import ComparePage from './pages/ComparePage'
import GraphsPage from './pages/GraphsPage'
import DiagnosticsPage from './pages/DiagnosticsPage'
import RcaPage from './pages/RcaPage'
import MlOperationsPage from './pages/MlOperationsPage'
import MlPerformancePage from './pages/MlPerformancePage'
import MassBalancePage from './pages/MassBalancePage'

export default function App() {
  return (
    <div className="min-h-screen pb-12">
      <HeaderNav />
      <main className="max-w-[1700px] mx-auto px-6">
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/compare" element={<ComparePage />} />
          <Route path="/rca" element={<RcaPage />} />
          <Route path="/ml" element={<MlOperationsPage />} />
          <Route path="/ml/performance" element={<MlPerformancePage />} />
          <Route path="/mass-balance" element={<MassBalancePage />} />
          <Route path="/graphs" element={<GraphsPage />} />
          <Route path="/diagnostics" element={<DiagnosticsPage />} />
        </Routes>
      </main>
    </div>
  )
}
