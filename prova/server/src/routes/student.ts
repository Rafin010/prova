import { Router } from "express";
import { z } from "zod";
import { repository } from "../store/repository.js";
import { attemptStore } from "../store/attempts.js";
import { users } from "../store/users.js";
import { executeAgainstTests } from "../evaluate/engine.js";
import type { TaskPackage } from "../schemas.js";
import { strippedTaskView } from "../evaluate/solverView.js";
import { naiveSolverCode, llmSolverCode } from "../evaluate/solvers.js";
import { rateLimit } from "../utils/rateLimit.js";
import type { AuthedRequest } from "../auth/middleware.js";
import type { SolverTaskView } from "../evaluate/solverView.js";
import type { Solver } from "../store/evals.js";

// Section 7 + 9.2: the student face API. Everything here is mounted behind
// requireRole("STUDENT"). A student never receives a reference solution, the
// hidden test records, or the expected outputs of the full suite.

export const studentRouter = Router();

const FAKE_SOLVER_ID = "student_lab";

const codeBodySchema = z.object({
  taskId: z.string().min(1),
  code: z.string().min(1, "Write some code first").max(50 * 1024),
});

const solverRunSchema = z.object({
  taskId: z.string().min(1),
  solverType: z.enum(["LLM", "NAIVE"]),
});

/** Anti-leak: the ONLY task shape a student ever receives. */
function studentTaskView(task: TaskPackage) {
  return strippedTaskView(task);
}

async function requireVerifiedTask(taskId: string) {
  const task = await repository.get(taskId);
  if (!task || task.validation.status !== "Verified") return null;
  return task;
}

function summarize(
  outcome: Awaited<ReturnType<typeof executeAgainstTests>>
) {
  return {
    status: outcome.status,
    passed: outcome.testsPassed,
    total: outcome.testsTotal,
    score: outcome.score,
    durationMs: outcome.durationMs,
    perTest: outcome.perTest,
  };
}

// ---- task browsing (Verified only, stripped) ----

studentRouter.get("/tasks", async (req: AuthedRequest, res) => {
  const all = await repository.list();
  const verified = all.filter((t) => t.validation.status === "Verified");
  const mine = attemptStore.listAttemptsByUser(req.user!.id);
  const best = new Map<string, number>();
  for (const a of mine) {
    best.set(a.taskId, Math.max(best.get(a.taskId) ?? 0, a.score));
  }
  const query = typeof req.query.q === "string" ? req.query.q.toLowerCase() : "";
  const topic = typeof req.query.topic === "string" ? req.query.topic : "";
  const difficulty = typeof req.query.difficulty === "string" ? req.query.difficulty : "";
  const tasks = verified
    .map((t) => {
      const view = studentTaskView(t);
      return { ...view, myBestScore: best.get(t.id) ?? null };
    })
    .filter((t) => (topic ? t.topic === topic : true))
    .filter((t) => (difficulty ? t.difficulty === difficulty : true))
    .filter((t) => (query ? t.title.toLowerCase().includes(query) || t.statement.toLowerCase().includes(query) : true));
  res.json({ items: tasks, total: tasks.length });
});

studentRouter.get("/tasks/:id", async (req: AuthedRequest, res) => {
  const task = await requireVerifiedTask(req.params.id);
  if (!task) {
    res.status(404).json({ error: "Task not found or not available to students" });
    return;
  }
  const attempts = attemptStore
    .listAttemptsByUser(req.user!.id)
    .filter((a) => a.taskId === task.id)
    .slice(0, 10);
  res.json({ task: studentTaskView(task), myAttempts: attempts });
});

// ---- human solver: run against the public sample (first 3 tests) ----
// The sample inputs and expected outputs are shown in full - they are public.
// A submit against the full suite reveals only pass/fail per test.

studentRouter.post("/run", rateLimit(20, 60_000), async (req: AuthedRequest, res) => {
  const parsed = codeBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid request" });
    return;
  }
  const task = await requireVerifiedTask(parsed.data.taskId);
  if (!task) {
    res.status(404).json({ error: "Task not found or not available to students" });
    return;
  }
  const sample = task.tests.slice(0, Math.min(3, task.tests.length));
  const outcome = await executeAgainstTests(parsed.data.code, sample);
  res.json({
    ...summarize(outcome),
    publicSample: true,
    tests: sample.map((t, i) => ({
      index: i,
      passed: outcome.perTest[i]?.passed ?? false,
      input: t.input,
      expected: t.expected,
    })),
    firstFailure: outcome.firstFailure,
  });
});

// ---- human solver: submit against the full suite, saves an Attempt ----

studentRouter.post("/submit", rateLimit(20, 60_000), async (req: AuthedRequest, res) => {
  const parsed = codeBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid request" });
    return;
  }
  const task = await requireVerifiedTask(parsed.data.taskId);
  if (!task) {
    res.status(404).json({ error: "Task not found or not available to students" });
    return;
  }
  const outcome = await executeAgainstTests(parsed.data.code, task.tests);
  const attempt = await attemptStore.createAttempt({
    userId: req.user!.id,
    taskId: task.id,
    code: parsed.data.code,
    passed: outcome.testsPassed,
    total: outcome.testsTotal,
    score: outcome.score,
    durationMs: outcome.durationMs,
    perTest: outcome.perTest,
    status: outcome.status === "passed" ? "passed" : "failed",
  });
  res.json({ attempt });
});

// ---- Solver Lab: run the LLM or Naive solver on a task, saves a SolverRun ----

studentRouter.post("/solver-run", rateLimit(10, 60_000), async (req: AuthedRequest, res) => {
  const parsed = solverRunSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid request" });
    return;
  }
  const task = await requireVerifiedTask(parsed.data.taskId);
  if (!task) {
    res.status(404).json({ error: "Task not found or not available to students" });
    return;
  }
  const view = strippedTaskView(task);

  if (parsed.data.solverType === "NAIVE") {
    const outcome = await executeAgainstTests(naiveSolverCode(view), task.tests);
    const run = await attemptStore.createSolverRun({
      taskId: task.id,
      solverType: "NAIVE",
      code: outcome.solverCode,
      provider: "offline",
      model: "naive-echo",
      passed: outcome.testsPassed,
      total: outcome.testsTotal,
      score: outcome.score,
      durationMs: outcome.durationMs,
      attempts: 1,
      perTest: outcome.perTest,
      status: outcome.status === "passed" ? "passed" : "failed",
      triggeredBy: req.user!.id,
    });
    // Section 7.3c: a naive pass is an honest weakness flag, not an error.
    res.json({ run, weakTests: outcome.score === 100 });
    return;
  }

  // LLM solver through the existing provider chain (primary then fallback).
  const solver: Solver = {
    id: FAKE_SOLVER_ID,
    name: "Solver Lab LLM",
    type: "llm",
    createdAt: "",
  };
  const res1 = await llmSolverCode(view, solver);
  if (!res1) {
    // Section 7.5: honest unavailability, never a fake pass.
    res.status(503).json({
      error: "The LLM provider is unavailable right now. Human solving and the Naive solver still work.",
    });
    return;
  }
  const outcome = await executeAgainstTests(res1.code, task.tests);
  const run = await attemptStore.createSolverRun({
    taskId: task.id,
    solverType: "LLM",
    code: outcome.solverCode,
    provider: res1.provider,
    model: res1.model,
    passed: outcome.testsPassed,
    total: outcome.testsTotal,
    score: outcome.score,
    durationMs: outcome.durationMs,
    attempts: 1,
    perTest: outcome.perTest,
    status: outcome.status === "passed" ? "passed" : "failed",
    triggeredBy: req.user!.id,
  });
  res.json({ run });
});

// ---- history ----

studentRouter.get("/attempts", (req: AuthedRequest, res) => {
  const attempts = attemptStore.listAttemptsByUser(req.user!.id);
  const runs = attemptStore.listSolverRunsByUser(req.user!.id);
  res.json({ attempts, solverRuns: runs });
});

studentRouter.get("/attempts/:id", async (req: AuthedRequest, res) => {
  const attempt = attemptStore.getAttempt(req.params.id);
  const run = attempt ? null : attemptStore.getSolverRun(req.params.id);
  if (attempt) {
    if (attempt.userId !== req.user!.id) {
      res.status(403).json({ error: "This attempt belongs to another student" });
      return;
    }
    const task = await repository.get(attempt.taskId);
    res.json({ kind: "attempt", attempt, task: task ? studentTaskView(task) : null });
    return;
  }
  if (run) {
    if (run.triggeredBy !== req.user!.id) {
      res.status(403).json({ error: "This run belongs to another student" });
      return;
    }
    const task = await repository.get(run.taskId);
    res.json({ kind: "solverRun", solverRun: run, task: task ? studentTaskView(task) : null });
    return;
  }
  res.status(404).json({ error: "Record not found" });
});

// ---- student dashboard ----

studentRouter.get("/dashboard", async (req: AuthedRequest, res) => {
  const all = await repository.list();
  const verified = all.filter((t) => t.validation.status === "Verified");
  const attempts = attemptStore.listAttemptsByUser(req.user!.id);
  const runs = attemptStore.listSolverRunsByUser(req.user!.id);
  const graded = attempts.length;
  const avgScore = graded === 0 ? null : Math.round(attempts.reduce((s, a) => s + a.score, 0) / graded);
  const recent = attempts.slice(0, 5);
  res.json({
    tasksAvailable: verified.length,
    myAttempts: graded,
    solverRuns: runs.length,
    myAverageScore: avgScore,
    recent,
  });
});
