import type { WorkoutLog } from '../types'

// Epley formula: best estimated 1RM across all logged working sets
export function estimateOneRepMax(workoutLogs: WorkoutLog[], exerciseName: string): number | null {
  let best = 0
  for (const workout of workoutLogs) {
    const exercise = workout.exercises.find(e => e.exerciseName === exerciseName)
    if (!exercise) continue
    for (const set of exercise.sets) {
      if ((set.type ?? 'working') !== 'working') continue
      if (!set.completed || set.weight <= 0 || set.reps <= 0) continue
      const estimated = set.weight * (1 + set.reps / 30)
      if (estimated > best) best = estimated
    }
  }
  return best > 0 ? Math.round(best * 10) / 10 : null
}

// Longest completed hold, in seconds — the PR-equivalent for time-tracked
// exercises (Plank etc.), where Set.reps is repurposed to mean duration.
export function getBestHoldTime(workoutLogs: WorkoutLog[], exerciseName: string): number | null {
  let best = 0
  for (const workout of workoutLogs) {
    const exercise = workout.exercises.find(e => e.exerciseName === exerciseName)
    if (!exercise) continue
    for (const set of exercise.sets) {
      if ((set.type ?? 'working') !== 'working') continue
      if (!set.completed || set.reps <= 0) continue
      if (set.reps > best) best = set.reps
    }
  }
  return best > 0 ? best : null
}

export interface ExerciseSession {
  date: string
  maxWeight: number
  maxDuration: number
  totalVolume: number
  totalSets: number
  sets: Array<{ weight: number; reps: number; type?: string }>
}

export function getExerciseHistory(workoutLogs: WorkoutLog[], exerciseName: string): ExerciseSession[] {
  const sessions: ExerciseSession[] = []
  // workoutLogs is newest-first — reverse for chronological chart display
  const chronological = [...workoutLogs].reverse()

  for (const workout of chronological) {
    const exercise = workout.exercises.find(e => e.exerciseName === exerciseName)
    if (!exercise || exercise.sets.length === 0) continue

    const workingSets = exercise.sets.filter(s => (s.type ?? 'working') === 'working')
    const setsToScore = workingSets.length > 0 ? workingSets : exercise.sets

    const maxWeight = Math.max(...setsToScore.map(s => s.weight))
    const maxDuration = Math.max(...setsToScore.map(s => s.reps))
    const totalVolume = setsToScore.reduce((sum, s) => sum + s.weight * s.reps, 0)

    sessions.push({
      date: workout.date.split('T')[0],
      maxWeight,
      maxDuration,
      totalVolume,
      totalSets: exercise.sets.length,
      sets: exercise.sets.map(s => ({ weight: s.weight, reps: s.reps, type: s.type })),
    })
  }

  return sessions
}

// Typical length of a template's workouts, in minutes. Uses the median and drops
// sessions over 3 h, so one workout left running overnight can't skew it.
export function typicalDurationMinutes(workoutLogs: WorkoutLog[], templateName: string): number | null {
  const durations = workoutLogs
    .filter(w => w.templateName === templateName && w.duration > 60 && w.duration <= 3 * 3600)
    .map(w => w.duration)
    .sort((a, b) => a - b)
  if (durations.length === 0) return null
  const mid = Math.floor(durations.length / 2)
  const median = durations.length % 2 ? durations[mid] : (durations[mid - 1] + durations[mid]) / 2
  return Math.round(median / 60)
}
