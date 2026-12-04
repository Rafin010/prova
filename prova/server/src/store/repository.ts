import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  taskPackageSchema,
  type TaskPackage,
} from "../schemas.js";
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
// B.7: one versioned seed file ships with the source; runtime writes stay in data/.
// Works both from src (tsx dev) and from the compiled dist tree.
function seedPath(): string {
  const candidates = [
    path.resolve(__dirname, "..", "seed", "tasks.seed.json"),
    path.resolve(__dirname, "..", "..", "src", "seed", "tasks.seed.json"),
    path.resolve(process.cwd(), "server", "src", "seed", "tasks.seed.json"),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return candidates[0];
}

let writeQueue: Promise<void> = Promise.resolve();

function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = writeQueue.then(fn, fn);
  writeQueue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

function loadSeedTasks(): TaskPackage[] {
  const raw = JSON.parse(fs.readFileSync(seedPath(), "utf8"));
  const arr = Array.isArray(raw) ? raw : raw.tasks;
  return (arr as TaskPackage[]).map((t) => taskPackageSchema.parse(t));
}

function readAll(): TaskPackage[] {
  if (!fs.existsSync(STORE_PATH)) return [];
  try {
    const raw = JSON.parse(fs.readFileSync(STORE_PATH, "utf8"));
    const arr = Array.isArray(raw) ? raw : raw.tasks;
    return (arr ?? []).map((t: unknown) => taskPackageSchema.parse(t));
  } catch (err) {
    // G.6: a corrupt store is backed up and re-seeded instead of crashing.
    const bak = STORE_PATH + ".bak";
    try {
      fs.copyFileSync(STORE_PATH, bak);
      logger.error("Corrupt task store backed up to " + bak, err);
    } catch (copyErr) {
      logger.error("Failed to back up corrupt task store", copyErr);
    }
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

async function ensureSeeded(): Promise<void> {
  const existing = readAll();
  if (existing.length > 0) return;
  const seeds = loadSeedTasks();
  logger.info(`Store empty - loading ${seeds.length} seed tasks from the versioned seed file.`);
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
