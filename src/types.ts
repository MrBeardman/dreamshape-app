// How a set's numbers are captured. Missing/undefined means 'weight-reps' (the
// original, still the default). 'time' repurposes the existing `reps` field on
// Set to mean seconds held instead of rep count, and hides weight entirely —
// no schema change needed, just a different UI over the same Set shape.
export type ExerciseTrackingMode = 'weight-reps' | 'time'

export interface Exercise {
  id: string
  name: string
  equipment: string
  muscleGroup: string
  notes?: string
  trackingMode?: ExerciseTrackingMode
}

export interface WorkoutTemplate {
  id: string
  name: string
  exercises: Exercise[]
  notes?: string
}

export interface Set {
  id: string
  weight: number
  reps: number
  completed: boolean
  type?: 'warmup' | 'working'
}

export interface ExerciseLog {
  exerciseId: string
  exerciseName: string
  sets: Set[]
  restDuration?: number
  notes?: string
}

export interface WorkoutLog {
  id: string
  templateName: string
  date: string
  exercises: ExerciseLog[]
  duration: number
  activityType?: 'workout' | 'cardio' | 'stretching' | 'recovery'
}

export interface ActiveWorkout {
  templateName: string
  originalTemplateId: string | null
  exercises: ExerciseLog[]
  startTime: number
  notes?: string
}

export interface RunLog {
  id: string
  date: string         // ISO timestamp
  distance: number     // km, e.g. 5.02
  duration: number     // seconds
  averagePace: number  // seconds per km (calculated or manual override)
  paceIsManual: boolean
  averageHR?: number   // bpm
  difficulty: number   // 1–10
  notes?: string
}

export type HabitRecurrenceType = 'daily' | 'weekdays' | 'interval'

export interface HabitRecurrence {
  type: HabitRecurrenceType
  weekdays?: number[]   // type === 'weekdays' only. Date.getDay() convention: 0=Sun..6=Sat
  intervalDays?: number // type === 'interval' only, e.g. 3 = every 3rd day
  anchorDate?: string   // type === 'interval' only, YYYY-MM-DD "day 0" the interval counts from
}

export interface Habit {
  id: string
  name: string
  icon?: string
  recurrence: HabitRecurrence
  timeOfDay?: string          // 'HH:MM' 24h — display/sort only, no notifications
  linkedTemplateId?: string   // optional WorkoutTemplate.id, soft reference
  isActive: boolean           // false = archived: hidden from "due today", kept for history
  sortOrder: number
  createdAt: string           // ISO timestamp — also the earliest date the habit can be "due"
}

export type HabitCompletionStatus = 'done' | 'failed'

export interface HabitCompletion {
  id: string
  habitId: string
  date: string   // YYYY-MM-DD
  status: HabitCompletionStatus
}

export interface UserProfile {
  name: string
  memberSince: string
  role?: 'creator' | 'tester' | 'member'
  peakXp?: number // monotonic high-water mark; never decreases, even if computed XP drops from a retroactive edit
  xpStartDate?: string // YYYY-MM-DD; if set, only habit/workout/run events on or after this date count toward XP ("reset progress")
  nutritionGoals?: NutritionGoals
}

export interface WeightEntry {
  id: string
  date: string   // YYYY-MM-DD
  weight: number // kg
}

export interface DailyActivity {
  id: string
  date: string        // YYYY-MM-DD, one entry per day
  steps: number
  activeKcal?: number // optional, copied from Apple Health
}

export interface BodyMeasurement {
  id: string
  date: string        // YYYY-MM-DD
  source: 'manual' | 'inbody'
  waistCm?: number
  weightKg?: number
  bodyFatPct?: number
  muscleKg?: number   // skeletal muscle mass
  visceralFat?: number
  notes?: string
}

// The signed-in account, as returned by /api/auth/*.
export interface AuthUser {
  id: string
  email: string
  createdAt: string
  role?: 'creator' | 'tester' | 'member'
}

// ─── Nutrition ────────────────────────────────────────────────────────────────

export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snacks'

// Daily targets. satFat is a ceiling, fiber a floor; the rest are targets.
export interface NutritionGoals {
  calories: number
  protein: number
  carbs: number
  fat: number
  satFat: number
  fiber: number
}

export interface FoodPortion {
  name: string   // e.g. "1 scoop", "1 egg"
  grams: number  // grams (or ml, for liquids) in one portion
}

// A saved food/ingredient. All nutrients are per 100 g (or per 100 ml when unit === 'ml').
export interface Food {
  id: string
  name: string
  brand?: string
  unit: 'g' | 'ml'
  caloriesPer100: number
  proteinPer100: number
  carbsPer100: number
  fatPer100: number
  satFatPer100: number
  sugarPer100: number
  fiberPer100: number
  portions?: FoodPortion[]
}

export interface RecipeItem {
  foodId: string
  grams: number
}

// A named set of ingredients (e.g. "Overnight oats") that can be logged in one tap.
export interface Recipe {
  id: string
  name: string
  items: RecipeItem[]
  notes?: string
}

// One logged line. Macros are a snapshot taken at log time, so later edits to a
// food never rewrite history. Logging a recipe expands into one entry per
// ingredient, all tagged with recipeName.
export interface LogEntry {
  id: string
  foodId?: string
  foodName: string
  brand?: string
  grams: number
  slot: MealSlot
  calories: number
  protein: number
  carbs: number
  fat: number
  satFat: number
  sugar: number
  fiber: number
  recipeName?: string
}

export interface NutritionLog {
  id: string
  date: string // YYYY-MM-DD
  entries: LogEntry[]
}
