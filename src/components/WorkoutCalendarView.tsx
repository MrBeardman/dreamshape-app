import { useMemo, useState } from 'react'
import Button from './ui/Button'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import type { WorkoutLog } from '../types'
import { localDateKey } from '../lib/date'

interface WorkoutCalendarViewProps {
  workoutLogs: WorkoutLog[]
  onOpenWorkout?: (workout: WorkoutLog) => void
  onDeleteWorkout?: (id: string) => void
}

type Cell = { date: string; dayNum: number; workout: WorkoutLog | null; isToday: boolean } | null

export default function WorkoutCalendarView({ workoutLogs, onOpenWorkout, onDeleteWorkout }: WorkoutCalendarViewProps) {
  const [monthOffset, setMonthOffset] = useState(0)
  const [selectedDate, setSelectedDate] = useState<string | null>(null)

  const monthAnchor = useMemo(() => {
    const d = new Date()
    d.setDate(1)
    d.setMonth(d.getMonth() + monthOffset)
    d.setHours(0, 0, 0, 0)
    return d
  }, [monthOffset])

  const monthCalendarData = useMemo(() => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const todayTime = today.getTime()
    const year = monthAnchor.getFullYear()
    const month = monthAnchor.getMonth()
    const firstDay = new Date(year, month, 1)
    let startDow = firstDay.getDay() - 1
    if (startDow < 0) startDow = 6
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    const cells: Cell[] = []
    for (let i = 0; i < startDow; i++) cells.push(null)
    for (let d = 1; d <= daysInMonth; d++) {
      const date = new Date(year, month, d)
      date.setHours(0, 0, 0, 0)
      const dateStr = localDateKey(date)
      const workout = workoutLogs.find(log => {
        const logDate = new Date(log.date)
        logDate.setHours(0, 0, 0, 0)
        return logDate.getTime() === date.getTime()
      }) ?? null
      cells.push({ date: dateStr, dayNum: d, workout, isToday: date.getTime() === todayTime })
    }
    return cells
  }, [workoutLogs, monthAnchor])

  const selectedWorkout = useMemo(() => {
    if (!selectedDate) return null
    return workoutLogs.find(log => {
      return localDateKey(new Date(log.date)) === selectedDate
    }) ?? null
  }, [selectedDate, workoutLogs])

  // An empty month says so, and points at the last workout before it.
  const emptyMonth = useMemo(() => {
    if (monthCalendarData.some(c => c?.workout)) return null
    const monthEnd = new Date(monthAnchor.getFullYear(), monthAnchor.getMonth() + 1, 1).getTime()
    let last: WorkoutLog | null = null
    for (const w of workoutLogs) {
      const t = new Date(w.date).getTime()
      if (t < monthEnd && (!last || t > new Date(last.date).getTime())) last = w
    }
    if (!last) return { last: null, offset: 0 }
    const d = new Date(last.date)
    const offset = (d.getFullYear() - new Date().getFullYear()) * 12 + d.getMonth() - new Date().getMonth()
    return { last, offset }
  }, [monthCalendarData, workoutLogs, monthAnchor])

  const changeMonth = (delta: number) => {
    setMonthOffset(prev => prev + delta)
    setSelectedDate(null)
  }

  return (
    <div className="workout-calendar">
      <div className="calendar-month-nav">
        <Button variant="icon" onClick={() => changeMonth(-1)} aria-label="Previous month"><ChevronLeft aria-hidden /></Button>
        <span className="calendar-month-label">
          {monthAnchor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
        </span>
        <Button variant="icon" onClick={() => changeMonth(1)} disabled={monthOffset >= 0} aria-label="Next month">
          <ChevronRight aria-hidden />
        </Button>
      </div>

      <div className="month-cal-header">
        {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map(d => <span key={d}>{d}</span>)}
      </div>
      <div className="month-cal-grid">
        {monthCalendarData.map((cell, i) =>
          cell ? (
            <div
              key={cell.date}
              className={['month-cal-cell', cell.workout ? 'active' : '', cell.isToday ? 'today' : '', selectedDate === cell.date ? 'selected' : ''].filter(Boolean).join(' ')}
              onClick={() => { if (cell.workout) setSelectedDate(selectedDate === cell.date ? null : cell.date) }}
            >
              {cell.dayNum}
            </div>
          ) : (
            <div key={`pad-${i}`} className="month-cal-cell empty" />
          )
        )}
      </div>

      {emptyMonth && (
        <p className="calendar-empty-month">
          No workouts in {monthAnchor.toLocaleDateString('en-GB', { month: 'long' })}.
          {emptyMonth.last && (
            <>
              {' '}Last one was {emptyMonth.last.templateName} on{' '}
              <button className="text-link" onClick={() => { setMonthOffset(emptyMonth.offset); setSelectedDate(localDateKey(new Date(emptyMonth.last!.date))) }}>
                {new Date(emptyMonth.last.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}
              </button>.
            </>
          )}
        </p>
      )}

      {selectedWorkout && (() => {
        const w = selectedWorkout
        const vol = w.exercises.reduce((sum, ex) => sum + ex.sets.reduce((s, set) => s + set.weight * set.reps, 0), 0)
        const dur = Math.floor(w.duration / 60)
        return (
          <div className="calendar-day-detail">
            <div className="day-detail-header">
              <span className="day-detail-date">
                {new Date(selectedDate + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
              </span>
              <Button variant="icon" size="sm" onClick={() => setSelectedDate(null)} aria-label="Close"><X aria-hidden /></Button>
            </div>
            <div className="day-detail-name">{w.templateName}</div>
            <div className="day-detail-meta">
              <span>{dur} min</span>
              <span>{(vol / 1000).toFixed(1)}t volume</span>
              <span>{w.exercises.length} exercises</span>
            </div>
            <div className="day-detail-exercises">
              {w.exercises.slice(0, 5).map(ex => (
                <span key={ex.exerciseId} className="day-detail-exercise-tag">{ex.exerciseName}</span>
              ))}
              {w.exercises.length > 5 && <span className="day-detail-exercise-tag muted">+{w.exercises.length - 5} more</span>}
            </div>
            {(onOpenWorkout || onDeleteWorkout) && (
              <div className="day-detail-actions">
                {onOpenWorkout && (
                  <Button variant="secondary" size="sm" onClick={() => onOpenWorkout(w)}>Open</Button>
                )}
                {onDeleteWorkout && (
                  <Button variant="danger" size="sm" onClick={() => { onDeleteWorkout(w.id); setSelectedDate(null) }}>
                    Delete
                  </Button>
                )}
              </div>
            )}
          </div>
        )
      })()}
    </div>
  )
}
