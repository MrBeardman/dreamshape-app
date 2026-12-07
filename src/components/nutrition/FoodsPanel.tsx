import { useState } from 'react'
import { AnimatePresence } from 'motion/react'
import { Plus, Trash2 } from 'lucide-react'
import type { Food, FoodPortion } from '../../types'
import Sheet from '../ui/Sheet'
import Button from '../ui/Button'
import { List, ListRow } from '../ui/List'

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

function FoodSheet({ initial, onSave, onDelete, onClose }: { initial?: Food; onSave: (food: Food) => void; onDelete?: () => void; onClose: () => void }) {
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
    <Sheet
      onClose={onClose}
      title={initial ? 'Edit food' : 'New food'}
      tall
      footer={
        <>
          {onDelete && <Button variant="danger" onClick={onDelete}>Delete</Button>}
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={submit} disabled={!name.trim()}>Save</Button>
        </>
      }
    >
      <div className="nut-form">
        <div className="form-group">
          <label className="form-label" htmlFor="food-name">Name</label>
          <input id="food-name" className="input" placeholder="e.g. Skyr, plain" value={name} onChange={e => setName(e.target.value)} autoFocus={!initial} />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="food-brand">Brand <span className="form-label-hint">(optional)</span></label>
          <input id="food-brand" className="input" value={brand} onChange={e => setBrand(e.target.value)} />
        </div>

        <div className="form-group">
          <span className="form-label">Values on the label are for</span>
          <div className="nut-ref-row">
            <input className="input" type="number" inputMode="decimal" aria-label="Reference amount" value={ref} onChange={e => setRef(e.target.value)} />
            <select className="input" aria-label="Unit" value={unit} onChange={e => setUnit(e.target.value as 'g' | 'ml')}>
              <option value="g">g</option>
              <option value="ml">ml</option>
            </select>
          </div>
          <p className="form-hint">Saved as per 100 {unit}, so you can enter them straight from a label.</p>
        </div>

        <div className="nut-grid">
          {FIELDS.map(({ key, label }) => (
            <div key={key} className="form-group">
              <label className="form-label" htmlFor={`food-${key}`}>{label}</label>
              <input id={`food-${key}`} className="input" type="number" inputMode="decimal" placeholder="0" value={vals[key]} onChange={e => setVals(v => ({ ...v, [key]: e.target.value }))} />
            </div>
          ))}
        </div>

        <div className="form-group">
          <span className="form-label">Portions <span className="form-label-hint">(optional, e.g. 1 scoop)</span></span>
          {portions.length > 0 && (
            <List label="Portions">
              {portions.map((p, i) => (
                <ListRow
                  key={`${p.name}-${i}`}
                  title={p.name}
                  trail={
                    <>
                      <span className="ds-list-value">{p.grams}</span> {unit}
                      <Button variant="icon" size="sm" className="icon-danger" aria-label={`Remove ${p.name}`} onClick={() => setPortions(prev => prev.filter((_, j) => j !== i))}>
                        <Trash2 aria-hidden />
                      </Button>
                    </>
                  }
                />
              ))}
            </List>
          )}
          <div className="nut-add-row">
            <input className="input" placeholder="Name" aria-label="Portion name" value={pName} onChange={e => setPName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') addPortion() }} />
            <input className="input nut-num" type="number" inputMode="decimal" placeholder={unit} aria-label="Portion size" value={pGrams} onChange={e => setPGrams(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') addPortion() }} />
            <Button variant="secondary" size="sm" icon={<Plus aria-hidden />} onClick={addPortion} disabled={!pName.trim() || !pGrams} aria-label="Add portion" />
          </div>
        </div>
      </div>
    </Sheet>
  )
}

interface Props {
  foods: Food[]
  onSave: (food: Food) => void
  onDelete: (foodId: string) => void
}

export default function FoodsPanel({ foods, onSave, onDelete }: Props) {
  const [editing, setEditing] = useState<Food | 'new' | null>(null)
  const [query, setQuery] = useState('')

  const q = query.trim().toLowerCase()
  const shown = q ? foods.filter(f => `${f.name} ${f.brand ?? ''}`.toLowerCase().includes(q)) : foods

  return (
    <div className="nut-panel">
      <div className="nut-panel-head">
        {foods.length > 6
          ? <input type="search" className="input" placeholder="Filter foods" aria-label="Filter foods" value={query} onChange={e => setQuery(e.target.value)} />
          : <span />}
        <Button variant="secondary" size="sm" icon={<Plus aria-hidden />} onClick={() => setEditing('new')}>New food</Button>
      </div>

      {shown.length === 0 ? (
        <p className="exercises-empty">{foods.length === 0 ? 'No foods yet. Add the things you eat often, then combine them into meals.' : 'No match.'}</p>
      ) : (
        <List label="Foods" className="stagger">
          {shown.map(f => (
            <ListRow
              key={f.id}
              title={f.brand ? `${f.name} · ${f.brand}` : f.name}
              caption={<>{f.caloriesPer100} kcal · P {f.proteinPer100} · C {f.carbsPer100} · F {f.fatPer100} · fiber {f.fiberPer100} per 100 {f.unit}</>}
              onClick={() => setEditing(f)}
            />
          ))}
        </List>
      )}

      <AnimatePresence>
        {editing && (
          <FoodSheet
            key="food-sheet"
            initial={editing === 'new' ? undefined : editing}
            onSave={food => { onSave(food); setEditing(null) }}
            onDelete={editing === 'new' ? undefined : () => { onDelete((editing as Food).id); setEditing(null) }}
            onClose={() => setEditing(null)}
          />
        )}
      </AnimatePresence>
    </div>
  )
}

