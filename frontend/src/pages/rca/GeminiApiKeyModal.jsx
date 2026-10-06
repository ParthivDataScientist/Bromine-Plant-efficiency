import React from 'react'

export default function GeminiApiKeyModal({
  isOpen,
  onClose,
  aiApiKey,
  onSaveApiKey,
}) {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
      <div className="glass-card max-w-md w-full p-6 border-purple-500/30 shadow-2xl space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <i className="fa-solid fa-key text-purple-400"></i>
            Configure Gemini API Key
          </h3>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
          >
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>

        <p className="text-xs text-slate-400">
          Enter your Google Gemini API Key to enable real-time Chemical Process Root Cause Analysis and Expert Operator Guidance:
        </p>

        <div>
          <label className="text-xs font-semibold text-slate-300 block mb-1.5">
            Google Gemini API Key
          </label>
          <input
            type="password"
            defaultValue={aiApiKey}
            id="gemini_key_input"
            placeholder="AIzaSy..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-white/10 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
          />
          <span className="text-[10px] text-slate-500 block mt-1">
            Tip: You can also set <code>GEMINI_API_KEY=your_key</code> in <code>.env</code>.
          </span>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={() => {
              const val = document.getElementById('gemini_key_input')?.value || ''
              onSaveApiKey(val.trim())
              onClose()
            }}
            className="px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-xs font-bold text-white shadow-lg shadow-purple-600/30 cursor-pointer"
          >
            Save &amp; Activate
          </button>
        </div>
      </div>
    </div>
  )
}
