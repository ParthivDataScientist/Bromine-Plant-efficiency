import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'

const ALL_PLANTS = ['S-1', 'S-2', 'S-3', 'S-4', 'S-5', 'S-6', 'S-7', 'S-8']

export default function DataExtractorPage() {
  const [activeTab, setActiveTab] = useState('FILE_UPLOAD') // 'FILE_UPLOAD' | 'TEXT_PASTE' | 'RECENT_HISTORY'
  const [file, setFile] = useState(null)
  const [dragOver, setDragOver] = useState(false)
  
  // Override / Context states
  const [overridePlant, setOverridePlant] = useState('')
  const [overrideDate, setOverrideDate] = useState('')
  const [overrideShift, setOverrideShift] = useState('Shift 1')
  const [rawText, setRawText] = useState('')

  // Processing & Extracted Data states
  const [extracting, setExtracting] = useState(false)
  const [committing, setCommitting] = useState(false)
  const [error, setError] = useState(null)
  const [successMessage, setSuccessMessage] = useState(null)
  const [extractedData, setExtractedData] = useState(null)
  const [overwriteExisting, setOverwriteExisting] = useState(true)

  // Ingestion History
  const [recentHistory, setRecentHistory] = useState([])
  const [loadingHistory, setLoadingHistory] = useState(false)

  // Telemetry Table Filter / Search
  const [telemetrySearch, setTelemetrySearch] = useState('')

  const fetchRecentHistory = () => {
    setLoadingHistory(true)
    fetch('/api/ingestion/recent')
      .then(res => res.json())
      .then(data => {
        if (data.recent_shifts) {
          setRecentHistory(data.recent_shifts)
        }
        setLoadingHistory(false)
      })
      .catch(err => {
        console.error('Failed to load recent history:', err)
        setLoadingHistory(false)
      })
  }

  useEffect(() => {
    fetchRecentHistory()
  }, [])

  // Handle Drag & Drop
  const handleDrop = (e) => {
    e.preventDefault()
    setDragOver(false)
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      setFile(e.dataTransfer.files[0])
      setError(null)
    }
  }

  // Handle File Input Selection
  const handleFileChange = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      setFile(e.target.files[0])
      setError(null)
    }
  }

  // Extract from File
  const handleExtractFile = async () => {
    if (!file) {
      setError('Please select an Excel (.xlsx, .xls) or CSV file to extract.')
      return
    }

    setExtracting(true)
    setError(null)
    setSuccessMessage(null)

    const formData = new FormData()
    formData.append('file', file)
    if (overridePlant) formData.append('override_plant', overridePlant)
    if (overrideDate) formData.append('override_date', overrideDate)
    if (overrideShift) formData.append('override_shift', overrideShift)

    try {
      const res = await fetch('/api/ingestion/extract-file', {
        method: 'POST',
        body: formData
      })
      const json = await res.json()
      if (!res.ok) {
        throw new Error(json.detail || 'Extraction failed.')
      }
      setExtractedData(json)
    } catch (err) {
      setError(err.message)
    } finally {
      setExtracting(false)
    }
  }

  // Extract from Raw Text
  const handleExtractText = async () => {
    if (!rawText.trim()) {
      setError('Please paste raw telemetry log text before parsing.')
      return
    }

    setExtracting(true)
    setError(null)
    setSuccessMessage(null)

    try {
      const res = await fetch('/api/ingestion/extract-text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          raw_text: rawText,
          plant_id: overridePlant || 'S-1',
          date: overrideDate || new Date().toISOString().slice(0, 10),
          shift: overrideShift || 'Shift 1'
        })
      })
      const json = await res.json()
      if (!res.ok) {
        throw new Error(json.detail || 'Text parsing failed.')
      }
      setExtractedData(json)
    } catch (err) {
      setError(err.message)
    } finally {
      setExtracting(false)
    }
  }

  // Commit Extracted Data to MySQL Database
  const handleCommitToDatabase = async () => {
    if (!extractedData) return

    setCommitting(true)
    setError(null)
    setSuccessMessage(null)

    try {
      const payload = {
        metadata: extractedData.metadata,
        summary: extractedData.summary,
        time_series: extractedData.telemetry_preview || [],
        overwrite_existing: overwriteExisting
      }

      const res = await fetch('/api/ingestion/commit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      const json = await res.json()
      if (!res.ok) {
        throw new Error(json.detail || 'Database commit failed.')
      }

      setSuccessMessage(json.message || 'Successfully committed to database!')
      fetchRecentHistory()
    } catch (err) {
      setError(err.message)
    } finally {
      setCommitting(false)
    }
  }

  // Load Sample Template for Text Paste
  const loadSampleTextLog = () => {
    const sample = `Time\tBittern_Flow\tChlorine_Flow\tpH_1\tpH_2\tSO2_Flow\tManometer_Suction_Pressure\tManometer_Discharge_Pressure\tBlower_RPM\tBlower_Current\tVibration_Indicator\tAcid_Flow\tBittern_Temp
07:00:00\t385.2\t132.5\t2.05\t1.85\t56.2\t-45.2\t72.4\t1425\t56.8\t1.82\t185.0\t32.4
07:15:00\t384.0\t131.8\t2.02\t1.82\t55.8\t-46.0\t73.1\t1425\t57.1\t1.85\t186.2\t32.5
07:30:00\t386.5\t133.0\t2.08\t1.84\t56.5\t-45.8\t72.9\t1425\t56.9\t1.84\t184.8\t32.5
07:45:00\t388.1\t134.2\t2.10\t1.86\t57.0\t-45.5\t73.5\t1425\t57.3\t1.88\t185.5\t32.6
08:00:00\t385.0\t132.0\t2.04\t1.83\t56.0\t-46.2\t72.8\t1425\t56.7\t1.83\t185.0\t32.6
08:15:00\t383.5\t131.5\t2.01\t1.81\t55.5\t-45.9\t72.5\t1425\t56.6\t1.81\t184.5\t32.7
08:30:00\t387.0\t133.5\t2.06\t1.85\t56.8\t-45.7\t73.0\t1425\t57.0\t1.86\t185.2\t32.7
08:45:00\t386.0\t132.8\t2.05\t1.84\t56.4\t-46.1\t72.9\t1425\t56.8\t1.85\t185.0\t32.8
09:00:00\t384.8\t132.2\t2.03\t1.82\t55.9\t-45.8\t72.7\t1425\t56.9\t1.84\t184.9\t32.8`
    setRawText(sample)
    setOverridePlant('S-3')
    setOverrideDate('2026-07-31')
    setOverrideShift('Shift 1')
  }

  // Filtered Telemetry Rows for Preview Table
  const telemetryList = (extractedData?.telemetry_preview || []).filter(r => {
    if (!telemetrySearch.trim()) return true
    const term = telemetrySearch.toLowerCase()
    return (
      String(r.time || '').toLowerCase().includes(term) ||
      String(r.bittern_flow || '').includes(term) ||
      String(r.chlorine_flow || '').includes(term) ||
      String(r.ph_1 || '').includes(term)
    )
  })

  return (
    <div className="space-y-6 pb-12">
      {/* ─────────────────────────────────────────────────────────────
          HEADER & WORKBENCH TITLE
      ────────────────────────────────────────────────────────────── */}
      <div className="relative z-30 bg-slate-900/90 border border-slate-800 rounded-xl p-5 shadow-md backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 flex items-center justify-center text-lg shadow-inner">
              <i className="fa-solid fa-file-import"></i>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold text-slate-100 tracking-tight">
                  Raw Data Extractor &amp; Database Ingestion Cockpit
                </h1>
                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                  DCS &amp; Shift Parser
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Automated extraction of 15-minute sensor time-series, mass balance summaries, and chemical quality verification
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab(activeTab === 'RECENT_HISTORY' ? 'FILE_UPLOAD' : 'RECENT_HISTORY')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                activeTab === 'RECENT_HISTORY'
                  ? 'bg-cyan-600 text-slate-950 font-bold border-cyan-500'
                  : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
              }`}
            >
              <i className="fa-solid fa-clock-rotate-left text-xs"></i>
              <span>Ingestion History ({recentHistory.length})</span>
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('FILE_UPLOAD')}
            className={`px-3.5 py-1.5 rounded-lg font-medium transition-colors border ${
              activeTab === 'FILE_UPLOAD'
                ? 'bg-slate-800 text-cyan-300 border-cyan-500/40 font-semibold'
                : 'text-slate-400 border-transparent hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <i className="fa-solid fa-file-excel mr-1.5 text-emerald-400"></i>
            Excel / CSV File Upload
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('TEXT_PASTE')}
            className={`px-3.5 py-1.5 rounded-lg font-medium transition-colors border ${
              activeTab === 'TEXT_PASTE'
                ? 'bg-slate-800 text-cyan-300 border-cyan-500/40 font-semibold'
                : 'text-slate-400 border-transparent hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <i className="fa-solid fa-paste mr-1.5 text-sky-400"></i>
            Direct DCS Log / Text Paste
          </button>
        </div>
      </div>

      {/* Error & Success Feedback Alerts */}
      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-3">
          <i className="fa-solid fa-triangle-exclamation text-rose-400 text-base mt-0.5"></i>
          <div>
            <span className="font-bold block mb-0.5">Extraction / Ingestion Error</span>
            <p className="text-slate-300">{error}</p>
          </div>
        </div>
      )}

      {successMessage && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <i className="fa-solid fa-circle-check text-emerald-400 text-base mt-0.5"></i>
            <div>
              <span className="font-bold block mb-0.5">Database Commit Confirmed</span>
              <p className="text-slate-200">{successMessage}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/graphs"
              className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 text-xs font-semibold"
            >
              View in 15-Min Telemetry &rarr;
            </Link>
            <Link
              to="/diagnostics"
              className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 text-xs font-semibold"
            >
              View in Diagnostics &rarr;
            </Link>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          SECTION: INGESTION HISTORY VIEW
      ────────────────────────────────────────────────────────────── */}
      {activeTab === 'RECENT_HISTORY' && (
        <div className="glass-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
              <i className="fa-solid fa-database text-cyan-400"></i>
              Recently Ingested Shifts (Database Audit Log)
            </h2>
            <button
              type="button"
              onClick={fetchRecentHistory}
              className="px-2.5 py-1 rounded bg-slate-800 text-slate-300 border border-slate-700 text-xs hover:text-slate-100"
            >
              <i className={`fa-solid fa-rotate mr-1 ${loadingHistory ? 'animate-spin' : ''}`}></i>
              Refresh
            </button>
          </div>

          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-semibold bg-slate-950/40">
                  <th className="py-2.5 px-3">Plant</th>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Shift</th>
                  <th className="py-2.5 px-3 text-right">Bittern GPL</th>
                  <th className="py-2.5 px-3 text-right">Bittern Feed (m³)</th>
                  <th className="py-2.5 px-3 text-right">Available Br2 (kg)</th>
                  <th className="py-2.5 px-3 text-right">Yield Br2 (kg)</th>
                  <th className="py-2.5 px-3 text-right">Recovery %</th>
                  <th className="py-2.5 px-3 text-center">Telemetry Pts</th>
                  <th className="py-2.5 px-3 text-right">Ingested At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {recentHistory.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-800/30">
                    <td className="py-2 px-3 font-bold text-cyan-300">Plant {row.plant_id}</td>
                    <td className="py-2 px-3 font-mono text-slate-200">{row.date}</td>
                    <td className="py-2 px-3 text-slate-300">{row.shift}</td>
                    <td className="py-2 px-3 text-right font-mono">{row.bittern_gpl ? Number(row.bittern_gpl).toFixed(3) : '-'}</td>
                    <td className="py-2 px-3 text-right font-mono">{row.bittern_consumption ? Number(row.bittern_consumption).toFixed(1) : '-'}</td>
                    <td className="py-2 px-3 text-right font-mono">{row.available_bromine ? Number(row.available_bromine).toFixed(1) : '-'}</td>
                    <td className="py-2 px-3 text-right font-mono text-emerald-400 font-semibold">{row.hpl_base_br2_kg ? Number(row.hpl_base_br2_kg).toFixed(1) : '-'}</td>
                    <td className="py-2 px-3 text-right font-bold text-cyan-400">{row.recovery_pct}%</td>
                    <td className="py-2 px-3 text-center">
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 text-[11px] font-mono">
                        {row.telemetry_points_count || 0} pts
                      </span>
                    </td>
                    <td className="py-2 px-3 text-right text-slate-400 text-[11px]">{row.created_at || 'Historical'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          SECTION: TAB 1 - FILE UPLOAD WORKBENCH
      ────────────────────────────────────────────────────────────── */}
      {activeTab === 'FILE_UPLOAD' && (
        <div className="glass-card p-5 space-y-4">
          <h2 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
            <i className="fa-solid fa-cloud-arrow-up text-cyan-400"></i>
            Upload Stripping Log Sheet (.xlsx / .xls / .csv)
          </h2>

          <div
            onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            className={`border-2 border-dashed rounded-xl p-8 text-center transition-all cursor-pointer ${
              dragOver
                ? 'border-cyan-400 bg-cyan-500/10'
                : file
                ? 'border-emerald-500/60 bg-emerald-500/5'
                : 'border-slate-700 hover:border-slate-600 bg-slate-950/40'
            }`}
            onClick={() => document.getElementById('file-upload-input').click()}
          >
            <input
              id="file-upload-input"
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileChange}
              className="hidden"
            />
            
            {file ? (
              <div className="space-y-2">
                <i className="fa-solid fa-file-circle-check text-4xl text-emerald-400"></i>
                <div className="text-sm font-bold text-slate-200">{file.name}</div>
                <div className="text-xs text-slate-400">{(file.size / 1024).toFixed(1)} KB — Click or drop to replace</div>
              </div>
            ) : (
              <div className="space-y-2">
                <i className="fa-solid fa-cloud-arrow-up text-4xl text-slate-500"></i>
                <div className="text-sm font-semibold text-slate-300">
                  Drag &amp; drop plant log Excel/CSV file here, or <span className="text-cyan-400 underline">browse</span>
                </div>
                <div className="text-xs text-slate-400">
                  Supports standard Stripping Plant Log sheets (with header metadata, 15-min rows, and mass balance)
                </div>
              </div>
            )}
          </div>

          {/* Optional Context Overrides */}
          <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-3">
            <div className="text-xs font-semibold text-slate-400">
              Optional Context Overrides (Auto-extracted from file if left blank):
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Plant Identifier:</label>
                <select
                  value={overridePlant}
                  onChange={(e) => setOverridePlant(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
                >
                  <option value="">Auto-Detect from File</option>
                  {ALL_PLANTS.map(p => (
                    <option key={p} value={p}>Plant {p}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Operational Date:</label>
                <input
                  type="date"
                  value={overrideDate}
                  onChange={(e) => setOverrideDate(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Operating Shift:</label>
                <select
                  value={overrideShift}
                  onChange={(e) => setOverrideShift(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
                >
                  <option value="">Auto-Detect from File</option>
                  <option value="Shift 1">Shift 1 (07:00 - 15:00)</option>
                  <option value="Shift 2">Shift 2 (15:00 - 23:00)</option>
                  <option value="Shift 3">Shift 3 (23:00 - 07:00)</option>
                </select>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={!file || extracting}
              onClick={handleExtractFile}
              className={`flex items-center gap-2 px-5 py-2 rounded-lg font-semibold text-xs transition-all shadow-md ${
                !file || extracting
                  ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
                  : 'bg-cyan-600 hover:bg-cyan-500 text-slate-950 shadow-cyan-900/20'
              }`}
            >
              <i className={`fa-solid fa-wand-magic-sparkles ${extracting ? 'animate-spin' : ''}`}></i>
              <span>{extracting ? 'Extracting & Parsing Telemetry...' : 'Extract & Validate File'}</span>
            </button>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          SECTION: TAB 2 - DIRECT TEXT PASTE WORKBENCH
      ────────────────────────────────────────────────────────────── */}
      {activeTab === 'TEXT_PASTE' && (
        <div className="glass-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
              <i className="fa-solid fa-terminal text-sky-400"></i>
              Paste Raw DCS Sensor Telemetry / CSV Data
            </h2>
            <button
              type="button"
              onClick={loadSampleTextLog}
              className="px-2.5 py-1 rounded bg-slate-800 text-cyan-300 border border-slate-700 text-xs font-semibold hover:bg-slate-700"
            >
              <i className="fa-solid fa-file-lines mr-1"></i>
              Load Sample DCS Log
            </button>
          </div>

          <textarea
            rows={10}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="Paste tab-separated or comma-separated log columns here..."
            className="w-full bg-slate-950 font-mono text-xs text-slate-200 p-3.5 rounded-xl border border-slate-800 focus:outline-none focus:border-cyan-500 custom-scrollbar"
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-xl bg-slate-950/60 border border-slate-800">
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">Target Plant ID:</label>
              <select
                value={overridePlant || 'S-1'}
                onChange={(e) => setOverridePlant(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none"
              >
                {ALL_PLANTS.map(p => (
                  <option key={p} value={p}>Plant {p}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[11px] text-slate-400 block mb-1">Target Date:</label>
              <input
                type="date"
                value={overrideDate || new Date().toISOString().slice(0, 10)}
                onChange={(e) => setOverrideDate(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-[11px] text-slate-400 block mb-1">Target Shift:</label>
              <select
                value={overrideShift || 'Shift 1'}
                onChange={(e) => setOverrideShift(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none"
              >
                <option value="Shift 1">Shift 1 (07:00 - 15:00)</option>
                <option value="Shift 2">Shift 2 (15:00 - 23:00)</option>
                <option value="Shift 3">Shift 3 (23:00 - 07:00)</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={!rawText.trim() || extracting}
              onClick={handleExtractText}
              className={`flex items-center gap-2 px-5 py-2 rounded-lg font-semibold text-xs transition-all shadow-md ${
                !rawText.trim() || extracting
                  ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
                  : 'bg-cyan-600 hover:bg-cyan-500 text-slate-950 shadow-cyan-900/20'
              }`}
            >
              <i className={`fa-solid fa-code-merge ${extracting ? 'animate-spin' : ''}`}></i>
              <span>{extracting ? 'Parsing Telemetry...' : 'Parse & Extract Text Log'}</span>
            </button>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          SECTION: EXTRACTION REVIEW COCKPIT (RENDERED UPON PARSE)
      ────────────────────────────────────────────────────────────── */}
      {extractedData && (
        <div className="space-y-5">
          {/* Header Scorecard */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Extracted Plant & Shift */}
            <div className="glass-card p-4 border-l-4 border-l-cyan-500">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                Extracted Operation
              </span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl font-extrabold text-slate-100">
                  Plant {extractedData.metadata?.plant_id}
                </span>
                <span className="text-xs text-cyan-300 font-semibold">
                  {extractedData.metadata?.shift}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1 font-mono">
                Date: {extractedData.metadata?.date} ({extractedData.metadata?.supervisor || 'Supervisor N/A'})
              </p>
            </div>

            {/* Extracted Recovery % */}
            <div className="glass-card p-4 border-l-4 border-l-emerald-500">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                Extracted Recovery %
              </span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl font-extrabold text-emerald-400">
                  {extractedData.summary?.calculated_recovery_pct || 0}%
                </span>
                <span className="text-xs text-slate-400 font-mono">
                  (GPL: {extractedData.summary?.bittern_gpl || '-'} g/L)
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                Yield: {extractedData.summary?.hpl_base_br2_kg || 0} kg / Avail: {extractedData.summary?.available_bromine || 0} kg
              </p>
            </div>

            {/* Consumptions Summary */}
            <div className="glass-card p-4 border-l-4 border-l-amber-500">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                Reagents Consumed
              </span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-lg font-bold text-amber-300">
                  Cl₂: {extractedData.summary?.chlorine_consumption || 0} kg
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                Bittern: {extractedData.summary?.bittern_consumption || 0} m³ | SO₂: {extractedData.summary?.so2_consumption || 0} kg
              </p>
            </div>

            {/* 15-Minute Sensor Telemetry Points */}
            <div className="glass-card p-4 border-l-4 border-l-sky-500">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                15-Min Continuous Points
              </span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl font-extrabold text-sky-400">
                  {extractedData.telemetry_count || 0}
                </span>
                <span className="text-xs text-slate-400">
                  Interval Rows Parsed
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                {extractedData.already_exists_in_database ? '⚠️ Shift exists in database' : '✓ New shift record'}
              </p>
            </div>
          </div>

          {/* Chemical Engineering Sanity & DQ Validation Checks */}
          <div className="glass-card p-5 space-y-3">
            <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
              <i className="fa-solid fa-list-check text-cyan-400"></i>
              Pre-Flight Data Quality &amp; Engineering Sanity Checks
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {(extractedData.validation_checks || []).map((chk, i) => (
                <div
                  key={i}
                  className={`p-3 rounded-xl border flex items-start gap-2.5 ${
                    chk.status === 'PASS'
                      ? 'bg-emerald-500/5 border-emerald-500/20'
                      : chk.status === 'WARN'
                      ? 'bg-amber-500/5 border-amber-500/20'
                      : 'bg-rose-500/5 border-rose-500/20'
                  }`}
                >
                  <span
                    className={`mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                      chk.status === 'PASS'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : chk.status === 'WARN'
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    {chk.status}
                  </span>
                  <div>
                    <span className="text-xs font-semibold text-slate-200 block">{chk.name}</span>
                    <p className="text-[11px] text-slate-400 mt-0.5">{chk.message}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive 15-Minute Sensor Telemetry Preview Table */}
          <div className="glass-card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                <i className="fa-solid fa-chart-line text-cyan-400"></i>
                15-Minute Continuous Sensor Telemetry ({telemetryList.length} Rows Extracted)
              </h3>
              <div className="flex items-center gap-2 bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800 text-xs">
                <i className="fa-solid fa-magnifying-glass text-slate-500"></i>
                <input
                  type="text"
                  value={telemetrySearch}
                  onChange={(e) => setTelemetrySearch(e.target.value)}
                  placeholder="Filter timestamp, flow, pH..."
                  className="bg-transparent text-slate-200 focus:outline-none text-xs"
                />
              </div>
            </div>

            <div className="overflow-x-auto custom-scrollbar max-h-[360px]">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="sticky top-0 bg-slate-950 z-10">
                  <tr className="border-b border-slate-800 text-slate-400 font-semibold">
                    <th className="py-2 px-3">Time</th>
                    <th className="py-2 px-3 text-right">Bittern Flow (m³/h)</th>
                    <th className="py-2 px-3 text-right">Cl₂ Flow (kg/h)</th>
                    <th className="py-2 px-3 text-right">Reaction pH-1</th>
                    <th className="py-2 px-3 text-right">pH-2</th>
                    <th className="py-2 px-3 text-right">SO₂ Flow (kg/h)</th>
                    <th className="py-2 px-3 text-right">Suction (mmWC)</th>
                    <th className="py-2 px-3 text-right">Discharge (mmWC)</th>
                    <th className="py-2 px-3 text-right">Blower RPM</th>
                    <th className="py-2 px-3 text-right">Blower Curr (A)</th>
                    <th className="py-2 px-3 text-right">Vibration (mm/s)</th>
                    <th className="py-2 px-3 text-right">Acid Flow</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-slate-300 font-mono">
                  {telemetryList.map((r, idx) => (
                    <tr key={idx} className="hover:bg-slate-800/30">
                      <td className="py-1.5 px-3 font-semibold text-cyan-300">{r.time || '-'}</td>
                      <td className="py-1.5 px-3 text-right">{r.bittern_flow != null ? Number(r.bittern_flow).toFixed(1) : '-'}</td>
                      <td className="py-1.5 px-3 text-right">{r.chlorine_flow != null ? Number(r.chlorine_flow).toFixed(1) : '-'}</td>
                      <td className={`py-1.5 px-3 text-right font-bold ${r.ph_1 > 2.5 ? 'text-rose-400' : 'text-emerald-400'}`}>
                        {r.ph_1 != null ? Number(r.ph_1).toFixed(2) : '-'}
                      </td>
                      <td className="py-1.5 px-3 text-right">{r.ph_2 != null ? Number(r.ph_2).toFixed(2) : '-'}</td>
                      <td className="py-1.5 px-3 text-right">{r.so2_flow != null ? Number(r.so2_flow).toFixed(1) : '-'}</td>
                      <td className="py-1.5 px-3 text-right">{r.manometer_suction_pressure != null ? Number(r.manometer_suction_pressure).toFixed(1) : '-'}</td>
                      <td className="py-1.5 px-3 text-right">{r.manometer_discharge_pressure != null ? Number(r.manometer_discharge_pressure).toFixed(1) : '-'}</td>
                      <td className="py-1.5 px-3 text-right">{r.blower_rpm != null ? Number(r.blower_rpm).toFixed(0) : '-'}</td>
                      <td className="py-1.5 px-3 text-right">{r.blower_current != null ? Number(r.blower_current).toFixed(1) : '-'}</td>
                      <td className={`py-1.5 px-3 text-right ${r.vibration_indicator > 3.5 ? 'text-rose-400' : 'text-slate-300'}`}>
                        {r.vibration_indicator != null ? Number(r.vibration_indicator).toFixed(2) : '-'}
                      </td>
                      <td className="py-1.5 px-3 text-right">{r.acid_flow != null ? Number(r.acid_flow).toFixed(1) : '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* ─────────────────────────────────────────────────────────────
              DATABASE COMMIT & INGESTION ACTION PANEL
          ────────────────────────────────────────────────────────────── */}
          <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <input
                id="overwrite-check"
                type="checkbox"
                checked={overwriteExisting}
                onChange={(e) => setOverwriteExisting(e.target.checked)}
                className="w-4 h-4 rounded text-cyan-500 bg-slate-950 border-slate-700 cursor-pointer"
              />
              <label htmlFor="overwrite-check" className="text-xs text-slate-300 cursor-pointer">
                <strong>Overwrite existing records</strong> for Plant {extractedData.metadata?.plant_id} on {extractedData.metadata?.date} ({extractedData.metadata?.shift})
              </label>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setExtractedData(null)}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
              >
                Discard &amp; Reset
              </button>

              <button
                type="button"
                disabled={committing}
                onClick={handleCommitToDatabase}
                className="flex items-center gap-2 px-6 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-slate-950 text-xs font-extrabold shadow-lg shadow-cyan-900/30 transition-all"
              >
                <i className={`fa-solid fa-cloud-arrow-up ${committing ? 'animate-spin' : ''}`}></i>
                <span>{committing ? 'Writing to MySQL Database...' : 'Commit to Database'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
