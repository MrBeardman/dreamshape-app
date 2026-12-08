import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import Sheet from './ui/Sheet'
import Button from './ui/Button'
import Segmented from './ui/Segmented'
import { List, ListRow } from './ui/List'
import type { BodyMeasurement } from '../types'

interface Props {
  entries: BodyMeasurement[]
  onSave: (entry: BodyMeasurement) => void
  onDelete: (id: string) => void
  onClose: () => void
}

type Kind = 'manual' | 'inbody'

function todayISO(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const num = (v: string): number | undefined => {
  const n = parseFloat(v.replace(',', '.'))
  return Number.isFinite(n) && n >= 0 ? n : undefined
}

function summary(e: BodyMeasurement): string {
  const parts: string[] = []
  if (e.waistCm != null) parts.push(`waist ${e.waistCm} cm`)
  if (e.weightKg != null) parts.push(`${e.weightKg} kg`)
  if (e.bodyFatPct != null) parts.push(`${e.bodyFatPct}% fat`)
  if (e.muscleKg != null) parts.push(`${e.muscleKg} kg muscle`)
  if (e.visceralFat != null) parts.push(`visceral ${e.visceralFat}`)
  return parts.join(', ')
}

export default function MeasurementsSheet({ entries, onSave, onDelete, onClose }: Props) {
  const [kind, setKind] = useState<Kind>('manual')
  const [date, setDate] = useState(todayISO())
  const [waist, setWaist] = useState('')
  const [weight, setWeight] = useState('')
  const [fat, setFat] = useState('')
  const [muscle, setMuscle] = useState('')
  const [visceral, setVisceral] = useState('')
  const [notes, setNotes] = useState('')

  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date))

  const values = kind === 'manual'
    ? { waistCm: num(waist) }
    : { weightKg: num(weight), bodyFatPct: num(fat), muscleKg: num(muscle), visceralFat: num(visceral), waistCm: num(waist) }
  const hasValue = Object.values(values).some(v => v !== undefined)

  const save = () => {
    if (!hasValue) return
    const clean = Object.fromEntries(Object.entries(values).filter(([, v]) => v !== undefined))
    onSave({ id: crypto.randomUUID(), date, source: kind, ...clean, ...(notes.trim() ? { notes: notes.trim() } : {}) })
    setWaist(''); setWeight(''); setFat(''); setMuscle(''); setVisceral(''); setNotes('')
  }

  // Compare like with like: the previous entry of the same kind that has the same measure.
  const latestWaist = [...sorted].reverse().filter(e => e.waistCm != null)
  const waistNow = latestWaist[0]?.waistCm
  const waistFirst = latestWaist[latestWaist.length - 1]?.waistCm
  const scans = sorted.filter(e => e.source === 'inbody')

  return (
    <Sheet onClose={onClose} title="Body measurements" tall className="progress-sheet-panel">
      {waistNow != null && (
        <div className="progress-sheet-header">
          <div className="progress-sheet-pr">{waistNow} cm waist</div>
        </div>
      )}
      {latestWaist.length >= 2 && waistFirst != null && waistNow != null && (
        <p className="form-hint">
          {waistNow === waistFirst ? 'Unchanged' : `${waistNow < waistFirst ? '▼' : '▲'} ${Math.abs(Math.round((waistNow - waistFirst) * 10) / 10)} cm`} since your first entry.
        </p>
      )}
      {scans.length >= 2 && (
        <p className="form-hint">
          Last scan vs first: {scans[scans.length - 1].bodyFatPct ?? '?'}% fat (was {scans[0].bodyFatPct ?? '?'}%), {scans[scans.length - 1].muscleKg ?? '?'} kg muscle (was {scans[0].muscleKg ?? '?'}).
        </p>
      )}

      <div className="nut-form">
        <Segmented
          id="body-kind"
          ariaLabel="Measurement type"
          options={[{ value: 'manual', label: 'Waist' }, { value: 'inbody', label: 'InBody scan' }]}
          value={kind}
          onChange={setKind}
        />
        <div className="form-group">
          <label className="form-label" htmlFor="bm-date">Date</label>
          <input id="bm-date" className="input" type="date" value={date} max={todayISO()} onChange={e => e.target.value && setDate(e.target.value)} />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="bm-waist">Waist at the navel (cm)</label>
          <input id="bm-waist" className="input" type="number" inputMode="decimal" value={waist} onChange={e => setWaist(e.target.value)} />
        </div>
        {kind === 'inbody' && (
          <>
            <div className="form-group">
              <label className="form-label" htmlFor="bm-weight">Weight (kg)</label>
              <input id="bm-weight" className="input" type="number" inputMode="decimal" value={weight} onChange={e => setWeight(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="bm-fat">Body fat (%)</label>
              <input id="bm-fat" className="input" type="number" inputMode="decimal" value={fat} onChange={e => setFat(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="bm-muscle">Skeletal muscle mass (kg)</label>
              <input id="bm-muscle" className="input" type="number" inputMode="decimal" value={muscle} onChange={e => setMuscle(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="bm-visceral">Visceral fat level</label>
              <input id="bm-visceral" className="input" type="number" inputMode="decimal" value={visceral} onChange={e => setVisceral(e.target.value)} />
            </div>
          </>
        )}
        <div className="form-group">
          <label className="form-label" htmlFor="bm-notes">Note (optional)</label>
          <input id="bm-notes" className="input" type="text" placeholder={kind === 'inbody' ? 'e.g. fasted, morning' : ''} value={notes} onChange={e => setNotes(e.target.value)} />
        </div>
        <Button variant="primary" onClick={save} disabled={!hasValue}>Save</Button>
      </div>

      {sorted.length === 0 ? (
        <div className="progress-sheet-empty">
          <p>No measurements yet.</p>
          <p>Measure your waist about once a month, and add each InBody scan here.</p>
        </div>
      ) : (
        <>
          <h4 className="progress-sessions-title">History</h4>
          <List label="Measurement history">
            {[...sorted].reverse().slice(0, 20).map(e => (
              <ListRow
                key={e.id}
                title={new Date(e.date + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                caption={<>{e.source === 'inbody' ? 'InBody: ' : ''}{summary(e)}{e.notes ? ` (${e.notes})` : ''}</>}
                trail={
                  <Button variant="icon" size="sm" className="icon-danger" onClick={() => onDelete(e.id)} aria-label="Delete entry">
                    <Trash2 aria-hidden />
                  </Button>
                }
              />
            ))}
          </List>
        </>
      )}
    </Sheet>
  )
}
