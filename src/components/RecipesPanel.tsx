import { useState } from 'react'
import type { Food, Recipe, RecipeItem } from '../types'
import { recipeMacros } from '../lib/nutrition'

interface RecipesPanelProps {
  foods: Food[]
  recipes: Recipe[]
  onSave: (recipe: Recipe) => void
  onDelete: (recipeId: string) => void
}

function RecipeEditor({ initial, foods, onSave, onCancel }: { initial?: Recipe; foods: Food[]; onSave: (r: Recipe) => void; onCancel: () => void }) {
  const [name, setName] = useState(initial?.name ?? '')
  const [items, setItems] = useState<RecipeItem[]>(initial?.items ?? [])
  const [foodId, setFoodId] = useState('')
  const [grams, setGrams] = useState('')

  const addItem = () => {
    const g = Number(grams)
    if (!foodId || !(g > 0)) return
    setItems(prev => [...prev, { foodId, grams: g }])
    setFoodId('')
    setGrams('')
  }

  const draft: Recipe = { id: initial?.id ?? '', name, items }
  const totals = recipeMacros(draft, foods)

  return (
    <div className="food-search-overlay" onClick={onCancel}>
      <div className="food-search-sheet" onClick={e => e.stopPropagation()}>
        <div className="food-search-header">
          <h3 className="food-search-title">{initial ? 'Edit meal' : 'New meal'}</h3>
          <button className="food-search-close" onClick={onCancel}>×</button>
        </div>
        <div className="custom-food-form" style={{ overflowY: 'auto' }}>
          <input className="input" placeholder='Meal name * (e.g. "Overnight oats")' value={name} onChange={e => setName(e.target.value)} autoFocus={!initial} />

          <div className="custom-portions-section">
            <span className="custom-portions-label">Ingredients</span>
            {items.length > 0 && (
              <div className="custom-portions-list">
                {items.map((it, i) => {
                  const f = foods.find(x => x.id === it.foodId)
                  return (
                    <div key={i} className="custom-portion-item">
                      <span className="custom-portion-text">{f ? f.name : '(deleted food)'}: {it.grams}{f?.unit ?? 'g'}</span>
                      <button className="custom-portion-delete" onClick={() => setItems(prev => prev.filter((_, j) => j !== i))}>×</button>
                    </div>
                  )
                })}
              </div>
            )}
            <div className="custom-portion-add-row">
              <select className="input" value={foodId} onChange={e => setFoodId(e.target.value)}>
                <option value="">Pick a food...</option>
                {foods.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
              <input className="input custom-portion-grams-input" type="number" inputMode="decimal" placeholder="g" value={grams} onChange={e => setGrams(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') addItem() }} />
              <button className="btn btn-secondary custom-portion-add-btn" onClick={addItem} disabled={!foodId || !grams}>+</button>
            </div>
            {foods.length === 0 && <p className="food-search-hint">Add foods in the Foods tab first.</p>}
          </div>

          <div className="food-macros-preview">
            <div className="macro-preview-item macro-calories"><span className="macro-preview-val">{totals.calories}</span><span className="macro-preview-label">kcal</span></div>
            <div className="macro-preview-item"><span className="macro-preview-val">{totals.protein}g</span><span className="macro-preview-label">Protein</span></div>
            <div className="macro-preview-item"><span className="macro-preview-val">{totals.carbs}g</span><span className="macro-preview-label">Carbs</span></div>
            <div className="macro-preview-item"><span className="macro-preview-val">{totals.fat}g</span><span className="macro-preview-label">Fat</span></div>
          </div>

          <button
            className="btn btn-primary"
            disabled={!name.trim() || items.length === 0}
            onClick={() => onSave({ id: initial?.id ?? crypto.randomUUID(), name: name.trim(), items, notes: initial?.notes })}
          >
            Save
          </button>
        </div>
      </div>
    </div>
  )
}

export default function RecipesPanel({ foods, recipes, onSave, onDelete }: RecipesPanelProps) {
  const [editing, setEditing] = useState<Recipe | 'new' | null>(null)

  return (
    <div className="my-foods-content">
      <button className="btn btn-primary my-foods-create-btn" onClick={() => setEditing('new')}>+ New meal</button>
      <div className="food-results-list">
        {recipes.length === 0 ? (
          <p className="food-search-hint">No meals yet. A meal is a set of foods you eat together, like yogurt + muesli + protein powder.</p>
        ) : recipes.map(recipe => {
          const m = recipeMacros(recipe, foods)
          return (
            <div key={recipe.id} className="food-result-item my-food-item">
              <button className="my-food-select" onClick={() => setEditing(recipe)}>
                <div className="food-result-name">{recipe.name}</div>
                <div className="food-result-macros">{m.calories} kcal · P {m.protein}g · C {m.carbs}g · F {m.fat}g</div>
                <div className="food-result-portions">
                  {recipe.items.map(i => foods.find(f => f.id === i.foodId)?.name).filter(Boolean).join(' · ')}
                </div>
              </button>
              <button className="my-food-delete" onClick={() => onDelete(recipe.id)} title="Delete meal">×</button>
            </div>
          )
        })}
      </div>

      {editing && (
        <RecipeEditor
          initial={editing === 'new' ? undefined : editing}
          foods={foods}
          onSave={r => { onSave(r); setEditing(null) }}
          onCancel={() => setEditing(null)}
        />
      )}
    </div>
  )
}
