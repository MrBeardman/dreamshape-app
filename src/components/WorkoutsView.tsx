import { useState, type CSSProperties } from 'react'
import CountUp from './ui/CountUp'
import SwapFade from './ui/SwapFade'
import type { WorkoutLog, WeightEntry, RunLog, DailyActivity, BodyMeasurement } from '../types'
import WeightTrackerSheet from './WeightTrackerSheet'
import StepsSheet from './StepsSheet'
import MeasurementsSheet from './MeasurementsSheet'
import RunsView from './RunsView'
import WorkoutCalendarView from './WorkoutCalendarView'
import Button from './ui/Button'
import Segmented from './ui/Segmented'
import { ChevronRight } from 'lucide-react'
import ConfirmDialog from './ConfirmDialog'
import { useConfirm } from '../hooks/useConfirm'
import { AnimatePresence } from 'motion/react'

interface WorkoutsViewProps {
  workoutLogs: WorkoutLog[]
  weightEntries: WeightEntry[]
  runLogs: RunLog[]
  onStartWorkout: () => void
  onSelectWorkout: (workout: WorkoutLog) => void
  onDeleteWorkout: (id: string) => void
  onAddWeightEntry: (entry: WeightEntry) => void
  onDeleteWeightEntry: (id: string) => void
  dailyActivity: DailyActivity[]
  bodyMeasurements: BodyMeasurement[]
  onSaveActivity: (entry: DailyActivity) => void
  onDeleteActivity: (id: string) => void
  onSaveMeasurement: (entry: BodyMeasurement) => void
  onDeleteMeasurement: (id: string) => void
  onDeleteRun: (id: string) => void
}

function formatMinutes(seconds: number): string {
  const m = Math.round(seconds / 60)
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`
}

export default function WorkoutsView({
  workoutLogs,
  weightEntries,
  runLogs,
  onStartWorkout,
  onSelectWorkout,
  onDeleteWorkout,
  onAddWeightEntry,
  onDeleteWeightEntry,
  dailyActivity,
  bodyMeasurements,
  onSaveActivity,
  onDeleteActivity,
  onSaveMeasurement,
  onDeleteMeasurement,
  onDeleteRun,
}: WorkoutsViewProps) {
  const [tab, setTab] = useState<'workouts' | 'runs'>('workouts')
  const [showWeightTracker, setShowWeightTracker] = useState(false)
  const [showSteps, setShowSteps] = useState(false)
  const [showMeasurements, setShowMeasurements] = useState(false)
  const { confirm: showConfirm, confirmDialogProps } = useConfirm()

  const sortedWeight = [...weightEntries].sort((a, b) => a.date.localeCompare(b.date))
  const latestWeight = sortedWeight[sortedWeight.length - 1]
  const latestSteps = [...dailyActivity].sort((a, b) => a.date.localeCompare(b.date)).pop()
  const latestMeasurement = [...bodyMeasurements].sort((a, b) => a.date.localeCompare(b.date)).pop()
  const latestWaist = [...bodyMeasurements].sort((a, b) => a.date.localeCompare(b.date)).reverse().find(m => m.waistCm != null)?.waistCm

  const recent = [...workoutLogs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6)

  const handleDeleteWorkout = async (id: string) => {
    if (await showConfirm({ title: 'Delete workout', message: 'This workout log will be permanently removed.', confirmLabel: 'Delete', danger: true })) {
      onDeleteWorkout(id)
    }
  }

  return (
    <div className="workouts-view stagger">
      <AnimatePresence>
      {showWeightTracker && (
        <WeightTrackerSheet
          key="weight"
          weightEntries={weightEntries}
          onAdd={onAddWeightEntry}
          onDelete={onDeleteWeightEntry}
          onClose={() => setShowWeightTracker(false)}
        />
      )}
      {showSteps && (
        <StepsSheet key="steps" entries={dailyActivity} onSave={onSaveActivity} onDelete={onDeleteActivity} onClose={() => setShowSteps(false)} />
      )}
      {showMeasurements && (
        <MeasurementsSheet key="measurements" entries={bodyMeasurements} onSave={onSaveMeasurement} onDelete={onDeleteMeasurement} onClose={() => setShowMeasurements(false)} />
      )}
      </AnimatePresence>

      <div className="workouts-header">
        <h2 className="view-title">History</h2>
      </div>

      <Segmented
        id="history-tabs"
        className="history-seg seg--block"
        ariaLabel="History"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'workouts', label: 'Workouts' },
          { value: 'runs', label: <>Runs {runLogs.length > 0 && <span className="history-tab-count">{runLogs.length}</span>}</> },
        ]}
      />

      <SwapFade k={tab}>
      {tab === 'runs' ? (
        <RunsView runLogs={runLogs} onDeleteRun={onDeleteRun} />
      ) : (
        <div className="history-layout stagger" style={{ '--stagger-base': '90ms' } as CSSProperties}>
          {workoutLogs.length > 0 && (
            <dl className="history-stats">
              <div>
                <dd className="history-stat-num"><CountUp value={workoutLogs.length} delay={0.1} /></dd>
                <dt>Workouts</dt>
              </div>
              <div>
                <dd className="history-stat-num">
                  <CountUp delay={0.14} value={workoutLogs.filter(w => {
                    const weekAgo = new Date(); weekAgo.setDate(weekAgo.getDate() - 7)
                    return new Date(w.date) >= weekAgo
                  }).length} />
                </dd>
                <dt>Last 7 days</dt>
              </div>
              <div>
                <dd className="history-stat-num"><CountUp delay={0.18} value={Math.round(workoutLogs.reduce((sum, w) => sum + w.duration, 0) / 3600)} /><span className="history-stat-unit">h</span></dd>
                <dt>Trained</dt>
              </div>
            </dl>
          )}

          <div className="history-calendar">
            {workoutLogs.length === 0 ? (
              <div className="empty-state">
                <h3 className="empty-title">No workouts yet</h3>
                <p className="empty-text">Finished workouts show up here, on a calendar and as a list.</p>
                <Button variant="primary" onClick={onStartWorkout}>Start first workout</Button>
              </div>
            ) : (
              <WorkoutCalendarView
                workoutLogs={workoutLogs}
                onOpenWorkout={onSelectWorkout}
                onDeleteWorkout={handleDeleteWorkout}
              />
            )}
          </div>

          <div className="history-side stagger">
            {recent.length > 0 && (
              <section aria-labelledby="history-recent-title">
                <h3 className="history-section-title" id="history-recent-title">Recent</h3>
                <ul className="ds-list">
                  {recent.map(w => {
                    const vol = w.exercises.reduce((sum, ex) => sum + ex.sets.reduce((s2, set) => s2 + set.weight * set.reps, 0), 0)
                    return (
                      <li key={w.id}>
                        <button className="ds-list-row" onClick={() => onSelectWorkout(w)}>
                          <span className="ds-list-main">
                            <span className="ds-list-title">{w.templateName}</span>
                            <span className="ds-list-caption">
                              {new Date(w.date).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}, {formatMinutes(w.duration)}
                            </span>
                          </span>
                          <span className="ds-list-trail"><span className="ds-list-value">{(vol / 1000).toFixed(1)}</span> t</span>
                          <ChevronRight className="ds-list-chevron" aria-hidden />
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </section>
            )}

            <section aria-labelledby="history-weight-title">
              <h3 className="history-section-title" id="history-weight-title">Body weight</h3>
              <button className="weight-tracker-card" onClick={() => setShowWeightTracker(true)}>
                <div className="weight-tracker-card-left">
                  {latestWeight ? (
                    <>
                      <span className="weight-tracker-card-value">{latestWeight.weight} kg</span>
                      <span className="weight-tracker-card-sub">
                        {new Date(latestWeight.date + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                        {weightEntries.length > 1 && `, ${weightEntries.length} entries`}
                      </span>
                    </>
                  ) : (
                    <span className="weight-tracker-card-empty">Log your weight</span>
                  )}
                </div>
                <ChevronRight className="ds-list-chevron" aria-hidden />
              </button>
            </section>

            <section aria-labelledby="history-steps-title">
              <h3 className="history-section-title" id="history-steps-title">Steps</h3>
              <button className="weight-tracker-card" onClick={() => setShowSteps(true)}>
                <div className="weight-tracker-card-left">
                  {latestSteps ? (
                    <>
                      <span className="weight-tracker-card-value">{latestSteps.steps.toLocaleString('en-GB')} steps</span>
                      <span className="weight-tracker-card-sub">
                        {new Date(latestSteps.date + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                        {dailyActivity.length > 1 && `, ${dailyActivity.length} days logged`}
                      </span>
                    </>
                  ) : (
                    <span className="weight-tracker-card-empty">Log your steps</span>
                  )}
                </div>
                <ChevronRight className="ds-list-chevron" aria-hidden />
              </button>
            </section>

            <section aria-labelledby="history-body-title">
              <h3 className="history-section-title" id="history-body-title">Body measurements</h3>
              <button className="weight-tracker-card" onClick={() => setShowMeasurements(true)}>
                <div className="weight-tracker-card-left">
                  {latestMeasurement ? (
                    <>
                      <span className="weight-tracker-card-value">{latestWaist != null ? `${latestWaist} cm waist` : latestMeasurement.bodyFatPct != null ? `${latestMeasurement.bodyFatPct}% body fat` : 'Latest scan'}</span>
                      <span className="weight-tracker-card-sub">
                        {new Date(latestMeasurement.date + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                        {bodyMeasurements.length > 1 && `, ${bodyMeasurements.length} entries`}
                      </span>
                    </>
                  ) : (
                    <span className="weight-tracker-card-empty">Add waist or InBody scan</span>
                  )}
                </div>
                <ChevronRight className="ds-list-chevron" aria-hidden />
              </button>
            </section>
          </div>
        </div>
      )}
      </SwapFade>

      <AnimatePresence>{confirmDialogProps && <ConfirmDialog key="confirm" {...confirmDialogProps} />}</AnimatePresence>
    </div>
  )
}
