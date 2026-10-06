import React from 'react'
import { FormattedAiContent } from './constants'

export default function GeminiAiSection({
  selectedRegime,
  aiAnalysisScope,
  setAiAnalysisScope,
  aiLoading,
  aiAnalysis,
  aiError,
  aiActiveTab,
  setAiActiveTab,
  copiedReport,
  selectedEvent,
  onGenerateAI,
  onCopyReport,
  onOpenApiKeyModal,
}) {
  return (
    <div id="ai-rca-section" className="glass-card p-7 border-purple-500/40 relative overflow-hidden bg-gradient-to-b from-purple-950/30 via-slate-900/90 to-slate-950/98 shadow-2xl rounded-2xl">
      {/* Ambient background glow */}
      <div className="absolute -right-20 -top-20 w-96 h-96 bg-purple-600/15 rounded-full blur-3xl pointer-events-none"></div>

      {/* AI Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-purple-500/20 relative z-10">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-purple-600 to-indigo-500 flex items-center justify-center text-white text-xl font-bold shadow-lg shadow-purple-500/30 animate-pulse shrink-0">
            <i className="fa-solid fa-brain"></i>
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h3 className="text-lg font-extrabold text-white tracking-wide">
                Gemini AI Root Cause Intelligence &amp; Shift Diagnosis
              </h3>
              <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/40">
                Regime: {selectedRegime}
              </span>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-white/10">
                {aiAnalysis?.model_used || 'Gemini Flash'}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Stoichiometric reaction kinetics, column hydraulics, and diurnal shift-by-shift failure synthesis
            </p>
          </div>
        </div>

        {/* Top Scope Selector & Action Controls */}
        <div className="flex flex-wrap items-center gap-2.5 relative z-20">
          <div className="flex items-center bg-slate-950/90 p-1 rounded-xl border border-white/10 text-xs shadow-inner">
            <button
              type="button"
              onClick={() => {
                setAiAnalysisScope('ALL_WORST')
                onGenerateAI('ALL_WORST')
              }}
              disabled={aiLoading}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                aiAnalysisScope === 'ALL_WORST'
                  ? 'bg-rose-500 text-white shadow-md shadow-rose-500/30 scale-[1.02]'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <i className="fa-solid fa-triangle-exclamation text-[10px]"></i>
              <span>All Worst Batches</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setAiAnalysisScope('WORST_VS_BEST')
                onGenerateAI('WORST_VS_BEST')
              }}
              disabled={aiLoading}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                aiAnalysisScope === 'WORST_VS_BEST'
                  ? 'bg-cyan-500 text-slate-950 font-black shadow-md shadow-cyan-500/30 scale-[1.02]'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <i className="fa-solid fa-code-compare text-[10px]"></i>
              <span>Worst vs Best</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setAiAnalysisScope('BEST_BENCHMARK')
                onGenerateAI('BEST_BENCHMARK')
              }}
              disabled={aiLoading}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                aiAnalysisScope === 'BEST_BENCHMARK'
                  ? 'bg-emerald-500 text-slate-950 font-black shadow-md shadow-emerald-500/30 scale-[1.02]'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <i className="fa-solid fa-trophy text-[10px]"></i>
              <span>Golden Recipe</span>
            </button>

            {selectedEvent && (
              <button
                type="button"
                onClick={() => {
                  setAiAnalysisScope('SINGLE_EVENT')
                  onGenerateAI('SINGLE_EVENT')
                }}
                disabled={aiLoading}
                className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  aiAnalysisScope === 'SINGLE_EVENT'
                    ? 'bg-purple-500 text-white shadow-md shadow-purple-500/30 scale-[1.02]'
                    : 'text-purple-300 hover:text-white hover:bg-purple-500/10'
                }`}
              >
                <i className="fa-solid fa-crosshairs text-[10px]"></i>
                <span>Selected Event</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => onGenerateAI(aiAnalysisScope || 'ALL_WORST')}
            disabled={aiLoading}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white transition-all shadow-lg cursor-pointer ${
              aiLoading
                ? 'bg-purple-900/60 border border-purple-500/30 cursor-not-allowed opacity-75'
                : 'bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 shadow-purple-600/30 border border-purple-400/40 hover:scale-[1.02]'
            }`}
          >
            {aiLoading ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                <span>Analyzing Telemetry...</span>
              </>
            ) : (
              <>
                <i className="fa-solid fa-wand-magic-sparkles text-amber-300"></i>
                <span>{aiAnalysis ? 'Regenerate Analysis' : 'Run AI Analysis'}</span>
              </>
            )}
          </button>

          {aiAnalysis && (
            <button
              type="button"
              onClick={onCopyReport}
              className="px-3 py-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 text-slate-300 hover:text-white border border-white/10 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
              title="Copy formatted diagnostic report to clipboard"
            >
              <i className={`fa-solid ${copiedReport ? 'fa-check text-emerald-400' : 'fa-copy'}`}></i>
              <span>{copiedReport ? 'Copied' : 'Copy'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenApiKeyModal}
            className="p-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 text-slate-400 hover:text-purple-300 border border-white/10 text-xs transition-all cursor-pointer"
            title="Configure Gemini API Key"
          >
            <i className="fa-solid fa-key"></i>
          </button>
        </div>
      </div>

      {aiError && (
        <div className="mt-5 p-4 rounded-xl bg-rose-950/40 border border-rose-500/40 text-sm text-rose-300 flex items-start gap-3">
          <i className="fa-solid fa-triangle-exclamation text-rose-400 text-lg mt-0.5 shrink-0"></i>
          <div className="flex-1">
            <div className="font-bold text-white mb-1">AI Diagnostic Engine Notice</div>
            <div className="text-xs leading-relaxed">{aiError}</div>
          </div>
        </div>
      )}

      {!aiAnalysis && !aiLoading && !aiError && (
        <div className="py-10 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400 text-2xl mx-auto">
            <i className="fa-solid fa-microchip"></i>
          </div>
          <div className="max-w-xl mx-auto space-y-2">
            <h4 className="text-base font-bold text-slate-200">Industrial Chemistry Root Cause &amp; Shift Synthesis</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              Click <strong>"All Worst Batches"</strong>, <strong>"Worst vs Best"</strong>, or <strong>"Golden Recipe"</strong> above to perform a physics-informed AI diagnosis across the active <strong>{selectedRegime}</strong> regime.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => onGenerateAI('ALL_WORST')}
                className="px-5 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-purple-600/30 transition-all cursor-pointer"
              >
                <i className="fa-solid fa-play mr-1.5 text-amber-300"></i> Run Fleet AI Analysis ({selectedRegime})
              </button>
            </div>
          </div>
        </div>
      )}

      {aiLoading && (
        <div className="py-10 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-6 h-6 border-2 border-purple-400 border-t-transparent rounded-full animate-spin"></div>
            <span className="text-sm text-purple-300 font-semibold animate-pulse">
              Evaluating chemical reaction stoichiometry, column hydraulics, and diurnal shift variations...
            </span>
          </div>
          <div className="h-4 bg-purple-900/20 rounded animate-pulse w-3/4"></div>
          <div className="h-4 bg-purple-900/20 rounded animate-pulse w-5/6"></div>
          <div className="h-4 bg-purple-900/20 rounded animate-pulse w-2/3"></div>
        </div>
      )}

      {aiAnalysis && (
        <div className="mt-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-white/5">
            <div className="flex items-center bg-slate-950/80 p-1 rounded-xl border border-white/10 text-xs">
              {[
                { id: 'ALL', label: 'Full Synthesis' },
                { id: 'FUNDAMENTAL', label: 'Fundamental Cause' },
                { id: 'SHIFT_WISE', label: 'Shift-by-Shift' },
                { id: 'EVIDENCE', label: 'Parameter Evidence' },
                { id: 'RECOMMENDATIONS', label: 'Recommendations' },
              ].map(tab => (
                <button
                  key={`ai-tab-${tab.id}`}
                  type="button"
                  onClick={() => setAiActiveTab(tab.id)}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                    aiActiveTab === tab.id
                      ? 'bg-purple-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 text-xs flex-wrap">
              <span className="px-2.5 py-1 rounded-md bg-rose-500/20 text-rose-300 border border-rose-500/30 font-bold">
                Worst Mean: {aiAnalysis.recovery_benchmarks?.worst_mean || 0}%
              </span>
              <span className="px-2.5 py-1 rounded-md bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 font-bold">
                Baseline Mean: {aiAnalysis.recovery_benchmarks?.baseline_mean || 0}%
              </span>
              <span className="px-2.5 py-1 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold">
                Best Mean: {aiAnalysis.recovery_benchmarks?.best_mean || 0}%
              </span>
            </div>
          </div>

          {/* 1. Headline & Executive Summary */}
          {(aiActiveTab === 'ALL' || aiActiveTab === 'FUNDAMENTAL') && (
            <div className="p-5 rounded-2xl bg-purple-950/40 border border-purple-500/30 space-y-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-purple-300 px-2.5 py-0.5 rounded-md bg-purple-500/20 border border-purple-500/30">
                  Diagnostic Headline
                </span>
                <span className="text-xs text-slate-400 font-semibold">
                  Scope: {aiAnalysisScope}
                </span>
              </div>
              <h4 className="text-lg font-black text-white leading-snug">
                {(aiAnalysis.headline || aiAnalysis.primary_root_cause || '').replace(/\*/g, '')}
              </h4>
              {aiAnalysis.executive_summary && (
                <p className="text-xs text-slate-300 leading-relaxed pt-1 whitespace-pre-line border-t border-white/5">
                  {aiAnalysis.executive_summary.replace(/\*/g, '')}
                </p>
              )}
            </div>
          )}

          {/* 2. Main Fundamental Root Cause */}
          {(aiActiveTab === 'ALL' || aiActiveTab === 'FUNDAMENTAL') && (
            <div className="p-6 rounded-2xl bg-gradient-to-r from-rose-950/40 via-purple-950/40 to-slate-900/80 border border-rose-500/30 space-y-2.5">
              <div className="flex items-center gap-2 text-rose-300 font-bold text-xs uppercase tracking-wider">
                <i className="fa-solid fa-atom text-rose-400 text-sm"></i>
                <span>Main Fundamental Root Cause (Chemical Stoichiometry &amp; Column Kinetics)</span>
              </div>
              <p className="text-sm text-slate-200 leading-relaxed font-medium">
                {(aiAnalysis.fundamental_root_cause || aiAnalysis.primary_root_cause || '').replace(/\*/g, '')}
              </p>
            </div>
          )}

          {/* 3. Shift-wise Root Cause Diagnostic Grid */}
          {(aiActiveTab === 'ALL' || aiActiveTab === 'SHIFT_WISE') && aiAnalysis.shift_wise_analysis && (
            <div className="space-y-4 pt-2">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <i className="fa-solid fa-clock-rotate-left text-amber-400"></i>
                  Shift-by-Shift Root Cause Diagnosis &amp; Variability (Shift 1 vs Shift 2 vs Shift 3)
                </h4>
                <span className="text-[11px] text-slate-400">
                  Operational &amp; thermal dynamics across 8-hour operating cycles
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {['shift_1', 'shift_2', 'shift_3'].map((shiftKey, sIdx) => {
                  const sData = aiAnalysis.shift_wise_analysis[shiftKey]
                  if (!sData) return null

                  const isShift1 = shiftKey === 'shift_1'
                  const isShift2 = shiftKey === 'shift_2'

                  const borderClass = isShift1
                    ? 'border-amber-500/30 hover:border-amber-400/50'
                    : (isShift2 ? 'border-rose-500/30 hover:border-rose-400/50' : 'border-indigo-500/30 hover:border-indigo-400/50')
                  const tagClass = isShift1
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                    : (isShift2 ? 'bg-rose-500/20 text-rose-300 border-rose-500/40' : 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40')

                  return (
                    <div
                      key={shiftKey}
                      className={`p-5 rounded-2xl bg-slate-900/80 border ${borderClass} space-y-3 flex flex-col justify-between transition-all`}
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className={`text-xs font-black px-2.5 py-1 rounded-md border uppercase ${tagClass}`}>
                            {sData.name || `Shift ${sIdx + 1}`}
                          </span>
                          <span className="text-[11px] font-bold text-slate-400">
                            {sData.batch_count} Worst Shifts ({sData.failure_rate_pct}% Fail Rate)
                          </span>
                        </div>

                        <div className="flex items-center justify-between p-2 rounded-xl bg-slate-950/60 border border-white/5 text-xs">
                          <span>Avg Yield: <strong className="text-amber-300">{sData.avg_recovery_pct}%</strong></span>
                          <span>Total Loss: <strong className="text-rose-400">{sData.loss_mt} MT</strong></span>
                        </div>

                        <div>
                          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                            Primary Failure Mechanism:
                          </div>
                          <p className="text-xs text-slate-200 leading-relaxed">
                            {sData.primary_failure_reason}
                          </p>
                        </div>

                        {sData.contributing_parameters && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {sData.contributing_parameters.map((p, idx) => (
                              <span key={`${shiftKey}-param-${idx}`} className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-white/5">
                                {p}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="p-2.5 rounded-xl bg-slate-950/60 border border-white/5 text-[11px] text-slate-200 mt-2">
                        <strong className="text-cyan-300 block mb-0.5 flex items-center gap-1">
                          <i className="fa-solid fa-circle-check text-[10px]"></i> Corrective Action:
                        </strong>
                        {sData.shift_specific_action}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* 4. Chemical Process & Kinetic Dynamics */}
          {(aiActiveTab === 'ALL' || aiActiveTab === 'FUNDAMENTAL') && aiAnalysis.chemical_process_dynamics && (
            <div className="p-6 rounded-2xl bg-slate-900/90 border border-purple-500/20 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-purple-300 uppercase tracking-wider">
                <i className="fa-solid fa-flask-vial text-purple-400"></i>
                <span>Chemical Process Dynamics &amp; Column Kinetics</span>
              </div>
              <FormattedAiContent content={aiAnalysis.chemical_process_dynamics} />
            </div>
          )}

          {/* 5. Actionable Recommendations */}
          {(aiActiveTab === 'ALL' || aiActiveTab === 'RECOMMENDATIONS') && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="p-5 rounded-2xl bg-slate-900/90 border border-emerald-500/30 space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-2">
                  <i className="fa-solid fa-clipboard-check text-emerald-400"></i>
                  <span>Actionable Engineering Protocols</span>
                </div>
                <div className="space-y-2">
                  {(aiAnalysis.actionable_recommendations || []).map((rec, idx) => (
                    <div key={`rec-${idx}`} className="flex items-start gap-2.5 text-xs text-slate-200 p-2.5 rounded-xl bg-slate-950/50 border border-white/5">
                      <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-[10px] shrink-0">
                        {idx + 1}
                      </span>
                      <span className="leading-relaxed">{rec.replace(/\*/g, '')}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-5 rounded-2xl bg-slate-900/90 border border-cyan-500/30 space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-2">
                  <i className="fa-solid fa-user-gear text-cyan-400"></i>
                  <span>Operator Guidance</span>
                </div>
                <div className="space-y-3">
                  <div className="p-3 rounded-xl bg-slate-950/50 border border-white/5">
                    <div className="text-[11px] font-bold text-cyan-300 mb-1">Shift Supervisor:</div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {(aiAnalysis.operator_feedback?.shift_supervisor || '—').replace(/\*/g, '')}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-950/50 border border-white/5">
                    <div className="text-[11px] font-bold text-emerald-300 mb-1">Field Operator:</div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {(aiAnalysis.operator_feedback?.field_operator || '—').replace(/\*/g, '')}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
