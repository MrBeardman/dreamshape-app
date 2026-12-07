import type { Macros } from '../../lib/nutrition'

/** "420 kcal, P 31 g, C 40 g, F 12 g" as one quiet caption line. */
export default function MacroLine({ m }: { m: Pick<Macros, 'calories' | 'protein' | 'carbs' | 'fat'> }) {
  return <>{Math.round(m.calories)} kcal · P {m.protein} g · C {m.carbs} g · F {m.fat} g</>
}

export function MacroPreview({ m }: { m: Macros }) {
  const items = [
    { label: 'kcal', value: Math.round(m.calories) },
    { label: 'Protein', value: `${m.protein} g` },
    { label: 'Carbs', value: `${m.carbs} g` },
    { label: 'Fat', value: `${m.fat} g` },
  ]
  return (
    <div className="nut-preview" aria-live="polite">
      {items.map(i => (
        <div key={i.label} className="nut-preview-item">
          <span className="nut-preview-value">{i.value}</span>
          <span className="nut-preview-label">{i.label}</span>
        </div>
      ))}
    </div>
  )
}
