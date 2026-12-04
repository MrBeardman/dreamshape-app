import { useState, useMemo } from 'react'
import Button from './ui/Button'
import type { Exercise, ExerciseLog, WorkoutLog, Habit, HabitCompletion } from '../types'
import { getHabitStatus, isHabitDueOnDate, todayISO } from '../lib/habits'
import Sheet from './ui/Sheet'
import CountUp from './ui/CountUp'
import Medallion from './ui/Medallion'
import { motion } from 'motion/react'
import { getRankForXp, getWorkoutXp } from '../lib/xp'
import { ease } from '../lib/motion'

interface FinishWorkoutModalProps {
  originalTemplateName: string | null
  originalTemplateId: string | null
  hasChanges: boolean
  changedExercises: {
    added: string[]
    removed: string[]
    isReordered: boolean
  }
  currentExercises: Exercise[]
  exerciseLogs: ExerciseLog[]
  duration: number // seconds
  workoutLogs: WorkoutLog[]
  exerciseDatabase?: Array<{ name: string; trackingMode?: 'weight-reps' | 'time' }>
  habits: Habit[]
  habitCompletions: HabitCompletion[]
  onUpdateTemplate: () => void
  onSaveAsNewTemplate: (name: string, exercises: Exercise[]) => void
  onJustFinish: () => void
  onCancel: () => void
  onCompleteLinkedHabit?: (habitId: string) => void
  /** Total XP before this workout, for the reward line (rank, bar). */
  xpBefore?: number
}

function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  if (h > 0) return `${h}h ${m}m`
  if (m > 0) return `${m}m ${s}s`
  return `${s}s`
}

export default function FinishWorkoutModal({
  originalTemplateName,
  originalTemplateId,
  hasChanges,
  changedExercises,
  currentExercises,
  exerciseLogs,
  duration,
  workoutLogs,
  exerciseDatabase,
  habits,
  habitCompletions,
  onUpdateTemplate,
  onSaveAsNewTemplate,
  onJustFinish,
  onCancel,
  onCompleteLinkedHabit,
  xpBefore,
}: FinishWorkoutModalProps) {
  // Detect if a habit is linked to this workout's template and still pending today
  const linkedHabit = useMemo(() => {
    if (!originalTemplateId) return null
    const todayStr = todayISO()
    return habits.find(h =>
      h.linkedTemplateId === originalTemplateId &&
      isHabitDueOnDate(h, todayStr) &&
      getHabitStatus(habitCompletions, h.id, todayStr) === 'pending'
    ) ?? null
  }, [habits, habitCompletions, originalTemplateId])

  const [logToHabit, setLogToHabit] = useState(!!linkedHabit)

  const isFromTemplate = !!originalTemplateId
  const isUnchanged = isFromTemplate && !hasChanges

  // Default option: update if there are changes to a template, otherwise finish
  const defaultOption = isFromTemplate && hasChanges ? 'update' : 'finish'
  const [selectedOption, setSelectedOption] = useState<'update' | 'new' | 'finish'>(defaultOption)
  const [newTemplateName, setNewTemplateName] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Workout summary stats (completed sets only)
  const completedSets = exerciseLogs.reduce(
    (sum, ex) => sum + ex.sets.filter(s => s.completed).length,
    0
  )
  const totalVolume = exerciseLogs.reduce(
    (sum, ex) =>
      sum +
      ex.sets
        .filter(s => s.completed)
        .reduce((s2, set) => s2 + set.weight * set.reps, 0),
    0
  )

  // XP this workout adds: finish XP plus any PR bonus, measured against history
  const xpGain = useMemo(() => {
    const draft: WorkoutLog = { id: 'draft', templateName: originalTemplateName ?? 'Workout', date: new Date().toISOString(), exercises: exerciseLogs, duration }
    return getWorkoutXp([...workoutLogs, draft]).totalXp - getWorkoutXp(workoutLogs).totalXp
  }, [workoutLogs, exerciseLogs, duration, originalTemplateName])
  const rankBefore = xpBefore != null ? getRankForXp(xpBefore) : null
  const rankAfter = xpBefore != null ? getRankForXp(xpBefore + xpGain) : null
  const rankedUp = !!rankBefore && !!rankAfter && rankAfter.rankIndex > rankBefore.rankIndex

  // Progressive overload suggestions — double progression: only recommend adding weight
  // once ALL working sets at the current weight have hit the rep target for TWO
  // consecutive sessions (this one + the last time this weight was used), not just
  // "everything got checked off" regardless of how many reps actually landed.
  //
  // There's no explicit "target reps" setting (adding one would mean a whole new
  // per-exercise settings UI); instead the target is inferred as the best working-set
  // rep count ever previously logged at this exact weight — which is exactly the number
  // the lifter was already chasing last time they were at this weight.
  const PROGRESSION_INCREMENT = 2.5

  const overloadSuggestions = useMemo(() => {
    const workingSetsAt = (sets: { weight: number; reps: number; type?: string }[], weight: number) =>
      sets.filter(s => (s.type ?? 'working') === 'working' && s.weight === weight)

    return exerciseLogs
      .map(ex => {
        // Time-tracked exercises (holds like planks) don't have a "weight" to progress
        if (exerciseDatabase?.find(e => e.name === ex.exerciseName)?.trackingMode === 'time') return null

        const workingSets = ex.sets.filter(s => (s.type ?? 'working') === 'working')
        if (workingSets.length === 0) return null
        if (!workingSets.every(s => s.completed)) return null

        const topWeight = Math.max(...workingSets.map(s => s.weight))
        if (topWeight <= 0) return null

        const setsAtTop = workingSetsAt(workingSets, topWeight)

        // Prior sessions (workoutLogs is newest-first) where this exercise was also
        // worked at exactly this weight
        const priorAtWeight = workoutLogs
          .map(w => {
            const pastEx = w.exercises.find(e => e.exerciseName === ex.exerciseName)
            if (!pastEx) return null
            const pastSets = workingSetsAt(pastEx.sets, topWeight)
            return pastSets.length > 0 ? pastSets : null
          })
          .filter((s): s is Array<{ weight: number; reps: number; type?: string }> => s !== null)

        // First time ever at this weight — nothing to compare against yet
        if (priorAtWeight.length === 0) return null

        const targetReps = Math.max(...priorAtWeight.flatMap(sets => sets.map(s => s.reps)))
        if (targetReps <= 0) return null

        const metThisSession = setsAtTop.every(s => s.reps >= targetReps)
        const metPriorSession = priorAtWeight[0].every(s => s.reps >= targetReps)

        if (metThisSession && metPriorSession) {
          const nextWeight = Math.round((topWeight + PROGRESSION_INCREMENT) * 10) / 10
          return {
            name: ex.exerciseName,
            status: 'ready' as const,
            message: `Hit ${targetReps} reps twice at ${topWeight} kg — try ${nextWeight} kg`,
          }
        }
        if (metThisSession && !metPriorSession) {
          return {
            name: ex.exerciseName,
            status: 'confirm' as const,
            message: `Hit ${targetReps} reps — repeat ${topWeight} kg once more to confirm`,
          }
        }
        return {
          name: ex.exerciseName,
          status: 'not-ready' as const,
          message: `Stick with ${topWeight} kg — aim for ${targetReps} reps on every set`,
        }
      })
      .filter((s): s is { name: string; status: 'ready' | 'confirm' | 'not-ready'; message: string } => s !== null)
  }, [exerciseLogs, workoutLogs, exerciseDatabase])

  const handleFinish = async () => {
    if (isSaving) return

    setError(null)
    setIsSaving(true)

    try {
      if (isUnchanged) {
        await onJustFinish()
      } else if (selectedOption === 'update' && originalTemplateId) {
        await onUpdateTemplate()
      } else if (selectedOption === 'new') {
        if (!newTemplateName.trim()) {
          setError('Please enter a template name.')
          setIsSaving(false)
          return
        }
        await onSaveAsNewTemplate(newTemplateName, currentExercises)
      } else {
        await onJustFinish()
      }
      if (logToHabit && linkedHabit && onCompleteLinkedHabit) onCompleteLinkedHabit(linkedHabit.id)
    } catch (err) {
      console.error('Error finishing workout:', err)
      setError('Failed to save workout. Please try again.')
      setIsSaving(false)
    }
  }

  return (
    <Sheet
      onClose={() => { if (!isSaving) onCancel() }}
      title="Workout complete"
      dismissible={false}
      tall
      wide
      className="finish-sheet"
      footer={
        <>
          <Button variant="secondary" onClick={onCancel} disabled={isSaving}>Cancel</Button>
          <Button variant="primary" onClick={handleFinish} disabled={isSaving}>{isSaving ? 'Saving…' : 'Save workout'}</Button>
        </>
      }
    >

        {/* Workout Summary */}
        <div className="workout-summary-stats">
          <div className="summary-stat">
            <span className="summary-stat-value"><CountUp value={duration} format={v => formatDuration(Math.round(v))} /></span>
            <span className="summary-stat-label">Duration</span>
          </div>
          <div className="summary-stat">
            <span className="summary-stat-value"><CountUp value={exerciseLogs.length} delay={0.06} /></span>
            <span className="summary-stat-label">Exercises</span>
          </div>
          <div className="summary-stat">
            <span className="summary-stat-value"><CountUp value={completedSets} delay={0.12} /></span>
            <span className="summary-stat-label">Sets</span>
          </div>
          {totalVolume > 0 && (
            <div className="summary-stat">
              <span className="summary-stat-value">
                <CountUp
                  value={totalVolume}
                  delay={0.18}
                  format={v => (totalVolume >= 1000 ? `${(v / 1000).toFixed(1)} t` : `${Math.round(v)} kg`)}
                />
              </span>
              <span className="summary-stat-label">Volume</span>
            </div>
          )}
        </div>

        {/* Reward line (M7): XP counts up, the bar fills from where it was, the medallion flips on a new rank */}
        {rankBefore && rankAfter && xpGain > 0 && (
          <div className="finish-reward">
            <Medallion
              key={rankAfter.rank.id}
              mark={rankAfter.rank.mark}
              medal={rankAfter.rank.medal}
              size={52}
              flip={rankedUp}
              title={`${rankAfter.rank.name} rank`}
            />
            <div className="finish-reward-main">
              <p className="finish-reward-line">
                <span className="finish-reward-xp">+<CountUp value={xpGain} delay={0.24} /> XP</span>
                {rankedUp ? <span className="finish-reward-rank">New rank: {rankAfter.rank.name}</span> : <span className="finish-reward-rank">{rankAfter.rank.name}</span>}
              </p>
              {rankAfter.nextRank && (
                <div className="finish-reward-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(rankAfter.progressRatio * 100)} aria-label={`Progress to ${rankAfter.nextRank.name}`}>
                  <motion.span
                    className="finish-reward-fill"
                    initial={{ scaleX: rankedUp ? 0 : rankBefore.progressRatio }}
                    animate={{ scaleX: rankAfter.progressRatio }}
                    transition={{ duration: 0.7, delay: 0.3, ease: ease.out }}
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* Changes summary — only when template was modified */}
        {isFromTemplate && hasChanges && (
          <div className="changes-summary">
            <p className="changes-title">Template changes detected</p>
            {changedExercises.added.length > 0 && (
              <p className="change-item add">+ {changedExercises.added.join(', ')}</p>
            )}
            {changedExercises.removed.length > 0 && (
              <p className="change-item remove">− {changedExercises.removed.join(', ')}</p>
            )}
            {changedExercises.isReordered && (
              <p className="change-item reorder">Exercise order changed</p>
            )}
          </div>
        )}

        {/* Template options — only when there's something to decide */}
        {!isUnchanged && (
          <div className="modal-options">
            {/* Update template — only if started from a template that was changed */}
            {isFromTemplate && hasChanges && (
              <label className="option-label">
                <input
                  type="radio"
                  name="finishOption"
                  checked={selectedOption === 'update'}
                  onChange={() => setSelectedOption('update')}
                />
                <span>Update "{originalTemplateName}"</span>
              </label>
            )}

            {/* Save as new template */}
            <label className="option-label">
              <input
                type="radio"
                name="finishOption"
                checked={selectedOption === 'new'}
                onChange={() => setSelectedOption('new')}
              />
              <span>Save as new template</span>
            </label>

            {selectedOption === 'new' && (
              <input
                type="text"
                className="input template-name-input"
                placeholder="Template name..."
                value={newTemplateName}
                onChange={(e) => setNewTemplateName(e.target.value)}
                autoFocus
              />
            )}

            {/* Just finish */}
            <label className="option-label">
              <input
                type="radio"
                name="finishOption"
                checked={selectedOption === 'finish'}
                onChange={() => setSelectedOption('finish')}
              />
              <span>Just finish</span>
            </label>
          </div>
        )}

        {/* Linked habit check-in */}
        {linkedHabit && (
          <label className="habit-log-checkbox">
            <input
              type="checkbox"
              checked={logToHabit}
              onChange={e => setLogToHabit(e.target.checked)}
            />
            <span>Mark '{linkedHabit.name}' as done</span>
          </label>
        )}

        {/* Progressive overload suggestions */}
        {overloadSuggestions.length > 0 && (
          <div className="overload-suggestions">
            <div className="overload-title">Next session suggestions</div>
            {overloadSuggestions.map(s => (
              <div key={s.name} className={`overload-row overload-row--${s.status}`}>
                <span className="overload-name">{s.name}</span>
                <span className="overload-rec">
                  {s.status === 'ready' && '↑ '}
                  {s.message}
                </span>
              </div>
            ))}
          </div>
        )}

        {error && <p className="modal-error">{error}</p>}

    </Sheet>
  )
}
