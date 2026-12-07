// Generates believable demo data for the showcase recordings ("Alex", Gold rank, close to Platinum).
// Run from the repo root:  npx tsx <this file> <out.json>
// Shapes match GET /api/data and /api/auth/* (server/routes/*.ts). Nothing here talks to a server.
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
const { getTotalXp, getWorkoutXp } = await import(new URL('../../src/lib/xp.ts', import.meta.url).href)
const { makeEntry, recipeEntries } = await import(new URL('../../src/lib/nutrition.ts', import.meta.url).href)

const out = process.argv[2] ?? 'fixtures.json'
const TARGET_LO = Number(process.env.XP_LO ?? 9925)   // finishing a workout with one PR (+80) crosses 10,000
const TARGET_HI = Number(process.env.XP_HI ?? 9975)

// deterministic PRNG
let seed = 1337
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff }
const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)]
let uuidN = 0
const uuid = () => {
  uuidN++
  const h = (n: number, len: number) => n.toString(16).padStart(len, '0').slice(-len)
  return `${h(0xa1e0 + (uuidN >> 16), 8)}-${h(uuidN, 4)}-4${h(uuidN * 7, 3)}-8${h(uuidN * 13, 3)}-${h(uuidN * 2654435761, 12)}`
}

const pad = (n: number) => String(n).padStart(2, '0')
const key = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const today = new Date(); today.setHours(12, 0, 0, 0)
const daysAgo = (n: number) => { const d = new Date(today); d.setDate(d.getDate() - n); return d }
const at = (d: Date, h: number, m: number) => { const x = new Date(d); x.setHours(h, m, 0, 0); return x.toISOString() }

// ─── templates ──────────────────────────────────────────────────────────────
type Ex = { id: string; name: string; equipment: string; muscleGroup: string }
const ex = (name: string, equipment: string, muscleGroup: string): Ex => ({ id: uuid(), name, equipment, muscleGroup })
const templates = [
  { id: uuid(), name: 'Push day', notes: 'Bench first, keep the last set honest.', exercises: [
    ex('Bench Press (Barbell)', 'Barbell', 'Chest'),
    ex('Overhead Press (Barbell)', 'Barbell', 'Shoulders'),
    ex('Incline Bench Press (Dumbbell)', 'Dumbbell', 'Chest'),
    ex('Lateral Raise (Dumbbell)', 'Dumbbell', 'Shoulders'),
  ] },
  { id: uuid(), name: 'Pull day', notes: '', exercises: [
    ex('Deadlift (Barbell)', 'Barbell', 'Back'),
    ex('Lat Pulldown (Cable)', 'Cable', 'Back'),
    ex('Seated Row (Cable)', 'Cable', 'Back'),
    ex('Hammer Curl (Dumbbell)', 'Dumbbell', 'Arms'),
  ] },
  { id: uuid(), name: 'Leg day', notes: '', exercises: [
    ex('Squat (Barbell)', 'Barbell', 'Legs'),
    ex('Romanian Deadlift (Barbell)', 'Barbell', 'Back'),
    ex('Leg Press (Machine)', 'Machine', 'Legs'),
    ex('Calf Raise (Machine)', 'Machine', 'Legs'),
  ] },
]
// start weight, step per progression, sets, reps
const prog: Record<string, [number, number, number, number]> = {
  'Bench Press (Barbell)': [70, 2.5, 3, 6],
  'Overhead Press (Barbell)': [42.5, 2.5, 3, 6],
  'Incline Bench Press (Dumbbell)': [24, 2, 3, 10],
  'Lateral Raise (Dumbbell)': [8, 1, 3, 12],
  'Deadlift (Barbell)': [120, 5, 3, 5],
  'Lat Pulldown (Cable)': [55, 2.5, 3, 10],
  'Seated Row (Cable)': [55, 2.5, 3, 10],
  'Hammer Curl (Dumbbell)': [14, 1, 3, 10],
  'Squat (Barbell)': [95, 2.5, 3, 6],
  'Romanian Deadlift (Barbell)': [80, 5, 3, 8],
  'Leg Press (Machine)': [160, 10, 3, 10],
  'Calf Raise (Machine)': [60, 5, 3, 12],
}

// ─── workouts: Mon Push, Wed Pull, Thu/Fri Legs, ~16 weeks, a few skipped ──
const workouts: any[] = []
const sessionCount: Record<string, number> = {}
const WEEKS_BACK = 16 * 7
for (let n = WEEKS_BACK; n >= 1; n--) {
  const d = daysAgo(n)
  const dow = d.getDay()
  let t: (typeof templates)[number] | null = null
  if (dow === 1) t = templates[0]
  else if (dow === 3) t = templates[1]
  else if (dow === 4 && n < 7) t = templates[2]          // this week legs on Thursday
  else if (dow === 5 && n >= 7) t = templates[2]
  if (!t) continue
  if (n >= 7 && rnd() < 0.1) continue                     // the odd missed session
  const s = (sessionCount[t.name] = (sessionCount[t.name] ?? 0) + 1)
  const exercises = t.exercises.map(e => {
    const [w0, step, sets, reps] = prog[e.name]
    const w = w0 + step * Math.floor((s - 1) / 3)          // add weight every third session
    const list = []
    if (e.equipment === 'Barbell' && e.name !== 'Romanian Deadlift (Barbell)')
      list.push({ id: uuid(), weight: Math.round(w * 0.6 / 2.5) * 2.5, reps: 8, completed: true, type: 'warmup' })
    for (let i = 0; i < sets; i++)
      list.push({ id: uuid(), weight: w, reps: Math.max(3, reps - (i === sets - 1 && rnd() < 0.5 ? 1 : 0)), completed: true, type: 'working' })
    return { exerciseId: e.id, exerciseName: e.name, sets: list, restDuration: e.equipment === 'Barbell' ? 150 : 90 }
  })
  const start = at(d, 17 + Math.floor(rnd() * 2), Math.floor(rnd() * 4) * 15)
  workouts.push({ id: uuid(), templateName: t.name, date: start, exercises, duration: 3000 + Math.floor(rnd() * 1500), activityType: 'workout' })
}
workouts.sort((a, b) => b.date.localeCompare(a.date))

// ─── runs: Tuesday and most Sundays ─────────────────────────────────────────
const runs: any[] = []
for (let n = WEEKS_BACK; n >= 1; n--) {
  const d = daysAgo(n)
  const dow = d.getDay()
  if (!(dow === 2 || (dow === 0 && rnd() < 0.7))) continue
  const long = dow === 0
  const distance = Math.round((long ? 8 + rnd() * 4 : 5 + rnd() * 1.5) * 100) / 100
  const fitness = (WEEKS_BACK - n) / WEEKS_BACK                // gets a little faster
  const pace = Math.round((long ? 352 : 330) - fitness * 22 + rnd() * 14)
  runs.push({
    id: uuid(), date: at(d, 7, 10), distance, duration: Math.round(distance * pace), averagePace: pace, paceIsManual: false,
    averageHR: 142 + Math.floor(rnd() * 22), difficulty: long ? 6 + Math.floor(rnd() * 3) : 4 + Math.floor(rnd() * 3),
    notes: long ? pick(['Easy long run by the river', 'Hilly loop, felt strong', 'Negative split', undefined]) : undefined,
  })
}
runs.sort((a, b) => b.date.localeCompare(a.date))

// ─── weight: weekly, slow cut ───────────────────────────────────────────────
const weightEntries: any[] = []
for (let n = WEEKS_BACK; n >= 0; n -= 7) {
  const f = (WEEKS_BACK - n) / WEEKS_BACK
  weightEntries.push({ id: uuid(), date: key(daysAgo(n)), weight: Math.round((83.8 - f * 3.4 + (rnd() - 0.5) * 0.6) * 10) / 10 })
}

// ─── habits ─────────────────────────────────────────────────────────────────
const habitDefs = [
  { name: 'Morning mobility, 10 min', timeOfDay: '07:00', recurrence: { type: 'daily' }, miss: 0.08 },
  { name: 'Drink 2 L of water', recurrence: { type: 'daily' }, miss: 0.0 },
  { name: 'Strength session', timeOfDay: '17:30', recurrence: { type: 'weekdays', weekdays: [1, 3, 4, 5, 6] }, linked: true, miss: 0.1 },
  { name: 'Walk 8,000 steps', recurrence: { type: 'daily' }, miss: 0.12 },
  { name: 'Read 20 pages', timeOfDay: '21:30', recurrence: { type: 'daily' }, miss: 0.15 },
]

function buildHabits(historyDays: number, extraFirstDay: number) {
  let s = 99
  const r = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff }
  const created = daysAgo(historyDays + 1)
  const habits = habitDefs.map((h, i) => ({
    id: `b0b0b0b0-0000-4000-8000-00000000000${i + 1}`,
    name: h.name,
    recurrence: h.recurrence,
    timeOfDay: h.timeOfDay,
    linkedTemplateId: h.linked ? templates[0].id : undefined,
    isActive: true,
    sortOrder: i,
    createdAt: created.toISOString(),
  }))
  const completions: any[] = []
  for (let n = historyDays + 1; n >= 1; n--) {
    const d = daysAgo(n)
    const dk = key(d)
    habits.forEach((h, i) => {
      const def = habitDefs[i]
      if (def.recurrence.type === 'weekdays' && !(def.recurrence as any).weekdays.includes(d.getDay())) return
      const roll = r()
      if (n === historyDays + 1 && i >= extraFirstDay) return    // fine-tuning: partial first day
      // recent 40 days: water + mobility never missed (live streaks, Iron Will)
      const miss = n <= 40 && i <= 1 ? 0 : def.miss
      if (roll < miss) {
        if (roll < miss / 2) completions.push({ id: `c0c0c0c0-0000-4000-8000-${String(completions.length).padStart(12, '0')}`, habitId: h.id, date: dk, status: 'failed' })
        return
      }
      completions.push({ id: `c0c0c0c0-0000-4000-8000-${String(completions.length).padStart(12, '0')}`, habitId: h.id, date: dk, status: 'done' })
    })
  }
  return { habits, completions }
}

const todayKey = key(today)
function xpFor(hd: number, extra: number) {
  const { habits, completions } = buildHabits(hd, extra)
  return { habits, completions, xp: getTotalXp(habits as any, completions, workouts, runs, todayKey).totalXp }
}

let best: ReturnType<typeof xpFor> | null = null
search:
for (let hd = 5; hd < 200; hd++) {
  for (let extra = 0; extra <= habitDefs.length; extra++) {
    const res = xpFor(hd, extra)
    if (res.xp >= TARGET_LO && res.xp <= TARGET_HI) { best = res; break search }
    if (res.xp > TARGET_HI) break search
  }
}
if (!best) { console.error('could not hit XP target'); process.exit(1) }

// ─── nutrition (Dec 2026): saved foods, three meals, 3 weeks of logs; today has dinner still open ─────────
// Per-100 values are common generic figures, good enough for demo data.
type F = [string, string | undefined, 'g' | 'ml', number, number, number, number, number, number, number, [string, number][]?]
const foodDefs: F[] = [
  ['Rolled oats', undefined, 'g', 379, 13.2, 67.7, 6.5, 1.1, 1, 10.1, [['1 bowl', 80]]],
  ['Greek yogurt 2%', undefined, 'g', 73, 10, 3.9, 2, 1.3, 3.6, 0, [['1 cup', 170]]],
  ['Blueberries', undefined, 'g', 57, 0.7, 14.5, 0.3, 0, 10, 2.4],
  ['Banana', undefined, 'g', 89, 1.1, 22.8, 0.3, 0.1, 12.2, 2.6, [['1 banana', 120]]],
  ['Whey protein', 'Vanilla', 'g', 380, 78, 8, 6, 3, 5, 0, [['1 scoop', 30]]],
  ['Egg', undefined, 'g', 143, 12.6, 0.7, 9.5, 3.1, 0.4, 0, [['1 egg', 55]]],
  ['Wholegrain bread', undefined, 'g', 247, 13, 41, 3.4, 0.7, 6, 7, [['1 slice', 40]]],
  ['Chicken breast', undefined, 'g', 165, 31, 0, 3.6, 1, 0, 0],
  ['Basmati rice, cooked', undefined, 'g', 130, 2.7, 28, 0.3, 0.1, 0, 0.4],
  ['Broccoli', undefined, 'g', 34, 2.8, 6.6, 0.4, 0, 1.7, 2.6],
  ['Olive oil', undefined, 'g', 884, 0, 0, 100, 14, 0, 0, [['1 tbsp', 13]]],
  ['Salmon fillet', undefined, 'g', 208, 20, 0, 13, 3.1, 0, 0],
  ['Sweet potato', undefined, 'g', 86, 1.6, 20, 0.1, 0, 4.2, 3],
  ['Skimmed milk', undefined, 'ml', 35, 3.4, 5, 0.1, 0.1, 5, 0, [['1 glass', 250]]],
  ['Almonds', undefined, 'g', 579, 21, 22, 50, 3.8, 4.4, 12.5, [['1 handful', 30]]],
  ['Cottage cheese', undefined, 'g', 98, 11, 3.4, 4.3, 1.7, 2.7, 0],
  ['Apple', undefined, 'g', 52, 0.3, 14, 0.2, 0, 10, 2.4, [['1 apple', 180]]],
]
const foods = foodDefs.map(([name, brand, unit, kcal, p, c, f, sf, su, fi, portions]) => ({
  id: uuid(), name, ...(brand ? { brand } : {}), unit, caloriesPer100: kcal, proteinPer100: p, carbsPer100: c, fatPer100: f,
  satFatPer100: sf, sugarPer100: su, fiberPer100: fi, ...(portions ? { portions: portions.map(([n, g]) => ({ name: n, grams: g })) } : {}),
}))
const food = (n: string) => foods.find(x => x.name === n)!
const recipe = (name: string, items: [string, number][], notes?: string) =>
  ({ id: uuid(), name, items: items.map(([n, g]) => ({ foodId: food(n).id, grams: g })), ...(notes ? { notes } : {}) })
const recipes = [
  recipe('Overnight oats', [['Rolled oats', 80], ['Greek yogurt 2%', 150], ['Blueberries', 80], ['Whey protein', 30]], 'Mix the night before.'),
  recipe('Chicken rice bowl', [['Chicken breast', 200], ['Basmati rice, cooked', 250], ['Broccoli', 150], ['Olive oil', 10]]),
  recipe('Salmon and sweet potato', [['Salmon fillet', 180], ['Sweet potato', 300], ['Broccoli', 120]]),
]
const meal = (n: string) => recipes.find(r => r.name === n)!
const nutritionGoals = { calories: 2600, protein: 175, carbs: 280, fat: 75, satFat: 20, fiber: 35 }
let nseed = 4242
const nr = () => { nseed = (nseed * 1103515245 + 12345) & 0x7fffffff; return nseed / 0x7fffffff }
const nutritionLogs: { id: string; date: string; entries: unknown[] }[] = []
for (let n = 0; n <= 21; n++) {
  const d = daysAgo(n)
  const e: unknown[] = []
  const add = (x: unknown[]) => e.push(...x)
  add(nr() < 0.7 ? recipeEntries(meal('Overnight oats'), foods, 'breakfast') : [makeEntry(food('Egg'), 165, 'breakfast'), makeEntry(food('Wholegrain bread'), 80, 'breakfast')])
  add(recipeEntries(meal('Chicken rice bowl'), foods, 'lunch', nr() < 0.5 ? 1 : 1.2))
  add([makeEntry(food('Apple'), 180, 'snacks'), makeEntry(food('Almonds'), 30, 'snacks')])
  if (n > 0) {
    add(nr() < 0.5 ? recipeEntries(meal('Salmon and sweet potato'), foods, 'dinner') : [makeEntry(food('Cottage cheese'), 250, 'dinner'), makeEntry(food('Wholegrain bread'), 80, 'dinner'), makeEntry(food('Skimmed milk'), 250, 'dinner')])
    if (nr() < 0.4) add([makeEntry(food('Whey protein'), 30, 'snacks'), makeEntry(food('Banana'), 120, 'snacks')])
  }
  nutritionLogs.push({ id: uuid(), date: key(d), entries: e })
}

const profile = { name: 'Alex', memberSince: daysAgo(150).toISOString(), role: 'member', peakXp: Math.floor(best.xp), nutritionGoals }
const user = { id: 'a1e0a1e0-0000-4000-8000-000000000001', email: 'alex@example.com', createdAt: daysAgo(150).toISOString(), role: 'member' }
const data = {
  profile,
  templates: templates.map(t => ({ ...t, notes: t.notes || null })),
  workouts,
  exercises: [],
  weightEntries,
  runLogs: runs,
  habits: best.habits,
  habitCompletions: best.completions,
  foods,
  recipes,
  nutritionLogs,
}
writeFileSync(out, JSON.stringify({ user, data }, null, 1))
const w = getWorkoutXp(workouts)
console.log(JSON.stringify({ xp: best.xp, workouts: workouts.length, runs: runs.length, habits: best.habits.length, completions: best.completions.length, habitStart: best.habits[0].createdAt, workoutXp: w }))
