import type { Food, Recipe, LogEntry, MealSlot, NutritionGoals, NutritionLog } from '../types'

export const SLOTS: Array<{ key: MealSlot; label: string }> = [
  { key: 'breakfast', label: 'Breakfast' },
  { key: 'lunch', label: 'Lunch' },
  { key: 'dinner', label: 'Dinner' },
  { key: 'snacks', label: 'Snacks' },
]

// Defaults come from the body-recomposition plan: slight deficit, high protein, LDL-friendly.
export const DEFAULT_GOALS: NutritionGoals = {
  calories: 2600,
  protein: 175,
  carbs: 280,
  fat: 75,
  satFat: 20,
  fiber: 35,
}

export interface Macros {
  calories: number
  protein: number
  carbs: number
  fat: number
  satFat: number
  sugar: number
  fiber: number
}

const r1 = (n: number) => Math.round(n * 10) / 10

export function macrosFor(food: Food, grams: number): Macros {
  const f = grams / 100
  return {
    calories: Math.round(food.caloriesPer100 * f),
    protein: r1(food.proteinPer100 * f),
    carbs: r1(food.carbsPer100 * f),
    fat: r1(food.fatPer100 * f),
    satFat: r1(food.satFatPer100 * f),
    sugar: r1(food.sugarPer100 * f),
    fiber: r1(food.fiberPer100 * f),
  }
}

export function sumMacros(items: Array<Partial<Macros>>): Macros {
  const t: Macros = { calories: 0, protein: 0, carbs: 0, fat: 0, satFat: 0, sugar: 0, fiber: 0 }
  for (const i of items) {
    t.calories += i.calories ?? 0
    t.protein += i.protein ?? 0
    t.carbs += i.carbs ?? 0
    t.fat += i.fat ?? 0
    t.satFat += i.satFat ?? 0
    t.sugar += i.sugar ?? 0
    t.fiber += i.fiber ?? 0
  }
  return { calories: Math.round(t.calories), protein: r1(t.protein), carbs: r1(t.carbs), fat: r1(t.fat), satFat: r1(t.satFat), sugar: r1(t.sugar), fiber: r1(t.fiber) }
}

export function makeEntry(food: Food, grams: number, slot: MealSlot, recipeName?: string): LogEntry {
  return {
    id: crypto.randomUUID(),
    foodId: food.id,
    foodName: food.name,
    brand: food.brand,
    grams,
    slot,
    ...macrosFor(food, grams),
    recipeName,
  }
}

// Totals for a recipe at a given scale (1 = as written).
export function recipeMacros(recipe: Recipe, foods: Food[], scale = 1): Macros {
  return sumMacros(
    recipe.items.flatMap(item => {
      const food = foods.find(f => f.id === item.foodId)
      return food ? [macrosFor(food, item.grams * scale)] : []
    })
  )
}

export function recipeEntries(recipe: Recipe, foods: Food[], slot: MealSlot, scale = 1): LogEntry[] {
  return recipe.items.flatMap(item => {
    const food = foods.find(f => f.id === item.foodId)
    return food ? [makeEntry(food, Math.round(item.grams * scale * 10) / 10, slot, recipe.name)] : []
  })
}

// Older logs used `meal` instead of `slot` and had no satFat/fiber. Normalize on load.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function normalizeLog(raw: any): NutritionLog {
  return {
    id: raw.id,
    date: raw.date,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    entries: (raw.entries ?? []).map((e: any) => ({
      ...e,
      slot: e.slot ?? e.meal ?? 'snacks',
      satFat: e.satFat ?? 0,
      fiber: e.fiber ?? 0,
      sugar: e.sugar ?? 0,
    })),
  }
}
