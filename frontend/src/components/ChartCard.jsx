import React, { useState, useEffect, useRef } from 'react'

/**
 * ChartFullscreenBtn
 * Compact, modern industrial button to toggle chart fullscreen.
 */
export function ChartFullscreenBtn({ isFullscreen, onToggle, className = '' }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        onToggle()
      }}
      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 shadow-sm border cursor-pointer ${
        isFullscreen
          ? 'bg-rose-500/20 text-rose-300 border-rose-500/40 hover:bg-rose-500/30'
          : 'bg-slate-900/80 text-slate-300 border-slate-700 hover:bg-slate-800 hover:text-cyan-300 hover:border-cyan-500/50'
      } ${className}`}
      title={isFullscreen ? 'Exit Full Screen (Esc)' : 'Expand to Full Screen'}
    >
      <i className={`fa-solid ${isFullscreen ? 'fa-compress text-rose-400' : 'fa-expand text-cyan-400'} text-[11px]`}></i>
      <span>{isFullscreen ? 'Exit Full Screen' : 'Full Screen'}</span>
      {isFullscreen && (
        <kbd className="hidden sm:inline-block text-[10px] uppercase font-mono px-1 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-400 ml-0.5">
          Esc
        </kbd>
      )}
    </button>
  )
}

/**
 * ChartCard
 * Universal container wrapper for any Chart.js graph.
 * Provides seamless 1-click full screen with dynamic resize,
 * ESC key exit, body scroll-lock, and pixel-perfect fit.
 */
export default function ChartCard({
  children,
  className = '',
  title,
  subtitle,
  icon,
  iconColor = 'text-cyan-400',
  badge,
  badgeColor = 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20',
  headerRight,
  chartHeight = 'h-[380px]',
  ...props
}) {
  const [isFullscreen, setIsFullscreen] = useState(false)
  const cardRef = useRef(null)

  const toggleFullscreen = () => {
    setIsFullscreen(prev => !prev)
  }

  // Handle ESC key, body scroll lock, and Chart.js auto-resize trigger
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false)
      }
    }

    const triggerChartResize = () => {
      window.dispatchEvent(new Event('resize'))
    }

    if (isFullscreen) {
      document.body.style.overflow = 'hidden'
      window.addEventListener('keydown', handleKeyDown)

      // Request browser native fullscreen if supported
      if (cardRef.current && cardRef.current.requestFullscreen && !document.fullscreenElement) {
        cardRef.current.requestFullscreen().catch(() => {
          // Gracefully fallback to CSS fixed overlay
        })
      }

      // Fire resize events to notify Chart.js to recalculate dimensions
      const timer1 = setTimeout(triggerChartResize, 30)
      const timer2 = setTimeout(triggerChartResize, 150)
      const timer3 = setTimeout(triggerChartResize, 300)

      return () => {
        clearTimeout(timer1)
        clearTimeout(timer2)
        clearTimeout(timer3)
        window.removeEventListener('keydown', handleKeyDown)
        document.body.style.overflow = ''
      }
    } else {
      document.body.style.overflow = ''
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {})
      }
      const timer1 = setTimeout(triggerChartResize, 30)
      const timer2 = setTimeout(triggerChartResize, 150)
      return () => {
        clearTimeout(timer1)
        clearTimeout(timer2)
      }
    }
  }, [isFullscreen])

  // Sync state if user exits via browser native ESC
  useEffect(() => {
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement && isFullscreen) {
        setIsFullscreen(false)
      }
    }
    document.addEventListener('fullscreenchange', handleFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange)
  }, [isFullscreen])

  // If title/subtitle provided, render the integrated header
  const hasStructuredHeader = Boolean(title || subtitle || icon || badge || headerRight)

  return (
    <div
      ref={cardRef}
      className={`${className} ${
        isFullscreen ? 'chart-fullscreen-mode' : 'relative'
      }`}
      {...props}
    >
      {hasStructuredHeader ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4 flex-shrink-0">
            <div>
              {title && (
                <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                  {icon && <i className={`fa-solid ${icon} ${iconColor}`}></i>}
                  <span>{title}</span>
                </h3>
              )}
              {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {headerRight}
              {badge && (
                <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${badgeColor}`}>
                  {badge}
                </span>
              )}
              <ChartFullscreenBtn isFullscreen={isFullscreen} onToggle={toggleFullscreen} />
            </div>
          </div>

          <div
            data-chart-container="true"
            className={`${isFullscreen ? 'flex-1 w-full h-full min-h-0' : `${chartHeight} w-full`} transition-all`}
          >
            {typeof children === 'function' ? children({ isFullscreen, toggleFullscreen }) : children}
          </div>
        </>
      ) : (
        <>
          {/* Unstructured / custom card header mode */}
          {isFullscreen && (
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-800 flex-shrink-0">
              <div className="flex items-center gap-2">
                <i className="fa-solid fa-chart-line text-cyan-400 text-sm"></i>
                <span className="text-sm font-bold text-slate-200">Full Screen Graph View</span>
              </div>
              <ChartFullscreenBtn isFullscreen={isFullscreen} onToggle={toggleFullscreen} />
            </div>
          )}

          <div className={`${isFullscreen ? 'flex-1 w-full h-full min-h-0 flex flex-col' : ''}`}>
            {typeof children === 'function' ? children({ isFullscreen, toggleFullscreen, FullscreenBtn: () => <ChartFullscreenBtn isFullscreen={isFullscreen} onToggle={toggleFullscreen} /> }) : children}
          </div>

          {!isFullscreen && (
            <div className="absolute top-3.5 right-3.5 z-20">
              <ChartFullscreenBtn isFullscreen={isFullscreen} onToggle={toggleFullscreen} />
            </div>
          )}
        </>
      )}
    </div>
  )
}
