import { useMemo, useState } from 'react'
import type { Food, Recipe, LogEntry, MealSlot } from '../../types'
import { SLOTS, macrosFor, makeEntry, recipeEntries, recipeMacros } from '../../lib/nutrition'
import Sheet from '../ui/Sheet'
import Button from '../ui/Button'
import Segmented from '../ui/Segmented'
import { List, ListRow } from '../ui/List'
import MacroLine, { MacroPreview } from './MacroLine'

interface Props {
  slot: MealSlot
  foods: Food[]
  recipes: Recipe[]
  onAdd: (entries: LogEntry[]) => void
  onClose: () => void
}

type Picked = { kind: 'food'; food: Food } | { kind: 'recipe'; recipe: Recipe }

export default function AddEntrySheet({ slot, foods, recipes, onAdd, onClose }: Props) {
  const [tab, setTab] = useState<'foods' | 'meals'>(foods.length === 0 && recipes.length > 0 ? 'meals' : 'foods')
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState<Picked | null>(null)
  const [amount, setAmount] = useState('100')

  const slotLabel = SLOTS.find(s => s.key === slot)?.label ?? slot
  const q = query.trim().toLowerCase()
  const shownFoods = useMemo(() => q ? foods.filter(f => `${f.name} ${f.brand ?? ''}`.toLowerCase().includes(q)) : foods, [foods, q])
  const shownRecipes = useMemo(() => q ? recipes.filter(r => r.name.toLowerCase().includes(q)) : recipes, [recipes, q])

  const num = parseFloat(amount) || 0
  const preview = picked
    ? picked.kind === 'food' ? macrosFor(picked.food, num) : recipeMacros(picked.recipe, foods, num)
    : null

  const pickFood = (food: Food) => {
    setPicked({ kind: 'food', food })
    setAmount(String(food.portions?.[0]?.grams ?? (food.unit === 'ml' ? 250 : 100)))
  }
  const pickRecipe = (recipe: Recipe) => { setPicked({ kind: 'recipe', recipe }); setAmount('1') }

  const add = () => {
    if (!picked || num <= 0) return
    onAdd(picked.kind === 'food' ? [makeEntry(picked.food, num, slot)] : recipeEntries(picked.recipe, foods, slot, num))
  }

  return (
    <Sheet
      onClose={onClose}
      title={picked ? (picked.kind === 'food' ? picked.food.name : picked.recipe.name) : `Add to ${slotLabel.toLowerCase()}`}
      footer={picked ? (
        <>
          <Button variant="secondary" onClick={() => setPicked(null)}>Back</Button>
          <Button variant="primary" onClick={add} disabled={num <= 0}>Add</Button>
        </>
      ) : undefined}
    >
      {picked ? (
        <div className="nut-form">
          {picked.kind === 'food' ? (
            <p className="form-hint">
              {picked.food.brand ? `${picked.food.brand}. ` : ''}Per 100 {picked.food.unit}: {picked.food.caloriesPer100} kcal, P {picked.food.proteinPer100} g, C {picked.food.carbsPer100} g, F {picked.food.fatPer100} g.
            </p>
          ) : (
            <p className="form-hint">
              {picked.recipe.items.map(i => {
                const f = foods.find(x => x.id === i.foodId)
                return f ? `${f.name} ${Math.round(i.grams * (num || 1))} ${f.unit}` : null
              }).filter(Boolean).join(', ')}
            </p>
          )}

          {picked.kind === 'food' && picked.food.portions && picked.food.portions.length > 0 && (
            <div className="exercises-filter-row">
              {picked.food.portions.map(p => (
                <button key={p.name} type="button" className={`filter-chip${num === p.grams ? ' active' : ''}`} onClick={() => setAmount(String(p.grams))}>
                  {p.name} · {p.grams} {picked.food.unit}
                </button>
              ))}
            </div>
          )}

          <div className="form-group">
            <label className="form-label" htmlFor="nut-amount">{picked.kind === 'food' ? `Amount (${picked.food.unit})` : 'Servings'}</label>
            <input id="nut-amount" className="input" type="number" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} autoFocus />
          </div>

          {preview && <MacroPreview m={preview} />}
        </div>
      ) : (
        <div className="nut-form">
          <Segmented
            id="nut-add-tab"
            ariaLabel="Foods or meals"
            options={[{ value: 'foods', label: 'Foods' }, { value: 'meals', label: 'Meals' }]}
            value={tab}
            onChange={setTab}
          />
          <input type="search" className="input" placeholder={tab === 'foods' ? 'Filter your foods' : 'Filter your meals'} aria-label="Filter" value={query} onChange={e => setQuery(e.target.value)} />

          {tab === 'foods' ? (
            shownFoods.length === 0 ? (
              <p className="exercises-empty">{foods.length === 0 ? 'No saved foods yet. Add some in the Foods tab.' : 'No match.'}</p>
            ) : (
              <List label="Foods">
                {shownFoods.map(f => (
                  <ListRow key={f.id} title={f.brand ? `${f.name} · ${f.brand}` : f.name} caption={<>{f.caloriesPer100} kcal · P {f.proteinPer100} g per 100 {f.unit}</>} onClick={() => pickFood(f)} />
                ))}
              </List>
            )
          ) : shownRecipes.length === 0 ? (
            <p className="exercises-empty">{recipes.length === 0 ? 'No meals yet. Build one in the Meals tab.' : 'No match.'}</p>
          ) : (
            <List label="Meals">
              {shownRecipes.map(r => (
                <ListRow key={r.id} title={r.name} caption={<MacroLine m={recipeMacros(r, foods)} />} onClick={() => pickRecipe(r)} />
              ))}
            </List>
          )}
        </div>
      )}
    </Sheet>
  )
}
