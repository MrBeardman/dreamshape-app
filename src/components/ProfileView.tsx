import { useState, useMemo, useEffect, type CSSProperties } from 'react'
import Button from './ui/Button'
import Segmented from './ui/Segmented'
import { ChevronRight, X, Check, Minus } from 'lucide-react'
import { BarChart, Bar, Cell, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import Medallion from './ui/Medallion'
import ConfirmDialog from './ConfirmDialog'
import { useConfirm } from '../hooks/useConfirm'
import type { UserProfile, WorkoutLog, WeightEntry, RunLog, Habit, HabitCompletion, HabitCompletionStatus } from '../types'
import { getDayCompletionRatio, getHabitsDueOn, getHabitStatus, getHabitStreak, nextHabitStatus, todayISO } from '../lib/habits'
import { getTotalXp, getTopMultiplierHabit, getRankForXp, getXpInRange, RANKS } from '../lib/xp'
import { getAchievements, type Achievement } from '../lib/achievements'
import { localDateKey } from '../lib/date'
import { chosenName, displayName } from '../lib/profile'
import { useChartTheme, tooltipStyle } from '../lib/chartTheme'
import { AnimatePresence, motion } from 'motion/react'
import CountUp from './ui/CountUp'
import SwapFade from './ui/SwapFade'
import { dur, ease, spring, staggerDelay } from '../lib/motion'

interface ProfileViewProps {
  userProfile: UserProfile
  workoutLogs: WorkoutLog[]
  weightEntries: WeightEntry[]
  runLogs: RunLog[]
  habits: Habit[]
  habitCompletions: HabitCompletion[]
  onSetHabitStatus: (habitId: string, date: string, status: HabitCompletionStatus | 'pending') => void
  onManageHabits: () => void
  userEmail?: string | null
  onUpdateProfile: (profile: UserProfile) => void
  onSignOut: () => void
}

export default function ProfileView({
  userProfile,
  workoutLogs,
  weightEntries,
  runLogs,
  habits,
  habitCompletions,
  onSetHabitStatus,
  onManageHabits,
  userEmail,
  onUpdateProfile,
  onSignOut,
}: ProfileViewProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [name, setName] = useState(chosenName(userProfile))
  const shownName = displayName(userProfile, userEmail)
  const chart = useChartTheme()
  const { confirm: showConfirm, confirmDialogProps } = useConfirm()

  const handleSave = () => {
    onUpdateProfile({ ...userProfile, name })
    setIsEditing(false)
  }

  // ─── Workout helpers ──────────────────────────────────────────────────────────

  const getTotalVolume = () =>
    workoutLogs.reduce((total, workout) =>
      total + workout.exercises.reduce((exSum, exercise) =>
        exSum + exercise.sets.reduce((setSum, set) => setSum + set.weight * set.reps, 0), 0), 0)

  const getTotalDuration = () =>
    Math.floor(workoutLogs.reduce((sum, w) => sum + w.duration, 0) / 3600)

  const getAvgPerWeek = () => {
    if (workoutLogs.length === 0) return '0'
    const oldestWorkout = new Date(workoutLogs[workoutLogs.length - 1].date)
    const weeksDiff = Math.max(1, Math.floor((Date.now() - oldestWorkout.getTime()) / (7 * 24 * 60 * 60 * 1000)))
    return (workoutLogs.length / weeksDiff).toFixed(1)
  }

  const getWeeklyGoalProgress = () => {
    const now = new Date()
    const weekStart = new Date(now)
    weekStart.setDate(now.getDate() - now.getDay())
    weekStart.setHours(0, 0, 0, 0)
    const thisWeekWorkouts = workoutLogs.filter(w => new Date(w.date) >= weekStart).length
    const goal = 4
    return { count: thisWeekWorkouts, goal, pct: Math.min((thisWeekWorkouts / goal) * 100, 100) }
  }

  const getRecentPRs = () => {
    const thirtyDaysAgo = new Date()
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)
    const historicalMax: Record<string, number> = {}
    const recentMax: Record<string, number> = {}
    const recentDate: Record<string, string> = {}
    workoutLogs.forEach(workout => {
      const workoutDate = new Date(workout.date)
      const isRecent = workoutDate >= thirtyDaysAgo
      workout.exercises.forEach(exercise => {
        exercise.sets.forEach(set => {
          if (set.weight > 0) {
            if (isRecent) {
              if ((recentMax[exercise.exerciseName] ?? 0) < set.weight) {
                recentMax[exercise.exerciseName] = set.weight
                recentDate[exercise.exerciseName] = workout.date
              }
            } else {
              historicalMax[exercise.exerciseName] = Math.max(historicalMax[exercise.exerciseName] ?? 0, set.weight)
            }
          }
        })
      })
    })
    return Object.entries(recentMax)
      .filter(([name, weight]) => weight > (historicalMax[name] ?? 0))
      .map(([name, weight]) => ({
        name,
        weight,
        delta: weight - (historicalMax[name] ?? 0),
        isNew: !historicalMax[name],
        date: recentDate[name],
      }))
      .sort((a, b) => b.delta - a.delta)
      .slice(0, 5)
  }

  const getStrengthTrend = () => {
    const now = new Date()
    const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1)
    const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1)
    const exerciseCounts: Record<string, number> = {}
    workoutLogs.forEach(w => w.exercises.forEach(e => {
      exerciseCounts[e.exerciseName] = (exerciseCounts[e.exerciseName] ?? 0) + 1
    }))
    const top3 = Object.entries(exerciseCounts).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name]) => name)
    return top3.map(name => {
      const thisMonthMax = workoutLogs
        .filter(w => new Date(w.date) >= thisMonthStart)
        .flatMap(w => w.exercises.filter(e => e.exerciseName === name))
        .flatMap(e => e.sets)
        .reduce((max, s) => Math.max(max, s.weight), 0)
      const lastMonthMax = workoutLogs
        .filter(w => { const d = new Date(w.date); return d >= lastMonthStart && d < thisMonthStart })
        .flatMap(w => w.exercises.filter(e => e.exerciseName === name))
        .flatMap(e => e.sets)
        .reduce((max, s) => Math.max(max, s.weight), 0)
      return { name, thisMonth: thisMonthMax, lastMonth: lastMonthMax }
    }).filter(t => t.thisMonth > 0 || t.lastMonth > 0)
  }

  const getVolumeWeekDelta = () => {
    const now = new Date()
    const weekStart = new Date(now)
    weekStart.setDate(now.getDate() - 7)
    weekStart.setHours(0, 0, 0, 0)
    const prevWeekStart = new Date(weekStart)
    prevWeekStart.setDate(weekStart.getDate() - 7)
    const calcVol = (logs: typeof workoutLogs) =>
      logs.reduce((sum, w) =>
        sum + w.exercises.reduce((es, e) =>
          es + e.sets.reduce((ss, s) => ss + s.weight * s.reps, 0), 0), 0)
    return {
      thisWeek: calcVol(workoutLogs.filter(w => new Date(w.date) >= weekStart)),
      lastWeek: calcVol(workoutLogs.filter(w => { const d = new Date(w.date); return d >= prevWeekStart && d < weekStart })),
    }
  }

  const getMostFrequentExercise = () => {
    const exerciseCounts: Record<string, number> = {}
    workoutLogs.forEach(workout => {
      workout.exercises.forEach(exercise => {
        exerciseCounts[exercise.exerciseName] = (exerciseCounts[exercise.exerciseName] || 0) + 1
      })
    })
    const sorted = Object.entries(exerciseCounts).sort((a, b) => b[1] - a[1])
    return sorted[0] ? sorted[0][0] : 'None'
  }

  // ─── Weight helpers ───────────────────────────────────────────────────────────

  const [chartReady, setChartReady] = useState(false)
  useEffect(() => { const id = window.setTimeout(() => setChartReady(true), 280); return () => window.clearTimeout(id) }, [])

  const sortedWeightEntries = useMemo(() =>
    [...weightEntries].sort((a, b) => a.date.localeCompare(b.date)), [weightEntries])

  const latestWeight = sortedWeightEntries[sortedWeightEntries.length - 1]
  const firstWeight = sortedWeightEntries[0]

  const weightSparkline = useMemo(() => {
    const entries = sortedWeightEntries.slice(-10)
    if (entries.length < 2) return null
    const values = entries.map(e => e.weight)
    const min = Math.min(...values)
    const max = Math.max(...values)
    const svgW = 120
    const svgH = 40
    const range = max - min || 1
    const points = entries.map((e, i) => {
      const x = (i / (entries.length - 1)) * svgW
      const y = svgH - ((e.weight - min) / range) * (svgH - 6) - 3
      return `${x.toFixed(1)},${y.toFixed(1)}`
    }).join(' ')
    return points
  }, [sortedWeightEntries])

  // ─── Chart state ──────────────────────────────────────────────────────────────

  const [chartPeriod, setChartPeriod] = useState<'week' | 'month' | 'year'>('month')
  const [calPeriod, setCalPeriod] = useState<'week' | 'month' | 'year'>('year')
  const [selectedDate, setSelectedDate] = useState<string | null>(null)

  const volumeData = useMemo(() => {
    const calcVolume = (wos: typeof workoutLogs) =>
      wos.reduce((sum, wo) => sum + wo.exercises.reduce((es, ex) => es + ex.sets.reduce((ss, s) => ss + s.weight * s.reps, 0), 0), 0)

    if (chartPeriod === 'week') {
      return Array.from({ length: 7 }, (_, i) => {
        const day = new Date()
        day.setDate(day.getDate() - (6 - i))
        day.setHours(0, 0, 0, 0)
        const nextDay = new Date(day)
        nextDay.setDate(day.getDate() + 1)
        const dayWorkouts = workoutLogs.filter(w => { const d = new Date(w.date); return d >= day && d < nextDay })
        return { week: day.toLocaleDateString('en-US', { weekday: 'short' }), volume: Math.round(calcVolume(dayWorkouts) / 100) / 10 }
      })
    }

    if (chartPeriod === 'year') {
      return Array.from({ length: 12 }, (_, i) => {
        const monthStart = new Date()
        monthStart.setDate(1)
        monthStart.setMonth(monthStart.getMonth() - (11 - i))
        monthStart.setHours(0, 0, 0, 0)
        const monthEnd = new Date(monthStart)
        monthEnd.setMonth(monthStart.getMonth() + 1)
        const monthWorkouts = workoutLogs.filter(w => { const d = new Date(w.date); return d >= monthStart && d < monthEnd })
        const isJan = monthStart.getMonth() === 0
        const yr = monthStart.getFullYear().toString().slice(2)
        const label = isJan ? `Jan '${yr}` : monthStart.toLocaleDateString('en-US', { month: 'short' })
        return { week: label, volume: Math.round(calcVolume(monthWorkouts) / 100) / 10 }
      })
    }

    return Array.from({ length: 8 }, (_, i) => {
      const offset = 7 - i
      const weekStart = new Date()
      weekStart.setDate(weekStart.getDate() - (offset * 7 + 7))
      weekStart.setHours(0, 0, 0, 0)
      const weekEnd = new Date(weekStart)
      weekEnd.setDate(weekStart.getDate() + 7)
      const weekWorkouts = workoutLogs.filter(w => { const d = new Date(w.date); return d >= weekStart && d < weekEnd })
      const monthName = weekStart.toLocaleDateString('en-US', { month: 'short' })
      return { week: `${weekStart.getDate()} ${monthName}`, volume: Math.round(calcVolume(weekWorkouts) / 100) / 10 }
    })
  }, [workoutLogs, chartPeriod])

  // 12 full weeks, Monday to Sunday, ending with the current week. Days that
  // haven't happened yet are neutral, not failures.
  const calendarData = useMemo(() => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const todayTime = today.getTime()
    const mondayOffset = (today.getDay() + 6) % 7
    const start = new Date(today)
    start.setDate(today.getDate() - mondayOffset - 11 * 7)
    return Array.from({ length: 84 }, (_, i) => {
      const date = new Date(start)
      date.setDate(start.getDate() + i)
      date.setHours(0, 0, 0, 0)
      const dateStr = localDateKey(date)
      const isFuture = date.getTime() > todayTime
      const day = isFuture ? { due: 0, done: 0, ratio: null } : getDayCompletionRatio(habits, habitCompletions, dateStr)
      return { date: dateStr, ...day, isToday: date.getTime() === todayTime, isFuture, month: date.getMonth(), monthLabel: date.toLocaleDateString('en-US', { month: 'short' }) }
    })
  }, [habits, habitCompletions])

  const monthCalendarData = useMemo(() => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const todayTime = today.getTime()
    const year = today.getFullYear()
    const month = today.getMonth()
    const firstDay = new Date(year, month, 1)
    let startDow = firstDay.getDay() - 1
    if (startDow < 0) startDow = 6
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    type Cell = { date: string; dayNum: number; due: number; done: number; ratio: number | null; isToday: boolean; isFuture: boolean } | null
    const cells: Cell[] = []
    for (let i = 0; i < startDow; i++) cells.push(null)
    for (let d = 1; d <= daysInMonth; d++) {
      const date = new Date(year, month, d)
      date.setHours(0, 0, 0, 0)
      const dateStr = localDateKey(date)
      const isFuture = date.getTime() > todayTime
      // Days that haven't happened yet are neutral, not failures.
      const day = isFuture ? { due: 0, done: 0, ratio: null } : getDayCompletionRatio(habits, habitCompletions, dateStr)
      cells.push({ date: dateStr, dayNum: d, ...day, isToday: date.getTime() === todayTime, isFuture })
    }
    return cells
  }, [habits, habitCompletions])

  const habitStreak = useMemo(() => getHabitStreak(habits, habitCompletions), [habits, habitCompletions])

  const xp = useMemo(
    () => getTotalXp(habits, habitCompletions, workoutLogs, runLogs, todayISO(), userProfile.xpStartDate),
    [habits, habitCompletions, workoutLogs, runLogs, userProfile.xpStartDate]
  )
  const topMultiplierHabit = useMemo(() => getTopMultiplierHabit(habits, xp.habitXp), [habits, xp.habitXp])

  // Peak-XP ratchet: rank is a permanent high-water mark, even if a retroactive
  // edit (un-checking a past habit day, deleting a workout) lowers the live
  // computed total. Only ever moves up.
  useEffect(() => {
    if (xp.totalXp > (userProfile.peakXp ?? 0)) {
      onUpdateProfile({ ...userProfile, peakXp: xp.totalXp })
    }
  }, [xp.totalXp, userProfile, onUpdateProfile])

  const displayedXp = Math.max(xp.totalXp, userProfile.peakXp ?? 0)
  const displayedRank = useMemo(() => getRankForXp(displayedXp), [displayedXp])

  // Rank-up glow: ProfileView unmounts on every tab switch, so a plain ref
  // can't detect a crossing that happened while the Dashboard was open (the
  // common case). Persist the last-seen rank locally instead — a UI-only
  // flag, not synced — and glow once whenever it's higher than last seen.
  const [justRankedUp, setJustRankedUp] = useState(false)
  useEffect(() => {
    const key = 'dreamshape_last_seen_rank'
    const lastSeen = localStorage.getItem(key)
    if (lastSeen !== null && lastSeen !== displayedRank.rank.id) {
      const lastIndex = RANKS.findIndex(r => r.id === lastSeen)
      if (lastIndex !== -1 && displayedRank.rankIndex > lastIndex) {
        setJustRankedUp(true)
        const t = window.setTimeout(() => setJustRankedUp(false), 1600)
        localStorage.setItem(key, displayedRank.rank.id)
        return () => window.clearTimeout(t)
      }
    }
    localStorage.setItem(key, displayedRank.rank.id)
  }, [displayedRank.rank.id, displayedRank.rankIndex])

  // Weekly XP recap — mirrors getVolumeWeekDelta's rolling-7-day-window convention.
  const xpWeekDelta = useMemo(() => {
    const now = new Date()
    const weekStart = new Date(now)
    weekStart.setDate(now.getDate() - 7)
    weekStart.setHours(0, 0, 0, 0)
    const prevWeekStart = new Date(weekStart)
    prevWeekStart.setDate(weekStart.getDate() - 7)
    const dayBeforeWeekStart = new Date(weekStart.getTime() - 86400000)

    const todayStr = todayISO()
    const weekStartStr = localDateKey(weekStart)
    const prevWeekStartStr = localDateKey(prevWeekStart)
    const dayBeforeWeekStartStr = localDateKey(dayBeforeWeekStart)

    const thisWeek = getXpInRange(habits, habitCompletions, workoutLogs, runLogs, weekStartStr, todayStr, todayStr, userProfile.xpStartDate)
    const lastWeek = getXpInRange(habits, habitCompletions, workoutLogs, runLogs, prevWeekStartStr, dayBeforeWeekStartStr, todayStr, userProfile.xpStartDate)
    return { thisWeek, lastWeek }
  }, [habits, habitCompletions, workoutLogs, runLogs, userProfile.xpStartDate])

  const achievements = useMemo(
    () => getAchievements(habits, xp.habitXp, xp.workoutXp, xp.runXp),
    [habits, xp.habitXp, xp.workoutXp, xp.runXp]
  )

  const ratioClass = (ratio: number | null): string => {
    if (ratio === null) return 'none'
    if (ratio === 0) return '0'
    if (ratio < 0.5) return '1'
    if (ratio < 0.75) return '2'
    if (ratio < 1) return '3'
    return '4'
  }

  const totalVolume = getTotalVolume()
  const totalHours = getTotalDuration()
  const favoriteExercise = getMostFrequentExercise()
  const weeklyGoal = getWeeklyGoalProgress()
  const recentPRs = getRecentPRs()
  const strengthTrend = getStrengthTrend()
  const volumeDelta = getVolumeWeekDelta()
  const avgPerWeek = getAvgPerWeek()

  return (
    <>
    <div className="profile-view">
      <div className="profile-header">
        <h2 className="view-title">Profile</h2>
      </div>

      <div className="profile-columns">
      <div className="profile-col profile-col--a">
        <div className="p-rank reveal">
        {/* Rank card: the one hero surface on Profile */}
        <section className="rank-card" aria-label="Rank">
          <div className="rank-card-top">
            <Medallion
              key={displayedRank.rank.id}
              mark={displayedRank.rank.mark}
              medal={displayedRank.rank.medal}
              size={64}
              flip={justRankedUp}
              title={`${displayedRank.rank.name} rank`}
            />
            <div className="rank-card-id">
              <h3 className="rank-card-rank">{displayedRank.rank.name}</h3>
              <p className="rank-card-xp"><CountUp value={Math.round(displayedRank.totalXp)} format={fmtInt} delay={0.15} /> XP</p>
            </div>
            {!isEditing && (
              <Button variant="ghost" size="sm" className="rank-card-edit" onClick={() => setIsEditing(true)}>Edit name</Button>
            )}
          </div>

          {isEditing ? (
            <form className="profile-edit-form" onSubmit={(e) => { e.preventDefault(); handleSave() }}>
              <label className="field-label" htmlFor="profile-name">Name</label>
              <input
                id="profile-name"
                type="text"
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                autoFocus
              />
              <div className="profile-edit-actions">
                <Button variant="secondary" onClick={() => { setName(chosenName(userProfile)); setIsEditing(false) }}>Cancel</Button>
                <Button variant="primary" type="submit">Save</Button>
              </div>
            </form>
          ) : (
            <p className="rank-card-who">
              {shownName}, {userProfile.role === 'creator' ? 'creator' : userProfile.role === 'tester' ? 'beta tester' : 'member'} since {new Date(userProfile.memberSince).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
            </p>
          )}

          <div className="rank-card-progress">
            <div
              className="profile-xp-bar-track"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(displayedRank.progressRatio * 100)}
              aria-label={displayedRank.nextRank ? `Progress to ${displayedRank.nextRank.name}` : 'Top rank reached'}
            >
              <motion.div
                className="profile-xp-bar-fill"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: displayedRank.nextRank ? displayedRank.progressRatio : 1 }}
                transition={{ ...spring.soft, duration: 0.9, delay: 0.2 }}
              />
            </div>
            <div className="rank-card-meta">
              <span>
                {xpWeekDelta.thisWeek > 0
                  ? <>+{Math.round(xpWeekDelta.thisWeek).toLocaleString('en-US')} XP this week</>
                  : 'No XP yet this week'}
              </span>
              <span className="rank-card-next">
                {displayedRank.nextRank
                  ? <><CountUp value={Math.max(0, Math.round(displayedRank.xpForNextRank! - displayedRank.xpIntoRank))} format={fmtInt} delay={0.25} /> XP to {displayedRank.nextRank.name}</>
                  : 'Top rank'}
              </span>
            </div>
            {topMultiplierHabit && (
              <p className="rank-card-multiplier">
                <span className="num">{topMultiplierHabit.state.totalMultiplier.toFixed(2)}×</span> XP on {topMultiplierHabit.habitName}, {topMultiplierHabit.state.streak}-day streak
              </p>
            )}
          </div>
        </section>

        </div>
        <div className="p-ach reveal">
        {/* Achievements: engraved discs */}
        <section className="profile-section" aria-labelledby="achievements-title">
          <div className="section-head">
            <h3 className="section-title" id="achievements-title">Achievements</h3>
            <span className="section-caption">{achievements.filter(a => a.achieved).length} of {achievements.length}</span>
          </div>
          <ul className="achievements-grid">
            {achievements.map((a: Achievement) => (
              <li key={a.id} className={`achievement${a.achieved ? '' : ' achievement--locked'}`}>
                <Medallion mark={a.mark} medal={`var(--rank-${a.medal})`} size={52} locked={!a.achieved} />
                <span className="achievement-name">{a.name}</span>
                <span className="achievement-desc">{a.description}</span>
              </li>
            ))}
          </ul>
        </section>

        </div>
        <div className="p-life reveal">
        {/* Lifetime Stats */}
        <div className="profile-section">
          <h3 className="section-title">Lifetime stats</h3>
          <div className="stats-list stats-list--grid">
            <div className="stat-item">
              <div className="stat-item-label">Total workouts</div>
              <div className="stat-item-value"><CountUp value={workoutLogs.length} /></div>
            </div>
            <div className="stat-item">
              <div className="stat-item-label">Total volume</div>
              <div className="stat-item-value"><CountUp value={totalVolume / 1000} format={v => v.toFixed(1)} /> tons</div>
            </div>
            <div className="stat-item">
              <div className="stat-item-label">Time spent</div>
              <div className="stat-item-value"><CountUp value={Number(totalHours)} /> hours</div>
            </div>
            <div className="stat-item">
              <div className="stat-item-label">Favorite exercise</div>
              <div className="stat-item-value">{favoriteExercise}</div>
            </div>
          </div>
        </div>

        </div>
        <div className="p-settings reveal">
        {/* Data & Settings */}
        <div className="profile-section">
          <h3 className="section-title">Data and settings</h3>
          <ul className="ds-list">
            <li><button className="ds-list-row" onClick={onManageHabits}>
              <span className="ds-list-main"><span className="ds-list-title">Manage habits</span><span className="ds-list-caption">Add, edit and order daily habits</span></span>
              <ChevronRight className="ds-list-chevron" aria-hidden />
            </button></li>
            <li><button
              className="ds-list-row"
              onClick={async () => {
                if (await showConfirm({ title: 'Export data', message: 'Your workouts and profile will be downloaded as a JSON file.', confirmLabel: 'Export' })) {
                  const data = { workouts: workoutLogs, profile: userProfile, exportedAt: new Date().toISOString() }
                  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
                  const url = URL.createObjectURL(blob)
                  const a = document.createElement('a')
                  a.href = url
                  a.download = `dreamshape-backup-${localDateKey(new Date())}.json`
                  a.click()
                  URL.revokeObjectURL(url)
                }
              }}
            >
              <span className="ds-list-main"><span className="ds-list-title">Export data</span><span className="ds-list-caption">Workouts and profile as a JSON file</span></span>
              <ChevronRight className="ds-list-chevron" aria-hidden />
            </button></li>
            <li><button
              className="ds-list-row"
              onClick={async () => {
                if (await showConfirm({
                  title: 'Reset XP progress',
                  message: 'Your rank and XP go back to Wooden and start accumulating from today. Your habit and workout history is not deleted or changed.',
                  confirmLabel: 'Reset',
                  danger: true,
                })) {
                  onUpdateProfile({ ...userProfile, xpStartDate: todayISO(), peakXp: 0 })
                }
              }}
            >
              <span className="ds-list-main"><span className="ds-list-title">Reset XP progress</span><span className="ds-list-caption">Rank starts again from today, history stays</span></span>
              <ChevronRight className="ds-list-chevron" aria-hidden />
            </button></li>
            <li><button className="ds-list-row ds-list-row--danger" onClick={onSignOut}>
              <span className="ds-list-main"><span className="ds-list-title">Sign out</span></span>
            </button></li>
          </ul>
        </div>
        </div>
      </div>
      <div className="profile-col profile-col--b">
        <div className="p-training reveal">
        {/* Training: one target ring, the rest as numerals */}
        <section className="training-card" aria-label="Training">
          <TargetRing value={weeklyGoal.count} goal={weeklyGoal.goal} />
          <dl className="training-stats">
            <div>
              <dt>This week</dt>
              <dd><CountUp value={weeklyGoal.count} /> of {weeklyGoal.goal}</dd>
            </div>
            <div>
              <dt>Workouts</dt>
              <dd><CountUp value={workoutLogs.length} delay={0.04} /></dd>
            </div>
            <div>
              <dt>Per week</dt>
              <dd><CountUp value={Number(avgPerWeek)} format={v => String(avgPerWeek).includes('.') ? v.toFixed(1) : String(Math.round(v))} delay={0.08} /></dd>
            </div>
            <div>
              <dt>7-day volume</dt>
              <dd>
                <CountUp value={volumeDelta.thisWeek / 1000} format={v => v.toFixed(1)} delay={0.12} /> t
                {volumeDelta.lastWeek > 0 && (
                  <span className="delta">
                    {volumeDelta.thisWeek >= volumeDelta.lastWeek ? '▲' : '▼'}
                    {Math.abs(Math.round(((volumeDelta.thisWeek - volumeDelta.lastWeek) / volumeDelta.lastWeek) * 100))}%
                  </span>
                )}
              </dd>
            </div>
          </dl>
        </section>

        </div>
        <div className="p-gym reveal">
        {/* Gym Progress — dense grid */}
        <div className="profile-section">
          <div className="profile-cards-grid stagger">
            <div className="goals-card stagger" style={{ '--stagger-base': '120ms' } as CSSProperties}>
                <div className="goals-card-title">Recent PRs <span className="goals-card-subtitle">Last 30 days</span></div>
                {recentPRs.length === 0 && (
                  <p className="goals-empty-row">
                    {workoutLogs.length === 0
                      ? 'Records appear once you log the same exercise twice.'
                      : 'No new records this month. Beat a best set to add one.'}
                  </p>
                )}
                {recentPRs.map(pr => (
                  <div key={pr.name} className="goals-pr-row">
                    <span className="goals-pr-name">{pr.name}</span>
                    <span className="goals-pr-value">
                      {pr.weight} kg
                      {pr.isNew ? <span className="goals-pr-badge new">New</span> : <span className="goals-pr-badge">+{pr.delta} kg</span>}
                    </span>
                  </div>
                ))}
            </div>

            {strengthTrend.length > 0 && (
              <div className="goals-card stagger" style={{ '--stagger-base': '120ms' } as CSSProperties}>
                <div className="goals-card-title">Strength trend <span className="goals-card-subtitle">Best set, this month against last</span></div>
                {strengthTrend.map(t => {
                  const delta = t.thisMonth - t.lastMonth
                  const pct = t.lastMonth > 0 ? Math.round((delta / t.lastMonth) * 100) : null
                  return (
                    <div key={t.name} className="goals-trend-row">
                      <span className="goals-trend-name">{t.name}</span>
                      <div className="goals-trend-right">
                        {t.lastMonth > 0 && <span className="goals-trend-prev">from {t.lastMonth} kg</span>}
                        <span className="goals-trend-curr">{t.thisMonth > 0 ? `${t.thisMonth} kg` : '—'}</span>
                        {pct !== null && delta !== 0 && (
                          <span className={`goals-trend-pct ${delta > 0 ? 'positive' : 'negative'}`}>
                            {delta > 0 ? '+' : ''}{pct}%
                          </span>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

          </div>
        </div>

        </div>
        <div className="p-progress reveal">
        {/* Progress charts */}
        <div className="profile-section">
          <h3 className="section-title">Progress</h3>

          <div className="chart-cards-row">
          <div className="chart-card">
            <div className="chart-header-row">
              <div>
                <h4 className="chart-title">Habits</h4>
                <p className="chart-subtitle">
                  {calPeriod === 'week' && 'This week'}
                  {calPeriod === 'month' && `${new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}`}
                  {calPeriod === 'year' && 'Share done per day'}
                  {habitStreak > 0 && <span className="habit-cal-streak"> {habitStreak}-day streak</span>}
                </p>
              </div>
              <Segmented
                id="habit-period"
                size="sm"
                ariaLabel="Habit range"
                value={calPeriod}
                onChange={p => { setCalPeriod(p); setSelectedDate(null) }}
                options={[{ value: 'year', label: '12 weeks' }, { value: 'month', label: 'Month' }, { value: 'week', label: 'Week' }]}
              />
            </div>

            <SwapFade k={calPeriod}>
            {calPeriod === 'year' && (
              <div className="habit-heatmap">
                <div className="habit-heatmap-grid">
                  {['Mon', '', 'Wed', '', 'Fri', '', 'Sun'].map((label, row) => (
                    <div key={`row-${row}`} className="habit-heatmap-row">
                      <span className="habit-heatmap-ylabel">{label}</span>
                      {Array.from({ length: 12 }, (_, col) => {
                        const day = calendarData[col * 7 + row]
                        return (
                          <button
                            key={day.date}
                            type="button"
                            style={{ '--d': col + row } as CSSProperties}
                            className={['heatmap-day', `habit-cal-day--${ratioClass(day.ratio)}`, day.isFuture ? 'future' : '', day.isToday ? 'today' : '', selectedDate === day.date ? 'selected' : ''].filter(Boolean).join(' ')}
                            title={day.isFuture ? undefined : day.due > 0 ? `${day.done} of ${day.due} habits done` : 'No habits scheduled'}
                            aria-label={new Date(day.date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) + (day.due > 0 ? `, ${day.done} of ${day.due} habits done` : '')}
                            disabled={day.due === 0}
                            onClick={() => setSelectedDate(selectedDate === day.date ? null : day.date)}
                          />
                        )
                      })}
                    </div>
                  ))}
                  <div className="habit-heatmap-row habit-heatmap-months" aria-hidden>
                    <span className="habit-heatmap-ylabel" />
                    {Array.from({ length: 12 }, (_, col) => {
                      const first = calendarData[col * 7]
                      const prev = col > 0 ? calendarData[(col - 1) * 7] : null
                      return <span key={col} className="habit-heatmap-xlabel">{!prev || prev.month !== first.month ? first.monthLabel : ''}</span>
                    })}
                  </div>
                </div>
                <div className="heatmap-legend" aria-hidden>
                  <span>None</span>
                  {['0', '1', '2', '3', '4'].map(r => <span key={r} className={`heatmap-day habit-cal-day--${r}`} />)}
                  <span>All done</span>
                </div>
              </div>
            )}

            {calPeriod === 'week' && (
              <div className="week-cal-row">
                {calendarData.slice(-7).map((day) => {
                  const d = new Date(day.date + 'T12:00:00')
                  const isSelected = selectedDate === day.date
                  return (
                    <div
                      key={day.date}
                      className={['week-cal-cell', `habit-cal-day--${ratioClass(day.ratio)}`, day.isToday ? 'today' : '', isSelected ? 'selected' : ''].filter(Boolean).join(' ')}
                      onClick={() => { if (day.due > 0) setSelectedDate(isSelected ? null : day.date) }}
                    >
                      <span className="week-cal-day">{d.toLocaleDateString('en-US', { weekday: 'short' })}</span>
                      <span className="week-cal-num">{d.getDate()}</span>
                      {day.due > 0 && <span className="week-cal-dot" />}
                    </div>
                  )
                })}
              </div>
            )}

            {calPeriod === 'month' && (
              <div>
                <div className="month-cal-header">
                  {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map(d => <span key={d}>{d}</span>)}
                </div>
                <div className="month-cal-grid">
                  {monthCalendarData.map((cell, i) =>
                    cell ? (
                      <div
                        key={cell.date}
                        className={['month-cal-cell', `habit-cal-day--${ratioClass(cell.ratio)}`, cell.isFuture ? 'future' : '', cell.isToday ? 'today' : '', selectedDate === cell.date ? 'selected' : ''].filter(Boolean).join(' ')}
                        onClick={() => { if (cell.due > 0) setSelectedDate(selectedDate === cell.date ? null : cell.date) }}
                      >
                        <span>{cell.dayNum}</span>
                        {cell.due > 0 && <span className="month-cal-cell-ratio">{cell.done}/{cell.due}</span>}
                      </div>
                    ) : (
                      <div key={`pad-${i}`} className="month-cal-cell empty" />
                    )
                  )}
                </div>
              </div>
            )}
            </SwapFade>

            {selectedDate && (() => {
              const dueHabits = getHabitsDueOn(habits, selectedDate)
              if (dueHabits.length === 0) return null
              const dayXp = getXpInRange(habits, habitCompletions, workoutLogs, runLogs, selectedDate, selectedDate, todayISO(), userProfile.xpStartDate)
              return (
                <div className="calendar-day-detail">
                  <div className="day-detail-header">
                    <span className="day-detail-date">
                      {new Date(selectedDate + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                      {dayXp > 0 && <span className="day-detail-xp"> · +{Math.round(dayXp)} XP</span>}
                    </span>
                    <Button variant="icon" size="sm" onClick={() => setSelectedDate(null)} aria-label="Close"><X aria-hidden /></Button>
                  </div>
                  <div className="habit-day-detail-list">
                    {dueHabits.map(habit => {
                      const status = getHabitStatus(habitCompletions, habit.id, selectedDate)
                      return (
                        <button
                          key={habit.id}
                          className={`habit-day-detail-row habit-day-detail-row--${status}`}
                          onClick={() => onSetHabitStatus(habit.id, selectedDate, nextHabitStatus(status))}
                        >
                          <span className="habit-day-detail-glyph" aria-label={status === 'done' ? 'Done' : status === 'failed' ? 'Missed' : 'Not marked'}>
                            {status === 'done' ? <Check aria-hidden /> : status === 'failed' ? <X aria-hidden /> : <Minus aria-hidden />}
                          </span>
                          <span className="habit-day-detail-name">{habit.name}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )
            })()}
          </div>

          <div className="chart-card">
            <div className="chart-header-row">
              <div>
                <h4 className="chart-title">Volume trend</h4>
                <p className="chart-subtitle">
                  {chartPeriod === 'week' && 'Tonnes lifted per day, last 7 days'}
                  {chartPeriod === 'month' && 'Tonnes lifted per week, last 8 weeks'}
                  {chartPeriod === 'year' && 'Tonnes lifted per month, last 12 months'}
                </p>
              </div>
              <Segmented
                id="volume-period"
                size="sm"
                ariaLabel="Volume range"
                value={chartPeriod}
                onChange={setChartPeriod}
                options={[{ value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }, { value: 'year', label: 'Year' }]}
              />
            </div>
            {/* The chart mounts once the page transition is done (Recharts is the heaviest
                part of Profile); its 180px is held so nothing moves when it lands. */}
            {!chartReady ? <div style={{ height: 180 }} aria-hidden /> : (
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={volumeData} margin={{ top: 4, left: 0, right: 4, bottom: 0 }}>
                <XAxis dataKey="week" stroke={chart.axis} fontSize={11} tickLine={false} axisLine={false} interval={chartPeriod === 'week' ? 0 : 'preserveStartEnd'} minTickGap={8} height={20} />
                <YAxis stroke={chart.axis} fontSize={11} tickLine={false} axisLine={false} width={28} />
                <Tooltip
                  contentStyle={tooltipStyle(chart)}
                  cursor={{ fill: chart.grid }}
                  formatter={(v) => [`${v} t`, 'Volume']}
                />
                <Bar dataKey="volume" radius={[3, 3, 0, 0]} maxBarSize={28} isAnimationActive={false} shape={(props: unknown) => <GrowBar {...(props as GrowBarProps)} k={chartPeriod} />}>
                  {volumeData.map((_, i) => (
                    <Cell key={i} fill={i === volumeData.length - 1 ? chart.accent : chart.track} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            )}
          </div>
          </div>
        </div>

        </div>
        <div className="p-weight reveal">
        {/* Body Weight */}
        {weightEntries.length > 0 && latestWeight && firstWeight && (
          <div className="profile-section">
            <h3 className="section-title">Body weight</h3>
            <div className="weight-profile-card">
              <div className="weight-profile-top">
                <div className="weight-profile-latest">
                  <span className="weight-profile-value">{latestWeight.weight} kg</span>
                  <span className="weight-profile-date">
                    {new Date(latestWeight.date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </span>
                </div>
                {firstWeight.date !== latestWeight.date && (
                  <div className="weight-profile-delta">
                    {latestWeight.weight < firstWeight.weight ? '▼ ' : latestWeight.weight > firstWeight.weight ? '▲ ' : ''}{Math.abs(latestWeight.weight - firstWeight.weight).toFixed(1)} kg
                    {' '}since {new Date(firstWeight.date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </div>
                )}
              </div>
              {weightSparkline && (
                <svg className="weight-sparkline-svg" viewBox="0 0 120 40" preserveAspectRatio="none">
                  <motion.polyline
                    points={weightSparkline} fill="none" stroke={chart.accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke"
                    initial={{ pathLength: 0, opacity: 0 }}
                    animate={{ pathLength: 1, opacity: 1 }}
                    transition={{ pathLength: { duration: dur.chart, ease: ease.out, delay: 0.3 }, opacity: { duration: 0.15, delay: 0.3 } }}
                  />
                </svg>
              )}
            </div>
          </div>
        )}

        </div>
      </div>
      </div>
    </div>
    <AnimatePresence>{confirmDialogProps && <ConfirmDialog key="confirm" {...confirmDialogProps} />}</AnimatePresence>
    </>
  )
}

const fmtInt = (v: number) => Math.round(v).toLocaleString('en-US')

interface GrowBarProps { x: number; y: number; width: number; height: number; fill: string; index: number; k: string }

/** Volume bar: grows up from the baseline, each one 40ms after the last; regrows when the range changes. */
function GrowBar({ x, y, width, height, fill, index, k }: GrowBarProps) {
  if (!height || height <= 0) return null
  const r = Math.min(3, width / 2, height)
  const d = `M${x},${y + height}V${y + r}Q${x},${y} ${x + r},${y}H${x + width - r}Q${x + width},${y} ${x + width},${y + r}V${y + height}Z`
  return (
    <motion.path
      key={`${k}-${index}`}
      d={d}
      fill={fill}
      style={{ transformBox: 'fill-box', transformOrigin: '50% 100%' }}
      initial={{ scaleY: 0 }}
      animate={{ scaleY: 1 }}
      transition={{ ...spring.soft, duration: 0.6, delay: 0.2 + staggerDelay(index) }}
    />
  )
}

/** The one ring on Profile: this week's workouts against the weekly target. */
function TargetRing({ value, goal }: { value: number; goal: number }) {
  const size = 72
  const stroke = 6
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const ratio = Math.min(value / goal, 1)
  return (
    <div className="target-ring" role="img" aria-label={`${value} of ${goal} workouts this week`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--bg-3)" strokeWidth={stroke} />
        {/* Fills from empty on the from-rest spring; retargets if the count changes */}
        <motion.circle
          className="target-ring-fill"
          cx={size / 2} cy={size / 2} r={r} fill="none"
          stroke="var(--gold)" strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c, opacity: 0 }}
          animate={{ strokeDashoffset: c * (1 - ratio), opacity: ratio === 0 ? 0 : 1 }}
          transition={{ strokeDashoffset: { ...spring.pop, duration: 0.9, delay: 0.25 }, opacity: { duration: 0.15, delay: 0.25 } }}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <span className="target-ring-value"><CountUp value={value} delay={0.25} /><span className="target-ring-goal">/{goal}</span></span>
    </div>
  )
}
