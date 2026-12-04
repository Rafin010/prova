import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { logger } from "../utils/logger.js";
import { TOPICS, DIFFICULTIES } from "../schemas.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function dataDir(): string {
  const candidates = [
    path.resolve(process.cwd(), "data"),
    path.resolve(__dirname, "..", "..", "..", "data"),
    path.resolve(process.cwd(), "..", "data"),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return candidates[1];
}

const DATA_DIR = dataDir();
const SETTINGS_PATH = path.join(DATA_DIR, "settings.json");

export const settingsSchema = z.object({
  generation: z.object({
    topic: z.enum(TOPICS).default("Arrays"),
    difficulty: z.enum(DIFFICULTIES).default("Medium"),
    count: z.number().int().min(1).max(20).default(3),
    tests_per_task: z.number().int().min(8).max(12).default(10),
    repair_attempts: z.number().int().min(0).max(3).default(2),
  }).default({
    topic: "Arrays",
    difficulty: "Medium",
    count: 3,
    tests_per_task: 10,
    repair_attempts: 2,
  }),
  validation: z.object({
    timeout_s: z.number().int().min(1).max(10).default(5),
    duplicate_threshold: z.number().min(0.7).max(0.95).default(0.85),
    anti_trivial_default: z.boolean().default(true),
    duplicate_default: z.boolean().default(true),
  }).default({
    timeout_s: 5,
    duplicate_threshold: 0.85,
    anti_trivial_default: true,
    duplicate_default: true,
  }),
  appearance: z.object({
    motion: z.enum(["full", "reduced"]).default("full"),
    density: z.enum(["comfortable", "compact"]).default("comfortable"),
  }).default({
    motion: "full",
    density: "comfortable",
  }),
  engine: z.object({
    // qwen/deepseek/llama ids run on OpenRouter; the gemini id on Gemini
    primary_model: z.enum([
      "qwen/qwen3-coder:free",
      "deepseek/deepseek-chat-v3-0324:free",
      "meta-llama/llama-3.3-70b-instruct:free",
      "gemini-2.0-flash",
    ]).default("qwen/qwen3-coder:free"),
    fallback_enabled: z.boolean().default(true),
  }).default({
    primary_model: "qwen/qwen3-coder:free",
    fallback_enabled: true,
  }),
});

export type AppSettings = z.infer<typeof settingsSchema>;

const DEFAULTS: AppSettings = settingsSchema.parse({});

function readSettings(): AppSettings {
  if (!fs.existsSync(SETTINGS_PATH)) return { ...DEFAULTS };
  try {
    const raw = JSON.parse(fs.readFileSync(SETTINGS_PATH, "utf8"));
    // merge over defaults so new keys added later keep sane values
    return settingsSchema.parse({
      generation: { ...DEFAULTS.generation, ...(raw.generation ?? {}) },
      validation: { ...DEFAULTS.validation, ...(raw.validation ?? {}) },
      appearance: { ...DEFAULTS.appearance, ...(raw.appearance ?? {}) },
      engine: { ...DEFAULTS.engine, ...(raw.engine ?? {}) },
    });
  } catch (err) {
    logger.error("Failed to read settings store, using defaults", err);
    return { ...DEFAULTS };
  }
}

function persist(settings: AppSettings): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = SETTINGS_PATH + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(settings, null, 2), "utf8");
  fs.renameSync(tmp, SETTINGS_PATH);
}

let current: AppSettings = readSettings();

export function getSettings(): AppSettings {
  return current;
}

/** Deep-merges a validated partial patch and persists atomically. */
export function updateSettings(patch: unknown): AppSettings {
  const p = (patch ?? {}) as Partial<AppSettings>;
  const next = settingsSchema.parse({
    generation: { ...current.generation, ...(p.generation ?? {}) },
    validation: { ...current.validation, ...(p.validation ?? {}) },
    appearance: { ...current.appearance, ...(p.appearance ?? {}) },
    engine: { ...current.engine, ...(p.engine ?? {}) },
  });
  current = next;
  try {
    persist(next);
  } catch (err) {
    logger.error("Failed to persist settings", err);
    throw new Error("Settings could not be saved");
  }
  return current;
}
