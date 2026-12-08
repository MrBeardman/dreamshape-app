# DreamShape — Codebase Reference

> Complete map of the project for fast feature work. Updated: 2026-02-28.

---

## What the app is

**DreamShape** is a mobile-first PWA: workout tracker + nutrition logger + habit tracker.
Built with React 19 + TypeScript + Vite 7. Own login (signed session cookie) and cloud sync through an Express API on MySQL/MariaDB (Hostinger).
Data is written to **localStorage** immediately (offline-first) and synced to the **server** (MySQL via Prisma) async.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | React 19, TypeScript |
| Build | Vite 7 |
| Backend | Node + Express (`server/`): serves `dist/`, JSON API under `/api`, MCP endpoint |
| Auth | Own login: bcrypt/scrypt password check + HMAC-signed session cookie (`server/auth/`) |
| Database | MySQL / MariaDB via Prisma (`prisma/schema.prisma`) |
| Drag & Drop | @dnd-kit/core, @dnd-kit/sortable |
| Charts | Recharts |
| Styling | Modular plain CSS (`src/App-redesign.css` imports all) |
| State | useState / useEffect (no global store) |
| Deployment | Hostinger Node.js app (`dist-server/index.js`) |

---

## File Tree

```
src/
├── main.tsx
├── App.tsx                       — Root: all global state, handlers, view routing
├── App-redesign.css              — CSS entry point (imports all modules)
├── types.ts                      — All TypeScript interfaces
├── data/
│   └── defaultExercises.ts       — 55 built-in exercises (6 muscle groups)
├── lib/
│   ├── api.ts                     - fetch wrapper for /api (ApiError, 401 hook)
│   ├── auth.ts                    - sign in / up / out, session lookup
│   ├── syncService.ts            — SyncService class: calls the /api sync routes + local migration
│   ├── nutrition.ts              — macro maths: macrosFor, sumMacros, makeEntry, recipeEntries, normalizeLog, DEFAULT_GOALS
│   ├── exerciseStats.ts          — getExerciseHistory(workoutLogs, exerciseName)
│   └── notifications.ts          — requestNotificationPermission, scheduleRestNotification, cancelRestNotification
├── hooks/
│   ├── useWorkoutTimer.ts        — elapsedTime, restDuration, activeRestTimer + effects
│   └── useConfirm.ts             — async confirm dialog hook
├── components/
│   ├── AuthView.tsx              — Sign in / sign up form
│   ├── BottomNav.tsx             — Mobile bottom nav: Home | Habits | Start | Nutrition | Profile
│   ├── SidebarNav.tsx            — Desktop sidebar nav (same 5 tabs)
│   ├── SyncIndicator.tsx         — Fixed top-right sync status badge
│   ├── CircularProgress.tsx      — Reusable SVG circular progress widget
│   ├── ConfirmDialog.tsx         — Bottom-sheet confirm modal (used via useConfirm)
│   ├── DashboardView.tsx         — Home tab: stats, habits widget, templates, nutrition widget, history link
│   ├── HabitsView.tsx            — Habits & Tasks tab (two sub-tabs)
│   ├── NutritionView.tsx         — Nutrition tab: date nav, summary ring, meal sections
│   ├── NutritionView.tsx         — Nutrition tab: Log / Foods / Meals (sub-components in components/nutrition/)
│   ├── ProfileView.tsx           — Profile tab: goals, PRs, charts (calendar + volume), stats, settings
│   ├── WorkoutsView.tsx          — Workout history list (swipe to delete)
│   ├── WorkoutDetailView.tsx     — Read-only logged workout detail
│   ├── TemplatesView.tsx         — Start tab: template list
│   ├── CreateTemplateView.tsx    — Create / edit template (dnd-kit sortable)
│   ├── WorkoutView.tsx           — Active workout screen
│   ├── ExerciseCard.tsx          — Sortable exercise card: sets, rest timer, PR flash, notes
│   ├── ExerciseProgressSheet.tsx — Progressive overload bottom sheet (Recharts LineChart)
│   └── FinishWorkoutModal.tsx    — Finish workout flow (update / save-new / just finish)
└── styles/
    ├── variables.css             — CSS custom properties (--bg-primary, --primary #f5c518, etc.)
    ├── base.css
    └── components/
        ├── auth.css
        ├── bottom-nav.css
        ├── dashboard.css
        ├── desktop-layout.css
        ├── habits.css            — HabitsView + home habits widget
        ├── profile.css
        ├── progress-sheet.css    — ExerciseProgressSheet
        ├── sync-indicator.css
        ├── theme-toggle.css
        └── workout.css
```

---

## Types (`src/types.ts`)

```ts
Exercise          { id, name, equipment, muscleGroup, notes? }
WorkoutTemplate   { id, name, exercises: Exercise[], notes? }
Set               { id, weight, reps, completed, type?: 'warmup'|'working' }
ExerciseLog       { exerciseId, exerciseName, sets: Set[], restDuration?, notes? }
WorkoutLog        { id, templateName, date, exercises: ExerciseLog[], duration, activityType? }
ActiveWorkout     { templateName, originalTemplateId, exercises: ExerciseLog[], startTime, notes? }
UserProfile       { name, memberSince, role?, nutritionGoals? }
NutritionGoals    { calories, protein, carbs, fat, satFat (max), fiber (min) }
FoodPortion       { name, grams }
Food              { id, name, brand?, unit ('g'|'ml'), caloriesPer100, proteinPer100, carbsPer100,
                    fatPer100, satFatPer100, sugarPer100, fiberPer100, portions? }
Recipe            { id, name, items: [{ foodId, grams }], notes? }
LogEntry          { id, foodId, foodName, brand?, grams, slot, calories, protein, carbs, fat, satFat,
                    sugar, fiber, recipeName? }
NutritionLog      { id, date (YYYY-MM-DD), entries: LogEntry[] }
DailyActivity     { id, date (YYYY-MM-DD, one per day), steps, activeKcal? }
BodyMeasurement   { id, date, source: 'manual'|'inbody', waistCm?, weightKg?, bodyFatPct?, muscleKg?, visceralFat?, notes? }
Habit             { id, name, createdAt }
HabitCompletion   { habitId, date (YYYY-MM-DD) }
DailyTask         { id, text, date (YYYY-MM-DD), completed, createdAt }
```

---

## App.tsx — Global State

| State variable | Type | localStorage key |
|---|---|---|
| `templates` | `WorkoutTemplate[]` | `dreamshape_templates` |
| `workoutLogs` | `WorkoutLog[]` | `dreamshape_workouts` |
| `exerciseDatabase` | `{name,muscleGroup,equipment}[]` | `dreamshape_exercises` |
| `userProfile` | `UserProfile` | `dreamshape_profile` |
| `nutritionLogs` | `NutritionLog[]` | `dreamshape_nutrition_logs` |
| `dailyActivity` | `DailyActivity[]` | `dreamshape_daily_activity` |
| `bodyMeasurements` | `BodyMeasurement[]` | `dreamshape_body_measurements` |
| `customFoods` | `FoodItem[]` | `dreamshape_custom_foods` |
| `habits` | `Habit[]` | `dreamshape_habits` |
| `habitCompletions` | `HabitCompletion[]` | `dreamshape_habit_completions` |
| `dailyTasks` | `DailyTask[]` | `dreamshape_daily_tasks` |
| `activeWorkout` | `ActiveWorkout \| null` | `dreamshape_active_workout` |
| `originalTemplateExercises` | `Exercise[]` | `dreamshape_original_exercises` |
| `currentView` | `'dashboard'\|'habits'\|'progress'\|'start'\|'nutrition'\|'profile'` | in-memory |
| `user` | `AuthUser \| null` | session cookie (`/api/auth/session`) |
| `syncService` | `SyncService \| null` | in-memory |
| `isSyncing` | `boolean` | in-memory |
| `lastSyncTime` | `Date \| null` | in-memory |
| `selectedWorkout` | `WorkoutLog \| null` | in-memory |
| `selectedTemplate` | `WorkoutTemplate \| null` | in-memory |
| `isCreating` | `boolean` | in-memory |
| `showFinishModal` | `boolean` | in-memory |
| `showResumePrompt` | `boolean` | in-memory |
| `workoutMinimized` | `boolean` | in-memory |
| `exerciseHistoryTarget` | `string \| null` | in-memory |
| `elapsedTime` | `number` | in-memory (from useWorkoutTimer) |
| `restDuration` | `number` | `dreamshape_rest_duration` (via useWorkoutTimer) |
| `activeRestTimer` | `{exerciseIndex, afterSetIndex, timeRemaining} \| null` | in-memory |

---

## App.tsx — Key Handler Functions

### Workout lifecycle
| Function | What it does |
|---|---|
| `startWorkout(template)` | Creates `ActiveWorkout`, pre-fills sets from last workout |
| `startEmptyWorkout()` | Creates `ActiveWorkout` with auto-generated time-of-day name |
| `finishWorkout()` | Opens `FinishWorkoutModal` |
| `saveWorkoutLog()` | Saves to localStorage + server, clears active state |
| `cancelWorkout()` | Confirms then clears `activeWorkout` |
| `deleteWorkout(id)` | Removes from state + server |

### Set / Exercise manipulation
| Function | What it does |
|---|---|
| `updateSet(exIdx, setIdx, field, value)` | Updates weight or reps |
| `toggleSetCompleted(exIdx, setIdx)` | Marks done, starts inline rest timer |
| `addSet(exIdx)` | Appends set, copies last set's weight/reps |
| `removeSet(exIdx, setIdx)` | Removes set (min 1 enforced) |
| `toggleSetType(exIdx, setIdx)` | Toggles warmup ↔ working |
| `addExerciseToWorkout(name, mg, eq)` | Adds exercise, pre-fills from history |
| `removeExerciseFromWorkout(exIdx)` | Removes (confirms if sets completed) |
| `reorderWorkoutExercises(old, new)` | Drag-reorder, updates rest timer indices |
| `setExerciseRestDuration(exIdx, dur)` | Per-exercise rest duration override |
| `setExerciseNotes(exIdx, notes)` | Per-exercise notes |
| `setWorkoutNotes(notes)` | Global workout notes |

### Finish modal
| Function | What it does |
|---|---|
| `handleUpdateTemplate()` | Updates original template then saves workout |
| `handleSaveAsNewTemplate(name, exercises)` | Creates new template then saves workout |
| `handleJustFinish()` | Saves workout without touching templates |

### Template CRUD
| Function | What it does |
|---|---|
| `saveTemplate(name, exercises)` | Create or update in state + localStorage + server |
| `editTemplate(template)` | Sets `selectedTemplate` + `isCreating=true` |
| `deleteTemplate(id)` | Removes from state + server |

### Nutrition
| Function | What it does |
|---|---|
| `addNutritionEntry(date, entry)` | Adds MealEntry to the day's NutritionLog |
| `deleteNutritionEntry(date, entryId)` | Removes entry, drops log if empty |
| `addCustomFood(food)` | Appends to customFoods |
| `deleteCustomFood(foodId)` | Removes from customFoods |

### Habits & Tasks
| Function | What it does |
|---|---|
| `addHabit(name)` | Creates and saves new Habit |
| `deleteHabit(id)` | Removes Habit and all its completions |
| `toggleHabitCompletion(habitId, date)` | Add or remove a HabitCompletion for that date |
| `addDailyTask(text, date)` | Creates new DailyTask |
| `toggleTaskCompletion(id)` | Flips completed boolean |
| `deleteTask(id)` | Removes DailyTask |

### Sync / Auth
| Function | What it does |
|---|---|
| `handleInitialSync(sync, user)` | On login: migrates local data → server, loads all data back |
| `handleUpdateProfile(profile)` | Updates profile in state + server |
| `handleSignOut()` | Signs out, clears sync service |

---

## View Routing

No router. Conditional rendering in `App.tsx`:

```
authLoading             → loading screen
!user                   → AuthView
activeWorkout + !minimized + !resumePrompt → WorkoutView (+ FinishWorkoutModal overlay)
selectedWorkout         → WorkoutDetailView
isCreating              → CreateTemplateView
else:
  'dashboard'  → DashboardView
  'habits'     → HabitsView
  'progress'   → WorkoutsView
  'start'      → TemplatesView
  'nutrition'  → NutritionView
  'profile'    → ProfileView
  + BottomNav (mobile) / SidebarNav (desktop)
```

---

## Key Components

### `DashboardView.tsx`
Props: `templates`, `workoutLogs`, `userProfile`, `exerciseDatabase`, `nutritionLogs`, `habits`, `habitCompletions`, `dailyTasks` + callbacks.
Sections: profile header, stats grid, habits widget, quick action, templates carousel, muscle coverage, nutrition widget, history link.
Charts (calendar + volume trend) moved to **ProfileView**.

### `HabitsView.tsx`
Props: all habits/tasks state + 7 handlers.
Two sub-tabs: **Habits** (completion ring SVG, checkbox list, add input) | **Tasks** (active/completed sections, add input).
Date always = today for MVP.

### `ProfileView.tsx`
Sections: user card, Goals (weekly ring + volume delta + PRs + trend), Nutrition Goals, Lifetime Stats, **Progress** (Workout Calendar + Volume Trend), Data & Settings.
Local state: `chartPeriod`, `calPeriod`, `selectedDate` for the charts.

### `NutritionView.tsx`
Date navigation, daily summary ring (calories), macro breakdown, meal sections (breakfast/lunch/dinner/snacks), `FoodSearchSheet` bottom sheet.

### `NutritionView.tsx`
Segmented Log / Foods / Meals. Log: day switcher, kcal + macro bars vs. targets, four meal slots, Add sheet (`nutrition/AddEntrySheet.tsx`) that picks a saved food (grams or a portion) or a saved meal (expands to one entry per ingredient). Foods (`nutrition/FoodsPanel.tsx`): label values entered for any reference amount are stored per 100 g/ml. Meals (`nutrition/MealsPanel.tsx`): named sets of food + grams.

### `WorkoutView.tsx`
Sticky header (cancel / elapsed / finish), exercise list (dnd-kit sortable), per-exercise inline rest timer, PR badge, ⋮ menu, sets table with warmup/working types.

### `ExerciseCard.tsx`
5-column set grid: `40px 1fr 1fr 40px 24px` (type badge | weight | reps | complete ✓ | remove ×).
PR flash: "🏆 New PR!" for 2.5 s when a new all-time PR is completed.

---

## SyncService (`src/lib/syncService.ts`)

### Database tables (MySQL, `prisma/schema.prisma`; every query is scoped to the session user)
| Table | Key columns |
|---|---|
| `profiles` | id, name, member_since, role |
| `templates` | id, user_id, name, exercises (jsonb), notes |
| `workouts` | id, user_id, template_name, date, duration, exercises (jsonb), activity_type |
| `custom_exercises` | id, user_id, name, muscle_group, equipment |
| `nutrition_logs` | id, user_id, date, entries (jsonb) |
| `custom_foods` | id, user_id, food (jsonb) |

### Methods
| Method | What it does |
|---|---|
| `migrateLocalDataToServer()` | One-time migration (guarded by `migration_completed_{userId}`) |
| `loadAllData()` | Loads everything with `GET /api/data`, falls back to localStorage |
| `updateProfile(profile)` | PATCH profiles row |
| `createTemplate / updateTemplate / deleteTemplate` | Template CRUD |
| `createWorkout / deleteWorkout` | Workout CRUD |
| `createCustomExercise / deleteCustomExercise` | Exercise CRUD |

---

## nutrition.ts

Pure macro maths shared by the UI: `macrosFor(food, grams)`, `sumMacros`, `makeEntry` (snapshot of macros at log time), `recipeMacros`, `recipeEntries` (meal to entries), `normalizeLog` (reads old `meal` entries and slot entries), `DEFAULT_GOALS`.

---

## CSS Architecture

Entry: `src/App-redesign.css` — imports all modules in order.
Variables in `src/styles/variables.css`:
- `--bg-primary: #111111`, `--bg-secondary: #1a1a1a`, `--bg-tertiary: #222`, `--bg-hover: #2a2a2a`
- `--primary: #f5c518` (yellow), `--text-primary: #fff`, `--text-secondary: #888`

Key patterns:
- Circular progress ring: SVG `r=52` (or 40 in habits), `circumference = 2πr`, `strokeDashoffset = circumference * (1 - pct)`
- Sub-tabs: `.food-search-tabs` / `.habit-tab` pattern — flex row, active tab gets bg + box-shadow
- Calendar heatmap: `display: grid`, 7 rows (days of week) × n columns (weeks)

---

## localStorage Keys

| Key | Content |
|---|---|
| `dreamshape_templates` | `WorkoutTemplate[]` |
| `dreamshape_workouts` | `WorkoutLog[]` |
| `dreamshape_exercises` | exercise db array |
| `dreamshape_profile` | `UserProfile` |
| `dreamshape_theme` | `'light'` or `'dark'` |
| `dreamshape_active_workout` | `ActiveWorkout` (cleared on finish) |
| `dreamshape_original_exercises` | `Exercise[]` (cleared on finish) |
| `dreamshape_rest_duration` | number (seconds) |
| `dreamshape_nutrition_logs` | `NutritionLog[]` |
| `dreamshape_custom_foods` | `FoodItem[]` |
| `dreamshape_habits` | `Habit[]` |
| `dreamshape_habit_completions` | `HabitCompletion[]` |
| `dreamshape_daily_tasks` | `DailyTask[]` |
| `migration_completed_{userId}` | `'true'` after first sync |

---

## Known Dead Code

- `LibraryView.tsx` — component exists, not routed (exercise list view removed from nav)
- Global rest timer overlay — `restTimer` state referenced in some places but nothing sets it (inline timer replaced it)

---

## Environment Variables

Server only, see `.env.example`: `DATABASE_URL`, `SESSION_SECRET`, `MCP_AUTH_TOKEN`, `MCP_AUTHORIZE_PASSPHRASE` (optional: `AUTH_SIGNUP_CODE`, `MCP_USER_ID`). Nothing is exposed to the browser.

## Server (`server/`)

| Path | Purpose |
|---|---|
| `index.ts` | entry, `PORT` / 0.0.0.0, built to `dist-server/index.js` |
| `app.ts` | static `dist/` + SPA fallback, mounts routers |
| `routes/auth.ts` | `/api/auth/login`, `/signup`, `/logout`, `/session` |
| `routes/data.ts` | sync API used by `syncService.ts` (zod-validated, user from the session) |
| `mcp/` | `/api/mcp` (Streamable HTTP), `/api/oauth/*`, `/.well-known/*` |


## Steps and body measurements
Opened from cards at the bottom of the History tab (`WorkoutsView`), next to Body weight: `StepsSheet` (one steps row per day, optional active kcal) and `MeasurementsSheet` (waist, or an InBody scan with weight, body fat %, skeletal muscle, visceral fat).
Server: tables `daily_activity` (unique per user and date) and `body_measurements` (migration `2_activity_body`), routes `PUT/DELETE /api/daily-activity/:id` and `/api/body-measurements/:id`, both returned by `GET /api/data`. MCP tools in `server/mcp/bodyTools.ts`: `list_daily_activity`, `log_daily_activity`, `delete_daily_activity`, `list_body_measurements`, `log_body_measurement`, `delete_body_measurement`.
