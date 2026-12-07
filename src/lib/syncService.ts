import { supabase } from './supabase'
import type { WorkoutTemplate, WorkoutLog, UserProfile, WeightEntry, RunLog, Habit, HabitCompletion, HabitCompletionStatus, Food, Recipe, NutritionLog } from '../types'
import { normalizeLog } from './nutrition'

export class SyncService {
  private userId: string
  private syncInProgress = false

  constructor(userId: string) {
    this.userId = userId
  }

  // ============================================
  // INITIAL MIGRATION (localStorage → Supabase)
  // ============================================
  async migrateLocalDataToSupabase(): Promise<void> {
    if (this.syncInProgress) return
    this.syncInProgress = true

    try {
      const migrationKey = `migration_completed_${this.userId}`
      if (localStorage.getItem(migrationKey) === 'true') {
        this.syncInProgress = false
        return
      }

      const localProfile = this.getLocalProfile()
      const localTemplates = this.getLocalTemplates()
      const localWorkouts = this.getLocalWorkouts()
      const localExercises = this.getLocalExercises()
      const localWeightEntries = this.getLocalWeightEntries()
      const localRunLogs = this.getLocalRunLogs()

      if (localProfile) await this.updateProfile(localProfile)
      for (const template of localTemplates) await this.createTemplate(template)
      for (const workout of localWorkouts) await this.createWorkout(workout)
      for (const exercise of localExercises) await this.createCustomExercise(exercise)
      for (const entry of localWeightEntries) await this.upsertWeightEntry(entry)
      for (const run of localRunLogs) await this.createRunLog(run)

      localStorage.setItem(migrationKey, 'true')
    } catch (error) {
      console.error('Migration failed:', error)
      throw error
    } finally {
      this.syncInProgress = false
    }
  }

  // ============================================
  // LOAD DATA FROM SUPABASE
  // ============================================
  async loadAllData(): Promise<{
    profile: UserProfile | null
    templates: WorkoutTemplate[]
    workouts: WorkoutLog[]
    exercises: Array<{ name: string; muscleGroup: string; equipment: string; trackingMode?: 'weight-reps' | 'time' }>
    weightEntries: WeightEntry[]
    runLogs: RunLog[]
    habits: Habit[]
    habitCompletions: HabitCompletion[]
    foods: Food[]
    recipes: Recipe[]
    nutritionLogs: NutritionLog[]
  }> {
    try {
      const [profileRes, templatesRes, workoutsRes, exercisesRes, weightRes, runsRes, habitsRes, habitCompletionsRes, foodsRes, recipesRes, nutritionRes] =
        await Promise.all([
          supabase.from('profiles').select('*').eq('id', this.userId).single(),
          supabase.from('templates').select('*').eq('user_id', this.userId).order('created_at', { ascending: false }),
          supabase.from('workouts').select('*').eq('user_id', this.userId).order('date', { ascending: false }),
          supabase.from('custom_exercises').select('*').eq('user_id', this.userId).order('name'),
          supabase.from('weight_entries').select('*').eq('user_id', this.userId).order('date', { ascending: true }),
          supabase.from('run_logs').select('*').eq('user_id', this.userId).order('date', { ascending: false }),
          supabase.from('habits').select('*').eq('user_id', this.userId).order('sort_order', { ascending: true }),
          supabase.from('habit_completions').select('*').eq('user_id', this.userId),
          supabase.from('foods').select('*').eq('user_id', this.userId).order('name'),
          supabase.from('recipes').select('*').eq('user_id', this.userId).order('name'),
          supabase.from('nutrition_logs').select('*').eq('user_id', this.userId).order('date', { ascending: false }),
        ])

      const profile: UserProfile | null = profileRes.data
        ? {
            name: profileRes.data.name,
            memberSince: profileRes.data.member_since,
            role: profileRes.data.role ?? undefined,
            peakXp: profileRes.data.peak_xp ?? undefined,
            xpStartDate: profileRes.data.xp_start_date ?? undefined,
            nutritionGoals: profileRes.data.nutrition_goals ?? undefined,
          }
        : null

      const templates: WorkoutTemplate[] = (templatesRes.data || []).map(t => ({
        id: t.id,
        name: t.name,
        exercises: t.exercises,
        notes: t.notes,
      }))

      const workouts: WorkoutLog[] = (workoutsRes.data || []).map(w => ({
        id: w.id,
        templateName: w.template_name,
        date: w.date,
        exercises: w.exercises,
        duration: w.duration,
        activityType: w.activity_type,
      }))

      const exercises = (exercisesRes.data || []).map(e => ({
        name: e.name,
        muscleGroup: e.muscle_group,
        equipment: e.equipment,
        trackingMode: (e.tracking_mode ?? undefined) as 'weight-reps' | 'time' | undefined,
      }))

      const weightEntries: WeightEntry[] = (weightRes.data || []).map(e => ({
        id: e.id,
        date: e.date,
        weight: e.weight,
      }))

      const runLogs: RunLog[] = (runsRes.data || []).map(r => ({
        id: r.id,
        date: r.date,
        distance: r.distance,
        duration: r.duration,
        averagePace: r.average_pace,
        paceIsManual: r.pace_is_manual ?? false,
        averageHR: r.average_hr ?? undefined,
        difficulty: r.difficulty,
        notes: r.notes ?? undefined,
      }))

      const habits: Habit[] = (habitsRes.data || []).map(h => ({
        id: h.id,
        name: h.name,
        icon: h.icon ?? undefined,
        recurrence: h.recurrence,
        timeOfDay: h.time_of_day ?? undefined,
        linkedTemplateId: h.linked_template_id ?? undefined,
        isActive: h.is_active,
        sortOrder: h.sort_order ?? 0,
        createdAt: h.created_at,
      }))

      const habitCompletions: HabitCompletion[] = (habitCompletionsRes.data || []).map(c => ({
        id: c.id,
        habitId: c.habit_id,
        date: c.date,
        status: c.status,
      }))

      const foods: Food[] = (foodsRes.data || []).map(f => ({
        id: f.id,
        name: f.name,
        brand: f.brand ?? undefined,
        unit: f.unit ?? 'g',
        caloriesPer100: Number(f.calories_per_100),
        proteinPer100: Number(f.protein_per_100),
        carbsPer100: Number(f.carbs_per_100),
        fatPer100: Number(f.fat_per_100),
        satFatPer100: Number(f.sat_fat_per_100),
        sugarPer100: Number(f.sugar_per_100),
        fiberPer100: Number(f.fiber_per_100),
        portions: f.portions ?? undefined,
      }))

      const recipes: Recipe[] = (recipesRes.data || []).map(r => ({
        id: r.id,
        name: r.name,
        items: r.items ?? [],
        notes: r.notes ?? undefined,
      }))

      // One row per day is the rule, but older data may have duplicates; first one wins.
      const seenDates = new Set<string>()
      const nutritionLogs: NutritionLog[] = []
      for (const row of nutritionRes.data || []) {
        if (seenDates.has(row.date)) continue
        seenDates.add(row.date)
        nutritionLogs.push(normalizeLog(row))
      }

      return { profile, templates, workouts, exercises, weightEntries, runLogs, habits, habitCompletions, foods, recipes, nutritionLogs }
    } catch (error) {
      console.error('Failed to load data:', error)
      return {
        profile: this.getLocalProfile(),
        templates: this.getLocalTemplates(),
        workouts: this.getLocalWorkouts(),
        exercises: this.getLocalExercises(),
        weightEntries: this.getLocalWeightEntries(),
        runLogs: this.getLocalRunLogs(),
        habits: this.getLocalHabits(),
        habitCompletions: this.getLocalHabitCompletions(),
        foods: JSON.parse(localStorage.getItem('dreamshape_foods') || '[]'),
        recipes: JSON.parse(localStorage.getItem('dreamshape_recipes') || '[]'),
        nutritionLogs: JSON.parse(localStorage.getItem('dreamshape_nutrition_logs') || '[]'),
      }
    }
  }

  // ============================================
  // PROFILE
  // ============================================
  async updateProfile(profile: UserProfile): Promise<void> {
    try {
      await supabase
        .from('profiles')
        .update({ name: profile.name, role: profile.role ?? null, peak_xp: profile.peakXp ?? 0, xp_start_date: profile.xpStartDate ?? null, nutrition_goals: profile.nutritionGoals ?? null })
        .eq('id', this.userId)
      localStorage.setItem('dreamshape_profile', JSON.stringify(profile))
    } catch (error) {
      console.error('Failed to update profile:', error)
      localStorage.setItem('dreamshape_profile', JSON.stringify(profile))
    }
  }

  // ============================================
  // TEMPLATES
  // ============================================
  async createTemplate(template: WorkoutTemplate): Promise<void> {
    const { error } = await supabase.from('templates').insert({
      id: template.id,
      user_id: this.userId,
      name: template.name,
      exercises: template.exercises,
      notes: template.notes || null,
    }).select()
    if (error) throw error
  }

  async updateTemplate(template: WorkoutTemplate): Promise<void> {
    const { error } = await supabase
      .from('templates')
      .update({ name: template.name, exercises: template.exercises, notes: template.notes || null })
      .eq('id', template.id)
      .eq('user_id', this.userId)
    if (error) throw error
  }

  async deleteTemplate(templateId: string): Promise<void> {
    const { error } = await supabase
      .from('templates')
      .delete()
      .eq('id', templateId)
      .eq('user_id', this.userId)
    if (error) throw error
  }

  // ============================================
  // WORKOUTS
  // ============================================
  async createWorkout(workout: WorkoutLog): Promise<void> {
    const { error } = await supabase.from('workouts').insert({
      id: workout.id,
      user_id: this.userId,
      template_name: workout.templateName,
      date: workout.date,
      duration: workout.duration,
      exercises: workout.exercises,
      activity_type: workout.activityType || 'workout',
    }).select()
    if (error) throw error
  }

  async updateWorkout(workoutId: string, updates: { duration?: number; date?: string }): Promise<void> {
    const { error } = await supabase
      .from('workouts')
      .update(updates)
      .eq('id', workoutId)
      .eq('user_id', this.userId)
    if (error) throw error
  }

  async deleteWorkout(workoutId: string): Promise<void> {
    const { error } = await supabase
      .from('workouts')
      .delete()
      .eq('id', workoutId)
      .eq('user_id', this.userId)
    if (error) throw error
  }

  // ============================================
  // CUSTOM EXERCISES
  // ============================================
  async createCustomExercise(exercise: { name: string; muscleGroup: string; equipment: string; trackingMode?: 'weight-reps' | 'time' }): Promise<void> {
    try {
      await supabase.from('custom_exercises').insert({
        user_id: this.userId,
        name: exercise.name,
        muscle_group: exercise.muscleGroup,
        equipment: exercise.equipment,
        tracking_mode: exercise.trackingMode ?? null,
      })
    } catch (error) {
      if (!(error as any)?.message?.includes('duplicate')) {
        console.error('Failed to create custom exercise:', error)
      }
    }
  }

  async deleteCustomExercise(exerciseName: string): Promise<void> {
    await supabase
      .from('custom_exercises')
      .delete()
      .eq('name', exerciseName)
      .eq('user_id', this.userId)
  }

  // ============================================
  // WEIGHT ENTRIES
  // ============================================
  async upsertWeightEntry(entry: WeightEntry): Promise<void> {
    const { error } = await supabase.from('weight_entries').upsert({
      id: entry.id,
      user_id: this.userId,
      date: entry.date,
      weight: entry.weight,
    }, { onConflict: 'id' })
    if (error) throw error
  }

  async deleteWeightEntry(entryId: string): Promise<void> {
    await supabase
      .from('weight_entries')
      .delete()
      .eq('id', entryId)
      .eq('user_id', this.userId)
  }

  // ============================================
  // RUN LOGS
  // ============================================
  async createRunLog(run: RunLog): Promise<void> {
    const { error } = await supabase.from('run_logs').insert({
      id: run.id,
      user_id: this.userId,
      date: run.date,
      distance: run.distance,
      duration: run.duration,
      average_pace: run.averagePace,
      pace_is_manual: run.paceIsManual,
      average_hr: run.averageHR ?? null,
      difficulty: run.difficulty,
      notes: run.notes ?? null,
    })
    if (error) throw error
  }

  async deleteRunLog(runId: string): Promise<void> {
    await supabase
      .from('run_logs')
      .delete()
      .eq('id', runId)
      .eq('user_id', this.userId)
  }

  // ============================================
  // LOCALSTORAGE HELPERS
  // ============================================
  private getLocalProfile(): UserProfile | null {
    try { return JSON.parse(localStorage.getItem('dreamshape_profile') || 'null') } catch { return null }
  }

  private getLocalTemplates(): WorkoutTemplate[] {
    try { return JSON.parse(localStorage.getItem('dreamshape_templates') || '[]') } catch { return [] }
  }

  private getLocalWorkouts(): WorkoutLog[] {
    try { return JSON.parse(localStorage.getItem('dreamshape_workouts') || '[]') } catch { return [] }
  }

  private getLocalExercises(): Array<{ name: string; muscleGroup: string; equipment: string; trackingMode?: 'weight-reps' | 'time' }> {
    try { return JSON.parse(localStorage.getItem('dreamshape_exercises') || '[]') } catch { return [] }
  }

  private getLocalWeightEntries(): WeightEntry[] {
    try { return JSON.parse(localStorage.getItem('dreamshape_weight') || '[]') } catch { return [] }
  }

  private getLocalRunLogs(): RunLog[] {
    try { return JSON.parse(localStorage.getItem('dreamshape_runs') || '[]') } catch { return [] }
  }

  private getLocalHabits(): Habit[] {
    try { return JSON.parse(localStorage.getItem('dreamshape_habits') || '[]') } catch { return [] }
  }

  private getLocalHabitCompletions(): HabitCompletion[] {
    try { return JSON.parse(localStorage.getItem('dreamshape_habit_completions') || '[]') } catch { return [] }
  }

  // ============================================
  // HABITS
  // ============================================
  async createHabit(habit: Habit): Promise<void> {
    const { error } = await supabase.from('habits').insert({
      id: habit.id,
      user_id: this.userId,
      name: habit.name,
      icon: habit.icon ?? null,
      recurrence: habit.recurrence,
      time_of_day: habit.timeOfDay ?? null,
      linked_template_id: habit.linkedTemplateId ?? null,
      is_active: habit.isActive,
      sort_order: habit.sortOrder,
      created_at: habit.createdAt,
    })
    if (error) throw error
  }

  async updateHabit(habit: Habit): Promise<void> {
    const { error } = await supabase
      .from('habits')
      .update({
        name: habit.name,
        icon: habit.icon ?? null,
        recurrence: habit.recurrence,
        time_of_day: habit.timeOfDay ?? null,
        linked_template_id: habit.linkedTemplateId ?? null,
        is_active: habit.isActive,
        sort_order: habit.sortOrder,
      })
      .eq('id', habit.id)
      .eq('user_id', this.userId)
    if (error) throw error
  }

  async deleteHabit(habitId: string): Promise<void> {
    await supabase.from('habits').delete().eq('id', habitId).eq('user_id', this.userId)
  }

  async reorderHabits(habits: Habit[]): Promise<void> {
    await Promise.all(
      habits.map(h => supabase.from('habits').update({ sort_order: h.sortOrder }).eq('id', h.id).eq('user_id', this.userId))
    )
  }

  async setHabitCompletion(habitId: string, date: string, status: HabitCompletionStatus | 'pending'): Promise<void> {
    if (status === 'pending') {
      await supabase.from('habit_completions').delete().eq('habit_id', habitId).eq('date', date).eq('user_id', this.userId)
      return
    }
    const { data: existing } = await supabase
      .from('habit_completions')
      .select('id')
      .eq('habit_id', habitId)
      .eq('date', date)
      .eq('user_id', this.userId)
      .maybeSingle()
    const { error } = await supabase.from('habit_completions').upsert({
      id: existing?.id ?? crypto.randomUUID(),
      user_id: this.userId,
      habit_id: habitId,
      date,
      status,
    }, { onConflict: 'id' })
    if (error) throw error
  }
  // ============================================
  // NUTRITION: FOODS, RECIPES, DAILY LOGS
  // ============================================
  async upsertFood(food: Food): Promise<void> {
    const { error } = await supabase.from('foods').upsert({
      id: food.id,
      user_id: this.userId,
      name: food.name,
      brand: food.brand ?? null,
      unit: food.unit,
      calories_per_100: food.caloriesPer100,
      protein_per_100: food.proteinPer100,
      carbs_per_100: food.carbsPer100,
      fat_per_100: food.fatPer100,
      sat_fat_per_100: food.satFatPer100,
      sugar_per_100: food.sugarPer100,
      fiber_per_100: food.fiberPer100,
      portions: food.portions ?? null,
    }, { onConflict: 'id' })
    if (error) throw error
  }

  async deleteFood(foodId: string): Promise<void> {
    const { error } = await supabase.from('foods').delete().eq('id', foodId).eq('user_id', this.userId)
    if (error) throw error
  }

  async upsertRecipe(recipe: Recipe): Promise<void> {
    const { error } = await supabase.from('recipes').upsert({
      id: recipe.id,
      user_id: this.userId,
      name: recipe.name,
      items: recipe.items,
      notes: recipe.notes ?? null,
    }, { onConflict: 'id' })
    if (error) throw error
  }

  async deleteRecipe(recipeId: string): Promise<void> {
    const { error } = await supabase.from('recipes').delete().eq('id', recipeId).eq('user_id', this.userId)
    if (error) throw error
  }

  async upsertNutritionLog(log: NutritionLog): Promise<void> {
    const { error } = await supabase.from('nutrition_logs').upsert({
      id: log.id,
      user_id: this.userId,
      date: log.date,
      entries: log.entries,
    }, { onConflict: 'id' })
    if (error) throw error
  }

  async deleteNutritionLog(logId: string): Promise<void> {
    const { error } = await supabase.from('nutrition_logs').delete().eq('id', logId).eq('user_id', this.userId)
    if (error) throw error
  }
}
