import type { WorkoutTemplate } from '../types'
import Sheet from './ui/Sheet'
import Button from './ui/Button'
import { Play } from 'lucide-react'

interface Props {
  template: WorkoutTemplate
  minutes: number | null
  onClose: () => void
  onStart: (template: WorkoutTemplate) => void
}

/** Look before you start: the exercises in a template, then one Start button. */
export default function TemplatePreviewSheet({ template, minutes, onClose, onStart }: Props) {
  return (
    <Sheet
      onClose={onClose}
      title={template.name}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Close</Button>
          <Button variant="primary" icon={<Play aria-hidden />} onClick={() => onStart(template)}>Start workout</Button>
        </>
      }
    >
      <p className="preview-caption">
        {template.exercises.length} {template.exercises.length === 1 ? 'exercise' : 'exercises'}
        {minutes !== null && `, usually ${minutes} min`}
      </p>
      <ol className="ds-list preview-list">
        {template.exercises.map((ex, i) => (
          <li key={ex.id ?? i} className="ds-list-row">
            <span className="preview-index">{i + 1}</span>
            <span className="ds-list-main">
              <span className="ds-list-title">{ex.name}</span>
              <span className="ds-list-caption">{[ex.muscleGroup, ex.equipment.toLowerCase()].filter(Boolean).join(', ')}</span>
            </span>
          </li>
        ))}
      </ol>
      {template.notes && <p className="preview-notes">{template.notes}</p>}
    </Sheet>
  )
}
