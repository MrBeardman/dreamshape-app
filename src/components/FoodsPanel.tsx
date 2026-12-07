import { useState } from 'react'
import type { Food, FoodPortion } from '../types'

interface FoodsPanelProps {
  foods: Food[]
  onSave: (food: Food) => void
  onDelete: (foodId: string) => void
}

const FIELDS = [
  { key: 'caloriesPer100', label: 'Calories (kcal)' },
  { key: 'proteinPer100', label: 'Protein (g)' },
  { key: 'carbsPer100', label: 'Carbs (g)' },
  { key: 'fatPer100', label: 'Fat (g)' },
  { key: 'satFatPer100', label: 'Saturated fat (g)' },
  { key: 'sugarPer100', label: 'Sugar (g)' },
  { key: 'fiberPer100', label: 'Fiber (g)' },
] as const

type FieldKey = typeof FIELDS[number]['key']

const round1 = (n: number) => Math.round(n * 10) / 10

function FoodForm({ initial, onSave, onCancel }: { initial?: Food; onSave: (food: Food) => void; onCancel: () => void }) {
  const [name, setName] = useState(initial?.name ?? '')
  const [brand, setBrand] = useState(initial?.brand ?? '')
  const [unit, setUnit] = useState<'g' | 'ml'>(initial?.unit ?? 'g')
  const [ref, setRef] = useState('100')
  const [vals, setVals] = useState<Record<FieldKey, string>>(() => {
    const o = {} as Record<FieldKey, string>
    for (const { key } of FIELDS) o[key] = initial ? String(initial[key]) : ''
    return o
  })
  const [portions, setPortions] = useState<FoodPortion[]>(initial?.portions ?? [])
  const [pName, setPName] = useState('')
  const [pGrams, setPGrams] = useState('')

  const addPortion = () => {
    if (!pName.trim() || !(Number(pGrams) > 0)) return
    setPortions(prev => [...prev, { name: pName.trim(), grams: Number(pGrams) }])
    setPName('')
    setPGrams('')
  }

  const submit = () => {
    if (!name.trim()) return
    const factor = 100 / (Number(ref) || 100)
    const per = (k: FieldKey) => round1((Number(vals[k]) || 0) * factor)
    onSave({
      id: initial?.id ?? crypto.randomUUID(),
      name: name.trim(),
      brand: brand.trim() || undefined,
      unit,
      caloriesPer100: per('caloriesPer100'),
      proteinPer100: per('proteinPer100'),
      carbsPer100: per('carbsPer100'),
      fatPer100: per('fatPer100'),
      satFatPer100: per('satFatPer100'),
      sugarPer100: per('sugarPer100'),
      fiberPer100: per('fiberPer100'),
      portions: portions.length > 0 ? portions : undefined,
    })
  }

  return (
    <div className="food-search-overlay" onClick={onCancel}>
      <div className="food-search-sheet" onClick={e => e.stopPropagation()}>
        <div className="food-search-header">
          <h3 className="food-search-title">{initial ? 'Edit food' : 'New food'}</h3>
          <button className="food-search-close" onClick={onCancel}>×</button>
        </div>
        <div className="custom-food-form" style={{ overflowY: 'auto' }}>
          <input className="input" placeholder="Name *" value={name} onChange={e => setName(e.target.value)} autoFocus={!initial} />
          <input className="input" placeholder="Brand (optional)" value={brand} onChange={e => setBrand(e.target.value)} />

          <div className="custom-food-ref-row">
            <span className="custom-food-ref-label">Macros are for</span>
            <input className="input custom-food-ref-input" type="number" inputMode="decimal" value={ref} onChange={e => setRef(e.target.value)} />
            <select className="input" value={unit} onChange={e => setUnit(e.target.value as 'g' | 'ml')} style={{ width: 'auto' }}>
              <option value="g">g</option>
              <option value="ml">ml</option>
            </select>
          </div>

          <div className="custom-food-macros-grid">
            {FIELDS.map(({ key, label }) => (
              <div key={key} className="custom-macro-input">
                <label>{label}</label>
                <input className="input" type="number" inputMode="decimal" placeholder="0" value={vals[key]} onChange={e => setVals(v => ({ ...v, [key]: e.target.value }))} />
              </div>
            ))}
          </div>

          <div className="custom-portions-section">
            <span className="custom-portions-label">Portions (optional)</span>
            {portions.length > 0 && (
              <div className="custom-portions-list">
                {portions.map((p, i) => (
                  <div key={i} className="custom-portion-item">
                    <span className="custom-portion-text">{p.name}: {p.grams}{unit}</span>
                    <button className="custom-portion-delete" onClick={() => setPortions(prev => prev.filter((_, j) => j !== i))}>×</button>
                  </div>
                ))}
              </div>
            )}
            <div className="custom-portion-add-row">
              <input className="input" placeholder='e.g. "1 scoop"' value={pName} onChange={e => setPName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') addPortion() }} />
              <input className="input custom-portion-grams-input" type="number" inputMode="decimal" placeholder={unit} value={pGrams} onChange={e => setPGrams(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') addPortion() }} />
              <button className="btn btn-secondary custom-portion-add-btn" onClick={addPortion} disabled={!pName.trim() || !pGrams}>+</button>
            </div>
          </div>

          <button className="btn btn-primary" onClick={submit} disabled={!name.trim()}>Save</button>
        </div>
      </div>
    </div>
  )
}

export default function FoodsPanel({ foods, onSave, onDelete }: FoodsPanelProps) {
  const [editing, setEditing] = useState<Food | 'new' | null>(null)
  const [query, setQuery] = useState('')

  const q = query.trim().toLowerCase()
  const shown = q ? foods.filter(f => `${f.name} ${f.brand ?? ''}`.toLowerCase().includes(q)) : foods

  return (
    <div className="my-foods-content">
      <button className="btn btn-primary my-foods-create-btn" onClick={() => setEditing('new')}>+ New food</button>
      {foods.length > 6 && (
        <div className="food-search-input-row">
          <input className="input food-search-input" placeholder="Filter..." value={query} onChange={e => setQuery(e.target.value)} />
        </div>
      )}
      <div className="food-results-list">
        {shown.length === 0 ? (
          <p className="food-search-hint">{foods.length === 0 ? 'No foods yet. Add the things you eat often.' : 'No match.'}</p>
        ) : shown.map(food => (
          <div key={food.id} className="food-result-item my-food-item">
            <button className="my-food-select" onClick={() => setEditing(food)}>
              <div className="food-result-name">{food.name}{food.brand ? ` · ${food.brand}` : ''}</div>
              <div className="food-result-macros">
                {food.caloriesPer100} kcal · P {food.proteinPer100}g · C {food.carbsPer100}g · F {food.fatPer100}g · fiber {food.fiberPer100}g (per 100{food.unit})
              </div>
              {food.portions && food.portions.length > 0 && (
                <div className="food-result-portions">{food.portions.map(p => `${p.name} (${p.grams}${food.unit})`).join(' · ')}</div>
              )}
            </button>
            <button className="my-food-delete" onClick={() => onDelete(food.id)} title="Delete food">×</button>
          </div>
        ))}
      </div>

      {editing && (
        <FoodForm
          initial={editing === 'new' ? undefined : editing}
          onSave={food => { onSave(food); setEditing(null) }}
          onCancel={() => setEditing(null)}
        />
      )}
    </div>
  )
}
