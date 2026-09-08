/**
 * shiftBackgroundPlugin.js
 * Chart.js plugin to shade and highlight Shift 1, Shift 2, and Shift 3
 * with distinct background colors across the entire graph height.
 */
import React from 'react'

export const NORMALIZE_SHIFT_POINT = (pt) => {
  if (!pt) return 'Shift 3'
  // 1. Physical plant shift schedule based on time (eliminates handover duplicate glitches):
  //    Shift 1: 07:00 to 15:00 (Morning)
  //    Shift 2: 15:00 to 23:00 (Evening)
  //    Shift 3: 23:00 to 07:00 (Night, spanning midnight 00:00-07:00 and 23:00-24:00)
  const tStr = String(pt.time_label || pt.time || '')
  const match = tStr.match(/(\d{1,2}):(\d{2})/)
  if (match) {
    const h = parseInt(match[1], 10)
    if (h >= 7 && h < 15) return 'Shift 1'
    if (h >= 15 && h < 23) return 'Shift 2'
    return 'Shift 3'
  }

  // 2. Fallback to raw shift string if time unparseable
  const raw = String(pt.shift || '').toLowerCase().replace(/\s+/g, '')
  if (raw.includes('shift1') || raw === '1') return 'Shift 1'
  if (raw.includes('shift2') || raw === '2') return 'Shift 2'
  if (raw.includes('shift3') || raw === '3') return 'Shift 3'
  return 'Shift 3'
}

export const SHIFT_COLORS = {
  'Shift 1': {
    fill: 'rgba(56, 189, 248, 0.12)',     // Sky blue background
    border: 'rgba(56, 189, 248, 0.45)',    // Sky blue boundary divider
    badgeBg: 'rgba(14, 165, 233, 0.25)',
    badgeBorder: 'rgba(56, 189, 248, 0.50)',
    text: '#38bdf8',
    label: 'Shift 1',
    hours: '07:00 – 15:00'
  },
  'Shift 2': {
    fill: 'rgba(251, 191, 36, 0.12)',     // Warm amber background
    border: 'rgba(251, 191, 36, 0.45)',    // Amber boundary divider
    badgeBg: 'rgba(245, 158, 11, 0.25)',
    badgeBorder: 'rgba(251, 191, 36, 0.50)',
    text: '#fbbf24',
    label: 'Shift 2',
    hours: '15:00 – 23:00'
  },
  'Shift 3': {
    fill: 'rgba(192, 132, 252, 0.12)',    // Violet/purple background
    border: 'rgba(192, 132, 252, 0.45)',   // Violet boundary divider
    badgeBg: 'rgba(168, 85, 247, 0.25)',
    badgeBorder: 'rgba(192, 132, 252, 0.50)',
    text: '#c084fc',
    label: 'Shift 3',
    hours: '23:00 – 07:00'
  }
}

/**
 * Creates the Chart.js plugin to draw shift background bands
 * @param {Array} pointsList - array of telemetry points
 * @param {boolean} isEnabled - whether shift highlighting is turned on
 */
export function createShiftBackgroundPlugin(pointsList, isEnabled = true) {
  return {
    id: 'shiftBackgroundPlugin',
    beforeDatasetsDraw(chart) {
      if (!isEnabled) return
      const { ctx, chartArea, scales } = chart
      if (!chartArea || !scales.x || !pointsList || pointsList.length === 0) return

      const xScale = scales.x
      const top = chartArea.top
      const bottom = chartArea.bottom
      const height = bottom - top

      // 1. Identify contiguous shift segments using standardized shift boundaries
      const segments = []
      let currentShift = null
      let startIdx = 0

      pointsList.forEach((pt, idx) => {
        const sh = NORMALIZE_SHIFT_POINT(pt)
        if (sh !== currentShift) {
          if (currentShift !== null) {
            segments.push({ shift: currentShift, startIdx, endIdx: idx - 1 })
          }
          currentShift = sh
          startIdx = idx
        }
      })
      if (currentShift !== null) {
        segments.push({ shift: currentShift, startIdx, endIdx: pointsList.length - 1 })
      }

      if (segments.length === 0) return

      // 2. Compute exact seamless boundary X positions so there is zero overlap and no double lines
      const boundaries = [chartArea.left]
      for (let i = 0; i < segments.length - 1; i++) {
        const curEndPix = xScale.getPixelForValue(segments[i].endIdx)
        const nextStartPix = xScale.getPixelForValue(segments[i + 1].startIdx)
        const splitX = Math.round((curEndPix + nextStartPix) / 2)
        boundaries.push(Math.max(chartArea.left, Math.min(chartArea.right, splitX)))
      }
      boundaries.push(chartArea.right)

      ctx.save()

      // 3. Draw full-height background highlight for each shift segment
      segments.forEach((seg, i) => {
        const startX = boundaries[i]
        const endX = boundaries[i + 1]
        const width = endX - startX
        if (width <= 0) return

        const style = SHIFT_COLORS[seg.shift] || {
          fill: 'rgba(148, 163, 184, 0.05)',
          border: 'rgba(148, 163, 184, 0.25)',
          badgeBg: 'rgba(148, 163, 184, 0.20)',
          badgeBorder: 'rgba(148, 163, 184, 0.40)',
          text: '#94a3b8'
        }

        ctx.fillStyle = style.fill
        ctx.fillRect(startX, top, width, height)

        // Draw floating shift header badge
        if (width > 35) {
          const badgeText = seg.shift
          ctx.font = 'bold 10px Inter, system-ui, -apple-system, sans-serif'
          const textWidth = ctx.measureText(badgeText).width
          const pillWidth = Math.min(width - 6, textWidth + 14)
          const pillHeight = 18
          const pillX = startX + Math.min(10, Math.max(3, (width - pillWidth) / 2))
          const pillY = top + 6

          // Pill Background
          ctx.fillStyle = style.badgeBg
          ctx.beginPath()
          if (typeof ctx.roundRect === 'function') {
            ctx.roundRect(pillX, pillY, pillWidth, pillHeight, 4)
          } else {
            ctx.rect(pillX, pillY, pillWidth, pillHeight)
          }
          ctx.fill()

          ctx.strokeStyle = style.badgeBorder
          ctx.lineWidth = 1
          ctx.stroke()

          // Pill Label
          ctx.fillStyle = style.text
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText(badgeText, pillX + pillWidth / 2, pillY + pillHeight / 2)
        }
      })

      // 4. Draw ONE clean vertical dashed divider line at each shift boundary
      for (let i = 1; i < boundaries.length - 1; i++) {
        const bx = boundaries[i]
        const nextSeg = segments[i]
        const borderStyle = SHIFT_COLORS[nextSeg?.shift]?.border || 'rgba(255, 255, 255, 0.3)'

        ctx.strokeStyle = borderStyle
        ctx.lineWidth = 1.5
        ctx.setLineDash([4, 3])
        ctx.beginPath()
        ctx.moveTo(bx, top)
        ctx.lineTo(bx, bottom)
        ctx.stroke()
      }
      ctx.setLineDash([])

      ctx.restore()
    }
  }
}

/**
 * UI Legend Bar Component for Shift Highlighting
 */
export function ShiftHighlightControls({ highlightShifts, onToggle }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <button
        type="button"
        onClick={onToggle}
        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border transition-all text-xs font-medium shadow-sm ${
          highlightShifts
            ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300'
            : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-300'
        }`}
        title="Toggle full-graph shift background highlights"
      >
        <i className={`fa-solid ${highlightShifts ? 'fa-highlighter text-cyan-400' : 'fa-lightbulb text-slate-500'} text-[11px]`}></i>
        <span>Shift Highlights: <strong>{highlightShifts ? 'ON' : 'OFF'}</strong></span>
      </button>

      {highlightShifts && (
        <div className="flex items-center gap-1.5 bg-slate-950/80 px-2 py-0.5 rounded-lg border border-slate-800 text-[11px]">
          <span className="flex items-center gap-1 text-sky-400 font-medium">
            <span className="w-2.5 h-2.5 rounded bg-sky-500/30 border border-sky-400/60"></span>
            <span>Shift 1 (07:00–15:00)</span>
          </span>
          <span className="text-slate-600">|</span>
          <span className="flex items-center gap-1 text-amber-400 font-medium">
            <span className="w-2.5 h-2.5 rounded bg-amber-500/30 border border-amber-400/60"></span>
            <span>Shift 2 (15:00–23:00)</span>
          </span>
          <span className="text-slate-600">|</span>
          <span className="flex items-center gap-1 text-purple-400 font-medium">
            <span className="w-2.5 h-2.5 rounded bg-purple-500/30 border border-purple-400/60"></span>
            <span>Shift 3 (23:00–07:00)</span>
          </span>
        </div>
      )}
    </div>
  )
}
