import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { createAdminClient, getUserId } from "../supabase/admin.js";

type Supabase = ReturnType<typeof createAdminClient>;
type ToolResult = { content: { type: "text"; text: string }[]; isError?: boolean };

const ok = (data: unknown): ToolResult => ({ content: [{ type: "text", text: JSON.stringify(data, null, 2) }] });
const fail = (message: string): ToolResult => ({ content: [{ type: "text", text: message }], isError: true });

async function safe(fn: () => Promise<ToolResult>): Promise<ToolResult> {
  try {
    return await fn();
  } catch (err) {
    return fail(err instanceof Error ? err.message : String(err));
  }
}

const SLOTS = ["breakfast", "lunch", "dinner", "snacks"] as const;
type Slot = (typeof SLOTS)[number];

const DEFAULT_GOALS = { calories: 2600, protein: 175, carbs: 280, fat: 75, satFat: 20, fiber: 35 };

// The app is used from Prague; the server runs in UTC, so "today" must be resolved explicitly.
function todayPrague(): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Prague" }).format(new Date());
}

const r1 = (n: number) => Math.round(n * 10) / 10;

interface FoodRow {
  id: string;
  name: string;
  brand: string | null;
  unit: "g" | "ml";
  calories_per_100: number;
  protein_per_100: number;
  carbs_per_100: number;
  fat_per_100: number;
  sat_fat_per_100: number;
  sugar_per_100: number;
  fiber_per_100: number;
  portions: { name: string; grams: number }[] | null;
}

interface RecipeRow {
  id: string;
  name: string;
  items: { foodId: string; grams: number }[];
  notes: string | null;
}

interface Entry {
  id: string;
  foodId?: string;
  foodName: string;
  brand?: string;
  grams: number;
  slot: Slot;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  satFat: number;
  sugar: number;
  fiber: number;
  recipeName?: string;
}

function macrosFor(food: FoodRow, grams: number) {
  const f = grams / 100;
  return {
    calories: Math.round(Number(food.calories_per_100) * f),
    protein: r1(Number(food.protein_per_100) * f),
    carbs: r1(Number(food.carbs_per_100) * f),
    fat: r1(Number(food.fat_per_100) * f),
    satFat: r1(Number(food.sat_fat_per_100) * f),
    sugar: r1(Number(food.sugar_per_100) * f),
    fiber: r1(Number(food.fiber_per_100) * f),
  };
}

function makeEntry(food: FoodRow, grams: number, slot: Slot, recipeName?: string): Entry {
  return {
    id: randomUUID(),
    foodId: food.id,
    foodName: food.name,
    ...(food.brand ? { brand: food.brand } : {}),
    grams,
    slot,
    ...macrosFor(food, grams),
    ...(recipeName ? { recipeName } : {}),
  };
}

function sum(items: Array<Partial<Record<"calories" | "protein" | "carbs" | "fat" | "satFat" | "sugar" | "fiber", number>>>) {
  const t = { calories: 0, protein: 0, carbs: 0, fat: 0, satFat: 0, sugar: 0, fiber: 0 };
  for (const i of items) for (const k of Object.keys(t) as (keyof typeof t)[]) t[k] += i[k] ?? 0;
  return { calories: Math.round(t.calories), protein: r1(t.protein), carbs: r1(t.carbs), fat: r1(t.fat), satFat: r1(t.satFat), sugar: r1(t.sugar), fiber: r1(t.fiber) };
}

// Old log rows used `meal` instead of `slot` and had no satFat/fiber.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function normalizeEntries(entries: any[]): Entry[] {
  return (entries ?? []).map((e) => ({ ...e, slot: e.slot ?? e.meal ?? "snacks", satFat: e.satFat ?? 0, fiber: e.fiber ?? 0, sugar: e.sugar ?? 0 }));
}

const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

export function registerNutritionTools(server: McpServer) {
  const supabase: Supabase = createAdminClient();

  async function loadFoods(userId: string): Promise<FoodRow[]> {
    const { data, error } = await supabase.from("foods").select("*").eq("user_id", userId).order("name");
    if (error) throw new Error(error.message);
    return (data ?? []) as FoodRow[];
  }

  // Resolve a food by id, exact name (case-insensitive), or a single partial match.
  function resolveFood(foods: FoodRow[], ref: string): FoodRow {
    if (isUuid(ref)) {
      const byId = foods.find((f) => f.id === ref);
      if (byId) return byId;
    }
    const q = ref.trim().toLowerCase();
    const exact = foods.filter((f) => f.name.toLowerCase() === q || `${f.name} ${f.brand ?? ""}`.trim().toLowerCase() === q);
    if (exact.length === 1) return exact[0];
    const partial = foods.filter((f) => `${f.name} ${f.brand ?? ""}`.toLowerCase().includes(q));
    if (exact.length === 0 && partial.length === 1) return partial[0];
    const candidates = (exact.length > 0 ? exact : partial).map((f) => f.name + (f.brand ? ` (${f.brand})` : ""));
    if (candidates.length === 0) throw new Error(`No saved food matches "${ref}". Use create_food first.`);
    throw new Error(`"${ref}" is ambiguous. Candidates: ${candidates.join("; ")}. Use the exact name or id.`);
  }

  async function loadRecipes(userId: string): Promise<RecipeRow[]> {
    const { data, error } = await supabase.from("recipes").select("*").eq("user_id", userId).order("name");
    if (error) throw new Error(error.message);
    return (data ?? []) as RecipeRow[];
  }

  function resolveRecipe(recipes: RecipeRow[], ref: string): RecipeRow {
    if (isUuid(ref)) {
      const byId = recipes.find((r) => r.id === ref);
      if (byId) return byId;
    }
    const q = ref.trim().toLowerCase();
    const exact = recipes.filter((r) => r.name.toLowerCase() === q);
    if (exact.length === 1) return exact[0];
    const partial = recipes.filter((r) => r.name.toLowerCase().includes(q));
    if (exact.length === 0 && partial.length === 1) return partial[0];
    const candidates = (exact.length > 0 ? exact : partial).map((r) => r.name);
    if (candidates.length === 0) throw new Error(`No saved meal matches "${ref}". Use create_meal first.`);
    throw new Error(`"${ref}" is ambiguous. Candidates: ${candidates.join("; ")}.`);
  }

  function recipeView(recipe: RecipeRow, foods: FoodRow[]) {
    const lines = recipe.items.map((i) => {
      const f = foods.find((x) => x.id === i.foodId);
      return f ? { food: f.name, foodId: f.id, grams: i.grams, ...macrosFor(f, i.grams) } : { food: "(deleted food)", foodId: i.foodId, grams: i.grams };
    });
    return { id: recipe.id, name: recipe.name, notes: recipe.notes, items: lines, totals: sum(lines.filter((l) => "calories" in l) as never[]) };
  }

  async function getGoals(userId: string) {
    const { data } = await supabase.from("profiles").select("nutrition_goals").eq("id", userId).single();
    return { ...DEFAULT_GOALS, ...((data?.nutrition_goals as object | null) ?? {}) };
  }

  async function addEntries(userId: string, date: string, entries: Entry[]) {
    const { data: rows, error } = await supabase.from("nutrition_logs").select("*").eq("user_id", userId).eq("date", date).order("created_at", { ascending: true });
    if (error) throw new Error(error.message);
    const existing = rows?.[0];
    const merged = [...normalizeEntries(existing?.entries ?? []), ...entries];
    const { error: upErr } = await supabase.from("nutrition_logs").upsert({ id: existing?.id ?? randomUUID(), user_id: userId, date, entries: merged }, { onConflict: "id" });
    if (upErr) throw new Error(upErr.message);
    return merged;
  }

  async function dayReport(userId: string, date: string, entries: Entry[]) {
    const goals = await getGoals(userId);
    const totals = sum(entries);
    return {
      date,
      entries,
      totals,
      goals,
      remaining: {
        calories: goals.calories - totals.calories,
        protein: r1(goals.protein - totals.protein),
        carbs: r1(goals.carbs - totals.carbs),
        fat: r1(goals.fat - totals.fat),
        satFatHeadroom: r1(goals.satFat - totals.satFat),
        fiberToGo: r1(goals.fiber - totals.fiber),
      },
    };
  }

  const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("YYYY-MM-DD; defaults to today in Europe/Prague");
  const slotSchema = z.enum(SLOTS);
  const portionSchema = z.object({ name: z.string(), grams: z.number().positive() });
  const per100 = {
    caloriesPer100: z.number().min(0).describe("kcal per 100 g (or 100 ml)"),
    proteinPer100: z.number().min(0),
    carbsPer100: z.number().min(0),
    fatPer100: z.number().min(0),
    satFatPer100: z.number().min(0).optional(),
    sugarPer100: z.number().min(0).optional(),
    fiberPer100: z.number().min(0).optional(),
  };

  // ─── Foods ────────────────────────────────────────────────────────────────
  server.registerTool(
    "list_foods",
    { title: "List saved foods", description: "List saved foods/ingredients with nutrients per 100 g/ml. Optional text filter on name/brand.", inputSchema: { query: z.string().optional() } },
    async ({ query }) =>
      safe(async () => {
        const userId = await getUserId(supabase);
        const foods = await loadFoods(userId);
        const q = query?.trim().toLowerCase();
        return ok(q ? foods.filter((f) => `${f.name} ${f.brand ?? ""}`.toLowerCase().includes(q)) : foods);
      })
  );

  server.registerTool(
    "create_food",
    {
      title: "Save a food",
      description:
        "Save a food/ingredient to the library. Nutrients are PER 100 g (or per 100 ml if unit is 'ml'). Convert from the label's serving size first. Add portions (e.g. '1 scoop' = 30 g) so it can be logged by portion. Fails if a food with the same name and brand already exists; use update_food then.",
      inputSchema: { name: z.string(), brand: z.string().optional(), unit: z.enum(["g", "ml"]).optional(), ...per100, portions: z.array(portionSchema).optional() },
    },
    async (input) =>
      safe(async () => {
        const userId = await getUserId(supabase);
        const foods = await loadFoods(userId);
        const dup = foods.find((f) => f.name.toLowerCase() === input.name.trim().toLowerCase() && (f.brand ?? "").toLowerCase() === (input.brand ?? "").trim().toLowerCase());
        if (dup) return fail(`"${dup.name}" already exists (id ${dup.id}). Use update_food.`);
        const { data, error } = await supabase
          .from("foods")
          .insert({
            id: randomUUID(),
            user_id: userId,
            name: input.name.trim(),
            brand: input.brand?.trim() || null,
            unit: input.unit ?? "g",
            calories_per_100: input.caloriesPer100,
            protein_per_100: input.proteinPer100,
            carbs_per_100: input.carbsPer100,
            fat_per_100: input.fatPer100,
            sat_fat_per_100: input.satFatPer100 ?? 0,
            sugar_per_100: input.sugarPer100 ?? 0,
            fiber_per_100: input.fiberPer100 ?? 0,
            portions: input.portions ?? null,
          })
          .select()
          .single();
        if (error) return fail(error.message);
        return ok(data);
      })
  );

  server.registerTool(
    "update_food",
    {
      title: "Update a saved food",
      description: "Update a saved food (by exact name or id). Only provided fields change. Past log entries keep their old numbers.",
      inputSchema: {
        food: z.string().describe("Food name or id"),
        name: z.string().optional(),
        brand: z.string().nullable().optional(),
        unit: z.enum(["g", "ml"]).optional(),
        caloriesPer100: z.number().min(0).optional(),
        proteinPer100: z.number().min(0).optional(),
        carbsPer100: z.number().min(0).optional(),
        fatPer100: z.number().min(0).optional(),
        satFatPer100: z.number().min(0).optional(),
        sugarPer100: z.number().min(0).optional(),
        fiberPer100: z.number().min(0).optional(),
        portions: z.array(portionSchema).nullable().optional(),
      },
    },
    async (input) =>
      safe(async () => {
        const userId = await getUserId(supabase);
        const target = resolveFood(await loadFoods(userId), input.food);
        const u: Record<string, unknown> = {};
        if (input.name !== undefined) u.name = input.name.trim();
        if (input.brand !== undefined) u.brand = input.brand;
        if (input.unit !== undefined) u.unit = input.unit;
        if (input.caloriesPer100 !== undefined) u.calories_per_100 = input.caloriesPer100;
        if (input.proteinPer100 !== undefined) u.protein_per_100 = input.proteinPer100;
        if (input.carbsPer100 !== undefined) u.carbs_per_100 = input.carbsPer100;
        if (input.fatPer100 !== undefined) u.fat_per_100 = input.fatPer100;
        if (input.satFatPer100 !== undefined) u.sat_fat_per_100 = input.satFatPer100;
        if (input.sugarPer100 !== undefined) u.sugar_per_100 = input.sugarPer100;
        if (input.fiberPer100 !== undefined) u.fiber_per_100 = input.fiberPer100;
        if (input.portions !== undefined) u.portions = input.portions;
        const { data, error } = await supabase.from("foods").update(u).eq("id", target.id).eq("user_id", userId).select().single();
        if (error) return fail(error.message);
        return ok(data);
      })
  );

  server.registerTool(
    "delete_food",
    { title: "Delete a saved food", description: "Delete a food from the library and remove it from any meals. Past log entries are kept.", inputSchema: { food: z.string().describe("Food name or id") } },
    async ({ food }) =>
      safe(async () => {
        const userId = await getUserId(supabase);
        const target = resolveFood(await loadFoods(userId), food);
        for (const r of await loadRecipes(userId)) {
          if (r.items.some((i) => i.foodId === target.id)) {
            await supabase.from("recipes").update({ items: r.items.filter((i) => i.foodId !== target.id) }).eq("id", r.id).eq("user_id", userId);
          }
        }
        const { error } = await supabase.from("foods").delete().eq("id", target.id).eq("user_id", userId);
        if (error) return fail(error.message);
        return ok({ ok: true, deleted: target.name });
      })
  );

  // ─── Meals (sets of ingredients) ──────────────────────────────────────────
  const itemsSchema = z.array(z.object({ food: z.string().describe("Food name or id"), grams: z.number().positive() }));

  async function toRecipeItems(userId: string, items: { food: string; grams: number }[]) {
    const foods = await loadFoods(userId);
    return items.map((i) => ({ foodId: resolveFood(foods, i.food).id, grams: i.grams }));
  }

  server.registerTool(
    "list_meals",
    { title: "List meals", description: "List saved meals (named sets of ingredients), each with its ingredients and computed totals.", inputSchema: {} },
    async () =>
      safe(async () => {
        const userId = await getUserId(supabase);
        const [foods, recipes] = await Promise.all([loadFoods(userId), loadRecipes(userId)]);
        return ok(recipes.map((r) => recipeView(r, foods)));
      })
  );

  server.registerTool(
    "create_meal",
    {
      title: "Create a meal",
      description: "Create a meal: a named set of saved foods with gram amounts (e.g. 'Breakfast bowl': skyr 200 g, muesli 50 g, protein powder 30 g). All foods must already be saved; use create_food first.",
      inputSchema: { name: z.string(), items: itemsSchema.min(1), notes: z.string().optional() },
    },
    async ({ name, items, notes }) =>
      safe(async () => {
        const userId = await getUserId(supabase);
        const recipeItems = await toRecipeItems(userId, items);
        const { data, error } = await supabase.from("recipes").insert({ id: randomUUID(), user_id: userId, name: name.trim(), items: recipeItems, notes: notes ?? null }).select().single();
        if (error) return fail(error.message);
        return ok(recipeView(data as RecipeRow, await loadFoods(userId)));
      })
  );

  server.registerTool(
    "update_meal",
    {
      title: "Update a meal",
      description: "Rename a meal or replace its ingredient list (items replaces the whole list).",
      inputSchema: { meal: z.string().describe("Meal name or id"), name: z.string().optional(), items: itemsSchema.min(1).optional(), notes: z.string().nullable().optional() },
    },
    async ({ meal, name, items, notes }) =>
      safe(async () => {
        const userId = await getUserId(supabase);
        const target = resolveRecipe(await loadRecipes(userId), meal);
        const u: Record<string, unknown> = {};
        if (name !== undefined) u.name = name.trim();
        if (notes !== undefined) u.notes = notes;
        if (items !== undefined) u.items = await toRecipeItems(userId, items);
        const { data, error } = await supabase.from("recipes").update(u).eq("id", target.id).eq("user_id", userId).select().single();
        if (error) return fail(error.message);
        return ok(recipeView(data as RecipeRow, await loadFoods(userId)));
      })
  );

  server.registerTool(
    "delete_meal",
    { title: "Delete a meal", description: "Delete a saved meal. Past log entries are kept.", inputSchema: { meal: z.string().describe("Meal name or id") } },
    async ({ meal }) =>
      safe(async () => {
        const userId = await getUserId(supabase);
        const target = resolveRecipe(await loadRecipes(userId), meal);
        const { error } = await supabase.from("recipes").delete().eq("id", target.id).eq("user_id", userId);
        if (error) return fail(error.message);
        return ok({ ok: true, deleted: target.name });
      })
  );

  // ─── Daily log ────────────────────────────────────────────────────────────
  server.registerTool(
    "log_food",
    {
      title: "Log a food",
      description: "Log a saved food to a day and meal slot. Give grams (or ml for liquids), or a saved portion name with a count (e.g. portion '1 scoop', count 1).",
      inputSchema: { food: z.string().describe("Food name or id"), slot: slotSchema, date: dateSchema, grams: z.number().positive().optional(), portion: z.string().optional(), count: z.number().positive().optional() },
    },
    async ({ food, slot, date, grams, portion, count }) =>
      safe(async () => {
        const userId = await getUserId(supabase);
        const target = resolveFood(await loadFoods(userId), food);
        let amount = grams;
        if (amount === undefined) {
          if (!portion) return fail("Provide grams, or a portion name.");
          const p = (target.portions ?? []).find((x) => x.name.toLowerCase() === portion.trim().toLowerCase());
          if (!p) return fail(`"${target.name}" has no portion "${portion}". Saved portions: ${(target.portions ?? []).map((x) => x.name).join(", ") || "none"}.`);
          amount = p.grams * (count ?? 1);
        }
        const day = date ?? todayPrague();
        const entries = await addEntries(userId, day, [makeEntry(target, amount, slot)]);
        return ok(await dayReport(userId, day, entries));
      })
  );

  server.registerTool(
    "log_meal",
    {
      title: "Log a meal",
      description: "Log a saved meal (set of ingredients) to a day and slot. servings scales every ingredient (default 1). Adds one entry per ingredient.",
      inputSchema: { meal: z.string().describe("Meal name or id"), slot: slotSchema, date: dateSchema, servings: z.number().positive().optional() },
    },
    async ({ meal, slot, date, servings }) =>
      safe(async () => {
        const userId = await getUserId(supabase);
        const [foods, recipes] = await Promise.all([loadFoods(userId), loadRecipes(userId)]);
        const recipe = resolveRecipe(recipes, meal);
        const scale = servings ?? 1;
        const newEntries = recipe.items.flatMap((i) => {
          const f = foods.find((x) => x.id === i.foodId);
          return f ? [makeEntry(f, r1(i.grams * scale), slot, recipe.name)] : [];
        });
        if (newEntries.length === 0) return fail(`Meal "${recipe.name}" has no usable ingredients.`);
        const day = date ?? todayPrague();
        const entries = await addEntries(userId, day, newEntries);
        return ok(await dayReport(userId, day, entries));
      })
  );

  server.registerTool(
    "get_nutrition_day",
    { title: "Get a day's nutrition", description: "Entries, totals, daily targets and what remains for a date.", inputSchema: { date: dateSchema } },
    async ({ date }) =>
      safe(async () => {
        const userId = await getUserId(supabase);
        const day = date ?? todayPrague();
        const { data, error } = await supabase.from("nutrition_logs").select("*").eq("user_id", userId).eq("date", day).order("created_at", { ascending: true });
        if (error) return fail(error.message);
        return ok(await dayReport(userId, day, normalizeEntries(data?.[0]?.entries ?? [])));
      })
  );

  server.registerTool(
    "list_nutrition_days",
    { title: "List daily nutrition totals", description: "Per-day totals for a date range (inclusive), oldest first. Defaults to the last 14 days.", inputSchema: { from: dateSchema, to: dateSchema } },
    async ({ from, to }) =>
      safe(async () => {
        const userId = await getUserId(supabase);
        const end = to ?? todayPrague();
        const start = from ?? new Date(new Date(end + "T00:00:00Z").getTime() - 13 * 86400000).toISOString().slice(0, 10);
        const { data, error } = await supabase.from("nutrition_logs").select("date, entries").eq("user_id", userId).gte("date", start).lte("date", end).order("date", { ascending: true });
        if (error) return fail(error.message);
        const seen = new Set<string>();
        const days = [];
        for (const row of data ?? []) {
          if (seen.has(row.date)) continue;
          seen.add(row.date);
          days.push({ date: row.date, ...sum(normalizeEntries(row.entries)) });
        }
        return ok({ goals: await getGoals(userId), days });
      })
  );

  server.registerTool(
    "delete_nutrition_entry",
    { title: "Delete a log entry", description: "Remove one entry (by id, from get_nutrition_day) from a day's log.", inputSchema: { entryId: z.string(), date: dateSchema } },
    async ({ entryId, date }) =>
      safe(async () => {
        const userId = await getUserId(supabase);
        const day = date ?? todayPrague();
        const { data, error } = await supabase.from("nutrition_logs").select("*").eq("user_id", userId).eq("date", day).order("created_at", { ascending: true });
        if (error) return fail(error.message);
        const row = data?.[0];
        if (!row) return fail(`Nothing logged on ${day}.`);
        const all = normalizeEntries(row.entries);
        const remaining = all.filter((e) => e.id !== entryId);
        if (remaining.length === all.length) return fail(`No entry ${entryId} on ${day}.`);
        if (remaining.length === 0) await supabase.from("nutrition_logs").delete().eq("id", row.id).eq("user_id", userId);
        else await supabase.from("nutrition_logs").update({ entries: remaining }).eq("id", row.id).eq("user_id", userId);
        return ok(await dayReport(userId, day, remaining));
      })
  );

  // ─── Goals ────────────────────────────────────────────────────────────────
  server.registerTool(
    "get_nutrition_goals",
    { title: "Get nutrition goals", description: "Daily targets: calories, protein, carbs, fat, satFat (max), fiber (min).", inputSchema: {} },
    async () =>
      safe(async () => {
        const userId = await getUserId(supabase);
        return ok(await getGoals(userId));
      })
  );

  server.registerTool(
    "set_nutrition_goals",
    {
      title: "Set nutrition goals",
      description: "Update daily targets. Only provided fields change.",
      inputSchema: { calories: z.number().optional(), protein: z.number().optional(), carbs: z.number().optional(), fat: z.number().optional(), satFat: z.number().optional(), fiber: z.number().optional() },
    },
    async (input) =>
      safe(async () => {
        const userId = await getUserId(supabase);
        const next = { ...(await getGoals(userId)), ...Object.fromEntries(Object.entries(input).filter(([, v]) => v !== undefined)) };
        const { error } = await supabase.from("profiles").update({ nutrition_goals: next }).eq("id", userId);
        if (error) return fail(error.message);
        return ok(next);
      })
  );
}
