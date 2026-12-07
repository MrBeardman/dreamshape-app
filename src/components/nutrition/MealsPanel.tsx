import { useState } from 'react'
import { AnimatePresence } from 'motion/react'
import { Plus, Trash2 } from 'lucide-react'
import type { Food, Recipe, RecipeItem } from '../../types'
import { recipeMacros } from '../../lib/nutrition'
import Sheet from '../ui/Sheet'
import Button from '../ui/Button'
import { List, ListRow } from '../ui/List'
import MacroLine, { MacroPreview } from './MacroLine'

function MealSheet({ initial, foods, onSave, onDelete, onClose }: {
  initial?: Recipe
  foods: Food[]
  onSave: (r: Recipe) => void
  onDelete?: () => void
  onClose: () => void
}) {
  const [name, setName] = useState(initial?.name ?? '')
  const [items, setItems] = useState<RecipeItem[]>(initial?.items ?? [])
  const [foodId, setFoodId] = useState('')
  const [grams, setGrams] = useState('')

  const picked = foods.find(f => f.id === foodId)

  const addItem = () => {
    const g = Number(grams)
    if (!foodId || !(g > 0)) return
    setItems(prev => [...prev, { foodId, grams: g }])
    setFoodId('')
    setGrams('')
  }

  const totals = recipeMacros({ id: initial?.id ?? '', name, items }, foods)

  return (
    <Sheet
      onClose={onClose}
      title={initial ? 'Edit meal' : 'New meal'}
      tall
      footer={
        <>
          {onDelete && <Button variant="danger" onClick={onDelete}>Delete</Button>}
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            disabled={!name.trim() || items.length === 0}
            onClick={() => onSave({ id: initial?.id ?? crypto.randomUUID(), name: name.trim(), items, notes: initial?.notes })}
          >
            Save
          </Button>
        </>
      }
    >
      <div className="nut-form">
        <div className="form-group">
          <label className="form-label" htmlFor="meal-name">Name</label>
          <input id="meal-name" className="input" placeholder="e.g. Overnight oats" value={name} onChange={e => setName(e.target.value)} autoFocus={!initial} />
        </div>

        <div className="form-group">
          <span className="form-label">Ingredients</span>
          {items.length > 0 && (
            <List label="Ingredients">
              {items.map((it, i) => {
                const f = foods.find(x => x.id === it.foodId)
                return (
                  <ListRow
                    key={`${it.foodId}-${i}`}
                    title={f ? f.name : 'Deleted food'}
                    trail={
                      <>
                        <span className="ds-list-value">{it.grams}</span> {f?.unit ?? 'g'}
                        <Button variant="icon" size="sm" className="icon-danger" aria-label={`Remove ${f?.name ?? 'ingredient'}`} onClick={() => setItems(prev => prev.filter((_, j) => j !== i))}>
                          <Trash2 aria-hidden />
                        </Button>
                      </>
                    }
                  />
                )
              })}
            </List>
          )}
          {foods.length === 0 ? (
            <p className="form-hint">Add foods in the Foods tab first.</p>
          ) : (
            <div className="nut-add-row">
              <select className="input" aria-label="Food" value={foodId} onChange={e => setFoodId(e.target.value)}>
                <option value="">Pick a food</option>
                {foods.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
              <input className="input nut-num" type="number" inputMode="decimal" placeholder={picked?.unit ?? 'g'} aria-label="Amount" value={grams} onChange={e => setGrams(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') addItem() }} />
              <Button variant="secondary" size="sm" icon={<Plus aria-hidden />} onClick={addItem} disabled={!foodId || !grams} aria-label="Add ingredient" />
            </div>
          )}
        </div>

        <MacroPreview m={totals} />
      </div>
    </Sheet>
  )
}

interface Props {
  foods: Food[]
  recipes: Recipe[]
  onSave: (recipe: Recipe) => void
  onDelete: (recipeId: string) => void
}

export default function MealsPanel({ foods, recipes, onSave, onDelete }: Props) {
  const [editing, setEditing] = useState<Recipe | 'new' | null>(null)

  return (
    <div className="nut-panel">
      <div className="nut-panel-head">
        <span />
        <Button variant="secondary" size="sm" icon={<Plus aria-hidden />} onClick={() => setEditing('new')}>New meal</Button>
      </div>

      {recipes.length === 0 ? (
        <p className="exercises-empty">No meals yet. A meal is a set of foods you eat together, like yogurt, muesli and protein powder.</p>
      ) : (
        <List label="Meals" className="stagger">
          {recipes.map(r => (
            <ListRow
              key={r.id}
              title={r.name}
              caption={<MacroLine m={recipeMacros(r, foods)} />}
              onClick={() => setEditing(r)}
            >
              <span className="ds-list-caption">{r.items.map(i => foods.find(f => f.id === i.foodId)?.name).filter(Boolean).join(', ')}</span>
            </ListRow>
          ))}
        </List>
      )}

      <AnimatePresence>
        {editing && (
          <MealSheet
            key="meal-sheet"
            initial={editing === 'new' ? undefined : editing}
            foods={foods}
            onSave={r => { onSave(r); setEditing(null) }}
            onDelete={editing === 'new' ? undefined : () => { onDelete((editing as Recipe).id); setEditing(null) }}
            onClose={() => setEditing(null)}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
