import { useMemo, useState } from 'react'
import type { Food, Recipe, LogEntry, MealSlot, NutritionLog, NutritionGoals } from '../types'
import { DEFAULT_GOALS, SLOTS, sumMacros } from '../lib/nutrition'
import { todayISO } from '../lib/habits'
import AddEntrySheet from './AddEntrySheet'
import FoodsPanel from './FoodsPanel'
import RecipesPanel from './RecipesPanel'

interface NutritionViewProps {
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

function formatDateLabel(dateStr: string) {
  return new Date(dateStr + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })
}

function shiftDate(dateStr: string, dir: -1 | 1) {
  const d = new Date(dateStr + 'T00:00:00')
  d.setDate(d.getDate() + dir)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

const GOAL_FIELDS: Array<{ key: keyof NutritionGoals; label: string }> = [
  { key: 'calories', label: 'Calories (kcal)' },
  { key: 'protein', label: 'Protein (g)' },
  { key: 'carbs', label: 'Carbs (g)' },
  { key: 'fat', label: 'Fat (g)' },
  { key: 'satFat', label: 'Saturated fat max (g)' },
  { key: 'fiber', label: 'Fiber min (g)' },
]

export default function NutritionView({
  foods, recipes, nutritionLogs, goals: savedGoals,
  onAddEntries, onDeleteEntry, onSaveFood, onDeleteFood, onSaveRecipe, onDeleteRecipe, onSaveGoals,
}: NutritionViewProps) {
  const [tab, setTab] = useState<'log' | 'foods' | 'meals'>('log')
  const [selectedDate, setSelectedDate] = useState(todayISO)
  const [addingTo, setAddingTo] = useState<MealSlot | null>(null)
  const [editingGoals, setEditingGoals] = useState(false)
  const [goalDraft, setGoalDraft] = useState<Record<string, string>>({})

  const goals = savedGoals ?? DEFAULT_GOALS
  const isToday = selectedDate === todayISO()
  const log = useMemo(() => nutritionLogs.find(l => l.date === selectedDate), [nutritionLogs, selectedDate])
  const entries = log?.entries ?? []
  const totals = useMemo(() => sumMacros(entries), [entries])

  const r = 52
  const circumference = 2 * Math.PI * r
  const calPct = goals.calories ? Math.min(totals.calories / goals.calories, 1) : 0

  const bars = [
    { label: 'Protein', val: totals.protein, goal: goals.protein, color: '#4ade80', limit: false },
    { label: 'Carbs', val: totals.carbs, goal: goals.carbs, color: '#60a5fa', limit: false },
    { label: 'Fat', val: totals.fat, goal: goals.fat, color: '#f97316', limit: false },
    { label: 'Sat. fat', val: totals.satFat, goal: goals.satFat, color: '#f87171', limit: true },
    { label: 'Fiber', val: totals.fiber, goal: goals.fiber, color: '#c084fc', limit: false },
  ]

  const startEditGoals = () => {
    setGoalDraft(Object.fromEntries(GOAL_FIELDS.map(({ key }) => [key, String(goals[key])])))
    setEditingGoals(true)
  }

  const saveGoals = () => {
    const next = { ...goals }
    for (const { key } of GOAL_FIELDS) next[key] = Number(goalDraft[key]) || goals[key]
    onSaveGoals(next)
    setEditingGoals(false)
  }

  return (
    <div className="nutrition-view">
      <div className="nutrition-header">
        <h1 className="view-title">Nutrition</h1>
      </div>

      <div className="food-search-tabs">
        <button className={`food-tab ${tab === 'log' ? 'active' : ''}`} onClick={() => setTab('log')}>Log</button>
        <button className={`food-tab ${tab === 'foods' ? 'active' : ''}`} onClick={() => setTab('foods')}>Foods</button>
        <button className={`food-tab ${tab === 'meals' ? 'active' : ''}`} onClick={() => setTab('meals')}>Meals</button>
      </div>

      {tab === 'foods' && <FoodsPanel foods={foods} onSave={onSaveFood} onDelete={onDeleteFood} />}
      {tab === 'meals' && <RecipesPanel foods={foods} recipes={recipes} onSave={onSaveRecipe} onDelete={onDeleteRecipe} />}

      {tab === 'log' && (
        <>
          <div className="nutrition-date-nav">
            <button className="date-nav-btn" onClick={() => setSelectedDate(d => shiftDate(d, -1))} aria-label="Previous day">
              <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M13 5l-5 5 5 5" /></svg>
            </button>
            <div className="date-nav-center">
              <span className="date-nav-label">{isToday ? 'Today' : formatDateLabel(selectedDate)}</span>
              {!isToday && <button className="date-nav-today-btn" onClick={() => setSelectedDate(todayISO())}>Back to Today</button>}
            </div>
            <button className="date-nav-btn" onClick={() => setSelectedDate(d => shiftDate(d, 1))} aria-label="Next day">
              <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M7 5l5 5-5 5" /></svg>
            </button>
          </div>

          <div className="nutrition-summary-card">
            <div className="nutrition-cal-ring-section">
              <svg className="cal-ring-svg" viewBox="0 0 130 130">
                <circle className="cal-ring-bg" cx="65" cy="65" r={r} />
                <circle className="cal-ring-fill" cx="65" cy="65" r={r} strokeDasharray={circumference} strokeDashoffset={circumference * (1 - calPct)} />
              </svg>
              <div className="cal-ring-center">
                <span className="cal-ring-number">{totals.calories}</span>
                <span className="cal-ring-unit">kcal</span>
                <span className="cal-ring-goal">of {goals.calories}</span>
              </div>
            </div>
            <div className="nutrition-macro-bars">
              {bars.map(({ label, val, goal, color, limit }) => (
                <div key={label} className="macro-bar-row">
                  <span className="macro-bar-label">{label}</span>
                  <div className="macro-bar-track">
                    <div className="macro-bar-fill" style={{ width: `${goal ? Math.min((val / goal) * 100, 100) : 0}%`, background: limit && val > goal ? '#ef4444' : color }} />
                  </div>
                  <span className="macro-bar-value">{val}g / {goal}g</span>
                </div>
              ))}
            </div>
          </div>

          {SLOTS.map(({ key, label }) => {
            const slotEntries = entries.filter(e => e.slot === key)
            const slotCals = Math.round(slotEntries.reduce((s, e) => s + e.calories, 0))
            return (
              <div key={key} className="meal-section">
                <div className="meal-section-header">
                  <div className="meal-title-group">
                    <span className="meal-name">{label}</span>
                    {slotEntries.length > 0 && <span className="meal-cal-badge">{slotCals} kcal</span>}
                  </div>
                  <button className="meal-add-btn" onClick={() => setAddingTo(key)}>+ Add</button>
                </div>
                {slotEntries.length > 0 ? (
                  <div className="meal-entry-list">
                    {slotEntries.map(entry => (
                      <div key={entry.id} className="meal-entry">
                        <div className="meal-entry-info">
                          <span className="meal-entry-name">{entry.foodName}{entry.recipeName ? ` · ${entry.recipeName}` : ''}</span>
                          <span className="meal-entry-meta">
                            {entry.grams}g · {Math.round(entry.calories)} kcal · P {entry.protein}g · C {entry.carbs}g · F {entry.fat}g
                          </span>
                        </div>
                        <button className="meal-entry-delete" onClick={() => onDeleteEntry(selectedDate, entry.id)} title="Remove entry">
                          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l8 8M14 6l-8 8" /></svg>
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="meal-empty-row"><span className="meal-empty-text">Nothing logged</span></div>
                )}
              </div>
            )
          })}

          <div className="meal-section">
            <div className="meal-section-header">
              <span className="meal-name">Daily targets</span>
              {!editingGoals && <button className="meal-add-btn" onClick={startEditGoals}>Edit</button>}
            </div>
            {editingGoals && (
              <div className="custom-food-form">
                <div className="custom-food-macros-grid">
                  {GOAL_FIELDS.map(({ key, label }) => (
                    <div key={key} className="custom-macro-input">
                      <label>{label}</label>
                      <input className="input" type="number" inputMode="decimal" value={goalDraft[key] ?? ''} onChange={e => setGoalDraft(d => ({ ...d, [key]: e.target.value }))} />
                    </div>
                  ))}
                </div>
                <div className="food-grams-actions">
                  <button className="btn btn-secondary" onClick={() => setEditingGoals(false)}>Cancel</button>
                  <button className="btn btn-primary" onClick={saveGoals}>Save</button>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {addingTo && (
        <AddEntrySheet
          slot={addingTo}
          foods={foods}
          recipes={recipes}
          onAdd={newEntries => { onAddEntries(selectedDate, newEntries); setAddingTo(null) }}
          onClose={() => setAddingTo(null)}
        />
      )}
    </div>
  )
}
