import { useState } from 'react'
import Button from './ui/Button'
import { Trash2, X } from 'lucide-react'
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from 'recharts'
import type { WeightEntry } from '../types'
import { useChartTheme, tooltipStyle } from '../lib/chartTheme'

interface WeightTrackerSheetProps {
  weightEntries: WeightEntry[]
  onAdd: (entry: WeightEntry) => void
  onDelete: (id: string) => void
  onClose: () => void
}

function todayISO(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export default function WeightTrackerSheet({ weightEntries, onAdd, onDelete, onClose }: WeightTrackerSheetProps) {
  const [input, setInput] = useState('')
  const chart = useChartTheme()

  const sorted = [...weightEntries].sort((a, b) => a.date.localeCompare(b.date))
  const latest = sorted[sorted.length - 1]
  const lowest = sorted.length > 0 ? Math.min(...sorted.map(e => e.weight)) : 0
  const highest = sorted.length > 0 ? Math.max(...sorted.map(e => e.weight)) : 0

  const chartData = sorted.slice(-30).map(e => ({
    date: new Date(e.date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    weight: e.weight,
    rawDate: e.date,
  }))

  const recentEntries = [...sorted].reverse().slice(0, 12)

  const handleLog = () => {
    const w = parseFloat(input)
    if (!w || w <= 0) return
    onAdd({
      id: crypto.randomUUID(),
      date: todayISO(),
      weight: Math.round(w * 10) / 10,
    })
    setInput('')
  }

  return (
    <div className="progress-sheet-overlay" onClick={onClose}>
      <div className="progress-sheet" onClick={e => e.stopPropagation()}>
        <div className="progress-sheet-handle" />

        {/* Header */}
        <div className="progress-sheet-header">
          <div className="progress-sheet-title-row">
            <h3 className="progress-sheet-title">Body weight</h3>
            <Button variant="icon" onClick={onClose} aria-label="Close"><X aria-hidden /></Button>
          </div>
          {latest && (
            <div className="progress-sheet-pr">{latest.weight} kg</div>
          )}
        </div>

        {/* Log form */}
        <div className="weight-log-form">
          <input
            className="weight-log-input"
            type="number"
            inputMode="decimal"
            placeholder="kg"
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') handleLog() }}
            autoFocus
          />
          <Button
            variant="primary"
            onClick={handleLog}
            disabled={!input || parseFloat(input) <= 0}
          >
            Log today
          </Button>
        </div>

        {sorted.length === 0 ? (
          <div className="progress-sheet-empty">
            <p>No weight entries yet.</p>
            <p>Log your first weight above to start tracking your progress.</p>
          </div>
        ) : (
          <>
            {/* Stats row */}
            {sorted.length >= 2 && (
              <div className="weight-stats-row">
                <div className="weight-stat">
                  <span className="weight-stat-val">{lowest} kg</span>
                  <span className="weight-stat-label">Lowest</span>
                </div>
                <div className="weight-stat">
                  <span className="weight-stat-val">{highest} kg</span>
                  <span className="weight-stat-label">Highest</span>
                </div>
                <div className="weight-stat">
                  {/* Neutral colour: gaining or losing weight isn't good or bad without a goal */}
                  <span className="weight-stat-val">
                    {latest.weight > sorted[0].weight ? '▲ ' : latest.weight < sorted[0].weight ? '▼ ' : ''}
                    {Math.abs(Math.round((latest.weight - sorted[0].weight) * 10) / 10)} kg
                  </span>
                  <span className="weight-stat-label">Change</span>
                </div>
              </div>
            )}

            {/* Chart */}
            <div className="progress-chart-wrapper">
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke={chart.grid} vertical={false} />
                  <XAxis
                    dataKey="date"
                    stroke={chart.axis}
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    stroke={chart.axis}
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    width={36}
                    domain={['auto', 'auto']}
                    tickFormatter={v => `${v}`}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle(chart)}
                    cursor={{ stroke: chart.cursor }}
                    formatter={(value: number | undefined) => [value != null ? `${value} kg` : '', 'Weight']}
                  />
                  <Line
                    type="monotone"
                    dataKey="weight"
                    stroke={chart.accent}
                    strokeWidth={2}
                    dot={{ fill: chart.accent, r: 3, strokeWidth: 0 }}
                    activeDot={{ r: 5, fill: chart.dotActive }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>

            {/* History */}
            <div className="progress-sessions">
              <div className="progress-sessions-title">History</div>
              {recentEntries.map(entry => (
                <div key={entry.id} className="progress-session-row weight-history-row">
                  <span className="progress-session-date">
                    {new Date(entry.date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </span>
                  <span className="progress-session-detail" />
                  <span className="progress-session-max">{entry.weight} kg</span>
                  <Button
                    variant="icon"
                    size="sm"
                    className="icon-danger"
                    onClick={() => onDelete(entry.id)}
                    aria-label="Delete entry"
                  >
                    <Trash2 aria-hidden />
                  </Button>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
