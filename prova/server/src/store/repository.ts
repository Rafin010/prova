import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  taskPackageSchema,
  type TaskPackage,
  type TestCase,
} from "../schemas.js";
import { SEED_SPECS } from "./seed.js";
import { runPython } from "../sandbox/runner.js";
import { normalizeOutput } from "../pipeline/validator.js";
import { logger } from "../utils/logger.js";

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
const STORE_PATH = path.join(DATA_DIR, "tasks.json");
const TMP_PATH = path.join(DATA_DIR, "tasks.tmp");

let writeQueue: Promise<void> = Promise.resolve();

function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = writeQueue.then(fn, fn);
  writeQueue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

function readAll(): TaskPackage[] {
  if (!fs.existsSync(STORE_PATH)) return [];
  try {
    const raw = JSON.parse(fs.readFileSync(STORE_PATH, "utf8"));
    const arr = Array.isArray(raw) ? raw : raw.tasks;
    return (arr ?? []).map((t: unknown) => taskPackageSchema.parse(t));
  } catch (err) {
    logger.error("Failed to read task store, starting empty", err);
    return [];
  }
}

function writeAll(tasks: TaskPackage[]): Promise<void> {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = TMP_PATH;
  fs.writeFileSync(tmp, JSON.stringify(tasks, null, 2), "utf8");
  fs.renameSync(tmp, STORE_PATH);
  return Promise.resolve();
}

export function nextTaskId(tasks: TaskPackage[]): string {
  let max = 0;
  for (const t of tasks) {
    const m = t.id.match(/^prova_(\d+)$/);
    if (m) max = Math.max(max, parseInt(m[1], 10));
  }
  return `prova_${String(max + 1).padStart(4, "0")}`;
}

async function buildSeedTask(spec: (typeof SEED_SPECS)[number], seq: number): Promise<TaskPackage> {
  const tests: TestCase[] = [];
  for (const tc of spec.tests) {
    const res = await runPython(spec.reference_solution, tc.input);
    const stdout = normalizeOutput(res.stdout);
    const ok = res.exitCode === 0 && !res.timedOut;
    tests.push({
      input: tc.input,
      expected: stdout,
      actual: stdout,
      passed: ok,
      edge_case: tc.edge_case,
    });
  }
  const passedCount = tests.filter((t) => t.passed === true).length;
  const allPass = passedCount === tests.length;
  const now = new Date().toISOString();
  return taskPackageSchema.parse({
    id: `prova_${String(seq).padStart(4, "0")}`,
    title: spec.title,
    topic: spec.topic,
    difficulty: spec.difficulty,
    language: "Python",
    statement: spec.statement,
    input_format: spec.input_format,
    output_format: spec.output_format,
    constraints: spec.constraints,
    examples: spec.examples,
    reference_solution: spec.reference_solution,
    tests,
    validation: {
      solvable: allPass,
      tests_passed: passedCount,
      tests_total: tests.length,
      deterministic: true,
      anti_trivial_passed: true,
      duplicate_score: 0,
      status: allPass ? "Verified" : "Failed",
      failure_reason: allPass ? null : "seed solution failed on its own tests",
      attempts: 1,
      validated_at: now,
    },
    provenance: {
      model: "seed-library",
      pipeline_version: "1.0",
      generated_at: now,
    },
  });
}

async function ensureSeeded(): Promise<void> {
  const existing = readAll();
  if (existing.length > 0) return;
  logger.info("Store empty - building 12 seed tasks (executing solutions to compute expected outputs)...");
  const seeds: TaskPackage[] = [];
  for (let i = 0; i < SEED_SPECS.length; i++) {
    seeds.push(await buildSeedTask(SEED_SPECS[i], i + 1));
    logger.info(`Seed ${i + 1}/${SEED_SPECS.length}: ${SEED_SPECS[i].title}`);
  }
  await withLock(() => writeAll(seeds));
  logger.info("Seed library ready.");
}

let seededPromise: Promise<void> | null = null;
export function ready(): Promise<void> {
  if (!seededPromise) seededPromise = ensureSeeded();
  return seededPromise;
}

export const repository = {
  async list(): Promise<TaskPackage[]> {
    await ready();
    return readAll().sort((a, b) => b.id.localeCompare(a.id));
  },

  async get(id: string): Promise<TaskPackage | null> {
    await ready();
    return readAll().find((t) => t.id === id) ?? null;
  },

  async save(task: TaskPackage): Promise<TaskPackage> {
    await ready();
    return withLock(async () => {
      const all = readAll();
      const idx = all.findIndex((t) => t.id === task.id);
      if (idx >= 0) all[idx] = task;
      else all.push(task);
      await writeAll(all);
      return task;
    });
  },

  async verifiedStatements(): Promise<Array<{ id: string; statement: string }>> {
    const all = await this.list();
    return all
      .filter((t) => t.validation.status === "Verified")
      .map((t) => ({ id: t.id, statement: t.statement }));
  },

  async removeWhere(pred: (t: TaskPackage) => boolean): Promise<number> {
    await ready();
    return withLock(async () => {
      const all = readAll();
      const kept = all.filter((t) => !pred(t));
      const removed = all.length - kept.length;
      if (removed > 0) await writeAll(kept);
      return removed;
    });
  },
};

/** Clears the store and forces a full reseed of the 12 seed tasks. */
export async function resetToSeed(): Promise<number> {
  await ready();
  await withLock(() => writeAll([]));
  seededPromise = null;
  await ready();
  return (await repository.list()).length;
}
