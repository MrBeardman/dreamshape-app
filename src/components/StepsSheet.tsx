import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import Sheet from './ui/Sheet'
import Button from './ui/Button'
import { List, ListRow } from './ui/List'
import { useChartTheme, tooltipStyle } from '../lib/chartTheme'
import type { DailyActivity } from '../types'

interface Props {
  entries: DailyActivity[]
  onSave: (entry: DailyActivity) => void
  onDelete: (id: string) => void
  onClose: () => void
}

function todayISO(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const fmt = (n: number) => n.toLocaleString('en-GB')

export default function StepsSheet({ entries, onSave, onDelete, onClose }: Props) {
  const [date, setDate] = useState(todayISO())
  const [steps, setSteps] = useState('')
  const [kcal, setKcal] = useState('')
  const chart = useChartTheme()

  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date))
  const last7 = sorted.slice(-7)
  const avg7 = last7.length ? Math.round(last7.reduce((s, e) => s + e.steps, 0) / last7.length) : 0
  const chartData = sorted.slice(-14).map(e => ({
    date: new Date(e.date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    steps: e.steps,
  }))

  const stepsNum = parseInt(steps, 10)
  const canSave = Number.isFinite(stepsNum) && stepsNum >= 0 && steps !== ''

  const save = () => {
    if (!canSave) return
    const existing = entries.find(e => e.date === date)
    const kcalNum = parseInt(kcal, 10)
    onSave({
      id: existing?.id ?? crypto.randomUUID(),
      date,
      steps: stepsNum,
      ...(Number.isFinite(kcalNum) && kcalNum > 0 ? { activeKcal: kcalNum } : {}),
    })
    setSteps('')
    setKcal('')
  }

  return (
    <Sheet onClose={onClose} title="Daily steps" tall className="progress-sheet-panel">
      <div className="progress-sheet-header">
        {last7.length > 0 && <div className="progress-sheet-pr">{fmt(avg7)} / day</div>}
      </div>
      {last7.length > 0 && <p className="form-hint">Average of your last {last7.length} logged {last7.length === 1 ? 'day' : 'days'}.</p>}

      <div className="nut-form">
        <div className="form-group">
          <label className="form-label" htmlFor="steps-date">Date</label>
          <input id="steps-date" className="input" type="date" value={date} max={todayISO()} onChange={e => e.target.value && setDate(e.target.value)} />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="steps-count">Steps</label>
          <input
            id="steps-count"
            className="input"
            type="number"
            inputMode="numeric"
            placeholder="e.g. 9500"
            value={steps}
            onChange={e => setSteps(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') save() }}
          />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="steps-kcal">Active kcal (optional)</label>
          <input id="steps-kcal" className="input" type="number" inputMode="numeric" placeholder="from Apple Health" value={kcal} onChange={e => setKcal(e.target.value)} />
        </div>
        <Button variant="primary" onClick={save} disabled={!canSave}>
          {entries.some(e => e.date === date) ? 'Update day' : 'Log day'}
        </Button>
      </div>

      {sorted.length === 0 ? (
        <div className="progress-sheet-empty">
          <p>No steps logged yet.</p>
          <p>Copy yesterday's total from Apple Health once a day.</p>
        </div>
      ) : (
        <>
          <div className="progress-chart-wrapper">
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={chart.grid} vertical={false} />
                <XAxis dataKey="date" stroke={chart.axis} fontSize={11} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                <YAxis stroke={chart.axis} fontSize={11} tickLine={false} axisLine={false} width={40} />
                <Tooltip
                  contentStyle={tooltipStyle(chart)}
                  cursor={{ fill: chart.grid }}
                  formatter={(value: number | undefined) => [value != null ? fmt(value) : '', 'Steps']}
                />
                <Bar dataKey="steps" fill={chart.accent} radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <h4 className="progress-sessions-title">History</h4>
          <List label="Steps history">
            {[...sorted].reverse().slice(0, 14).map(e => (
              <ListRow
                key={e.id}
                title={new Date(e.date + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}
                caption={e.activeKcal ? `${fmt(e.activeKcal)} active kcal` : undefined}
                trail={
                  <>
                    <span><span className="ds-list-value">{fmt(e.steps)}</span> steps</span>
                    <Button variant="icon" size="sm" className="icon-danger" onClick={() => onDelete(e.id)} aria-label="Delete entry">
                      <Trash2 aria-hidden />
                    </Button>
                  </>
                }
              />
            ))}
          </List>
        </>
      )}
    </Sheet>
  )
}
