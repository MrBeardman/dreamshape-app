import { useMemo, useState } from 'react'
import type { Habit, HabitCompletion, HabitRecurrence, HabitRecurrenceType, WorkoutTemplate } from '../types'
import { todayISO } from '../lib/habits'
import { getHabitXpHistory } from '../lib/xp'
import Button from './ui/Button'
import { ChevronLeft, ChevronRight, GripVertical, Plus, X } from 'lucide-react'
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import Segmented from './ui/Segmented'

interface HabitManagementViewProps {
  habits: Habit[]
  habitCompletions: HabitCompletion[]
  templates: WorkoutTemplate[]
  onSaveHabit: (habit: Habit) => void
  /** Asks for confirmation; resolves true when the habit was deleted. */
  onDeleteHabit: (habitId: string) => Promise<boolean>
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

function SortableHabitRow({ habit, caption, onOpen }: { habit: Habit; caption: string; onOpen: () => void }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: habit.id })
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`ds-list-row habit-manage-row${isDragging ? ' dragging' : ''}${!habit.isActive ? ' habit-row-archived' : ''}`}
    >
      <button
        type="button"
        ref={setActivatorNodeRef}
        className="habit-drag-handle"
        aria-label={`Reorder ${habit.name}`}
        {...attributes}
        {...listeners}
      >
        <GripVertical aria-hidden />
      </button>
      <button type="button" className="habit-manage-open" onClick={onOpen} aria-label={`Edit ${habit.name}`}>
        <span className="ds-list-main">
          <span className="ds-list-title">
            {habit.name}
            {!habit.isActive && <span className="habit-archived-tag">Paused</span>}
          </span>
          <span className="ds-list-caption">{caption}</span>
        </span>
        <ChevronRight className="ds-list-chevron" aria-hidden />
      </button>
    </li>
  )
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

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    const from = habits.findIndex(h => h.id === active.id)
    const to = habits.findIndex(h => h.id === over.id)
    if (from < 0 || to < 0) return
    onReorderHabits(arrayMove(habits, from, to).map((h, i) => ({ ...h, sortOrder: i })))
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

  const handleDelete = async () => {
    if (editing === null || editing === 'new') return
    if (await onDeleteHabit(editing.id)) setEditing(null)
  }

  if (editing !== null) {
    return (
      <div className="create-view stagger">
        <div className="create-header habit-editor-header">
          <div>
            <Button variant="ghost" className="view-back" icon={<ChevronLeft aria-hidden />} onClick={() => setEditing(null)}>Habits</Button>
            <h2>{editing === 'new' ? 'New habit' : 'Edit habit'}</h2>
          </div>
          {editing !== 'new' && (
            <label className="habit-active-toggle">
              <span>Active</span>
              <span className="ios-toggle">
                <input type="checkbox" checked={isActive} onChange={e => setIsActive(e.target.checked)} />
                <span className="ios-toggle-track"><span className="ios-toggle-thumb" /></span>
              </span>
            </label>
          )}
        </div>

        <div className="form-group">
          <label>Name</label>
          <input type="text" className="input" placeholder="e.g., Morning stretch" value={name} onChange={e => setName(e.target.value)} />
        </div>

        <div className="form-group">
          <label>Repeats</label>
          <Segmented
            id="habit-repeats"
            className="seg--block"
            ariaLabel="Repeats"
            value={recurrenceType}
            onChange={(t: HabitRecurrenceType) => setRecurrenceType(t)}
            options={[{ value: 'daily', label: 'Daily' }, { value: 'weekdays', label: 'On days' }, { value: 'interval', label: 'Every N days' }]}
          />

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
          <label>Time of day <span className="form-label-hint">(optional)</span></label>
          <div className="habit-time-row">
            <input type="time" className="input" value={timeOfDay} onChange={e => setTimeOfDay(e.target.value)} />
            {timeOfDay && (
              <Button variant="icon" onClick={() => setTimeOfDay('')} aria-label="Clear time"><X aria-hidden /></Button>
            )}
          </div>
        </div>

        <div className="form-group">
          <label>Linked workout template <span className="form-label-hint">(optional)</span></label>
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
    <div className="create-view stagger">
      <div className="create-header">
        <Button variant="ghost" className="view-back" icon={<ChevronLeft aria-hidden />} onClick={onBack}>Home</Button>
        <div className="create-header-row">
          <h2>Habits</h2>
          <Button variant="secondary" size="sm" icon={<Plus aria-hidden />} onClick={() => openEditor('new')}>New habit</Button>
        </div>
      </div>

      {habits.length === 0 ? (
        <p className="habits-empty-text">No habits yet. Add one, and it shows up in Today on Home.</p>
      ) : (
        <>
          <p className="habit-manage-hint">Tap a habit to edit it. Drag the handle to change the order on Home.</p>
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={habits.map(h => h.id)} strategy={verticalListSortingStrategy}>
              <ol className="ds-list habit-manage-list" aria-label="Habits">
                {habits.map(habit => {
                  const streak = habitXp.perHabit[habit.id]?.streak ?? 0
                  const caption = [recurrenceSummary(habit.recurrence), habit.timeOfDay ? formatTime(habit.timeOfDay) : null, streak > 0 ? `${streak}-day streak` : null].filter(Boolean).join(', ')
                  return <SortableHabitRow key={habit.id} habit={habit} caption={caption} onOpen={() => openEditor(habit)} />
                })}
              </ol>
            </SortableContext>
          </DndContext>
        </>
      )}
    </div>
  )
}
