import React from 'react'

export default function TraceabilityModal({
  isOpen,
  onClose,
  traceLoading,
  traceabilityRecords,
}) {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
      <div className="glass-card max-w-6xl w-full max-h-[85vh] flex flex-col p-6 border-cyan-500/30 shadow-2xl">
        <div className="flex items-center justify-between pb-4 border-b border-white/10">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <i className="fa-solid fa-database text-cyan-400"></i>
              Data Traceability — Historical Database Records
            </h3>
            <p className="text-xs text-slate-400">
              Direct audit of {traceabilityRecords?.total_matching || 0} underlying records loaded from MySQL for this calculation (All quantities in MT)
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
          >
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>

        <div className="overflow-auto flex-1 my-4 custom-scrollbar border border-white/5 rounded-xl">
          {traceLoading ? (
            <div className="flex items-center justify-center py-20">
              <div className="w-8 h-8 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin"></div>
            </div>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-900 sticky top-0 z-10 text-slate-400 font-semibold border-b border-white/10">
                <tr>
                  <th className="p-2.5">Date</th>
                  <th className="p-2.5">Plant</th>
                  <th className="p-2.5">Shift</th>
                  <th className="p-2.5 text-right">Recovery %</th>
                  <th className="p-2.5 text-right">Available Br₂ (MT)</th>
                  <th className="p-2.5 text-right">Produced Br₂ (MT)</th>
                  <th className="p-2.5 text-right">Bittern GPL</th>
                  <th className="p-2.5 text-right">Bittern Feed (MT)</th>
                  <th className="p-2.5 text-right">Chlorine Cons. (MT)</th>
                  <th className="p-2.5">Cohort</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {(traceabilityRecords?.records || []).map((row, idx) => (
                  <tr key={idx} className="hover:bg-white/5 text-slate-300">
                    <td className="p-2.5 font-medium text-white">{row.date}</td>
                    <td className="p-2.5 font-bold text-cyan-400">{row.plant_id}</td>
                    <td className="p-2.5">{row.shift}</td>
                    <td className="p-2.5 text-right font-bold text-white">{row.recovery_pct}%</td>
                    <td className="p-2.5 text-right text-sky-300">{Number(row.available_bromine_mt).toFixed(2)} MT</td>
                    <td className="p-2.5 text-right text-emerald-300">{Number(row.bromine_produced_mt).toFixed(2)} MT</td>
                    <td className="p-2.5 text-right">{row.bittern_gpl}</td>
                    <td className="p-2.5 text-right">{Number(row.bittern_consumption_mt).toFixed(2)} MT</td>
                    <td className="p-2.5 text-right">{Number(row.chlorine_consumption_mt).toFixed(2)} MT</td>
                    <td className="p-2.5">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                        row.classification === 'WORST'
                          ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                          : (row.classification === 'BEST'
                              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                              : 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40')
                      }`}>
                        {row.classification || 'NORMAL'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-white/10 text-xs text-slate-400">
          <span>Showing {traceabilityRecords?.records?.length || 0} of {traceabilityRecords?.total_matching || 0} observations</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-lg font-semibold cursor-pointer"
          >
            Close Audit View
          </button>
        </div>
      </div>
    </div>
  )
}
