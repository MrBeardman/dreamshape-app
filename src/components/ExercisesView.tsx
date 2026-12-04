import { useState, useMemo } from 'react'
import { DEFAULT_EXERCISES } from '../data/defaultExercises'
import { estimateOneRepMax, getBestHoldTime } from '../lib/exerciseStats'
import type { WorkoutLog } from '../types'
import Button from './ui/Button'
import { Plus, Trash2 } from 'lucide-react'

interface ExerciseEntry {
  name: string
  muscleGroup: string
  equipment: string
  trackingMode?: 'weight-reps' | 'time'
}

interface ExercisesViewProps {
  exerciseDatabase: ExerciseEntry[]
  workoutLogs: WorkoutLog[]
  onAddToDatabase: (exercise: ExerciseEntry) => void
  onDeleteFromDatabase: (name: string) => void
  onOpenExercise: (name: string) => void
}

const MUSCLE_GROUPS = ['All', 'Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core', 'Other']
const DEFAULT_NAMES = new Set(DEFAULT_EXERCISES.map(e => e.name))

function formatLastDone(time: number): string {
  const start = new Date(); start.setHours(0, 0, 0, 0)
  const then = new Date(time); then.setHours(0, 0, 0, 0)
  const days = Math.round((start.getTime() - then.getTime()) / 86400000)
  if (days <= 0) return 'Today'
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days} days ago`
  return new Date(time).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: then.getFullYear() === start.getFullYear() ? undefined : 'numeric' })
}

export default function ExercisesView({ exerciseDatabase, workoutLogs, onAddToDatabase, onDeleteFromDatabase, onOpenExercise }: ExercisesViewProps) {
  const [filterGroup, setFilterGroup] = useState('All')
  const [search, setSearch] = useState('')
  const [showAdd, setShowAdd] = useState(false)
  const [newName, setNewName] = useState('')
  const [newMuscle, setNewMuscle] = useState('Chest')
  const [newEquipment, setNewEquipment] = useState('Barbell')
  const [newTrackingMode, setNewTrackingMode] = useState<'weight-reps' | 'time'>('weight-reps')

  const filtered = useMemo(() => {
    return exerciseDatabase.filter(ex => {
      const matchGroup = filterGroup === 'All' || ex.muscleGroup === filterGroup
      const matchSearch = ex.name.toLowerCase().includes(search.toLowerCase())
      return matchGroup && matchSearch
    })
  }, [exerciseDatabase, filterGroup, search])

  const lastDone = useMemo(() => {
    const map = new Map<string, number>()
    for (const w of workoutLogs) {
      const t = new Date(w.date).getTime()
      for (const ex of w.exercises) if ((map.get(ex.exerciseName) ?? 0) < t) map.set(ex.exerciseName, t)
    }
    return map
  }, [workoutLogs])

  const handleAdd = () => {
    const name = newName.trim()
    if (!name) return
    if (exerciseDatabase.some(e => e.name.toLowerCase() === name.toLowerCase())) return
    onAddToDatabase({ name, muscleGroup: newMuscle, equipment: newEquipment, trackingMode: newTrackingMode })
    setNewName('')
    setNewMuscle('Chest')
    setNewEquipment('Barbell')
    setNewTrackingMode('weight-reps')
    setShowAdd(false)
  }

  return (
    <div className="exercises-view">
      <div className="exercises-header">
        <h2 className="view-title">Exercises</h2>
        <Button variant="secondary" size="sm" icon={<Plus aria-hidden />} onClick={() => setShowAdd(true)}>
          New exercise
        </Button>
      </div>

      <div className="exercises-toolbar">
      <input
        type="search"
        className="input exercises-search"
        placeholder="Search exercises"
        aria-label="Search exercises"
        value={search}
        onChange={e => setSearch(e.target.value)}
      />

      <div className="exercises-filter-row">
        {MUSCLE_GROUPS.map(g => (
          <button
            key={g}
            className={`filter-chip ${filterGroup === g ? 'active' : ''}`}
            onClick={() => setFilterGroup(g)}
          >
            {g}
          </button>
        ))}
      </div>
      </div>

      {filtered.length === 0 ? (
        <p className="exercises-empty">No exercises match. Try another group or a shorter search.</p>
      ) : (
        <div className="ds-list exercise-table" role="table" aria-label="Exercises">
          <div className="exercise-table-head" role="row">
            <span role="columnheader">Name</span>
            <span role="columnheader">Group</span>
            <span role="columnheader">Equipment</span>
            <span role="columnheader" className="exercise-col-num">Est. 1RM</span>
            <span role="columnheader" className="exercise-col-num">Last done</span>
            <span aria-hidden />
          </div>
          {filtered.map(ex => {
            const isCustom = !DEFAULT_NAMES.has(ex.name)
            const isTimeMode = ex.trackingMode === 'time'
            const oneRM = isTimeMode ? null : estimateOneRepMax(workoutLogs, ex.name)
            const bestHold = isTimeMode ? getBestHoldTime(workoutLogs, ex.name) : null
            const last = lastDone.get(ex.name)
            return (
              <div key={ex.name} className="ds-list-row exercise-row" role="row">
                <button
                  className="exercise-row-open"
                  onClick={() => onOpenExercise(ex.name)}
                  aria-label={`${ex.name}: open progress`}
                />
                <span className="exercise-cell-name" role="cell">
                  <span className="ds-list-title">{ex.name}</span>
                  <span className="ds-list-caption exercise-caption-mobile">{ex.muscleGroup}, {ex.equipment.toLowerCase()}</span>
                </span>
                <span className="exercise-cell-meta" role="cell">{ex.muscleGroup}</span>
                <span className="exercise-cell-meta" role="cell">{ex.equipment}</span>
                <span className="exercise-cell-num" role="cell">
                  {oneRM !== null ? <><span className="ds-list-value">{oneRM}</span> kg</>
                    : bestHold !== null ? <><span className="ds-list-value">{bestHold}</span> s</>
                    : <span className="exercise-none">–</span>}
                </span>
                <span className="exercise-cell-meta exercise-col-num exercise-cell-last" role="cell">
                  {last ? formatLastDone(last) : '–'}
                </span>
                <span className="exercise-cell-action" role="cell">
                  {isCustom && (
                    <Button
                      variant="icon"
                      size="sm"
                      className="icon-danger"
                      onClick={() => onDeleteFromDatabase(ex.name)}
                      aria-label={`Delete ${ex.name}`}
                      title="Delete custom exercise"
                    >
                      <Trash2 aria-hidden />
                    </Button>
                  )}
                </span>
              </div>
            )
          })}
        </div>
      )}

      <div className="exercises-count">
        {filtered.length} of {exerciseDatabase.length} exercises
      </div>

      {showAdd && (
        <div className="modal-overlay" onClick={() => setShowAdd(false)}>
          <div className="modal-sheet" onClick={e => e.stopPropagation()}>
            <h3 className="modal-sheet-title">New exercise</h3>

            <div className="form-group">
              <label className="form-label">Name</label>
              <input
                type="text"
                className="input"
                placeholder="e.g. Bulgarian Split Squat"
                value={newName}
                onChange={e => setNewName(e.target.value)}
                autoFocus
              />
            </div>

            <div className="form-group">
              <label className="form-label">Muscle group</label>
              <select className="input" value={newMuscle} onChange={e => setNewMuscle(e.target.value)}>
                {['Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core', 'Other'].map(g => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Equipment</label>
              <select className="input" value={newEquipment} onChange={e => setNewEquipment(e.target.value)}>
                {['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Bodyweight', 'Kettlebell', 'Resistance Band', 'Other'].map(eq => (
                  <option key={eq} value={eq}>{eq}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Track by</label>
              <div className="tracking-mode-toggle">
                <button
                  type="button"
                  className={`tracking-mode-btn ${newTrackingMode === 'weight-reps' ? 'active' : ''}`}
                  onClick={() => setNewTrackingMode('weight-reps')}
                >
                  Weight &amp; Reps
                </button>
                <button
                  type="button"
                  className={`tracking-mode-btn ${newTrackingMode === 'time' ? 'active' : ''}`}
                  onClick={() => setNewTrackingMode('time')}
                >
                  Time
                </button>
              </div>
            </div>

            <div className="modal-sheet-actions">
              <Button variant="secondary" onClick={() => setShowAdd(false)}>Cancel</Button>
              <Button variant="primary" onClick={handleAdd} disabled={!newName.trim()}>
                Add exercise
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
