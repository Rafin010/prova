import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { logger } from "../utils/logger.js";

// ---- C.3: data model for the Student face ----

export const solverSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(60),
  type: z.enum(["llm", "naive", "human"]),
  provider: z.string().optional(),
  model: z.string().optional(),
  createdAt: z.string(),
});
export type Solver = z.infer<typeof solverSchema>;

export const evalRunSchema = z.object({
  id: z.string(),
  createdBy: z.string(),
  solverId: z.string(),
  taskIds: z.array(z.string()),
  status: z.enum(["queued", "running", "completed", "failed", "cancelled"]),
  startedAt: z.string(),
  finishedAt: z.string().nullable(),
  progress: z.object({ done: z.number().int(), total: z.number().int() }),
});
export type EvalRun = z.infer<typeof evalRunSchema>;

export const firstFailureSchema = z.object({
  input: z.string(),
  expected: z.string(),
  actualOrError: z.string(),
});

export const evalResultSchema = z.object({
  id: z.string(),
  runId: z.string(),
  taskId: z.string(),
  status: z.enum(["passed", "failed", "error"]),
  testsPassed: z.number().int(),
  testsTotal: z.number().int(),
  score: z.number().min(0).max(100),
  durationMs: z.number().int(),
  solverCode: z.string(),
  firstFailure: firstFailureSchema.nullable().optional(),
});
export type EvalResult = z.infer<typeof evalResultSchema>;

interface EvalsFile {
  runs: EvalRun[];
  results: EvalResult[];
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
const SOLVERS_PATH = path.join(DATA_DIR, "solvers.json");
const EVALS_PATH = path.join(DATA_DIR, "evals.json");

export const NAIVE_SOLVER_ID = "solver_naive";
export const HUMAN_SOLVER_ID = "solver_human";

let writeQueue: Promise<void> = Promise.resolve();

function withLock<T>(fn: () => T | Promise<T>): Promise<T> {
  const run = writeQueue.then(
    async () => fn(),
    async () => fn()
  );
  writeQueue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

function readJson<T>(p: string, fallback: T): T {
  if (!fs.existsSync(p)) return fallback;
  try {
    return JSON.parse(fs.readFileSync(p, "utf8")) as T;
  } catch (err) {
    try {
      fs.copyFileSync(p, p + ".bak");
    } catch {
      /* nothing to copy */
    }
    logger.error(`Corrupt store ${p}, starting clean`, err);
    return fallback;
  }
}

function writeJson(p: string, data: unknown): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = p + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(tmp, p);
}

function readSolvers(): Solver[] {
  const raw = readJson<unknown[]>(SOLVERS_PATH, []);
  return raw.map((s) => solverSchema.parse(s));
}

function readEvals(): EvalsFile {
  const raw = readJson<EvalsFile>(EVALS_PATH, { runs: [], results: [] });
  return {
    runs: (raw.runs ?? []).map((r) => evalRunSchema.parse(r)),
    results: (raw.results ?? []).map((r) => evalResultSchema.parse(r)),
  };
}

/** C.7: seed one built-in Naive solver at first boot. */
export async function ensureNaiveSolver(): Promise<void> {
  await withLock(() => {
    const all = readSolvers();
    if (all.some((s) => s.id === NAIVE_SOLVER_ID)) return;
    all.unshift({
      id: NAIVE_SOLVER_ID,
      name: "Naive baseline",
      type: "naive",
      createdAt: new Date().toISOString(),
    });
    writeJson(SOLVERS_PATH, all);
    logger.info("Seeded the built-in Naive solver.");
  });
}

/** C.2(c): get-or-create the single Human (manual) solver with a stable id. */
export function ensureHumanSolver(): Solver {
  const existing = readSolvers().find((s) => s.id === HUMAN_SOLVER_ID);
  if (existing) return existing;
  const solver: Solver = {
    id: HUMAN_SOLVER_ID,
    name: "Human (manual)",
    type: "human",
    createdAt: new Date().toISOString(),
  };
  withLock(() => {
    const all = readSolvers();
    if (!all.some((s) => s.id === HUMAN_SOLVER_ID)) {
      all.push(solver);
      writeJson(SOLVERS_PATH, all);
    }
  });
  return solver;
}

export function evalRunCount(): number {
  return readEvals().runs.length;
}

export const solverStore = {
  list(): Solver[] {
    return readSolvers().sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  },

  get(id: string): Solver | null {
    return readSolvers().find((s) => s.id === id) ?? null;
  },

  create(input: { name: string; type: "llm" | "naive" | "human"; provider?: string; model?: string }): Solver {
    const solver: Solver = {
      id: `solver_${randomUUID().slice(0, 8)}`,
      ...input,
      createdAt: new Date().toISOString(),
    };
    withLock(() => {
      const all = readSolvers();
      all.push(solver);
      writeJson(SOLVERS_PATH, all);
    });
    return solver;
  },

  rename(id: string, name: string): Promise<Solver | null> {
    return withLock(() => {
      const all = readSolvers();
      const s = all.find((x) => x.id === id);
      if (!s) return null;
      s.name = name;
      writeJson(SOLVERS_PATH, all);
      return s;
    });
  },

  remove(id: string): boolean {
    if (id === NAIVE_SOLVER_ID) return false;
    let removed = false;
    withLock(() => {
      const all = readSolvers();
      const kept = all.filter((s) => {
        if (s.id === id) {
          removed = true;
          return false;
        }
        return true;
      });
      if (removed) writeJson(SOLVERS_PATH, kept);
    });
    return removed;
  },
};

export const evalStore = {
  listRuns(): EvalRun[] {
    return readEvals().runs.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  },

  getRun(id: string): EvalRun | null {
    return readEvals().runs.find((r) => r.id === id) ?? null;
  },

  resultsForRun(runId: string): EvalResult[] {
    return readEvals().results.filter((r) => r.runId === runId);
  },

  allResults(): EvalResult[] {
    return readEvals().results;
  },

  async createRun(createdBy: string, solverId: string, taskIds: string[]): Promise<EvalRun> {
    const run: EvalRun = {
      id: `eval_${randomUUID().slice(0, 8)}`,
      createdBy,
      solverId,
      taskIds,
      status: "queued",
      startedAt: new Date().toISOString(),
      finishedAt: null,
      progress: { done: 0, total: taskIds.length },
    };
    await withLock(() => {
      const all = readEvals();
      all.runs.push(run);
      writeJson(EVALS_PATH, all);
    });
    return run;
  },

  updateRun(run: EvalRun): void {
    withLock(() => {
      const all = readEvals();
      const idx = all.runs.findIndex((r) => r.id === run.id);
      if (idx >= 0) all.runs[idx] = run;
      writeJson(EVALS_PATH, all);
    });
  },

  addResult(result: EvalResult): void {
    withLock(() => {
      const all = readEvals();
      all.results.push(result);
      writeJson(EVALS_PATH, all);
    });
  },

  /** D.6: delete runs (and their results) belonging to a user. */
  removeWhereOwner(userId: string): void {
    withLock(() => {
      const all = readEvals();
      const runIds = new Set(all.runs.filter((r) => r.createdBy === userId).map((r) => r.id));
      writeJson(EVALS_PATH, {
        runs: all.runs.filter((r) => r.createdBy !== userId),
        results: all.results.filter((r) => !runIds.has(r.runId)),
      });
    });
  },
};
