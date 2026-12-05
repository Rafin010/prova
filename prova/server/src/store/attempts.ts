import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { logger } from "../utils/logger.js";

// Section 9.1: student face records. Attempt = one human submission against
// the full test suite. SolverRun = one LLM or Naive solver execution the
// student triggered from the Solver Lab. Both live in one JSON store with the
// same atomic-write pattern as the other stores.

export const perTestSchema = z.object({
  index: z.number().int().min(0),
  passed: z.boolean(),
});
export type PerTest = z.infer<typeof perTestSchema>;

export const attemptSchema = z.object({
  id: z.string(),
  userId: z.string(),
  // Part 2: the student profile that made this attempt. Older attempts
  // (before profiles existed) have no profile and belong to all of them.
  profileId: z.string().optional().default(""),
  taskId: z.string(),
  code: z.string(),
  passed: z.number().int().min(0),
  total: z.number().int().min(0),
  score: z.number().int().min(0).max(100),
  durationMs: z.number().int().min(0),
  perTest: z.array(perTestSchema),
  status: z.enum(["passed", "failed"]),
  createdAt: z.string(),
});
export type Attempt = z.infer<typeof attemptSchema>;

export const solverRunSchema = z.object({
  id: z.string(),
  taskId: z.string(),
  solverType: z.enum(["LLM", "NAIVE"]),
  code: z.string(),
  provider: z.string().optional().default(""),
  model: z.string().optional().default(""),
  passed: z.number().int().min(0),
  total: z.number().int().min(0),
  score: z.number().int().min(0).max(100),
  durationMs: z.number().int().min(0),
  attempts: z.number().int().min(1).max(10),
  perTest: z.array(perTestSchema),
  status: z.enum(["passed", "failed", "error"]),
  triggeredBy: z.string(),
  createdAt: z.string(),
});
export type SolverRun = z.infer<typeof solverRunSchema>;

interface AttemptsFile {
  attempts: Attempt[];
  solverRuns: SolverRun[];
}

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
const PATH_JSON = path.join(DATA_DIR, "attempts.json");
const TMP_PATH = path.join(DATA_DIR, "attempts.tmp");

let writeQueue: Promise<void> = Promise.resolve();

function withLock<T>(fn: () => T): Promise<T> {
  const run = writeQueue.then(
    () => fn(),
    () => fn()
  );
  writeQueue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

function readAll(): AttemptsFile {
  if (!fs.existsSync(PATH_JSON)) return { attempts: [], solverRuns: [] };
  try {
    const raw = JSON.parse(fs.readFileSync(PATH_JSON, "utf8"));
    return {
      attempts: (raw.attempts ?? []).map((a: unknown) => attemptSchema.parse(a)),
      solverRuns: (raw.solverRuns ?? []).map((r: unknown) => solverRunSchema.parse(r)),
    };
  } catch (err) {
    try {
      fs.copyFileSync(PATH_JSON, PATH_JSON + ".bak");
    } catch {
      /* nothing to copy */
    }
    logger.error("Corrupt attempts store, starting clean", err);
    return { attempts: [], solverRuns: [] };
  }
}

function writeAll(data: AttemptsFile): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(TMP_PATH, JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(TMP_PATH, PATH_JSON);
}

export const attemptStore = {
  async createAttempt(a: Omit<Attempt, "id" | "createdAt">): Promise<Attempt> {
    const record: Attempt = { ...a, id: `att_${randomUUID().slice(0, 8)}`, createdAt: new Date().toISOString() };
    await withLock(() => {
      const all = readAll();
      all.attempts.push(record);
      writeAll(all);
    });
    return record;
  },

  listAttemptsByUser(userId: string): Attempt[] {
    return readAll()
      .attempts.filter((a) => a.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  listAttemptsByTask(taskId: string): Attempt[] {
    return readAll()
      .attempts.filter((a) => a.taskId === taskId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  getAttempt(id: string): Attempt | null {
    return readAll().attempts.find((a) => a.id === id) ?? null;
  },

  removeWhereOwner(userId: string): Promise<void> {
    return withLock(() => {
      const all = readAll();
      writeAll({
        attempts: all.attempts.filter((a) => a.userId !== userId),
        solverRuns: all.solverRuns.filter((r) => r.triggeredBy !== userId),
      });
    });
  },

  async createSolverRun(r: Omit<SolverRun, "id" | "createdAt">): Promise<SolverRun> {
    const record: SolverRun = { ...r, id: `run_${randomUUID().slice(0, 8)}`, createdAt: new Date().toISOString() };
    await withLock(() => {
      const all = readAll();
      all.solverRuns.push(record);
      writeAll(all);
    });
    return record;
  },

  listSolverRunsByUser(userId: string): SolverRun[] {
    return readAll()
      .solverRuns.filter((r) => r.triggeredBy === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  listSolverRunsByTask(taskId: string): SolverRun[] {
    return readAll()
      .solverRuns.filter((r) => r.taskId === taskId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  getSolverRun(id: string): SolverRun | null {
    return readAll().solverRuns.find((r) => r.id === id) ?? null;
  },

  all(): { attempts: Attempt[]; solverRuns: SolverRun[] } {
    return readAll();
  },
};
