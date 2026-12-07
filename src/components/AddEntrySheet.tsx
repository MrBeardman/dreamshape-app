import { useMemo, useState } from 'react'
import type { Food, Recipe, LogEntry, MealSlot } from '../types'
import { SLOTS, macrosFor, makeEntry, recipeEntries, recipeMacros } from '../lib/nutrition'

interface AddEntrySheetProps {
  slot: MealSlot
  foods: Food[]
  recipes: Recipe[]
  onAdd: (entries: LogEntry[]) => void
  onClose: () => void
}

type Picked = { kind: 'food'; food: Food } | { kind: 'recipe'; recipe: Recipe }

export default function AddEntrySheet({ slot, foods, recipes, onAdd, onClose }: AddEntrySheetProps) {
  const [tab, setTab] = useState<'foods' | 'meals'>(foods.length === 0 && recipes.length > 0 ? 'meals' : 'foods')
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState<Picked | null>(null)
  const [amount, setAmount] = useState('100')

  const slotLabel = SLOTS.find(s => s.key === slot)?.label ?? slot

  const filteredFoods = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q ? foods.filter(f => `${f.name} ${f.brand ?? ''}`.toLowerCase().includes(q)) : foods
  }, [foods, query])

  const filteredRecipes = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q ? recipes.filter(r => r.name.toLowerCase().includes(q)) : recipes
  }, [recipes, query])

  const pickFood = (food: Food) => {
    setPicked({ kind: 'food', food })
    setAmount(String(food.portions?.[0]?.grams ?? (food.unit === 'ml' ? 250 : 100)))
  }

  const pickRecipe = (recipe: Recipe) => {
    setPicked({ kind: 'recipe', recipe })
    setAmount('1')
  }

  const num = parseFloat(amount) || 0

  const handleAdd = () => {
    if (!picked || num <= 0) return
    if (picked.kind === 'food') onAdd([makeEntry(picked.food, num, slot)])
    else onAdd(recipeEntries(picked.recipe, foods, slot, num))
  }

  const preview = picked
    ? picked.kind === 'food'
      ? macrosFor(picked.food, num)
      : recipeMacros(picked.recipe, foods, num)
    : null

  return (
    <div className="food-search-overlay" onClick={onClose}>
      <div className="food-search-sheet" onClick={e => e.stopPropagation()}>
        <div className="food-search-header">
          <h3 className="food-search-title">{picked ? 'Set amount' : `Add to ${slotLabel}`}</h3>
          <button className="food-search-close" onClick={onClose}>×</button>
        </div>

        {picked ? (
          <div className="food-grams-screen">
            <div className="food-selected-info">
              <div className="food-selected-name">{picked.kind === 'food' ? picked.food.name : picked.recipe.name}</div>
              {picked.kind === 'food' && picked.food.brand && <div className="food-selected-brand">{picked.food.brand}</div>}
              {picked.kind === 'food' ? (
                <div className="food-per100g">
                  Per 100{picked.food.unit}: {picked.food.caloriesPer100} kcal · P {picked.food.proteinPer100}g · C {picked.food.carbsPer100}g · F {picked.food.fatPer100}g
                </div>
              ) : (
                <div className="food-per100g">
                  {picked.recipe.items.map(i => {
                    const f = foods.find(x => x.id === i.foodId)
                    return f ? `${f.name} ${Math.round(i.grams * (num || 1))}${f.unit}` : null
                  }).filter(Boolean).join(' · ')}
                </div>
              )}
            </div>

            {picked.kind === 'food' && picked.food.portions && picked.food.portions.length > 0 && (
              <div className="portion-chips-section">
                <span className="portion-chips-label">Quick portions</span>
                <div className="portion-chips">
                  {picked.food.portions.map(p => (
                    <button key={p.name} className={`portion-chip${num === p.grams ? ' active' : ''}`} onClick={() => setAmount(String(p.grams))}>
                      {p.name}
                      <span className="portion-chip-grams">{p.grams}{picked.food.unit}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="food-grams-input-row">
              <label className="food-grams-label">{picked.kind === 'food' ? 'Amount' : 'Servings'}</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <input className="input food-grams-input" type="number" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} autoFocus />
                <span style={{ fontSize: 'var(--text-base)', color: 'var(--text-tertiary)', flexShrink: 0 }}>
                  {picked.kind === 'food' ? picked.food.unit : '×'}
                </span>
              </div>
            </div>

            {preview && (
              <div className="food-macros-preview">
                <div className="macro-preview-item macro-calories"><span className="macro-preview-val">{Math.round(preview.calories)}</span><span className="macro-preview-label">kcal</span></div>
                <div className="macro-preview-item"><span className="macro-preview-val">{preview.protein}g</span><span className="macro-preview-label">Protein</span></div>
                <div className="macro-preview-item"><span className="macro-preview-val">{preview.carbs}g</span><span className="macro-preview-label">Carbs</span></div>
                <div className="macro-preview-item"><span className="macro-preview-val">{preview.fat}g</span><span className="macro-preview-label">Fat</span></div>
              </div>
            )}

            <div className="food-grams-actions">
              <button className="btn btn-secondary" onClick={() => setPicked(null)}>Back</button>
              <button className="btn btn-primary" onClick={handleAdd} disabled={num <= 0}>Add</button>
            </div>
          </div>
        ) : (
          <>
            <div className="food-search-tabs">
              <button className={`food-tab ${tab === 'foods' ? 'active' : ''}`} onClick={() => setTab('foods')}>Foods</button>
              <button className={`food-tab ${tab === 'meals' ? 'active' : ''}`} onClick={() => setTab('meals')}>Meals</button>
            </div>

            <div className="food-search-input-row">
              <input className="input food-search-input" placeholder={tab === 'foods' ? 'Filter your foods...' : 'Filter your meals...'} value={query} onChange={e => setQuery(e.target.value)} />
            </div>

            <div className="food-results-list">
              {tab === 'foods' ? (
                filteredFoods.length === 0 ? (
                  <p className="food-search-hint">{foods.length === 0 ? 'No saved foods yet. Add some in the Foods tab.' : 'No match.'}</p>
                ) : filteredFoods.map(food => (
                  <button key={food.id} className="food-result-item" onClick={() => pickFood(food)}>
                    <div className="food-result-name">{food.name}</div>
                    {food.brand && <div className="food-result-brand">{food.brand}</div>}
                    <div className="food-result-macros">
                      {food.caloriesPer100} kcal · P {food.proteinPer100}g · C {food.carbsPer100}g · F {food.fatPer100}g (per 100{food.unit})
                    </div>
                  </button>
                ))
              ) : (
                filteredRecipes.length === 0 ? (
                  <p className="food-search-hint">{recipes.length === 0 ? 'No meals yet. Build one in the Meals tab.' : 'No match.'}</p>
                ) : filteredRecipes.map(recipe => {
                  const m = recipeMacros(recipe, foods)
                  return (
                    <button key={recipe.id} className="food-result-item" onClick={() => pickRecipe(recipe)}>
                      <div className="food-result-name">{recipe.name}</div>
                      <div className="food-result-macros">{m.calories} kcal · P {m.protein}g · C {m.carbs}g · F {m.fat}g</div>
                    </button>
                  )
                })
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
