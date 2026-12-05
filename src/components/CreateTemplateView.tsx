import { useState } from 'react'
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { Exercise } from '../types'
import Button from './ui/Button'
import { ChevronLeft, Plus, X } from 'lucide-react'

interface ExerciseDbEntry {
  name: string
  muscleGroup: string
  equipment: string
  trackingMode?: 'weight-reps' | 'time'
}

interface CreateTemplateViewProps {
  exerciseDatabase: ExerciseDbEntry[]
  templateToEdit: { id: string; name: string; exercises: Exercise[] } | null
  onSave: (name: string, exercises: Exercise[]) => void
  onCancel: () => void
  onAddToDatabase: (exercise: ExerciseDbEntry) => void
}

function SortableExerciseItem({
  exercise,
  index,
  onRemove,
}: {
  exercise: Exercise
  index: number
  onRemove: (id: string) => void
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: exercise.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  }

  return (
    <li
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={`ds-list-row exercise-list-item ${isDragging ? 'dragging' : ''}`}
    >
      <span className="exercise-order-badge">{index + 1}</span>
      <span className="exercise-list-name">{exercise.name}</span>
      <Button
        variant="icon"
        size="sm"
        onClick={(e) => {
          e.stopPropagation()
          onRemove(exercise.id)
        }}
        aria-label={`Remove ${exercise.name}`}
      >
        <X aria-hidden />
      </Button>
    </li>
  )
}

export default function CreateTemplateView({
  exerciseDatabase,
  templateToEdit,
  onSave,
  onCancel,
  onAddToDatabase
}: CreateTemplateViewProps) {
  const [templateName, setTemplateName] = useState(templateToEdit?.name || '')
  const [exercises, setExercises] = useState<Exercise[]>(templateToEdit?.exercises || [])
  const [exerciseInput, setExerciseInput] = useState('')
  const [showSuggestions, setShowSuggestions] = useState(false)

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    })
  )

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event

    if (over && active.id !== over.id) {
      setExercises((items) => {
        const oldIndex = items.findIndex(ex => ex.id === active.id)
        const newIndex = items.findIndex(ex => ex.id === over.id)
        
        return arrayMove(items, oldIndex, newIndex)
      })
    }
  }

  const getGroupedSuggestions = () => {
    const searchTerm = exerciseInput.toLowerCase().trim()
    
    // Filter exercises based on search term
    const filtered = searchTerm
      ? exerciseDatabase.filter(ex =>
          ex.name.toLowerCase().includes(searchTerm) ||
          ex.muscleGroup.toLowerCase().includes(searchTerm)
        )
      : exerciseDatabase

    // Group by muscle group
    const grouped: Record<string, ExerciseDbEntry[]> = {}
    filtered.forEach(ex => {
      if (!grouped[ex.muscleGroup]) {
        grouped[ex.muscleGroup] = []
      }
      grouped[ex.muscleGroup].push(ex)
    })

    return grouped
  }

  const handleExerciseInputChange = (value: string) => {
    setExerciseInput(value)
  }

  const selectExerciseFromSuggestion = (name: string, muscleGroup: string, equipment: string) => {
    const exercise: Exercise = {
      id: Date.now().toString(),
      name,
      equipment,
      muscleGroup
    }
    
    setExercises([...exercises, exercise])
    setExerciseInput('')
    setShowSuggestions(false)
  }

  const addExercise = () => {
    if (!exerciseInput.trim()) return
    
    const exercise: Exercise = {
      id: Date.now().toString(),
      name: exerciseInput,
      equipment: 'Barbell',
      muscleGroup: 'Other'
    }
    
    // Add to database if it doesn't exist
    const existsInDb = exerciseDatabase.some(ex => 
      ex.name.toLowerCase() === exerciseInput.toLowerCase()
    )
    
    if (!existsInDb) {
      onAddToDatabase({
        name: exerciseInput,
        muscleGroup: exercise.muscleGroup,
        equipment: exercise.equipment
      })
    }
    
    setExercises([...exercises, exercise])
    setExerciseInput('')
    setShowSuggestions(false)
  }

  const removeExercise = (id: string) => {
    setExercises(exercises.filter(ex => ex.id !== id))
  }

  const handleSave = () => {
    if (!templateName.trim() || exercises.length === 0) return
    onSave(templateName, exercises)
  }

  return (
    <div className="create-view stagger">
      <div className="create-header">
        <Button variant="ghost" className="view-back" icon={<ChevronLeft aria-hidden />} onClick={onCancel}>
          Templates
        </Button>
        <h2>{templateToEdit ? 'Edit template' : 'New template'}</h2>
      </div>

      <div className="form-group">
        <label>Template name</label>
        <input
          type="text"
          placeholder="e.g., Upper Body A"
          value={templateName}
          onChange={(e) => setTemplateName(e.target.value)}
          className="input"
        />
      </div>

      <div className="exercises-section">
        <h3>Exercises ({exercises.length})</h3>
        
        <div className="add-exercise-row">
          <div className="exercise-input-container">
            <input
              type="text"
              placeholder="Add exercise (e.g., Bench Press)"
              value={exerciseInput}
              onChange={(e) => handleExerciseInputChange(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && addExercise()}
              onFocus={() => setShowSuggestions(true)}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
              className="input"
            />
            {showSuggestions && (
              <div className="suggestions-dropdown">
                {Object.entries(getGroupedSuggestions()).map(([group, groupExercises]) => (
                  <div key={group}>
                    <div className="suggestion-group-header">{group}</div>
                    {groupExercises.map((suggestion, idx) => (
                      <div
                        key={idx}
                        className="suggestion-item"
                        onClick={() => selectExerciseFromSuggestion(
                          suggestion.name,
                          suggestion.muscleGroup,
                          suggestion.equipment
                        )}
                      >
                        <span className="suggestion-name">{suggestion.name}</span>
                        <span className="suggestion-meta">
                          {suggestion.muscleGroup}, {suggestion.equipment}
                        </span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
          <Button variant="secondary" className="btn-add-exercise" onClick={addExercise} aria-label="Add exercise">
            <Plus aria-hidden />
          </Button>
        </div>

        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <ol className="ds-list exercise-list" aria-label="Exercises, drag to reorder">
            <SortableContext
              items={exercises.map(ex => ex.id)}
              strategy={verticalListSortingStrategy}
            >
              {exercises.map((exercise, index) => (
                <SortableExerciseItem
                  key={exercise.id}
                  exercise={exercise}
                  index={index}
                  onRemove={removeExercise}
                />
              ))}
            </SortableContext>
          </ol>
        </DndContext>

        {exercises.length === 0 && (
          <div className="empty-exercises">
            <p>No exercises yet. Search above and press Enter to add one.</p>
          </div>
        )}
      </div>

      <div className="create-actions">
        <Button
          variant="primary"
          block="mobile"
          onClick={handleSave}
          disabled={!templateName.trim() || exercises.length === 0}
        >
          {templateToEdit ? 'Save changes' : 'Save template'}
        </Button>
      </div>
    </div>
  )
}