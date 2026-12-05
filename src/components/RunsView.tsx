import type { RunLog } from '../types'
import { motion } from 'motion/react'
import { dur, ease, spring } from '../lib/motion'
import Button from './ui/Button'
import { Trash2 } from 'lucide-react'
import { List, ListRow } from './ui/List'

interface RunsViewProps {
  runLogs: RunLog[]
  onDeleteRun: (id: string) => void
}

function formatPace(secondsPerKm: number): string {
  const mins = Math.floor(secondsPerKm / 60)
  const secs = Math.round(secondsPerKm % 60)
  return `${mins}:${String(secs).padStart(2, '0')} /km`
}

function formatDate(iso: string): string {
  const date = new Date(iso)
  const today = new Date()
  const yesterday = new Date(today)
  yesterday.setDate(yesterday.getDate() - 1)
  if (date.toDateString() === today.toDateString()) return 'Today'
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday'
  return date.toLocaleDateString('en-GB', date.getFullYear() === today.getFullYear() ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' })
}

function formatClock(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const sec = Math.round(seconds % 60)
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`
}

/** Pace trend, oldest to newest: steel line, faster plots higher, gold dot on the best. */
function PaceTrend({ runs }: { runs: RunLog[] }) {
  if (runs.length < 2) return null
  const w = 320, h = 64, pad = 6
  const paces = runs.map(r => r.averagePace)
  const min = Math.min(...paces), max = Math.max(...paces)
  const range = max - min || 1
  const pts = paces.map((p, i) => [pad + (i / (paces.length - 1)) * (w - pad * 2), pad + ((p - min) / range) * (h - pad * 2)] as const)
  const best = paces.indexOf(min)
  return (
    <div className="runs-trend">
      <div className="runs-trend-head">
        <span className="runs-trend-title">Pace trend</span>
        <span className="runs-trend-caption">Best <span className="num-inline">{formatPace(min)}</span></span>
      </div>
      <div className="runs-trend-plot">
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="runs-trend-svg" aria-hidden>
        {/* Pace traces in left to right; the best run's dot pops when the line reaches it */}
        <motion.polyline
          points={pts.map(p => p.join(',')).join(' ')} fill="none" stroke="var(--steel)" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ pathLength: { duration: dur.chart, ease: ease.out, delay: 0.15 }, opacity: { duration: 0.15, delay: 0.15 } }}
        />
      </svg>
      <motion.span
        className="runs-trend-dot"
        style={{ left: `${(pts[best][0] / w) * 100}%`, top: `${(pts[best][1] / h) * 100}%` }}
        initial={{ opacity: 0, scale: 0.4 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ ...spring.pop, delay: 0.15 + dur.chart * 0.6 * (best / (pts.length - 1)) }}
        aria-hidden
      />
      </div>
    </div>
  )
}

export default function RunsView({ runLogs, onDeleteRun }: RunsViewProps) {
  const sorted = [...runLogs].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())

  return (
    <div className="runs-view stagger">
      {sorted.length === 0 ? (
        <div className="runs-empty">
          <p>No runs yet. Log one from Home and it shows up here with its pace.</p>
        </div>
      ) : (
        <>
          <PaceTrend runs={[...sorted].reverse().slice(-12)} />
          <h3 className="history-section-title">Runs</h3>
          <List label="Runs">
            {sorted.map(run => (
              <ListRow
                key={run.id}
                className="run-row-item"
                title={<><span className="ds-list-value">{run.distance.toFixed(2)}</span> km</>}
                caption={[formatDate(run.date), formatPace(run.averagePace), formatClock(run.duration)].join(', ')}
                trail={
                  <>
                    <span className="effort-bar" role="img" aria-label={`Effort ${run.difficulty} of 10`}>
                      {Array.from({ length: 10 }, (_, i) => <span key={i} className={i < run.difficulty ? 'on' : ''} />)}
                    </span>
                    <Button variant="icon" size="sm" className="icon-danger" onClick={() => onDeleteRun(run.id)} aria-label={`Delete run from ${formatDate(run.date)}`}><Trash2 aria-hidden /></Button>
                  </>
                }
              >
                {run.notes && <span className="run-notes">{run.notes}</span>}
              </ListRow>
            ))}
          </List>
        </>
      )}
    </div>
  )
}
