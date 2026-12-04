import { useMemo } from 'react'

// Recharts and inline SVG take colours as attribute values, where CSS custom
// properties don't resolve. Read the design tokens once from :root instead of
// hard-coding hex in components, so charts follow the palette (and the theme).
export interface ChartTheme {
  accent: string
  accentFill: string
  series2: string
  axis: string
  grid: string
  track: string
  tooltipBg: string
  tooltipBorder: string
  tooltipText: string
  cursor: string
  dotActive: string
  fontFamily: string
}

export function readChartTheme(): ChartTheme {
  const css = getComputedStyle(document.documentElement)
  const v = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback
  return {
    accent: v('--chart-accent', '#EDB92A'),
    accentFill: v('--chart-accent-fill', 'rgba(237,185,42,0.18)'),
    series2: v('--chart-series-2', '#8FA3C4'),
    axis: v('--chart-axis', '#85847F'),
    grid: v('--chart-grid', 'rgba(255,255,255,0.06)'),
    track: v('--chart-track', 'rgba(255,255,255,0.08)'),
    tooltipBg: v('--chart-tooltip-bg', '#1A1C21'),
    tooltipBorder: v('--chart-tooltip-border', 'rgba(255,255,255,0.10)'),
    tooltipText: v('--chart-tooltip-text', '#F3F2EF'),
    cursor: v('--chart-cursor', 'rgba(255,255,255,0.10)'),
    dotActive: v('--chart-dot-active', '#F3F2EF'),
    fontFamily: v('--font-sans', 'system-ui, sans-serif'),
  }
}

export function useChartTheme(): ChartTheme {
  const theme = typeof document !== 'undefined' ? document.documentElement.dataset.theme : undefined
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(readChartTheme, [theme])
}

export function tooltipStyle(t: ChartTheme) {
  return {
    background: t.tooltipBg,
    border: `1px solid ${t.tooltipBorder}`,
    borderRadius: '10px',
    color: t.tooltipText,
    fontSize: '13px',
    fontFamily: t.fontFamily,
    fontVariantNumeric: 'tabular-nums',
  }
}
