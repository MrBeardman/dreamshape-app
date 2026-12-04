import { useMemo, useState } from 'react'
import type { Habit, HabitCompletion, HabitRecurrence, HabitRecurrenceType, WorkoutTemplate } from '../types'
import { todayISO } from '../lib/habits'
import { getHabitXpHistory } from '../lib/xp'
import Button from './ui/Button'
import { ArrowDown, ArrowUp, ChevronLeft, Pencil, Plus, Trash2, X } from 'lucide-react'

interface HabitManagementViewProps {
  habits: Habit[]
  habitCompletions: HabitCompletion[]
  templates: WorkoutTemplate[]
  onSaveHabit: (habit: Habit) => void
  onDeleteHabit: (habitId: string) => void
  onReorderHabits: (habits: Habit[]) => void
  onBack: () => void
}


const WEEKDAY_CHIPS: { label: string; value: number }[] = [
  { label: 'Mo', value: 1 },
  { label: 'Tu', value: 2 },
  { label: 'We', value: 3 },
  { label: 'Th', value: 4 },
  { label: 'Fr', value: 5 },
  { label: 'Sa', value: 6 },
  { label: 'Su', value: 0 },
]

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function recurrenceSummary(r: HabitRecurrence): string {
  if (r.type === 'daily') return 'Daily'
  if (r.type === 'weekdays') {
    const days = [...(r.weekdays ?? [])].sort((a, b) => a - b)
    if (days.length === 0) return 'No days selected'
    if (days.length === 7) return 'Daily'
    return days.map(d => WEEKDAY_LABELS[d]).join(', ')
  }
  const n = r.intervalDays ?? 1
  return `Every ${n} day${n === 1 ? '' : 's'}`
}

function formatTime(time: string): string {
  const [h, m] = time.split(':').map(Number)
  const period = h >= 12 ? 'PM' : 'AM'
  const hour12 = h % 12 === 0 ? 12 : h % 12
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`
}

export default function HabitManagementView({ habits, habitCompletions, templates, onSaveHabit, onDeleteHabit, onReorderHabits, onBack }: HabitManagementViewProps) {
  const [editing, setEditing] = useState<Habit | 'new' | null>(null)

  const habitXp = useMemo(() => getHabitXpHistory(habits, habitCompletions, todayISO()), [habits, habitCompletions])

  const [name, setName] = useState('')
  const [icon, setIcon] = useState<string | undefined>(undefined)
  const [recurrenceType, setRecurrenceType] = useState<HabitRecurrenceType>('daily')
  const [weekdays, setWeekdays] = useState<number[]>([])
  const [intervalDays, setIntervalDays] = useState(2)
  const [anchorDate, setAnchorDate] = useState(todayISO())
  const [timeOfDay, setTimeOfDay] = useState('')
  const [linkedTemplateId, setLinkedTemplateId] = useState('')
  const [isActive, setIsActive] = useState(true)

  const openEditor = (target: Habit | 'new') => {
    if (target === 'new') {
      setName('')
      setIcon(undefined)
      setRecurrenceType('daily')
      setWeekdays([])
      setIntervalDays(2)
      setAnchorDate(todayISO())
      setTimeOfDay('')
      setLinkedTemplateId('')
      setIsActive(true)
    } else {
      setName(target.name)
      setIcon(target.icon)
      setRecurrenceType(target.recurrence.type)
      setWeekdays(target.recurrence.weekdays ?? [])
      setIntervalDays(target.recurrence.intervalDays ?? 2)
      setAnchorDate(target.recurrence.anchorDate ?? target.createdAt.slice(0, 10))
      setTimeOfDay(target.timeOfDay ?? '')
      setLinkedTemplateId(target.linkedTemplateId ?? '')
      setIsActive(target.isActive)
    }
    setEditing(target)
  }

  const toggleWeekday = (value: number) =>
    setWeekdays(prev => prev.includes(value) ? prev.filter(d => d !== value) : [...prev, value])

  const moveHabit = (idx: number, dir: -1 | 1) => {
    const newIdx = idx + dir
    if (newIdx < 0 || newIdx >= habits.length) return
    const reordered = [...habits]
    ;[reordered[idx], reordered[newIdx]] = [reordered[newIdx], reordered[idx]]
    onReorderHabits(reordered.map((h, i) => ({ ...h, sortOrder: i })))
  }

  const canSave = name.trim().length > 0 && (recurrenceType !== 'weekdays' || weekdays.length > 0)

  const handleSave = () => {
    if (!canSave || editing === null) return
    const recurrence: HabitRecurrence =
      recurrenceType === 'daily' ? { type: 'daily' } :
      recurrenceType === 'weekdays' ? { type: 'weekdays', weekdays } :
      { type: 'interval', intervalDays: Math.max(1, intervalDays), anchorDate }

    const habit: Habit = editing === 'new'
      ? {
          id: crypto.randomUUID(),
          name: name.trim(),
          icon,
          recurrence,
          timeOfDay: timeOfDay || undefined,
          linkedTemplateId: linkedTemplateId || undefined,
          isActive: true,
          sortOrder: habits.length,
          createdAt: new Date().toISOString(),
        }
      : {
          ...editing,
          name: name.trim(),
          icon,
          recurrence,
          timeOfDay: timeOfDay || undefined,
          linkedTemplateId: linkedTemplateId || undefined,
          isActive,
        }

    onSaveHabit(habit)
    setEditing(null)
  }

  const handleDelete = () => {
    if (editing === null || editing === 'new') return
    onDeleteHabit(editing.id)
    setEditing(null)
  }

  if (editing !== null) {
    return (
      <div className="create-view">
        <div className="create-header habit-editor-header">
          <div>
            <Button variant="ghost" className="view-back" icon={<ChevronLeft aria-hidden />} onClick={() => setEditing(null)}>Habits</Button>
            <h2>{editing === 'new' ? 'New habit' : 'Edit habit'}</h2>
          </div>
          {editing !== 'new' && (
            <label className="ios-toggle">
              <input type="checkbox" checked={isActive} onChange={e => setIsActive(e.target.checked)} />
              <span className="ios-toggle-track"><span className="ios-toggle-thumb" /></span>
            </label>
          )}
        </div>

        <div className="form-group">
          <label>Name</label>
          <input type="text" className="input" placeholder="e.g., Morning stretch" value={name} onChange={e => setName(e.target.value)} />
        </div>

        <div className="form-group">
          <label>Repeats</label>
          <div className="chart-period-toggle">
            {(['daily', 'weekdays', 'interval'] as HabitRecurrenceType[]).map(t => (
              <button
                key={t}
                className={`period-btn${recurrenceType === t ? ' active' : ''}`}
                onClick={() => setRecurrenceType(t)}
              >
                {t === 'daily' ? 'Daily' : t === 'weekdays' ? 'Weekdays' : 'Every N days'}
              </button>
            ))}
          </div>

          {recurrenceType === 'weekdays' && (
            <div className="habit-weekday-chips">
              {WEEKDAY_CHIPS.map(chip => (
                <button
                  key={chip.value}
                  type="button"
                  className={`habit-weekday-chip${weekdays.includes(chip.value) ? ' active' : ''}`}
                  onClick={() => toggleWeekday(chip.value)}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          )}

          {recurrenceType === 'interval' && (
            <div className="habit-interval-row">
              <span>Every</span>
              <input
                type="number"
                className="input habit-interval-input"
                min={1}
                value={intervalDays}
                onChange={e => setIntervalDays(Math.max(1, Number(e.target.value) || 1))}
              />
              <span>days, starting</span>
              <input type="date" className="input" value={anchorDate} onChange={e => setAnchorDate(e.target.value)} />
            </div>
          )}
        </div>

        <div className="form-group">
          <label>Time of day (optional)</label>
          <div className="habit-time-row">
            <input type="time" className="input" value={timeOfDay} onChange={e => setTimeOfDay(e.target.value)} />
            {timeOfDay && (
              <Button variant="icon" onClick={() => setTimeOfDay('')} aria-label="Clear time"><X aria-hidden /></Button>
            )}
          </div>
        </div>

        <div className="form-group">
          <label>Linked workout template (optional)</label>
          <select className="rest-select" value={linkedTemplateId} onChange={e => setLinkedTemplateId(e.target.value)}>
            <option value="">None</option>
            {templates.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </div>

        <div className="plan-editor-footer">
          {editing !== 'new' && (
            <Button variant="danger" onClick={handleDelete}>Delete habit</Button>
          )}
          <Button variant="primary" className="plan-editor-save" onClick={handleSave} disabled={!canSave}>
            {editing === 'new' ? 'Create habit' : 'Save changes'}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="create-view">
      <div className="create-header">
        <Button variant="ghost" className="view-back" icon={<ChevronLeft aria-hidden />} onClick={onBack}>Home</Button>
        <div className="create-header-row">
          <h2>Habits</h2>
          <Button variant="secondary" size="sm" icon={<Plus aria-hidden />} onClick={() => openEditor('new')}>New habit</Button>
        </div>
      </div>

      <div className="habit-manage-list">
        {habits.length === 0 && <p className="habits-empty-text">No habits yet. Add your first one above.</p>}
        {habits.map((habit, idx) => (
          <div key={habit.id} className={`plan-day-row${!habit.isActive ? ' habit-row-archived' : ''}`}>
            <div className="plan-day-row-left">
              <div>
                <div className="habit-manage-name">
                  {habit.name}
                  {!habit.isActive && <span className="habit-archived-tag">Archived</span>}
                </div>
                <div className="habit-manage-sub">
                  {recurrenceSummary(habit.recurrence)}
                  {habit.timeOfDay && ` · ${formatTime(habit.timeOfDay)}`}
                  {(habitXp.perHabit[habit.id]?.streak ?? 0) > 0 && ` · ${habitXp.perHabit[habit.id].streak}-day streak`}
                </div>
              </div>
            </div>
            <div className="plan-day-row-actions">
              <Button variant="icon" size="sm" onClick={() => moveHabit(idx, -1)} disabled={idx === 0} aria-label={`Move ${habit.name} up`}><ArrowUp aria-hidden /></Button>
              <Button variant="icon" size="sm" onClick={() => moveHabit(idx, 1)} disabled={idx === habits.length - 1} aria-label={`Move ${habit.name} down`}><ArrowDown aria-hidden /></Button>
              <Button variant="icon" size="sm" onClick={() => openEditor(habit)} aria-label={`Edit ${habit.name}`}><Pencil aria-hidden /></Button>
              <Button variant="icon" size="sm" className="icon-danger" onClick={() => onDeleteHabit(habit.id)} aria-label={`Delete ${habit.name}`}><Trash2 aria-hidden /></Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
