import { AnimatePresence } from 'motion/react'
import Sheet from './components/ui/Sheet'
import PageView, { STILL, type PageMove } from './components/ui/PageView'
import Toast from './components/ui/Toast'
import { getTotalXp } from './lib/xp'
import { useState, useEffect, useLayoutEffect, useRef, startTransition } from 'react'
import { getSessionUser, signOut, forgetUser } from './lib/auth'
import { onUnauthorized } from './lib/api'
import { SyncService } from './lib/syncService'
import SyncIndicator from './components/SyncIndicator'
import AuthView from './components/AuthView'
import './App-redesign.css'
import type { WorkoutTemplate, WorkoutLog, ActiveWorkout, Exercise, ExerciseLog, UserProfile, WeightEntry, RunLog, Habit, HabitCompletion, HabitCompletionStatus, AuthUser, Food, Recipe, NutritionLog, LogEntry, NutritionGoals, DailyActivity, BodyMeasurement } from './types'
import { nextHabitStatus, getHabitStatus, todayISO } from './lib/habits'
import { DEFAULT_EXERCISES } from './data/defaultExercises'
import WorkoutView from './components/WorkoutView'
import WorkoutDetailView from './components/WorkoutDetailView'
import TemplatesView from './components/TemplatesView'
import WorkoutsView from './components/WorkoutsView'
import CreateTemplateView from './components/CreateTemplateView'
import FinishWorkoutModal from './components/FinishWorkoutModal'
import ConfirmDialog from './components/ConfirmDialog'
import DashboardView from './components/DashboardView'
import BottomNav from './components/BottomNav'
import SidebarNav from './components/SidebarNav'
import { displayName } from './lib/profile'
import ProfileView from './components/ProfileView'
import ExercisesView from './components/ExercisesView'
import ExerciseProgressSheet from './components/ExerciseProgressSheet'
import HabitManagementView from './components/HabitManagementView'
import NutritionView from './components/NutritionView'
import { normalizeLog } from './lib/nutrition'
import { useConfirm } from './hooks/useConfirm'
import { useWorkoutTimer } from './hooks/useWorkoutTimer'
import Button from './components/ui/Button'
import Wordmark from './components/ui/Wordmark'
import HomeSkeleton from './components/HomeSkeleton'
import { requestNotificationPermission, scheduleRestNotification, cancelRestNotification } from './lib/notifications'

type View = 'dashboard' | 'exercises' | 'start' | 'nutrition' | 'history' | 'profile'
const TAB_ORDER: View[] = ['dashboard', 'exercises', 'start', 'nutrition', 'history', 'profile']

/** The element that scrolls the page: the content column on desktop, the window on mobile. */
function pageScroller(): Element | null {
  return window.matchMedia('(min-width: 1024px)').matches
    ? document.querySelector('.desktop-content')
    : document.scrollingElement
}

const STORAGE_KEY = 'dreamshape_templates'
const WORKOUTS_KEY = 'dreamshape_workouts'
const EXERCISES_KEY = 'dreamshape_exercises'
const ACTIVE_WORKOUT_KEY = 'dreamshape_active_workout'
const ORIGINAL_EXERCISES_KEY = 'dreamshape_original_exercises'
const WEIGHT_KEY = 'dreamshape_weight'
const RUNS_KEY = 'dreamshape_runs'
const HABITS_KEY = 'dreamshape_habits'
const HABIT_COMPLETIONS_KEY = 'dreamshape_habit_completions'
const FOODS_KEY = 'dreamshape_foods'
const RECIPES_KEY = 'dreamshape_recipes'
const NUTRITION_LOGS_KEY = 'dreamshape_nutrition_logs'
const ACTIVITY_KEY = 'dreamshape_daily_activity'
const BODY_KEY = 'dreamshape_body_measurements'

function App() {
  const [templates, setTemplates] = useState<WorkoutTemplate[]>(() => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]') } catch { return [] }
  })

  const [workoutLogs, setWorkoutLogs] = useState<WorkoutLog[]>(() => {
    try { return JSON.parse(localStorage.getItem(WORKOUTS_KEY) || '[]') } catch { return [] }
  })

  const [exerciseDatabase, setExerciseDatabase] = useState<Array<{ name: string; muscleGroup: string; equipment: string; trackingMode?: 'weight-reps' | 'time' }>>(() => {
    try {
      const saved = localStorage.getItem(EXERCISES_KEY)
      return saved ? JSON.parse(saved) : DEFAULT_EXERCISES
    } catch { return DEFAULT_EXERCISES }
  })

  const [weightEntries, setWeightEntries] = useState<WeightEntry[]>(() => {
    try { return JSON.parse(localStorage.getItem(WEIGHT_KEY) || '[]') } catch { return [] }
  })

  const [runLogs, setRunLogs] = useState<RunLog[]>(() => {
    try { return JSON.parse(localStorage.getItem(RUNS_KEY) || '[]') } catch { return [] }
  })

  const [habits, setHabits] = useState<Habit[]>(() => {
    try { return JSON.parse(localStorage.getItem(HABITS_KEY) || '[]') } catch { return [] }
  })

  const [habitCompletions, setHabitCompletions] = useState<HabitCompletion[]>(() => {
    try { return JSON.parse(localStorage.getItem(HABIT_COMPLETIONS_KEY) || '[]') } catch { return [] }
  })

  const [foods, setFoods] = useState<Food[]>(() => {
    try { return JSON.parse(localStorage.getItem(FOODS_KEY) || '[]') } catch { return [] }
  })

  const [recipes, setRecipes] = useState<Recipe[]>(() => {
    try { return JSON.parse(localStorage.getItem(RECIPES_KEY) || '[]') } catch { return [] }
  })

  const [nutritionLogs, setNutritionLogs] = useState<NutritionLog[]>(() => {
    try { return (JSON.parse(localStorage.getItem(NUTRITION_LOGS_KEY) || '[]') as unknown[]).map(normalizeLog) } catch { return [] }
  })

  const [dailyActivity, setDailyActivity] = useState<DailyActivity[]>(() => {
    try { return JSON.parse(localStorage.getItem(ACTIVITY_KEY) || '[]') } catch { return [] }
  })

  const [bodyMeasurements, setBodyMeasurements] = useState<BodyMeasurement[]>(() => {
    try { return JSON.parse(localStorage.getItem(BODY_KEY) || '[]') } catch { return [] }
  })

  const [user, setUser] = useState<AuthUser | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [syncService, setSyncService] = useState<SyncService | null>(null)
  const [isSyncing, setIsSyncing] = useState(false)
  // First sign-in on this device: nothing cached yet, so hold Home until the first load lands
  // instead of flashing the empty state ("No habits due today") and a nameless greeting.
  const [awaitingFirstSync, setAwaitingFirstSync] = useState(false)
  const [lastSyncTime, setLastSyncTime] = useState<Date | null>(null)

  const [userProfile, setUserProfile] = useState<UserProfile>(() => {
    try { return JSON.parse(localStorage.getItem('dreamshape_profile') || 'null') || { name: '', memberSince: new Date().toISOString() } }
    catch { return { name: '', memberSince: new Date().toISOString() } }
  })

  const [isCreating, setIsCreating] = useState(false)
  const [isManagingHabits, setIsManagingHabits] = useState(false)
  const [selectedTemplate, setSelectedTemplate] = useState<WorkoutTemplate | null>(null)
  const [currentView, setCurrentView] = useState<View>('dashboard')
  // The nav answers at once (pill glides on the tap); the page itself renders as a
  // transition, so a heavy tab (Profile) is built without freezing the old tab's
  // exit or the pill mid-glide.
  const [navView, setNavView] = useState<View>('dashboard')
  // Tab switches move along the nav's axis and start the new tab at the top;
  // the old tab is offset by the scroll jump so it fades out where it was.
  const [pageMove, setPageMove] = useState<PageMove>(STILL)
  const resetScroll = useRef(false)
  const navigate = (view: View) => {
    const sc = pageScroller()
    if (view === currentView) { sc?.scrollTo({ top: 0, behavior: 'smooth' }); return }
    setNavView(view)
    startTransition(() => {
      setPageMove({ dir: Math.sign(TAB_ORDER.indexOf(view) - TAB_ORDER.indexOf(currentView)), dy: -(sc?.scrollTop ?? 0) })
      resetScroll.current = true
      setCurrentView(view)
    })
  }
  useLayoutEffect(() => {
    if (!resetScroll.current) return
    resetScroll.current = false
    const sc = pageScroller()
    if (sc) sc.scrollTop = 0
  }, [currentView])
  const [selectedWorkout, setSelectedWorkout] = useState<WorkoutLog | null>(null)

  const [activeWorkout, setActiveWorkout] = useState<ActiveWorkout | null>(() => {
    try { return JSON.parse(localStorage.getItem(ACTIVE_WORKOUT_KEY) || 'null') } catch { return null }
  })
  const [showFinishModal, setShowFinishModal] = useState(false)
  const [showResumePrompt, setShowResumePrompt] = useState(false)
  const [workoutMinimized, setWorkoutMinimized] = useState(false)
  const [exerciseHistoryTarget, setExerciseHistoryTarget] = useState<string | null>(null)
  const [originalTemplateExercises, setOriginalTemplateExercises] = useState<Exercise[]>(() => {
    try { return JSON.parse(localStorage.getItem(ORIGINAL_EXERCISES_KEY) || '[]') } catch { return [] }
  })

  const { elapsedTime, restDuration, setRestDuration, activeRestTimer, setActiveRestTimer } =
    useWorkoutTimer(activeWorkout?.startTime ?? null)

  // ============================================
  // PERSISTENCE — localStorage
  // ============================================

  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(templates)) }, [templates])
  useEffect(() => { localStorage.setItem(WORKOUTS_KEY, JSON.stringify(workoutLogs)) }, [workoutLogs])
  useEffect(() => { localStorage.setItem(EXERCISES_KEY, JSON.stringify(exerciseDatabase)) }, [exerciseDatabase])
  useEffect(() => { localStorage.setItem('dreamshape_profile', JSON.stringify(userProfile)) }, [userProfile])
  useEffect(() => { localStorage.setItem(WEIGHT_KEY, JSON.stringify(weightEntries)) }, [weightEntries])
  useEffect(() => { localStorage.setItem(RUNS_KEY, JSON.stringify(runLogs)) }, [runLogs])
  useEffect(() => { localStorage.setItem(HABITS_KEY, JSON.stringify(habits)) }, [habits])
  useEffect(() => { localStorage.setItem(HABIT_COMPLETIONS_KEY, JSON.stringify(habitCompletions)) }, [habitCompletions])
  useEffect(() => { localStorage.setItem(FOODS_KEY, JSON.stringify(foods)) }, [foods])
  useEffect(() => { localStorage.setItem(RECIPES_KEY, JSON.stringify(recipes)) }, [recipes])
  useEffect(() => { localStorage.setItem(NUTRITION_LOGS_KEY, JSON.stringify(nutritionLogs)) }, [nutritionLogs])
  useEffect(() => { localStorage.setItem(ACTIVITY_KEY, JSON.stringify(dailyActivity)) }, [dailyActivity])
  useEffect(() => { localStorage.setItem(BODY_KEY, JSON.stringify(bodyMeasurements)) }, [bodyMeasurements])

  useEffect(() => {
    if (activeWorkout) localStorage.setItem(ACTIVE_WORKOUT_KEY, JSON.stringify(activeWorkout))
    else localStorage.removeItem(ACTIVE_WORKOUT_KEY)
  }, [activeWorkout])

  useEffect(() => {
    if (originalTemplateExercises.length > 0) localStorage.setItem(ORIGINAL_EXERCISES_KEY, JSON.stringify(originalTemplateExercises))
    else localStorage.removeItem(ORIGINAL_EXERCISES_KEY)
  }, [originalTemplateExercises])

  const { confirm: showConfirm, confirmDialogProps } = useConfirm()

  // ============================================
  // AUTH & SYNC
  // ============================================

  const handleInitialSync = async (sync: SyncService, authUser: AuthUser) => {
    try {
      setIsSyncing(true)
      await sync.migrateLocalDataToServer()
      const data = await sync.loadAllData()

      if (data.profile) {
        const profileWithRole = { ...data.profile, role: authUser.role || data.profile.role }
        setUserProfile(profileWithRole)
        localStorage.setItem('dreamshape_profile', JSON.stringify(profileWithRole))
      } else if (authUser) {
        const newProfile: UserProfile = {
          name: authUser.email?.split('@')[0] || '',
          memberSince: authUser.createdAt || new Date().toISOString(),
          role: authUser.role || undefined,
        }
        setUserProfile(newProfile)
        localStorage.setItem('dreamshape_profile', JSON.stringify(newProfile))
      }

      setTemplates(data.templates)
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data.templates))

      setWorkoutLogs(data.workouts)
      localStorage.setItem(WORKOUTS_KEY, JSON.stringify(data.workouts))

      const allExercises = [
        ...DEFAULT_EXERCISES,
        ...data.exercises.filter(e => !DEFAULT_EXERCISES.some(d => d.name === e.name)),
      ]
      setExerciseDatabase(allExercises)
      localStorage.setItem(EXERCISES_KEY, JSON.stringify(allExercises))

      setWeightEntries(data.weightEntries)
      localStorage.setItem(WEIGHT_KEY, JSON.stringify(data.weightEntries))

      setRunLogs(data.runLogs)
      localStorage.setItem(RUNS_KEY, JSON.stringify(data.runLogs))

      setHabits(data.habits)
      localStorage.setItem(HABITS_KEY, JSON.stringify(data.habits))

      setHabitCompletions(data.habitCompletions)
      localStorage.setItem(HABIT_COMPLETIONS_KEY, JSON.stringify(data.habitCompletions))

      // Older servers (or the offline fallback) may not return nutrition data at all.
      setFoods(data.foods ?? [])
      setRecipes(data.recipes ?? [])
      const seenDays = new Set<string>()
      setNutritionLogs((data.nutritionLogs ?? []).map(normalizeLog).filter(l => !seenDays.has(l.date) && !!seenDays.add(l.date)))

      // Older servers may not return these at all.
      setDailyActivity(data.dailyActivity ?? [])
      setBodyMeasurements(data.bodyMeasurements ?? [])

      setLastSyncTime(new Date())
    } catch (error) {
      console.error('Initial sync failed:', error)
    } finally {
      setIsSyncing(false)
      setAwaitingFirstSync(false)
    }
  }

  const startSession = (authUser: AuthUser) => {
    const nothingCached = !userProfile.name && templates.length === 0 && workoutLogs.length === 0 && habits.length === 0
    setAwaitingFirstSync(nothingCached)
    setUser(authUser)
    const sync = new SyncService(authUser.id)
    setSyncService(sync)
    handleInitialSync(sync, authUser)
  }

  useEffect(() => {
    let isMounted = true

    getSessionUser().then((sessionUser) => {
      if (!isMounted) return
      setAuthLoading(false)
      if (sessionUser) startSession(sessionUser)
      else setUser(null)
    })

    // A data request came back 401: the session cookie expired or was cleared.
    const stopListening = onUnauthorized(() => {
      if (!isMounted) return
      forgetUser()
      setUser(null)
      setSyncService(null)
    })

    return () => { isMounted = false; stopListening() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!authLoading && user && activeWorkout) setShowResumePrompt(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading])

  // ============================================
  // PROFILE
  // ============================================

  const handleUpdateProfile = async (profile: UserProfile) => {
    setUserProfile(profile)
    if (syncService) {
      setIsSyncing(true)
      try { await syncService.updateProfile(profile); setLastSyncTime(new Date()) }
      catch (error) { console.error('Failed to update profile:', error) }
      finally { setIsSyncing(false) }
    }
  }

  const handleSignOut = async () => {
    if (await showConfirm({ title: 'Sign out?', confirmLabel: 'Sign Out' })) {
      await signOut()
      setUser(null)
      setSyncService(null)
      setLastSyncTime(null)
    }
  }

  // ============================================
  // TEMPLATES
  // ============================================

  const deleteTemplate = async (id: string) => {
    if (await showConfirm({ title: 'Delete Template?', message: 'This cannot be undone.', confirmLabel: 'Delete', danger: true })) {
      const previous = templates
      setTemplates(templates.filter(t => t.id !== id))
      if (syncService) {
        setIsSyncing(true)
        try { await syncService.deleteTemplate(id); setLastSyncTime(new Date()) }
        catch { setTemplates(previous) }
        finally { setIsSyncing(false) }
      }
    }
  }

  const saveTemplate = async (name: string, exercises: Exercise[]) => {
    const template: WorkoutTemplate = selectedTemplate
      ? { ...selectedTemplate, name, exercises }
      : { id: crypto.randomUUID(), name, exercises }

    const updatedTemplates = selectedTemplate
      ? templates.map(t => t.id === selectedTemplate.id ? template : t)
      : [...templates, template]

    setTemplates(updatedTemplates)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedTemplates))

    if (syncService) {
      setIsSyncing(true)
      try {
        if (selectedTemplate) await syncService.updateTemplate(template)
        else await syncService.createTemplate(template)
        setLastSyncTime(new Date())
      } catch (error) { console.error('Failed to sync template:', error) }
      finally { setIsSyncing(false) }
    }

    setIsCreating(false)
    setSelectedTemplate(null)
  }

  const editTemplate = (template: WorkoutTemplate) => {
    setSelectedTemplate(template)
    setIsCreating(true)
  }

  // ============================================
  // EXERCISES
  // ============================================

  const addExerciseToDatabase = async (exercise: { name: string; muscleGroup: string; equipment: string; trackingMode?: 'weight-reps' | 'time' }) => {
    setExerciseDatabase(prev => [...prev, exercise])
    if (syncService) {
      setIsSyncing(true)
      try { await syncService.createCustomExercise(exercise); setLastSyncTime(new Date()) }
      catch (error) { console.error('Failed to sync exercise:', error) }
      finally { setIsSyncing(false) }
    }
  }

  const deleteExerciseFromDatabase = async (name: string) => {
    if (await showConfirm({ title: 'Delete Exercise?', message: `Remove "${name}" from your library?`, confirmLabel: 'Delete', danger: true })) {
      setExerciseDatabase(prev => prev.filter(e => e.name !== name))
      if (syncService) {
        try { await syncService.deleteCustomExercise(name) }
        catch (error) { console.error('Failed to delete exercise:', error) }
      }
    }
  }

  // ============================================
  // WORKOUTS
  // ============================================

  const getLastWorkoutData = (templateName: string, exerciseName: string) => {
    const lastWorkout = workoutLogs.find(w => w.templateName === templateName)
    if (!lastWorkout) return null
    return lastWorkout.exercises.find(e => e.exerciseName === exerciseName) || null
  }

  const getLastExerciseData = (exerciseName: string) => {
    for (const workout of workoutLogs) {
      const exercise = workout.exercises.find(e => e.exerciseName === exerciseName)
      if (exercise && exercise.sets.length > 0) return exercise
    }
    return null
  }

  const getAutoWorkoutName = () => {
    const hour = new Date().getHours()
    const dayName = new Date().toLocaleDateString('en-US', { weekday: 'long' })
    let timeOfDay = 'Evening'
    if (hour >= 6 && hour < 12) timeOfDay = 'Morning'
    else if (hour >= 12 && hour < 15) timeOfDay = 'Lunch'
    else if (hour >= 15 && hour < 21) timeOfDay = 'Evening'
    else timeOfDay = 'Night'
    return `${dayName} ${timeOfDay} Workout`
  }

  const startWorkout = (template: WorkoutTemplate) => {
    const exerciseLogs: ExerciseLog[] = template.exercises.map(ex => {
      const lastData = getLastWorkoutData(template.name, ex.name)
      if (lastData && lastData.sets.length > 0) {
        return {
          exerciseId: ex.id,
          exerciseName: ex.name,
          sets: lastData.sets.map(set => ({ id: crypto.randomUUID(), weight: set.weight, reps: set.reps, completed: false, type: set.type })),
        }
      }
      return { exerciseId: ex.id, exerciseName: ex.name, sets: [{ id: crypto.randomUUID(), weight: 0, reps: 0, completed: false }] }
    })
    setOriginalTemplateExercises(template.exercises)
    setActiveWorkout({ templateName: template.name, originalTemplateId: template.id, exercises: exerciseLogs, startTime: Date.now() })
    void requestNotificationPermission()
  }

  const startEmptyWorkout = () => {
    setOriginalTemplateExercises([])
    setActiveWorkout({ templateName: getAutoWorkoutName(), originalTemplateId: null, exercises: [], startTime: Date.now() })
    void requestNotificationPermission()
  }

  const updateSet = (exerciseIndex: number, setIndex: number, field: 'weight' | 'reps', value: number) => {
    if (!activeWorkout) return
    setActiveWorkout({
      ...activeWorkout,
      exercises: activeWorkout.exercises.map((ex, ei) =>
        ei !== exerciseIndex ? ex : { ...ex, sets: ex.sets.map((s, si) => si !== setIndex ? s : { ...s, [field]: value }) }
      ),
    })
  }

  const toggleSetCompleted = (exerciseIndex: number, setIndex: number) => {
    if (!activeWorkout) return
    const exercise = activeWorkout.exercises[exerciseIndex]
    const isCompleting = !exercise.sets[setIndex].completed
    setActiveWorkout({
      ...activeWorkout,
      exercises: activeWorkout.exercises.map((ex, ei) =>
        ei !== exerciseIndex ? ex : { ...ex, sets: ex.sets.map((s, si) => si !== setIndex ? s : { ...s, completed: isCompleting }) }
      ),
    })
    if (isCompleting) {
      const restTime = exercise.restDuration || restDuration
      setActiveRestTimer({ exerciseIndex, afterSetIndex: setIndex, timeRemaining: restTime })
      void scheduleRestNotification(restTime, exercise.exerciseName)
    }
  }

  const addSet = (exerciseIndex: number) => {
    if (!activeWorkout) return
    setActiveWorkout({
      ...activeWorkout,
      exercises: activeWorkout.exercises.map((ex, ei) => {
        if (ei !== exerciseIndex) return ex
        const lastSet = ex.sets[ex.sets.length - 1]
        return { ...ex, sets: [...ex.sets, { id: crypto.randomUUID(), weight: lastSet?.weight || 0, reps: lastSet?.reps || 0, completed: false }] }
      }),
    })
  }

  const removeSet = (exerciseIndex: number, setIndex: number) => {
    if (!activeWorkout) return
    if (activeWorkout.exercises[exerciseIndex].sets.length <= 1) return
    setActiveWorkout({
      ...activeWorkout,
      exercises: activeWorkout.exercises.map((ex, ei) =>
        ei !== exerciseIndex ? ex : { ...ex, sets: ex.sets.filter((_, si) => si !== setIndex) }
      ),
    })
  }

  const addExerciseToWorkout = (exerciseName: string, _muscleGroup: string, _equipment: string) => {
    if (!activeWorkout) return
    const lastData = getLastExerciseData(exerciseName)
    const newExercise: ExerciseLog = {
      exerciseId: crypto.randomUUID(),
      exerciseName,
      sets: lastData && lastData.sets.length > 0
        ? lastData.sets.map(set => ({ id: crypto.randomUUID(), weight: set.weight, reps: set.reps, completed: false, type: set.type }))
        : [{ id: crypto.randomUUID(), weight: 0, reps: 0, completed: false }],
    }
    setActiveWorkout({ ...activeWorkout, exercises: [...activeWorkout.exercises, newExercise] })
  }

  const createAndAddExerciseToWorkout = async (name: string, muscleGroup: string, equipment: string, trackingMode?: 'weight-reps' | 'time') => {
    await addExerciseToDatabase({ name, muscleGroup, equipment, trackingMode })
    addExerciseToWorkout(name, muscleGroup, equipment)
  }

  const switchExerciseInWorkout = (exerciseIndex: number, exerciseName: string, _muscleGroup: string, _equipment: string) => {
    if (!activeWorkout) return
    const lastData = getLastExerciseData(exerciseName)
    const newExercise: ExerciseLog = {
      exerciseId: crypto.randomUUID(),
      exerciseName,
      sets: lastData && lastData.sets.length > 0
        ? lastData.sets.map(set => ({ id: crypto.randomUUID(), weight: set.weight, reps: set.reps, completed: false, type: set.type }))
        : [{ id: crypto.randomUUID(), weight: 0, reps: 0, completed: false }],
    }
    const updatedExercises = [...activeWorkout.exercises]
    updatedExercises[exerciseIndex] = newExercise
    setActiveWorkout({ ...activeWorkout, exercises: updatedExercises })
  }

  const createAndSwitchExerciseInWorkout = async (exerciseIndex: number, name: string, muscleGroup: string, equipment: string, trackingMode?: 'weight-reps' | 'time') => {
    await addExerciseToDatabase({ name, muscleGroup, equipment, trackingMode })
    switchExerciseInWorkout(exerciseIndex, name, muscleGroup, equipment)
  }

  const removeExerciseFromWorkout = async (exerciseIndex: number) => {
    if (!activeWorkout) return
    const exercise = activeWorkout.exercises[exerciseIndex]
    const completedSets = exercise.sets.filter(s => s.completed).length
    if (completedSets > 0) {
      const ok = await showConfirm({
        title: `Remove ${exercise.exerciseName}?`,
        message: `You've completed ${completedSets} set${completedSets > 1 ? 's' : ''}. Progress will be lost.`,
        confirmLabel: 'Remove',
        danger: true,
      })
      if (!ok) return
    }
    const updatedExercises = activeWorkout.exercises.filter((_, idx) => idx !== exerciseIndex)
    setActiveWorkout({ ...activeWorkout, exercises: updatedExercises })
    if (activeRestTimer?.exerciseIndex === exerciseIndex) setActiveRestTimer(null)
  }

  const setExerciseRestDuration = (exerciseIndex: number, duration: number) => {
    if (!activeWorkout) return
    setActiveWorkout({
      ...activeWorkout,
      exercises: activeWorkout.exercises.map((ex, idx) => idx !== exerciseIndex ? ex : { ...ex, restDuration: duration }),
    })
  }

  const reorderWorkoutExercises = (oldIndex: number, newIndex: number) => {
    if (!activeWorkout) return
    const updatedExercises = [...activeWorkout.exercises]
    const [movedExercise] = updatedExercises.splice(oldIndex, 1)
    updatedExercises.splice(newIndex, 0, movedExercise)
    setActiveWorkout({ ...activeWorkout, exercises: updatedExercises })
    if (activeRestTimer) {
      let newExerciseIndex = activeRestTimer.exerciseIndex
      if (activeRestTimer.exerciseIndex === oldIndex) newExerciseIndex = newIndex
      else if (oldIndex < activeRestTimer.exerciseIndex && newIndex >= activeRestTimer.exerciseIndex) newExerciseIndex--
      else if (oldIndex > activeRestTimer.exerciseIndex && newIndex <= activeRestTimer.exerciseIndex) newExerciseIndex++
      if (newExerciseIndex !== activeRestTimer.exerciseIndex) setActiveRestTimer({ ...activeRestTimer, exerciseIndex: newExerciseIndex })
    }
  }

  const setWorkoutNotes = (notes: string) => {
    if (!activeWorkout) return
    setActiveWorkout({ ...activeWorkout, notes })
  }

  const setExerciseNotes = (exerciseIndex: number, notes: string) => {
    if (!activeWorkout) return
    const updatedExercises = [...activeWorkout.exercises]
    updatedExercises[exerciseIndex].notes = notes
    setActiveWorkout({ ...activeWorkout, exercises: updatedExercises })
  }

  const toggleSetType = (exerciseIndex: number, setIndex: number) => {
    if (!activeWorkout) return
    const updatedExercises = [...activeWorkout.exercises]
    const currentType = updatedExercises[exerciseIndex].sets[setIndex].type || 'working'
    updatedExercises[exerciseIndex].sets[setIndex].type = currentType === 'warmup' ? 'working' : 'warmup'
    setActiveWorkout({ ...activeWorkout, exercises: updatedExercises })
  }

  const finishWorkout = () => { if (activeWorkout) setShowFinishModal(true) }

  const getWorkoutChanges = () => {
    if (!activeWorkout) return { hasChanges: false, added: [], removed: [], isReordered: false }
    const originalNames = originalTemplateExercises.map(e => e.name)
    const currentNames = activeWorkout.exercises.map(e => e.exerciseName)
    const added = currentNames.filter(name => !originalNames.includes(name))
    const removed = originalNames.filter(name => !currentNames.includes(name))
    const commonOriginalOrder = originalNames.filter(n => currentNames.includes(n))
    const commonCurrentOrder = currentNames.filter(n => originalNames.includes(n))
    const isReordered = commonOriginalOrder.some((name, i) => commonCurrentOrder[i] !== name)
    return { hasChanges: added.length > 0 || removed.length > 0 || isReordered, added, removed, isReordered }
  }

  const resolveExerciseFromLog = (ex: ExerciseLog, originalTemplateId?: string | null): Exercise => {
    if (originalTemplateId) {
      const originalTemplate = templates.find(t => t.id === originalTemplateId)
      const fromTemplate = originalTemplate?.exercises.find(e => e.id === ex.exerciseId || e.name === ex.exerciseName)
      if (fromTemplate) return { ...fromTemplate, name: ex.exerciseName }
    }
    const fromDb = exerciseDatabase.find(e => e.name === ex.exerciseName)
    return { id: ex.exerciseId, name: ex.exerciseName, equipment: fromDb?.equipment ?? 'Barbell', muscleGroup: fromDb?.muscleGroup ?? 'Other' }
  }

  const handleUpdateTemplate = async () => {
    if (!activeWorkout || !activeWorkout.originalTemplateId) return
    const originalTemplate = templates.find(t => t.id === activeWorkout.originalTemplateId)
    if (!originalTemplate) { await saveWorkoutLog(); return }
    const updatedExercises: Exercise[] = activeWorkout.exercises.map(ex => resolveExerciseFromLog(ex, activeWorkout.originalTemplateId))
    const newTemplate = { ...originalTemplate, exercises: updatedExercises }
    const updatedTemplates = templates.map(t => t.id === activeWorkout.originalTemplateId ? newTemplate : t)
    setTemplates(updatedTemplates)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedTemplates))
    if (syncService) {
      setIsSyncing(true)
      try { await syncService.updateTemplate(newTemplate); setLastSyncTime(new Date()) }
      catch (error) { console.error('Failed to sync template:', error) }
      finally { setIsSyncing(false) }
    }
    await saveWorkoutLog()
  }

  const handleSaveAsNewTemplate = async (name: string, exercises: Exercise[]) => {
    const existingTemplate = templates.find(t => t.name.toLowerCase() === name.toLowerCase())
    if (existingTemplate) {
      const ok = await showConfirm({ title: 'Template Already Exists', message: `"${name}" already exists. Create a duplicate anyway?`, confirmLabel: 'Create Anyway' })
      if (!ok) { await saveWorkoutLog(); return }
    }
    const newTemplate: WorkoutTemplate = { id: crypto.randomUUID(), name, exercises }
    const updatedTemplates = [...templates, newTemplate]
    setTemplates(updatedTemplates)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedTemplates))
    if (syncService) {
      setIsSyncing(true)
      try { await syncService.createTemplate(newTemplate); setLastSyncTime(new Date()) }
      catch (error) { console.error('Failed to sync template:', error) }
      finally { setIsSyncing(false) }
    }
    await saveWorkoutLog()
  }

  const handleJustFinish = async () => { await saveWorkoutLog() }

  const saveWorkoutLog = async () => {
    if (!activeWorkout) return
    const duration = Math.floor((Date.now() - activeWorkout.startTime) / 1000)
    const workoutLog: WorkoutLog = {
      id: crypto.randomUUID(),
      templateName: activeWorkout.templateName,
      date: new Date().toISOString(),
      exercises: activeWorkout.exercises,
      duration,
    }
    const updatedWorkouts = [workoutLog, ...workoutLogs]
    setWorkoutLogs(updatedWorkouts)
    localStorage.setItem(WORKOUTS_KEY, JSON.stringify(updatedWorkouts))
    if (syncService) {
      setIsSyncing(true)
      try { await syncService.createWorkout(workoutLog); setLastSyncTime(new Date()) }
      catch (error) { console.error('Failed to sync workout:', error) }
      finally { setIsSyncing(false) }
    }
    setActiveWorkout(null)
    setShowFinishModal(false)
    setOriginalTemplateExercises([])
    setWorkoutMinimized(false)
  }

  const cancelWorkout = async () => {
    if (await showConfirm({ title: 'Cancel Workout?', message: 'All progress will be lost.', confirmLabel: 'Cancel Workout', danger: true })) {
      setActiveWorkout(null)
      setWorkoutMinimized(false)
    }
  }

  const deleteWorkout = async (id: string) => {
    if (await showConfirm({ title: 'Delete Workout?', message: 'This cannot be undone.', confirmLabel: 'Delete', danger: true })) {
      const previous = workoutLogs
      setWorkoutLogs(workoutLogs.filter(w => w.id !== id))
      if (selectedWorkout?.id === id) setSelectedWorkout(null)
      if (syncService) {
        setIsSyncing(true)
        try { await syncService.deleteWorkout(id); setLastSyncTime(new Date()) }
        catch { setWorkoutLogs(previous) }
        finally { setIsSyncing(false) }
      }
    }
  }

  const updateWorkoutDuration = async (id: string, newDurationSeconds: number) => {
    setWorkoutLogs(prev => prev.map(w => w.id === id ? { ...w, duration: newDurationSeconds } : w))
    if (selectedWorkout?.id === id) setSelectedWorkout(prev => prev ? { ...prev, duration: newDurationSeconds } : prev)
    if (syncService) {
      try { await syncService.updateWorkout(id, { duration: newDurationSeconds }) }
      catch (error) { console.error('Failed to update workout duration:', error) }
    }
  }

  // ============================================
  // WEIGHT ENTRIES
  // ============================================

  const addWeightEntry = async (entry: WeightEntry) => {
    setWeightEntries(prev => [...prev, entry].sort((a, b) => a.date.localeCompare(b.date)))
    if (syncService) {
      try { await syncService.upsertWeightEntry(entry) }
      catch (error) { console.error('Failed to sync weight entry:', error) }
    }
  }

  const deleteWeightEntry = async (id: string) => {
    setWeightEntries(prev => prev.filter(e => e.id !== id))
    if (syncService) {
      try { await syncService.deleteWeightEntry(id) }
      catch (error) { console.error('Failed to delete weight entry:', error) }
    }
  }

  // ============================================
  // RUN LOGS
  // ============================================

  const addRunLog = async (run: RunLog) => {
    setRunLogs(prev => [run, ...prev])
    if (syncService) {
      setIsSyncing(true)
      try { await syncService.createRunLog(run); setLastSyncTime(new Date()) }
      catch (error) { console.error('Failed to sync run log:', error) }
      finally { setIsSyncing(false) }
    }
  }

  const deleteRunLog = async (id: string) => {
    if (await showConfirm({ title: 'Delete Run?', message: 'This cannot be undone.', confirmLabel: 'Delete', danger: true })) {
      setRunLogs(prev => prev.filter(r => r.id !== id))
      if (syncService) {
        try { await syncService.deleteRunLog(id) }
        catch (error) { console.error('Failed to delete run log:', error) }
      }
    }
  }

  // ============================================
  // HABITS
  // ============================================

  const saveHabit = async (habit: Habit) => {
    const exists = habits.some(h => h.id === habit.id)
    setHabits(prev => exists ? prev.map(h => h.id === habit.id ? habit : h) : [...prev, habit])
    if (syncService) {
      setIsSyncing(true)
      try {
        await (exists ? syncService.updateHabit(habit) : syncService.createHabit(habit))
        setLastSyncTime(new Date())
      }
      catch (error) { console.error('Failed to sync habit:', error) }
      finally { setIsSyncing(false) }
    }
  }

  // Habit delete: confirm, hide at once, and only delete on the server once
  // the Undo toast has gone (5 s). Undo puts the habit and its history back.
  const [habitUndo, setHabitUndo] = useState<{ habit: Habit; completions: HabitCompletion[] } | null>(null)

  const commitHabitDelete = (habitId: string) => {
    setHabitUndo(cur => (cur && cur.habit.id === habitId ? null : cur))
    if (syncService) {
      syncService.deleteHabit(habitId).catch(error => console.error('Failed to delete habit:', error))
    }
  }

  const deleteHabitHandler = async (habitId: string): Promise<boolean> => {
    const habit = habits.find(h => h.id === habitId)
    if (!habit) return false
    if (await showConfirm({ title: 'Delete habit', message: `${habit.name} and its completion history will be deleted.`, confirmLabel: 'Delete', danger: true })) {
      // A second delete while a toast is showing commits the first one now.
      if (habitUndo) commitHabitDelete(habitUndo.habit.id)
      setHabitUndo({ habit, completions: habitCompletions.filter(c => c.habitId === habitId) })
      setHabits(prev => prev.filter(h => h.id !== habitId))
      setHabitCompletions(prev => prev.filter(c => c.habitId !== habitId))
      return true
    }
    return false
  }

  const undoHabitDelete = () => {
    if (!habitUndo) return
    const { habit, completions } = habitUndo
    setHabits(prev => [...prev, habit].sort((a, b) => a.sortOrder - b.sortOrder))
    setHabitCompletions(prev => [...prev, ...completions])
    setHabitUndo(null)
  }

  const reorderHabitsHandler = async (reordered: Habit[]) => {
    setHabits(reordered)
    if (syncService) {
      try { await syncService.reorderHabits(reordered) }
      catch (error) { console.error('Failed to reorder habits:', error) }
    }
  }

  const setHabitStatus = async (habitId: string, date: string, status: HabitCompletionStatus | 'pending') => {
    setHabitCompletions(prev => {
      const withoutExisting = prev.filter(c => !(c.habitId === habitId && c.date === date))
      if (status === 'pending') return withoutExisting
      return [...withoutExisting, { id: crypto.randomUUID(), habitId, date, status }]
    })
    if (syncService) {
      setIsSyncing(true)
      try { await syncService.setHabitCompletion(habitId, date, status); setLastSyncTime(new Date()) }
      catch (error) { console.error('Failed to sync habit completion:', error) }
      finally { setIsSyncing(false) }
    }
  }

  const cycleHabitStatus = (habitId: string, date: string = todayISO()) => {
    const current = getHabitStatus(habitCompletions, habitId, date)
    setHabitStatus(habitId, date, nextHabitStatus(current))
  }

  // ============================================
  // NUTRITION
  // ============================================

  const syncNutrition = async (label: string, op: () => Promise<void>) => {
    if (!syncService) return
    setIsSyncing(true)
    try { await op(); setLastSyncTime(new Date()) }
    catch (error) { console.error(`Failed to sync ${label}:`, error) }
    finally { setIsSyncing(false) }
  }

  const saveFood = (food: Food) => {
    setFoods(prev => prev.some(f => f.id === food.id) ? prev.map(f => f.id === food.id ? food : f) : [...prev, food].sort((a, b) => a.name.localeCompare(b.name)))
    syncNutrition('food', () => syncService!.saveFood(food))
  }

  const deleteFood = async (foodId: string) => {
    const used = recipes.filter(r => r.items.some(i => i.foodId === foodId))
    const message = used.length > 0
      ? `This food is used in: ${used.map(r => r.name).join(', ')}. It will be removed from those meals. Past log entries are kept.`
      : 'Past log entries are kept.'
    if (!(await showConfirm({ title: 'Delete Food?', message, confirmLabel: 'Delete', danger: true }))) return
    setFoods(prev => prev.filter(f => f.id !== foodId))
    for (const r of used) saveRecipe({ ...r, items: r.items.filter(i => i.foodId !== foodId) })
    syncNutrition('food delete', () => syncService!.deleteFood(foodId))
  }

  const saveRecipe = (recipe: Recipe) => {
    setRecipes(prev => prev.some(r => r.id === recipe.id) ? prev.map(r => r.id === recipe.id ? recipe : r) : [...prev, recipe].sort((a, b) => a.name.localeCompare(b.name)))
    syncNutrition('meal', () => syncService!.saveRecipe(recipe))
  }

  const deleteRecipe = async (recipeId: string) => {
    if (!(await showConfirm({ title: 'Delete Meal?', message: 'Past log entries are kept.', confirmLabel: 'Delete', danger: true }))) return
    setRecipes(prev => prev.filter(r => r.id !== recipeId))
    syncNutrition('meal delete', () => syncService!.deleteRecipe(recipeId))
  }

  const addLogEntries = (date: string, entries: LogEntry[]) => {
    const existing = nutritionLogs.find(l => l.date === date)
    const log: NutritionLog = existing
      ? { ...existing, entries: [...existing.entries, ...entries] }
      : { id: crypto.randomUUID(), date, entries }
    setNutritionLogs(prev => existing ? prev.map(l => l.date === date ? log : l) : [...prev, log])
    syncNutrition('nutrition log', () => syncService!.saveNutritionLog(log))
  }

  const deleteLogEntry = (date: string, entryId: string) => {
    const existing = nutritionLogs.find(l => l.date === date)
    if (!existing) return
    const entries = existing.entries.filter(e => e.id !== entryId)
    if (entries.length === 0) {
      setNutritionLogs(prev => prev.filter(l => l.date !== date))
      syncNutrition('nutrition log delete', () => syncService!.deleteNutritionLog(existing.id))
    } else {
      const log = { ...existing, entries }
      setNutritionLogs(prev => prev.map(l => l.date === date ? log : l))
      syncNutrition('nutrition log', () => syncService!.saveNutritionLog(log))
    }
  }

  // ============================================
  // STEPS AND BODY MEASUREMENTS
  // ============================================

  const saveDailyActivity = (entry: DailyActivity) => {
    setDailyActivity(prev => [...prev.filter(e => e.id !== entry.id && e.date !== entry.date), entry].sort((a, b) => a.date.localeCompare(b.date)))
    syncNutrition('steps', () => syncService!.saveDailyActivity(entry))
  }

  const deleteDailyActivity = (id: string) => {
    setDailyActivity(prev => prev.filter(e => e.id !== id))
    syncNutrition('steps delete', () => syncService!.deleteDailyActivity(id))
  }

  const saveBodyMeasurement = (entry: BodyMeasurement) => {
    setBodyMeasurements(prev => [...prev.filter(e => e.id !== entry.id), entry].sort((a, b) => a.date.localeCompare(b.date)))
    syncNutrition('body measurement', () => syncService!.saveBodyMeasurement(entry))
  }

  const deleteBodyMeasurement = (id: string) => {
    setBodyMeasurements(prev => prev.filter(e => e.id !== id))
    syncNutrition('body measurement delete', () => syncService!.deleteBodyMeasurement(id))
  }

  const saveNutritionGoals = (goals: NutritionGoals) => handleUpdateProfile({ ...userProfile, nutritionGoals: goals })

  // ============================================
  // RENDER
  // ============================================

  return (
    <>
    <div className={`app${workoutMinimized && activeWorkout ? ' has-minimized-bar' : ''}`}>
      {authLoading ? (
        <div className="loading-screen">
          <h1 className="loading-logo"><Wordmark /></h1>
          <p className="loading-text">Loading...</p>
        </div>
      ) : !user ? (
        <AuthView onAuthSuccess={startSession} />
      ) : (
        <>
          {!activeWorkout && !selectedWorkout && !isCreating && !isManagingHabits && (
            <SidebarNav currentView={navView} onNavigate={navigate} userName={displayName(userProfile, user?.email)} userProfile={userProfile} />
          )}

          <div className="desktop-main">
            <div className="desktop-content">
              {user && <SyncIndicator isSyncing={isSyncing} lastSyncTime={lastSyncTime} />}

              <AnimatePresence mode="popLayout" initial={false}>
              {awaitingFirstSync ? (
                // New device, nothing cached: hold Home's shape until the first sync lands, then crossfade.
                <PageView key="boot" kind="fade">
                  <HomeSkeleton />
                </PageView>
              ) : activeWorkout && !showResumePrompt && !workoutMinimized ? (
                <PageView key="workout" kind="fade">
                  <WorkoutView
                    activeWorkout={activeWorkout}
                    elapsedTime={elapsedTime}
                    restDuration={restDuration}
                    activeRestTimer={activeRestTimer}
                    workoutLogs={workoutLogs}
                    exerciseDatabase={exerciseDatabase}
                    onCancel={cancelWorkout}
                    onFinish={finishWorkout}
                    onUpdateSet={updateSet}
                    onToggleSetCompleted={toggleSetCompleted}
                    onAddSet={addSet}
                    onRemoveSet={removeSet}
                    onSetRestDuration={setRestDuration}
                    onSetExerciseRestDuration={setExerciseRestDuration}
                    onSkipInlineRest={() => { setActiveRestTimer(null); void cancelRestNotification() }}
                    onAddExercise={addExerciseToWorkout}
                    onRemoveExercise={removeExerciseFromWorkout}
                    onReorderExercises={reorderWorkoutExercises}
                    onSetWorkoutNotes={setWorkoutNotes}
                    onSetExerciseNotes={setExerciseNotes}
                    onToggleSetType={toggleSetType}
                    onCreateAndAddExercise={createAndAddExerciseToWorkout}
                    onSwitchExercise={switchExerciseInWorkout}
                    onCreateAndSwitchExercise={createAndSwitchExerciseInWorkout}
                    onViewExerciseHistory={setExerciseHistoryTarget}
                    onMinimize={() => setWorkoutMinimized(true)}
                  />
                  <AnimatePresence>
                  {showFinishModal && (() => {
                    const workoutChanges = getWorkoutChanges()
                    return (
                      <FinishWorkoutModal
                        key="finish"
                        originalTemplateName={activeWorkout.originalTemplateId ? templates.find(t => t.id === activeWorkout.originalTemplateId)?.name || null : null}
                        originalTemplateId={activeWorkout.originalTemplateId}
                        hasChanges={workoutChanges.hasChanges}
                        changedExercises={{ added: workoutChanges.added, removed: workoutChanges.removed, isReordered: workoutChanges.isReordered }}
                        currentExercises={activeWorkout.exercises.map(ex => resolveExerciseFromLog(ex, activeWorkout.originalTemplateId))}
                        exerciseLogs={activeWorkout.exercises}
                        duration={Math.floor((Date.now() - activeWorkout.startTime) / 1000)}
                        workoutLogs={workoutLogs}
                        exerciseDatabase={exerciseDatabase}
                        habits={habits}
                        habitCompletions={habitCompletions}
                        onUpdateTemplate={handleUpdateTemplate}
                        onSaveAsNewTemplate={handleSaveAsNewTemplate}
                        onJustFinish={handleJustFinish}
                        onCancel={() => setShowFinishModal(false)}
                        onCompleteLinkedHabit={(habitId) => setHabitStatus(habitId, todayISO(), 'done')}
                        xpBefore={getTotalXp(habits, habitCompletions, workoutLogs, runLogs, todayISO(), userProfile.xpStartDate).totalXp}
                      />
                    )
                  })()}
                  </AnimatePresence>
                </PageView>
              ) : selectedWorkout ? (
                <PageView key="detail" kind="push">
                <WorkoutDetailView
                  workout={selectedWorkout}
                  onBack={() => setSelectedWorkout(null)}
                  onDelete={deleteWorkout}
                  onUpdateDuration={updateWorkoutDuration}
                />
                </PageView>
              ) : !isCreating && !isManagingHabits ? (
                <PageView key="tabs" kind="fade">
                  <AnimatePresence mode="popLayout" initial={false} custom={pageMove}>
                  {currentView === 'dashboard' && (
                    <PageView key="dashboard" kind="tab" move={pageMove}>
                    <DashboardView
                      templates={templates}
                      workoutLogs={workoutLogs}
                      runLogs={runLogs}
                      habits={habits}
                      habitCompletions={habitCompletions}
                      userProfile={userProfile}
                      exerciseDatabase={exerciseDatabase}
                      onStartWorkout={startWorkout}
                      onStartEmptyWorkout={startEmptyWorkout}
                      onAddRun={addRunLog}
                      onViewAllTemplates={() => navigate('start')}
                      onViewHistory={() => navigate('history')}
                      onCycleHabitStatus={(habitId) => cycleHabitStatus(habitId)}
                      onManageHabits={() => setIsManagingHabits(true)}
                    />
                    </PageView>
                  )}

                  {currentView === 'exercises' && (
                    <PageView key="exercises" kind="tab" move={pageMove}>
                    <ExercisesView
                      exerciseDatabase={exerciseDatabase}
                      workoutLogs={workoutLogs}
                      onAddToDatabase={addExerciseToDatabase}
                      onDeleteFromDatabase={deleteExerciseFromDatabase}
                      onOpenExercise={setExerciseHistoryTarget}
                    />
                    </PageView>
                  )}

                  {currentView === 'nutrition' && (
                    <PageView key="nutrition" kind="tab" move={pageMove}>
                    <NutritionView
                      foods={foods}
                      recipes={recipes}
                      nutritionLogs={nutritionLogs}
                      goals={userProfile.nutritionGoals}
                      onAddEntries={addLogEntries}
                      onDeleteEntry={deleteLogEntry}
                      onSaveFood={saveFood}
                      onDeleteFood={deleteFood}
                      onSaveRecipe={saveRecipe}
                      onDeleteRecipe={deleteRecipe}
                      onSaveGoals={saveNutritionGoals}
                    />
                    </PageView>
                  )}

                  {currentView === 'history' && (
                    <PageView key="history" kind="tab" move={pageMove}>
                    <WorkoutsView
                      workoutLogs={workoutLogs}
                      weightEntries={weightEntries}
                      runLogs={runLogs}
                      onStartWorkout={startEmptyWorkout}
                      onSelectWorkout={setSelectedWorkout}
                      onDeleteWorkout={deleteWorkout}
                      onAddWeightEntry={addWeightEntry}
                      onDeleteWeightEntry={deleteWeightEntry}
                      dailyActivity={dailyActivity}
                      bodyMeasurements={bodyMeasurements}
                      onSaveActivity={saveDailyActivity}
                      onDeleteActivity={deleteDailyActivity}
                      onSaveMeasurement={saveBodyMeasurement}
                      onDeleteMeasurement={deleteBodyMeasurement}
                      onDeleteRun={deleteRunLog}
                    />
                    </PageView>
                  )}

                  {currentView === 'start' && (
                    <PageView key="start" kind="tab" move={pageMove}>
                    <TemplatesView
                      templates={templates}
                      workoutLogs={workoutLogs}
                      onCreateTemplate={() => { setSelectedTemplate(null); setIsCreating(true) }}
                      onEditTemplate={editTemplate}
                      onDeleteTemplate={deleteTemplate}
                      onStartWorkout={startWorkout}
                    />
                    </PageView>
                  )}

                  {currentView === 'profile' && (
                    <PageView key="profile" kind="tab" move={pageMove}>
                    <ProfileView
                      userProfile={userProfile}
                      workoutLogs={workoutLogs}
                      weightEntries={weightEntries}
                      runLogs={runLogs}
                      habits={habits}
                      habitCompletions={habitCompletions}
                      onSetHabitStatus={setHabitStatus}
                      onManageHabits={() => setIsManagingHabits(true)}
                      userEmail={user?.email}
                      onUpdateProfile={handleUpdateProfile}
                      onSignOut={handleSignOut}
                    />
                    </PageView>
                  )}

                  </AnimatePresence>
                  <BottomNav currentView={navView} onNavigate={navigate} />
                </PageView>
              ) : isCreating ? (
                <PageView key="create" kind="push">
                <CreateTemplateView
                  exerciseDatabase={exerciseDatabase}
                  templateToEdit={selectedTemplate}
                  onSave={saveTemplate}
                  onCancel={() => { setIsCreating(false); setSelectedTemplate(null) }}
                  onAddToDatabase={addExerciseToDatabase}
                />
                </PageView>
              ) : (
                <PageView key="habits" kind="push">
                <HabitManagementView
                  habits={habits}
                  habitCompletions={habitCompletions}
                  templates={templates}
                  onSaveHabit={saveHabit}
                  onDeleteHabit={deleteHabitHandler}
                  onReorderHabits={reorderHabitsHandler}
                  onBack={() => setIsManagingHabits(false)}
                />
                </PageView>
              )}
              </AnimatePresence>
            </div>
          </div>
        </>
      )}
    </div>

    {workoutMinimized && activeWorkout && (
      <div className="workout-minimized-bar" onClick={() => setWorkoutMinimized(false)}>
        <div className="minimized-bar-left">
          <span className="minimized-bar-dot" />
          <div className="minimized-bar-info">
            <span className="minimized-bar-name">{activeWorkout.templateName}</span>
            <span className="minimized-bar-time">{Math.floor(elapsedTime / 60)}:{String(elapsedTime % 60).padStart(2, '0')} , in progress</span>
          </div>
        </div>
        <Button variant="primary" size="sm" onClick={(e) => { e.stopPropagation(); setWorkoutMinimized(false) }}>Resume</Button>
      </div>
    )}

    <AnimatePresence>
      {habitUndo && (
        <Toast
          key={habitUndo.habit.id}
          message={`Deleted ${habitUndo.habit.name}`}
          actionLabel="Undo"
          onAction={undoHabitDelete}
          onTimeout={() => commitHabitDelete(habitUndo.habit.id)}
        />
      )}
    </AnimatePresence>

    <AnimatePresence>
    {showResumePrompt && activeWorkout && (
      <Sheet
        key="resume"
        onClose={() => setShowResumePrompt(false)}
        title="Resume workout?"
        role="alertdialog"
        zIndex={400}
        dismissible={false}
        className="confirm-sheet"
        footer={
          <>
            <Button variant="secondary" onClick={() => { setActiveWorkout(null); setOriginalTemplateExercises([]); setShowResumePrompt(false) }}>
              Discard
            </Button>
            <Button variant="primary" onClick={() => setShowResumePrompt(false)}>
              Resume
            </Button>
          </>
        }
      >
        <p className="confirm-message">
          <strong>{activeWorkout.templateName}</strong> was started{' '}
          {Math.round((Date.now() - activeWorkout.startTime) / 60000)} min ago.
        </p>
      </Sheet>
    )}
    </AnimatePresence>

    <AnimatePresence>{confirmDialogProps && <ConfirmDialog key="confirm" {...confirmDialogProps} />}</AnimatePresence>
    <AnimatePresence>
    {exerciseHistoryTarget && (
      <ExerciseProgressSheet
        key={exerciseHistoryTarget}
        exerciseName={exerciseHistoryTarget}
        trackingMode={exerciseDatabase.find(e => e.name === exerciseHistoryTarget)?.trackingMode}
        workoutLogs={workoutLogs}
        onClose={() => setExerciseHistoryTarget(null)}
      />
    )}
    </AnimatePresence>
    </>
  )
}

export default App
