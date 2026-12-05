import type { CSSProperties } from 'react'
import type { WorkoutTemplate, WorkoutLog } from '../types'
import { typicalDurationMinutes } from '../lib/exerciseStats'
import Button from './ui/Button'
import { Play, Plus, Trash2 } from 'lucide-react'

interface TemplatesViewProps {
  templates: WorkoutTemplate[]
  workoutLogs: WorkoutLog[]
  onCreateTemplate: () => void
  onEditTemplate: (template: WorkoutTemplate) => void
  onDeleteTemplate: (id: string) => void
  onStartWorkout: (template: WorkoutTemplate) => void
}

export default function TemplatesView({
  templates,
  workoutLogs,
  onCreateTemplate,
  onEditTemplate,
  onDeleteTemplate,
  onStartWorkout,
}: TemplatesViewProps) {
  return (
    <div className="main-view stagger">
      <div className="quick-start">
        <div>
          <h2>Templates</h2>
          {templates.length > 0 && (
            <p className="quick-start-caption">{templates.length} template{templates.length !== 1 ? 's' : ''}</p>
          )}
        </div>
        <Button variant="secondary" size="sm" icon={<Plus aria-hidden />} onClick={onCreateTemplate}>
          New template
        </Button>
      </div>

      <div className="templates-list stagger" style={{ '--stagger-base': '90ms' } as CSSProperties}>
        {templates.map(template => {
          const minutes = typicalDurationMinutes(workoutLogs, template.name)
          return (
            <div key={template.id} className="template-card">
              <h3>{template.name}</h3>
              <p className="exercise-count">
                {template.exercises.length} exercise{template.exercises.length !== 1 ? 's' : ''}
                {minutes !== null && `, usually ${minutes} min`}
              </p>
              {template.exercises.length > 0 && (
                <p className="template-exercise-names">
                  {template.exercises.map(ex => ex.name).join(', ')}
                </p>
              )}
              <div className="template-actions">
                <Button variant="secondary" size="sm" icon={<Play aria-hidden />} onClick={() => onStartWorkout(template)}>
                  Start
                </Button>
                <Button variant="secondary" size="sm" onClick={() => onEditTemplate(template)}>Edit</Button>
                <Button
                  variant="icon"
                  className="template-delete"
                  onClick={() => onDeleteTemplate(template.id)}
                  aria-label={`Delete ${template.name}`}
                  title="Delete template"
                >
                  <Trash2 aria-hidden />
                </Button>
              </div>
            </div>
          )
        })}
      </div>

      {templates.length === 0 && (
        <div className="empty-state">
          <p>No templates yet</p>
          <p className="hint">Create your first workout template to get started.</p>
        </div>
      )}
    </div>
  )
}
