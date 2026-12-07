import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { prisma, Prisma } from "../db.js";

// Foods, meals (sets of ingredients) and the daily log. Foods are stored per 100 g (or 100 ml).
// Log entries are macro snapshots taken at log time, so editing a food never rewrites history.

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

const json = (v: unknown) => v as Prisma.InputJsonValue;

// Same single-user rule as tools.ts: MCP_USER_ID if set, otherwise the oldest account.
async function getUserId(): Promise<string> {
  const fixed = process.env.MCP_USER_ID;
  if (fixed) return fixed;
  const profile = await prisma.profile.findFirst({ orderBy: { createdAt: "asc" }, select: { id: true } });
  if (!profile) throw new Error("Could not resolve the app's user id from the profiles table");
  return profile.id;
}

const SLOTS = ["breakfast", "lunch", "dinner", "snacks"] as const;
type Slot = (typeof SLOTS)[number];

const DEFAULT_GOALS = { calories: 2600, protein: 175, carbs: 280, fat: 75, satFat: 20, fiber: 35 };

// The app is used from Prague and the server may run in UTC, so "today" is resolved explicitly.
function todayPrague(): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Prague" }).format(new Date());
}

const r1 = (n: number) => Math.round(n * 10) / 10;

interface Food {
  id: string;
  name: string;
  brand: string | null;
  unit: "g" | "ml";
  caloriesPer100: number;
  proteinPer100: number;
  carbsPer100: number;
  fatPer100: number;
  satFatPer100: number;
  sugarPer100: number;
  fiberPer100: number;
  portions: { name: string; grams: number }[] | null;
}

interface Recipe {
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

const toFood = (f: Prisma.FoodGetPayload<object>): Food => ({
  id: f.id,
  name: f.name,
  brand: f.brand,
  unit: f.unit === "ml" ? "ml" : "g",
  caloriesPer100: Number(f.caloriesPer100),
  proteinPer100: Number(f.proteinPer100),
  carbsPer100: Number(f.carbsPer100),
  fatPer100: Number(f.fatPer100),
  satFatPer100: Number(f.satFatPer100),
  sugarPer100: Number(f.sugarPer100),
  fiberPer100: Number(f.fiberPer100),
  portions: (f.portions as Food["portions"]) ?? null,
});

const toRecipe = (r: Prisma.RecipeGetPayload<object>): Recipe => ({ id: r.id, name: r.name, items: (r.items as Recipe["items"]) ?? [], notes: r.notes });

function macrosFor(food: Food, grams: number) {
  const f = grams / 100;
  return {
    calories: Math.round(food.caloriesPer100 * f),
    protein: r1(food.proteinPer100 * f),
    carbs: r1(food.carbsPer100 * f),
    fat: r1(food.fatPer100 * f),
    satFat: r1(food.satFatPer100 * f),
    sugar: r1(food.sugarPer100 * f),
    fiber: r1(food.fiberPer100 * f),
  };
}

function makeEntry(food: Food, grams: number, slot: Slot, recipeName?: string): Entry {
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

type MacroKey = "calories" | "protein" | "carbs" | "fat" | "satFat" | "sugar" | "fiber";

function sum(items: Array<Partial<Record<MacroKey, number>>>) {
  const t: Record<MacroKey, number> = { calories: 0, protein: 0, carbs: 0, fat: 0, satFat: 0, sugar: 0, fiber: 0 };
  for (const i of items) for (const k of Object.keys(t) as MacroKey[]) t[k] += i[k] ?? 0;
  return { calories: Math.round(t.calories), protein: r1(t.protein), carbs: r1(t.carbs), fat: r1(t.fat), satFat: r1(t.satFat), sugar: r1(t.sugar), fiber: r1(t.fiber) };
}

// Older log rows used `meal` instead of `slot` and had no satFat/fiber.
function normalizeEntries(raw: unknown): Entry[] {
  return (Array.isArray(raw) ? raw : []).map((e) => ({ ...e, slot: e.slot ?? e.meal ?? "snacks", satFat: e.satFat ?? 0, fiber: e.fiber ?? 0, sugar: e.sugar ?? 0 }));
}

const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

async function loadFoods(userId: string): Promise<Food[]> {
  return (await prisma.food.findMany({ where: { userId }, orderBy: { name: "asc" } })).map(toFood);
}

async function loadRecipes(userId: string): Promise<Recipe[]> {
  return (await prisma.recipe.findMany({ where: { userId }, orderBy: { name: "asc" } })).map(toRecipe);
}

// Resolve a food by id, exact name (case-insensitive), or a single partial match.
function resolveFood(foods: Food[], ref: string): Food {
  if (isUuid(ref)) {
    const byId = foods.find((f) => f.id === ref.toLowerCase());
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

function resolveRecipe(recipes: Recipe[], ref: string): Recipe {
  if (isUuid(ref)) {
    const byId = recipes.find((r) => r.id === ref.toLowerCase());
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

function recipeView(recipe: Recipe, foods: Food[]) {
  const lines = recipe.items.map((i) => {
    const f = foods.find((x) => x.id === i.foodId);
    return f ? { food: f.name, foodId: f.id, grams: i.grams, ...macrosFor(f, i.grams) } : { food: "(deleted food)", foodId: i.foodId, grams: i.grams };
  });
  const known = lines.filter((l): l is typeof l & ReturnType<typeof macrosFor> => "calories" in l);
  return { id: recipe.id, name: recipe.name, notes: recipe.notes, items: lines, totals: sum(known) };
}

async function getGoals(userId: string) {
  const profile = await prisma.profile.findUnique({ where: { id: userId }, select: { nutritionGoals: true } });
  return { ...DEFAULT_GOALS, ...((profile?.nutritionGoals as object | null) ?? {}) };
}

// One log row per date. If older data has several for a day, the first-created one is used.
async function findDayLog(userId: string, date: string) {
  return prisma.nutritionLog.findFirst({ where: { userId, date }, orderBy: { createdAt: "asc" } });
}

async function addEntries(userId: string, date: string, entries: Entry[]): Promise<Entry[]> {
  const existing = await findDayLog(userId, date);
  const merged = [...normalizeEntries(existing?.entries), ...entries];
  if (existing) await prisma.nutritionLog.update({ where: { id: existing.id }, data: { entries: json(merged) } });
  else await prisma.nutritionLog.create({ data: { id: randomUUID(), userId, date, entries: json(merged) } });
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
const itemsSchema = z.array(z.object({ food: z.string().describe("Food name or id"), grams: z.number().positive() }));

async function toRecipeItems(userId: string, items: { food: string; grams: number }[]) {
  const foods = await loadFoods(userId);
  return items.map((i) => ({ foodId: resolveFood(foods, i.food).id, grams: i.grams }));
}

export function registerNutritionTools(server: McpServer) {
  // ─── Foods ────────────────────────────────────────────────────────────────
  server.registerTool(
    "list_foods",
    { title: "List saved foods", description: "List saved foods/ingredients with nutrients per 100 g/ml. Optional text filter on name/brand.", inputSchema: { query: z.string().optional() } },
    async ({ query }) =>
      safe(async () => {
        const foods = await loadFoods(await getUserId());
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
        const userId = await getUserId();
        const foods = await loadFoods(userId);
        const dup = foods.find((f) => f.name.toLowerCase() === input.name.trim().toLowerCase() && (f.brand ?? "").toLowerCase() === (input.brand ?? "").trim().toLowerCase());
        if (dup) return fail(`"${dup.name}" already exists (id ${dup.id}). Use update_food.`);
        const row = await prisma.food.create({
          data: {
            id: randomUUID(),
            userId,
            name: input.name.trim(),
            brand: input.brand?.trim() || null,
            unit: input.unit ?? "g",
            caloriesPer100: input.caloriesPer100,
            proteinPer100: input.proteinPer100,
            carbsPer100: input.carbsPer100,
            fatPer100: input.fatPer100,
            satFatPer100: input.satFatPer100 ?? 0,
            sugarPer100: input.sugarPer100 ?? 0,
            fiberPer100: input.fiberPer100 ?? 0,
            portions: input.portions && input.portions.length > 0 ? json(input.portions) : Prisma.DbNull,
          },
        });
        return ok(toFood(row));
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
    async ({ food, name, portions, ...rest }) =>
      safe(async () => {
        const userId = await getUserId();
        const target = resolveFood(await loadFoods(userId), food);
        const data: Prisma.FoodUpdateInput = { ...rest };
        if (name !== undefined) data.name = name.trim();
        if (portions !== undefined) data.portions = portions && portions.length > 0 ? json(portions) : Prisma.DbNull;
        const row = await prisma.food.update({ where: { id: target.id }, data });
        return ok(toFood(row));
      })
  );

  server.registerTool(
    "delete_food",
    { title: "Delete a saved food", description: "Delete a food from the library and remove it from any meals. Past log entries are kept.", inputSchema: { food: z.string().describe("Food name or id") } },
    async ({ food }) =>
      safe(async () => {
        const userId = await getUserId();
        const target = resolveFood(await loadFoods(userId), food);
        for (const r of await loadRecipes(userId)) {
          if (r.items.some((i) => i.foodId === target.id)) {
            await prisma.recipe.update({ where: { id: r.id }, data: { items: json(r.items.filter((i) => i.foodId !== target.id)) } });
          }
        }
        await prisma.food.deleteMany({ where: { id: target.id, userId } });
        return ok({ ok: true, deleted: target.name });
      })
  );

  // ─── Meals (sets of ingredients) ──────────────────────────────────────────
  server.registerTool(
    "list_meals",
    { title: "List meals", description: "List saved meals (named sets of ingredients), each with its ingredients and computed totals.", inputSchema: {} },
    async () =>
      safe(async () => {
        const userId = await getUserId();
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
        const userId = await getUserId();
        const row = await prisma.recipe.create({ data: { id: randomUUID(), userId, name: name.trim(), items: json(await toRecipeItems(userId, items)), notes: notes ?? null } });
        return ok(recipeView(toRecipe(row), await loadFoods(userId)));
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
        const userId = await getUserId();
        const target = resolveRecipe(await loadRecipes(userId), meal);
        const data: Prisma.RecipeUpdateInput = {};
        if (name !== undefined) data.name = name.trim();
        if (notes !== undefined) data.notes = notes;
        if (items !== undefined) data.items = json(await toRecipeItems(userId, items));
        const row = await prisma.recipe.update({ where: { id: target.id }, data });
        return ok(recipeView(toRecipe(row), await loadFoods(userId)));
      })
  );

  server.registerTool(
    "delete_meal",
    { title: "Delete a meal", description: "Delete a saved meal. Past log entries are kept.", inputSchema: { meal: z.string().describe("Meal name or id") } },
    async ({ meal }) =>
      safe(async () => {
        const userId = await getUserId();
        const target = resolveRecipe(await loadRecipes(userId), meal);
        await prisma.recipe.deleteMany({ where: { id: target.id, userId } });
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
        const userId = await getUserId();
        const target = resolveFood(await loadFoods(userId), food);
        let amount = grams;
        if (amount === undefined) {
          if (!portion) return fail("Provide grams, or a portion name.");
          const p = (target.portions ?? []).find((x) => x.name.toLowerCase() === portion.trim().toLowerCase());
          if (!p) return fail(`"${target.name}" has no portion "${portion}". Saved portions: ${(target.portions ?? []).map((x) => x.name).join(", ") || "none"}.`);
          amount = p.grams * (count ?? 1);
        }
        const day = date ?? todayPrague();
        return ok(await dayReport(userId, day, await addEntries(userId, day, [makeEntry(target, amount, slot)])));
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
        const userId = await getUserId();
        const [foods, recipes] = await Promise.all([loadFoods(userId), loadRecipes(userId)]);
        const recipe = resolveRecipe(recipes, meal);
        const scale = servings ?? 1;
        const newEntries = recipe.items.flatMap((i) => {
          const f = foods.find((x) => x.id === i.foodId);
          return f ? [makeEntry(f, r1(i.grams * scale), slot, recipe.name)] : [];
        });
        if (newEntries.length === 0) return fail(`Meal "${recipe.name}" has no usable ingredients.`);
        const day = date ?? todayPrague();
        return ok(await dayReport(userId, day, await addEntries(userId, day, newEntries)));
      })
  );

  server.registerTool(
    "get_nutrition_day",
    { title: "Get a day's nutrition", description: "Entries, totals, daily targets and what remains for a date.", inputSchema: { date: dateSchema } },
    async ({ date }) =>
      safe(async () => {
        const userId = await getUserId();
        const day = date ?? todayPrague();
        const log = await findDayLog(userId, day);
        return ok(await dayReport(userId, day, normalizeEntries(log?.entries)));
      })
  );

  server.registerTool(
    "list_nutrition_days",
    { title: "List daily nutrition totals", description: "Per-day totals for a date range (inclusive), oldest first. Defaults to the last 14 days.", inputSchema: { from: dateSchema, to: dateSchema } },
    async ({ from, to }) =>
      safe(async () => {
        const userId = await getUserId();
        const end = to ?? todayPrague();
        const start = from ?? new Date(new Date(end + "T00:00:00Z").getTime() - 13 * 86400000).toISOString().slice(0, 10);
        const rows = await prisma.nutritionLog.findMany({ where: { userId, date: { gte: start, lte: end } }, orderBy: [{ date: "asc" }, { createdAt: "asc" }] });
        const seen = new Set<string>();
        const days = [];
        for (const row of rows) {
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
        const userId = await getUserId();
        const day = date ?? todayPrague();
        const row = await findDayLog(userId, day);
        if (!row) return fail(`Nothing logged on ${day}.`);
        const all = normalizeEntries(row.entries);
        const remaining = all.filter((e) => e.id !== entryId);
        if (remaining.length === all.length) return fail(`No entry ${entryId} on ${day}.`);
        if (remaining.length === 0) await prisma.nutritionLog.delete({ where: { id: row.id } });
        else await prisma.nutritionLog.update({ where: { id: row.id }, data: { entries: json(remaining) } });
        return ok(await dayReport(userId, day, remaining));
      })
  );

  // ─── Goals ────────────────────────────────────────────────────────────────
  server.registerTool(
    "get_nutrition_goals",
    { title: "Get nutrition goals", description: "Daily targets: calories, protein, carbs, fat, satFat (max), fiber (min).", inputSchema: {} },
    async () => safe(async () => ok(await getGoals(await getUserId())))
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
        const userId = await getUserId();
        const next = { ...(await getGoals(userId)), ...Object.fromEntries(Object.entries(input).filter(([, v]) => v !== undefined)) };
        await prisma.profile.update({ where: { id: userId }, data: { nutritionGoals: json(next) } });
        return ok(next);
      })
  );
}
