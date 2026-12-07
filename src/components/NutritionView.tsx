import { useMemo, useState } from 'react'
import { AnimatePresence } from 'motion/react'
import { ChevronLeft, ChevronRight, Plus, X } from 'lucide-react'
import type { Food, Recipe, LogEntry, MealSlot, NutritionLog, NutritionGoals } from '../types'
import { DEFAULT_GOALS, SLOTS, sumMacros } from '../lib/nutrition'
import { todayISO } from '../lib/habits'
import Button from './ui/Button'
import Segmented from './ui/Segmented'
import Sheet from './ui/Sheet'
import { List, ListRow } from './ui/List'
import AddEntrySheet from './nutrition/AddEntrySheet'
import FoodsPanel from './nutrition/FoodsPanel'
import MealsPanel from './nutrition/MealsPanel'

interface Props {
  foods: Food[]
  recipes: Recipe[]
  nutritionLogs: NutritionLog[]
  goals?: NutritionGoals
  onAddEntries: (date: string, entries: LogEntry[]) => void
  onDeleteEntry: (date: string, entryId: string) => void
  onSaveFood: (food: Food) => void
  onDeleteFood: (foodId: string) => void
  onSaveRecipe: (recipe: Recipe) => void
  onDeleteRecipe: (recipeId: string) => void
  onSaveGoals: (goals: NutritionGoals) => void
}

const GOAL_FIELDS: Array<{ key: keyof NutritionGoals; label: string }> = [
  { key: 'calories', label: 'Calories (kcal)' },
  { key: 'protein', label: 'Protein (g)' },
  { key: 'carbs', label: 'Carbs (g)' },
  { key: 'fat', label: 'Fat (g)' },
  { key: 'satFat', label: 'Saturated fat, max (g)' },
  { key: 'fiber', label: 'Fiber, min (g)' },
]

function formatDateLabel(dateStr: string) {
  return new Date(dateStr + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' })
}

function shiftDate(dateStr: string, dir: -1 | 1) {
  const d = new Date(dateStr + 'T00:00:00')
  d.setDate(d.getDate() + dir)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function GoalsSheet({ goals, onSave, onClose }: { goals: NutritionGoals; onSave: (g: NutritionGoals) => void; onClose: () => void }) {
  const [draft, setDraft] = useState<Record<string, string>>(() => Object.fromEntries(GOAL_FIELDS.map(({ key }) => [key, String(goals[key])])))
  const save = () => {
    const next = { ...goals }
    for (const { key } of GOAL_FIELDS) next[key] = Number(draft[key]) || goals[key]
    onSave(next)
  }
  return (
    <Sheet
      onClose={onClose}
      title="Daily targets"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={save}>Save</Button>
        </>
      }
    >
      <div className="nut-grid">
        {GOAL_FIELDS.map(({ key, label }) => (
          <div key={key} className="form-group">
            <label className="form-label" htmlFor={`goal-${key}`}>{label}</label>
            <input id={`goal-${key}`} className="input" type="number" inputMode="decimal" value={draft[key] ?? ''} onChange={e => setDraft(d => ({ ...d, [key]: e.target.value }))} />
          </div>
        ))}
      </div>
    </Sheet>
  )
}

function MacroBar({ label, value, goal, limit }: { label: string; value: number; goal: number; limit?: boolean }) {
  const pct = goal ? Math.min((value / goal) * 100, 100) : 0
  const over = !!limit && value > goal
  return (
    <div className="nut-bar">
      <span className="nut-bar-label">{label}</span>
      <div className="nut-bar-track" role="presentation">
        <div className={`nut-bar-fill${over ? ' over' : ''}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="nut-bar-value"><span className="ds-list-value">{Math.round(value)}</span> / {goal} g</span>
    </div>
  )
}

export default function NutritionView({
  foods, recipes, nutritionLogs, goals: savedGoals,
  onAddEntries, onDeleteEntry, onSaveFood, onDeleteFood, onSaveRecipe, onDeleteRecipe, onSaveGoals,
}: Props) {
  const [tab, setTab] = useState<'log' | 'foods' | 'meals'>('log')
  const [selectedDate, setSelectedDate] = useState(todayISO)
  const [addingTo, setAddingTo] = useState<MealSlot | null>(null)
  const [editingGoals, setEditingGoals] = useState(false)

  const goals = savedGoals ?? DEFAULT_GOALS
  const isToday = selectedDate === todayISO()
  const entries = useMemo(() => nutritionLogs.find(l => l.date === selectedDate)?.entries ?? [], [nutritionLogs, selectedDate])
  const totals = useMemo(() => sumMacros(entries), [entries])
  const remaining = goals.calories - totals.calories

  return (
    <div className="nutrition-view stagger">
      <div className="exercises-header">
        <h2 className="view-title">Nutrition</h2>
        {tab === 'log' && <Button variant="ghost" size="sm" onClick={() => setEditingGoals(true)}>Targets</Button>}
      </div>

      <Segmented
        id="nutrition-tab"
        ariaLabel="Nutrition sections"
        className="nut-tabs"
        options={[{ value: 'log', label: 'Log' }, { value: 'foods', label: 'Foods' }, { value: 'meals', label: 'Meals' }]}
        value={tab}
        onChange={setTab}
      />

      {tab === 'foods' && <FoodsPanel foods={foods} onSave={onSaveFood} onDelete={onDeleteFood} />}
      {tab === 'meals' && <MealsPanel foods={foods} recipes={recipes} onSave={onSaveRecipe} onDelete={onDeleteRecipe} />}

      {tab === 'log' && (
        <>
          <div className="nut-date">
            <Button variant="icon" aria-label="Previous day" onClick={() => setSelectedDate(d => shiftDate(d, -1))}><ChevronLeft aria-hidden /></Button>
            <div className="nut-date-center">
              <span className="nut-date-label">{isToday ? 'Today' : formatDateLabel(selectedDate)}</span>
              {!isToday && <Button variant="ghost" size="sm" onClick={() => setSelectedDate(todayISO())}>Back to today</Button>}
            </div>
            <Button variant="icon" aria-label="Next day" onClick={() => setSelectedDate(d => shiftDate(d, 1))}><ChevronRight aria-hidden /></Button>
          </div>

          <section className="nut-summary" aria-label="Daily totals">
            <div className="nut-kcal">
              <span className="nut-kcal-value">{totals.calories}</span>
              <span className="nut-kcal-goal">of {goals.calories} kcal{remaining >= 0 ? `, ${remaining} left` : `, ${-remaining} over`}</span>
            </div>
            <div className="nut-bars">
              <MacroBar label="Protein" value={totals.protein} goal={goals.protein} />
              <MacroBar label="Carbs" value={totals.carbs} goal={goals.carbs} />
              <MacroBar label="Fat" value={totals.fat} goal={goals.fat} />
              <MacroBar label="Sat. fat" value={totals.satFat} goal={goals.satFat} limit />
              <MacroBar label="Fiber" value={totals.fiber} goal={goals.fiber} />
            </div>
          </section>

          {SLOTS.map(({ key, label }) => {
            const slotEntries = entries.filter(e => e.slot === key)
            const slotCals = Math.round(slotEntries.reduce((s, e) => s + e.calories, 0))
            return (
              <section key={key} className="nut-slot" aria-label={label}>
                <div className="nut-slot-head">
                  <h3 className="nut-slot-title">{label}{slotEntries.length > 0 && <span className="nut-slot-kcal">{slotCals} kcal</span>}</h3>
                  <Button variant="secondary" size="sm" icon={<Plus aria-hidden />} onClick={() => setAddingTo(key)}>Add</Button>
                </div>
                {slotEntries.length > 0 ? (
                  <List label={label}>
                    {slotEntries.map(entry => (
                      <ListRow
                        key={entry.id}
                        title={entry.recipeName ? `${entry.foodName} · ${entry.recipeName}` : entry.foodName}
                        caption={<>{entry.grams} g · {Math.round(entry.calories)} kcal · P {entry.protein} · C {entry.carbs} · F {entry.fat}</>}
                        trail={
                          <Button variant="icon" size="sm" className="icon-danger" aria-label={`Remove ${entry.foodName}`} onClick={() => onDeleteEntry(selectedDate, entry.id)}>
                            <X aria-hidden />
                          </Button>
                        }
                      />
                    ))}
                  </List>
                ) : (
                  <p className="nut-slot-empty">Nothing logged</p>
                )}
              </section>
            )
          })}
        </>
      )}

      <AnimatePresence>
        {addingTo && (
          <AddEntrySheet
            key="add-entry"
            slot={addingTo}
            foods={foods}
            recipes={recipes}
            onAdd={newEntries => { onAddEntries(selectedDate, newEntries); setAddingTo(null) }}
            onClose={() => setAddingTo(null)}
          />
        )}
        {editingGoals && (
          <GoalsSheet key="goals" goals={goals} onSave={g => { onSaveGoals(g); setEditingGoals(false) }} onClose={() => setEditingGoals(false)} />
        )}
      </AnimatePresence>
    </div>
  )
}
