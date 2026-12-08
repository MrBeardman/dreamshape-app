import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { prisma } from "../db.js";

// Daily steps and body measurements (waist, InBody scans). One steps row per day.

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

// Same single-user rule as tools.ts: MCP_USER_ID if set, otherwise the oldest account.
async function getUserId(): Promise<string> {
  const fixed = process.env.MCP_USER_ID;
  if (fixed) return fixed;
  const profile = await prisma.profile.findFirst({ orderBy: { createdAt: "asc" }, select: { id: true } });
  if (!profile) throw new Error("Could not resolve the app's user id from the profiles table");
  return profile.id;
}

function todayPrague(): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Prague" }).format(new Date());
}

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");
const n = (d: unknown) => (d == null ? null : Number(d));

export function registerBodyTools(server: McpServer) {
  // ─── Steps ────────────────────────────────────────────────────────────────
  server.registerTool(
    "list_daily_activity",
    {
      title: "List daily steps",
      description: "List daily step counts (and optional active kcal from Apple Health), oldest first. Optional date range.",
      inputSchema: { from: dateSchema.optional(), to: dateSchema.optional() },
    },
    async ({ from, to }) =>
      safe(async () => {
        const userId = await getUserId();
        const rows = await prisma.dailyActivity.findMany({
          where: { userId, ...(from || to ? { date: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {}) },
          orderBy: { date: "asc" },
        });
        const avg = rows.length ? Math.round(rows.reduce((s, r) => s + r.steps, 0) / rows.length) : null;
        return ok({ averageSteps: avg, days: rows.map((r) => ({ id: r.id, date: r.date, steps: r.steps, activeKcal: r.activeKcal })) });
      })
  );

  server.registerTool(
    "log_daily_activity",
    {
      title: "Log daily steps",
      description: "Log (or overwrite) the step count for a date. Defaults to today (Europe/Prague). activeKcal is optional, copied from Apple Health if wanted.",
      inputSchema: { date: dateSchema.optional(), steps: z.number().int().min(0).max(200000), activeKcal: z.number().int().min(0).max(20000).optional() },
    },
    async ({ date, steps, activeKcal }) =>
      safe(async () => {
        const userId = await getUserId();
        const day = date ?? todayPrague();
        const data = { steps, activeKcal: activeKcal ?? null };
        const row = await prisma.dailyActivity.upsert({
          where: { userId_date: { userId, date: day } },
          update: data,
          create: { id: randomUUID(), userId, date: day, ...data },
        });
        return ok({ id: row.id, date: row.date, steps: row.steps, activeKcal: row.activeKcal });
      })
  );

  server.registerTool(
    "delete_daily_activity",
    { title: "Delete daily steps", description: "Delete the step entry for a date.", inputSchema: { date: dateSchema } },
    async ({ date }) =>
      safe(async () => {
        const userId = await getUserId();
        const res = await prisma.dailyActivity.deleteMany({ where: { userId, date } });
        return ok({ deleted: res.count });
      })
  );

  // ─── Body measurements ────────────────────────────────────────────────────
  server.registerTool(
    "list_body_measurements",
    {
      title: "List body measurements",
      description: "List body measurements (waist, and InBody scans with body fat, muscle mass and visceral fat), oldest first.",
      inputSchema: { from: dateSchema.optional(), to: dateSchema.optional(), source: z.enum(["manual", "inbody"]).optional() },
    },
    async ({ from, to, source }) =>
      safe(async () => {
        const userId = await getUserId();
        const rows = await prisma.bodyMeasurement.findMany({
          where: { userId, ...(source ? { source } : {}), ...(from || to ? { date: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {}) },
          orderBy: { date: "asc" },
        });
        return ok(
          rows.map((r) => ({
            id: r.id,
            date: r.date,
            source: r.source,
            waistCm: n(r.waistCm),
            weightKg: n(r.weightKg),
            bodyFatPct: n(r.bodyFatPct),
            muscleKg: n(r.muscleKg),
            visceralFat: n(r.visceralFat),
            notes: r.notes,
          }))
        );
      })
  );

  server.registerTool(
    "log_body_measurement",
    {
      title: "Log a body measurement",
      description:
        "Add a body measurement for a date (defaults to today). Use source 'inbody' for a scan (weightKg, bodyFatPct, muscleKg = skeletal muscle mass, visceralFat level) and 'manual' for a tape measurement (waistCm). Every field is optional. Adds a new entry; use delete_body_measurement to remove one.",
      inputSchema: {
        date: dateSchema.optional(),
        source: z.enum(["manual", "inbody"]).optional(),
        waistCm: z.number().min(0).max(500).optional(),
        weightKg: z.number().min(0).max(1000).optional(),
        bodyFatPct: z.number().min(0).max(100).optional(),
        muscleKg: z.number().min(0).max(300).optional(),
        visceralFat: z.number().min(0).max(100).optional(),
        notes: z.string().max(2000).optional(),
      },
    },
    async (input) =>
      safe(async () => {
        const userId = await getUserId();
        const { date, source, notes, ...values } = input;
        if (Object.values(values).every((v) => v === undefined)) return fail("Give at least one value (waistCm, weightKg, bodyFatPct, muscleKg or visceralFat).");
        const row = await prisma.bodyMeasurement.create({
          data: { id: randomUUID(), userId, date: date ?? todayPrague(), source: source ?? "manual", notes: notes ?? null, ...values },
        });
        return ok({ id: row.id, date: row.date, source: row.source });
      })
  );

  server.registerTool(
    "delete_body_measurement",
    { title: "Delete a body measurement", description: "Delete a body measurement by id.", inputSchema: { id: z.string() } },
    async ({ id }) =>
      safe(async () => {
        const userId = await getUserId();
        const res = await prisma.bodyMeasurement.deleteMany({ where: { id, userId } });
        return ok({ deleted: res.count });
      })
  );
}
