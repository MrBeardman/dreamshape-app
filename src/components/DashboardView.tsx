import { useState, useMemo, useEffect, useRef, type CSSProperties } from 'react'
import type { WorkoutTemplate, WorkoutLog, UserProfile, RunLog, Habit, HabitCompletion, HabitCompletionStatus } from '../types'
import { getHabitsDueOn, getHabitStatus, getHabitStreak, todayISO } from '../lib/habits'
import { getHabitXpHistory, previewHabitXp, type HabitXpPreview } from '../lib/xp'
import LogRunModal from './LogRunModal'
import TemplatePreviewSheet from './TemplatePreviewSheet'
import Button from './ui/Button'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ease, spring, dur } from '../lib/motion'
import CrossfadeText from './ui/CrossfadeText'
import Odometer from './ui/Odometer'
import { ChevronRight } from 'lucide-react'
import { typicalDurationMinutes } from '../lib/exerciseStats'
import { chosenName } from '../lib/profile'

interface ExerciseDbEntry {
  name: string
  muscleGroup: string
  equipment: string
  trackingMode?: 'weight-reps' | 'time'
}

interface DashboardViewProps {
  templates: WorkoutTemplate[]
  workoutLogs: WorkoutLog[]
  runLogs: RunLog[]
  habits: Habit[]
  habitCompletions: HabitCompletion[]
  userProfile: UserProfile
  exerciseDatabase: ExerciseDbEntry[]
  onStartWorkout: (template: WorkoutTemplate) => void
  onStartEmptyWorkout: () => void
  onAddRun: (run: RunLog) => void
  onViewAllTemplates: () => void
  onViewHistory: () => void
  onCycleHabitStatus: (habitId: string) => void
  onManageHabits: () => void
}

const MUSCLE_GROUPS = ['Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core'] as const
const FRESH_DAYS = 7
const HOME_TEMPLATE_ROWS = 4

function formatPace(secondsPerKm: number): string {
  const mins = Math.floor(secondsPerKm / 60)
  const secs = Math.round(secondsPerKm % 60)
  return `${mins}:${String(secs).padStart(2, '0')}`
}

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? '' : 's'}`
}

function joinList(items: string[]): string {
  if (items.length <= 1) return items.join('')
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`
}

function daysAgo(ms: number): number {
  const start = new Date(); start.setHours(0, 0, 0, 0)
  const then = new Date(ms); then.setHours(0, 0, 0, 0)
  return Math.round((start.getTime() - then.getTime()) / 86400000)
}

export default function DashboardView({
  templates,
  workoutLogs,
  runLogs,
  habits,
  habitCompletions,
  userProfile,
  exerciseDatabase,
  onStartWorkout,
  onStartEmptyWorkout,
  onAddRun,
  onViewAllTemplates,
  onViewHistory,
  onCycleHabitStatus,
  onManageHabits,
}: DashboardViewProps) {
  const [showLogRun, setShowLogRun] = useState(false)
  const [preview, setPreview] = useState<WorkoutTemplate | null>(null)

  const todayStr = todayISO()
  const now = new Date()
  const todayLabel = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
  const hour = now.getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  // Only greet by a name the user chose; with no name the header is just the date.
  const firstName = chosenName(userProfile).split(/\s+/)[0]

  const dueToday = useMemo(() => getHabitsDueOn(habits, todayStr), [habits, todayStr])
  const orderedHabits = useMemo(() => {
    const timed = dueToday.filter(h => h.timeOfDay).sort((a, b) => (a.timeOfDay || '').localeCompare(b.timeOfDay || ''))
    const anytime = dueToday.filter(h => !h.timeOfDay).sort((a, b) => a.sortOrder - b.sortOrder)
    return [...timed, ...anytime]
  }, [dueToday])
  const habitStreak = useMemo(() => getHabitStreak(habits, habitCompletions, todayStr), [habits, habitCompletions, todayStr])
  const habitXp = useMemo(
    () => getHabitXpHistory(habits, habitCompletions, todayStr, userProfile.xpStartDate),
    [habits, habitCompletions, todayStr, userProfile.xpStartDate]
  )
  const doneCount = dueToday.filter(h => getHabitStatus(habitCompletions, h.id, todayStr) === 'done').length
  const habitsLeft = dueToday.filter(h => getHabitStatus(habitCompletions, h.id, todayStr) === 'pending').length
  // Ticking the last habit of the day: a one-off shimmer across the Today panel.
  const allDone = dueToday.length > 0 && doneCount === dueToday.length
  const [celebrate, setCelebrate] = useState(0)
  const wasAllDone = useRef(allDone)
  useEffect(() => {
    if (allDone && !wasAllDone.current) setCelebrate(c => c + 1)
    wasAllDone.current = allDone
  }, [allDone])

  const lastWorkout = useMemo(() => {
    let latest: WorkoutLog | null = null
    for (const w of workoutLogs) if (!latest || w.date > latest.date) latest = w
    return latest
  }, [workoutLogs])

  // The state sentence: what matters today, computed from real state.
  const sentence = useMemo(() => {
    const habitPart = dueToday.length === 0
      ? 'No habits due today'
      : habitsLeft === 0
        ? doneCount === dueToday.length ? `All ${plural(dueToday.length, 'habit')} done today` : 'Every habit marked for today'
        : `${plural(habitsLeft, 'habit')} left today`
    let workoutPart: string
    if (!lastWorkout) workoutPart = 'no workouts logged yet'
    else {
      const d = daysAgo(new Date(lastWorkout.date).getTime())
      workoutPart = d <= 0 ? 'you trained today' : d === 1 ? 'your last workout was yesterday' : `your last workout was ${d} days ago`
    }
    return `${habitPart}, and ${workoutPart}.`
  }, [dueToday.length, habitsLeft, doneCount, lastWorkout])

  const coverage = useMemo(() => {
    const exToGroup: Record<string, string> = {}
    exerciseDatabase.forEach(ex => { exToGroup[ex.name] = ex.muscleGroup })
    const lastTrained: Record<string, number> = {}
    workoutLogs.forEach(workout => {
      const t = new Date(workout.date).getTime()
      workout.exercises.forEach(ex => {
        const g = exToGroup[ex.exerciseName]
        if (g && (MUSCLE_GROUPS as readonly string[]).includes(g)) {
          if (!lastTrained[g] || t > lastTrained[g]) lastTrained[g] = t
        }
      })
    })
    // Runs count as legs training
    runLogs.forEach(run => {
      const t = new Date(run.date).getTime()
      if (!lastTrained['Legs'] || t > lastTrained['Legs']) lastTrained['Legs'] = t
    })
    const groups = MUSCLE_GROUPS.map(group => {
      const last = lastTrained[group]
      const days = last !== undefined ? daysAgo(last) : null
      return { group, days, fresh: days !== null && days <= FRESH_DAYS }
    })
    const fresh = groups.filter(g => g.fresh).map(g => g.group)
    const stale = groups.filter(g => !g.fresh).map(g => g.group.toLowerCase())
    const known = groups.filter(g => g.days !== null).map(g => g.days as number)
    let summary: string
    if (fresh.length === 0) {
      summary = known.length ? `No muscle group trained in the last ${Math.min(...known)} days.` : 'No muscle group trained yet.'
    } else if (stale.length === 0) {
      summary = 'Every muscle group trained in the last 7 days.'
    } else {
      summary = `${joinList(fresh)} trained this week; ${joinList(stale)} ${stale.length === 1 ? 'is' : 'are'} due.`
    }
    return { groups, summary }
  }, [workoutLogs, runLogs, exerciseDatabase])

  const runs = useMemo(() => {
    if (runLogs.length === 0) return null
    const sorted = [...runLogs].sort((a, b) => a.date.localeCompare(b.date))
    const totalDistance = sorted.reduce((s, r) => s + r.distance, 0)
    const avgPace = Math.round(sorted.reduce((s, r) => s + r.averagePace, 0) / sorted.length)
    return { count: sorted.length, totalDistance, avgPace, recent: sorted.slice(-10) }
  }, [runLogs])

  const templateRows = useMemo(
    () => templates.map(t => ({ template: t, minutes: typicalDurationMinutes(workoutLogs, t.name) })),
    [templates, workoutLogs]
  )

  return (
    <div className="dashboard-view">
      <header className="dashboard-header home-stagger" style={{ '--i': 0 } as CSSProperties}>
        <p className="dashboard-date">{todayLabel}</p>
        {firstName && <h1 className="dashboard-greeting">{greeting}, {firstName}</h1>}
      </header>

      <div className="home-grid">
        <div className="home-col home-col--main">
          {/* Today: the one hero surface on Home */}
          <section className="today-panel home-stagger" style={{ '--i': 1 } as CSSProperties} aria-labelledby="today-title">
            <div className="today-head">
              <h2 className="today-title" id="today-title">Today</h2>
              <span className="today-head-trail">
                {habitStreak > 0 && <span className="today-streak"><Odometer text={String(habitStreak)} className="" />-day streak</span>}
                {habits.length > 0 && <Button variant="ghost" size="sm" onClick={onManageHabits}>Manage</Button>}
              </span>
            </div>
            <p className="today-sentence"><CrossfadeText text={sentence} /></p>
            <AnimatePresence>
              {celebrate > 0 && (
                <motion.span
                  key={celebrate}
                  className="today-celebrate"
                  aria-hidden
                  initial={{ x: '-60%', opacity: 0 }}
                  animate={{ x: '160%', opacity: [0, 1, 1, 0] }}
                  transition={{ duration: 1.2, ease: ease.sweep, opacity: { duration: 1.2, times: [0, 0.2, 0.7, 1] } }}
                  onAnimationComplete={() => setCelebrate(0)}
                />
              )}
            </AnimatePresence>

            {habits.length === 0 ? (
              <button className="today-empty" onClick={onManageHabits}>Set up your first habit</button>
            ) : dueToday.length > 0 && (
              <ul className="today-habits stagger" style={{ '--stagger-base': '90ms' } as CSSProperties}>
                {orderedHabits.map(habit => {
                  const status = getHabitStatus(habitCompletions, habit.id, todayStr)
                  return (
                    <HabitRow
                      key={habit.id}
                      habit={habit}
                      status={status}
                      preview={previewHabitXp(habitXp.perHabit[habit.id], status)}
                      onToggle={() => onCycleHabitStatus(habit.id)}
                    />
                  )
                })}
              </ul>
            )}

            <div className="today-actions">
              <Button variant="primary" onClick={onStartEmptyWorkout}>Start workout</Button>
              <Button variant="secondary" onClick={() => setShowLogRun(true)}>Log run</Button>
            </div>
          </section>

          {templateRows.length > 0 && (
            <section className="home-section home-stagger" style={{ '--i': 2 } as CSSProperties} aria-labelledby="home-templates-title">
              <div className="home-section-head">
                <h3 className="home-section-title" id="home-templates-title">Templates</h3>
                {templateRows.length > HOME_TEMPLATE_ROWS && (
                  <Button variant="ghost" size="sm" onClick={onViewAllTemplates}>All {templateRows.length}</Button>
                )}
              </div>
              <ul className="ds-list stagger" style={{ '--stagger-base': '135ms' } as CSSProperties}>
                {templateRows.slice(0, HOME_TEMPLATE_ROWS).map(({ template, minutes }) => (
                  <li key={template.id}>
                    <button className="ds-list-row" onClick={() => setPreview(template)}>
                      <span className="ds-list-main">
                        <span className="ds-list-title">{template.name}</span>
                        <span className="ds-list-caption">
                          {plural(template.exercises.length, 'exercise')}{minutes !== null && `, usually ${minutes} min`}
                        </span>
                      </span>
                      <ChevronRight className="ds-list-chevron" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <div className="home-col home-col--side">
          {runs && (
            <section className="home-section home-stagger" style={{ '--i': 3 } as CSSProperties} aria-labelledby="home-running-title">
              <div className="home-section-head">
                <h3 className="home-section-title" id="home-running-title">Running</h3>
              </div>
              <button className="home-card run-row" onClick={onViewHistory}>
                <span className="run-row-main">
                  <span className="run-row-figure"><span className="num">{runs.totalDistance.toFixed(1)}</span> km over {plural(runs.count, 'run')}</span>
                  <span className="run-row-caption"><span className="num-sm">{formatPace(runs.avgPace)}</span> /km average pace</span>
                </span>
                <PaceSparkline runs={runs.recent} />
                <ChevronRight className="ds-list-chevron" aria-hidden />
              </button>
            </section>
          )}

          {workoutLogs.length > 0 && (
            <section className="home-section home-stagger" style={{ '--i': 4 } as CSSProperties} aria-labelledby="home-coverage-title">
              <div className="home-section-head">
                <h3 className="home-section-title" id="home-coverage-title">Muscle coverage</h3>
                <span className="home-section-caption">Last 7 days</span>
              </div>
              <div className="home-card coverage">
                <p className="coverage-summary">{coverage.summary}</p>
                <div className="coverage-bar" role="list">
                  {coverage.groups.map((g, i) => (
                    <div key={g.group} className="coverage-seg" role="listitem" aria-label={`${g.group}: ${g.days === null ? 'never trained' : g.days === 0 ? 'trained today' : `${g.days} days ago`}`}>
                      <span className={`coverage-fill${g.fresh ? ' coverage-fill--fresh' : g.days === null ? ' coverage-fill--never' : ''}`} style={{ '--i': i } as CSSProperties} />
                      <span className="coverage-label">{g.group}</span>
                      <span className="coverage-days">{g.days === null ? 'Never' : g.days === 0 ? 'Today' : `${g.days}d`}</span>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}
        </div>
      </div>

      <AnimatePresence>
        {showLogRun && (
          <LogRunModal
            key="log-run"
            onAdd={onAddRun}
            onClose={() => setShowLogRun(false)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {preview && (
          <TemplatePreviewSheet
            key={preview.id}
            template={preview}
            minutes={typicalDurationMinutes(workoutLogs, preview.name)}
            onClose={() => setPreview(null)}
            onStart={(t) => { setPreview(null); onStartWorkout(t) }}
          />
        )}
      </AnimatePresence>
    </div>
  )
}

/** Pace over the last runs: steel line, lower = faster, gold dot on the best. */
function PaceSparkline({ runs }: { runs: RunLog[] }) {
  if (runs.length < 2) return null
  const w = 96, h = 32, pad = 3
  const paces = runs.map(r => r.averagePace)
  const min = Math.min(...paces), max = Math.max(...paces)
  const range = max - min || 1
  // Faster (smaller) pace plots higher.
  const pts = paces.map((p, i) => [pad + (i / (paces.length - 1)) * (w - pad * 2), pad + ((p - min) / range) * (h - pad * 2)] as const)
  const best = paces.indexOf(min)
  return (
    <svg className="pace-spark" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden>
      {/* Traces in left to right, then the best run's dot pops on the from-rest spring */}
      <motion.polyline
        points={pts.map(p => p.join(',')).join(' ')} fill="none" stroke="var(--steel)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ pathLength: { duration: dur.chart, ease: ease.out, delay: 0.25 }, opacity: { duration: 0.15, delay: 0.25 } }}
      />
      <motion.circle
        cx={pts[best][0]} cy={pts[best][1]} r="2.75" fill="var(--gold)"
        style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
        initial={{ scale: 0.4, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ ...spring.pop, delay: 0.25 + dur.chart * (best / (pts.length - 1)) }}
      />
    </svg>
  )
}

function formatTimeOfDay(time: string): string {
  const [h, m] = time.split(':').map(Number)
  const period = h >= 12 ? 'PM' : 'AM'
  const hour12 = h % 12 === 0 ? 12 : h % 12
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`
}

function HabitRow({
  habit,
  status,
  preview,
  onToggle,
}: {
  habit: Habit
  status: HabitCompletionStatus | 'pending'
  preview: HabitXpPreview
  onToggle: () => void
}) {
  const [popXp, setPopXp] = useState<{ key: number; xp: number } | null>(null)
  const [wash, setWash] = useState(0)
  const reduce = useReducedMotion()
  const next = status === 'pending' ? 'done' : status === 'done' ? 'missed' : 'not marked'
  const done = status === 'done'
  const failed = status === 'failed'

  const handleClick = () => {
    if (status === 'pending') {
      // The tick moment: checkbox pops, tick draws, a tilted gold wash sweeps
      // the row and the XP floats up. Unticking only reverses the box, quietly.
      setPopXp({ key: Date.now(), xp: Math.round(preview.xp) })
      setWash(w => w + 1)
    }
    onToggle()
  }

  return (
    <li className={`today-habit today-habit--${status}`}>
      <span className="today-habit-washclip" aria-hidden>
        <AnimatePresence>
          {wash > 0 && !reduce && (
            <motion.span
              key={wash}
              className="today-habit-wash"
              initial={{ x: '-110%', opacity: 0 }}
              animate={{ x: '230%', opacity: [0, 1, 1, 0] }}
              transition={{ duration: 0.85, ease: ease.sweep, opacity: { duration: 0.85, times: [0, 0.15, 0.6, 1] } }}
              onAnimationComplete={() => setWash(0)}
            />
          )}
        </AnimatePresence>
      </span>
      <button className="today-habit-hit" onClick={handleClick} aria-label={`${habit.name}: mark as ${next}`}>
        <motion.span
          className={`habit-check habit-check--${status}`}
          aria-hidden
          initial={false}
          // From-rest spring pop on tick (dips, then overshoots ~12%); a small soft settle otherwise.
          animate={done ? { scale: [0.72, 1] } : { scale: [0.94, 1] }}
          transition={done ? spring.pop : spring.soft}
        >
          {/* Fills are layered and crossfade, so the box never hard-swaps colour */}
          <motion.span
            className="habit-check-fill habit-check-fill--done"
            initial={false}
            animate={{ opacity: done ? 1 : 0, scale: done ? 1 : 0.6 }}
            transition={done ? spring.pop : { duration: dur.base, ease: ease.out }}
          />
          <motion.span
            className="habit-check-fill habit-check-fill--failed"
            initial={false}
            animate={{ opacity: failed ? 1 : 0 }}
            transition={{ duration: dur.base, ease: ease.out }}
          />
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            {/* Tick draws in just after the pop starts; transitions (not keyframes) so rapid taps retarget */}
            <motion.path
              d="M3.5 8.5l3 3 6-7"
              initial={false}
              animate={{ pathLength: done ? 1 : 0, opacity: done ? 1 : 0 }}
              transition={done ? { duration: 0.32, ease: ease.out, delay: 0.08 } : { duration: dur.fast, ease: ease.out }}
            />
            <motion.path
              d="M4.5 4.5l7 7M11.5 4.5l-7 7"
              initial={false}
              animate={{ pathLength: failed ? 1 : 0, opacity: failed ? 1 : 0 }}
              transition={{ duration: 0.22, ease: ease.out }}
            />
          </svg>
        </motion.span>
        <span className="today-habit-name">{habit.name}</span>
        {habit.timeOfDay && <span className="today-habit-time">{formatTimeOfDay(habit.timeOfDay)}</span>}
      </button>
      <AnimatePresence>
        {popXp !== null && (
          <motion.span
            key={popXp.key}
            className="today-xp-pop"
            aria-hidden
            initial={{ opacity: 0, y: 4, scale: 0.9 }}
            animate={{ opacity: [0, 1, 1, 0], y: reduce ? 0 : -22, scale: 1 }}
            transition={{ duration: 1, ease: ease.out, opacity: { duration: 1, times: [0, 0.12, 0.65, 1] }, scale: spring.pop }}
            onAnimationComplete={() => setPopXp(null)}
          >
            +{popXp.xp} XP
          </motion.span>
        )}
      </AnimatePresence>
    </li>
  )
}
