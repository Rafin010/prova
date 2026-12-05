import { Router } from "express";
import { z } from "zod";
import { repository } from "../store/repository.js";
import { attemptStore } from "../store/attempts.js";
import { profileStore, PROFILE_COLORS } from "../store/profiles.js";
import { users } from "../store/users.js";
import { executeAgainstTests } from "../evaluate/engine.js";
import { runPython } from "../sandbox/runner.js";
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
  // Part 2: which student profile the attempt or draft belongs to
  profileId: z.string().max(40).optional(),
});

const stdinRunSchema = codeBodySchema.extend({
  stdin: z.string().max(64 * 1024).default(""),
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
// Part 3: filters (q, topic, difficulty, language, status), sort and per-profile
// attempt state. Facet counts always describe the full Verified library so the
// popup numbers stay real no matter which filters are active.

function attemptsForScope(userId: string, profileId: string | null) {
  const all = attemptStore.listAttemptsByUser(userId);
  return profileId ? all.filter((a) => a.profileId === profileId) : all;
}

function statusOf(score: number | null): "solved" | "attempted" | "not_attempted" {
  if (score == null) return "not_attempted";
  return score === 100 ? "solved" : "attempted";
}

studentRouter.get("/tasks", async (req: AuthedRequest, res) => {
  const all = await repository.list();
  const verified = all.filter((t) => t.validation.status === "Verified");
  const profileId = typeof req.query.profileId === "string" && req.query.profileId ? req.query.profileId : null;
  const mine = attemptsForScope(req.user!.id, profileId);
  const best = new Map<string, number>();
  for (const a of mine) {
    best.set(a.taskId, Math.max(best.get(a.taskId) ?? 0, a.score));
  }
  // how many times any student attempted each task (for Most attempted sort)
  const attemptCounts = new Map<string, number>();
  for (const a of attemptStore.all().attempts) {
    attemptCounts.set(a.taskId, (attemptCounts.get(a.taskId) ?? 0) + 1);
  }

  const query = typeof req.query.q === "string" ? req.query.q.toLowerCase() : "";
  const topic = typeof req.query.topic === "string" ? req.query.topic : "";
  const difficulty = typeof req.query.difficulty === "string" ? req.query.difficulty : "";
  const language = typeof req.query.language === "string" ? req.query.language : "";
  const status = typeof req.query.status === "string" ? req.query.status : "";
  const sort = typeof req.query.sort === "string" ? req.query.sort : "newest";

  const rows = verified.map((t) => {
    const view = studentTaskView(t);
    const myBest = best.get(t.id) ?? null;
    return {
      ...view,
      totalTests: t.tests.length,
      createdAt: t.provenance.generated_at,
      myBestScore: myBest,
      status: statusOf(myBest),
      attemptCount: attemptCounts.get(t.id) ?? 0,
    };
  });

  // facet counts over the whole Verified library, not the filtered rows
  const facets = {
    difficulty: {} as Record<string, number>,
    language: {} as Record<string, number>,
    topic: {} as Record<string, number>,
    status: { not_attempted: 0, attempted: 0, solved: 0 } as Record<string, number>,
  };
  for (const r of rows) {
    facets.difficulty[r.difficulty] = (facets.difficulty[r.difficulty] ?? 0) + 1;
    facets.language[r.language] = (facets.language[r.language] ?? 0) + 1;
    facets.topic[r.topic] = (facets.topic[r.topic] ?? 0) + 1;
    facets.status[r.status] += 1;
  }

  const diffOrder: Record<string, number> = { Easy: 1, Medium: 2, Hard: 3 };
  const items = rows
    .filter((t) => (topic ? t.topic === topic : true))
    .filter((t) => (difficulty ? t.difficulty === difficulty : true))
    .filter((t) => (language ? t.language === language : true))
    .filter((t) => (status ? t.status === status : true))
    .filter((t) =>
      query ? t.title.toLowerCase().includes(query) || t.statement.toLowerCase().includes(query) : true
    )
    .sort((a, b) => {
      if (sort === "easiest") return (diffOrder[a.difficulty] ?? 9) - (diffOrder[b.difficulty] ?? 9);
      if (sort === "hardest") return (diffOrder[b.difficulty] ?? 0) - (diffOrder[a.difficulty] ?? 0);
      if (sort === "most_attempted") return b.attemptCount - a.attemptCount;
      return b.createdAt.localeCompare(a.createdAt);
    });

  res.json({ items, total: rows.length, facets });
});

studentRouter.get("/tasks/:id", async (req: AuthedRequest, res) => {
  const task = await requireVerifiedTask(req.params.id);
  if (!task) {
    res.status(404).json({ error: "Task not found or not available to students" });
    return;
  }
  const profileId = typeof req.query.profileId === "string" && req.query.profileId ? req.query.profileId : null;
  const attempts = attemptsForScope(req.user!.id, profileId)
    .filter((a) => a.taskId === task.id)
    .slice(0, 10);
  res.json({
    task: { ...studentTaskView(task), totalTests: task.tests.length },
    myAttempts: attempts,
  });
});

// ---- human solver: run against the public sample (first 3 tests) ----
// The sample inputs and expected outputs are shown in full - they are public.
// A submit against the full suite reveals only pass/fail per test.

studentRouter.post("/run", rateLimit(20, 60_000), async (req: AuthedRequest, res) => {
  const parsed = stdinRunSchema.safeParse(req.body);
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
  // Part 1.4: a second, optional execution with custom stdin. It never touches
  // test data - the sandbox runs the code once and reports stdout/stderr raw.
  const custom =
    parsed.data.stdin && parsed.data.stdin.length > 0
      ? await runPython(parsed.data.code, parsed.data.stdin)
      : null;
  res.json({
    ...summarize(outcome),
    publicSample: true,
    sampleCount: sample.length,
    hiddenCount: task.tests.length - sample.length,
    tests: sample.map((t, i) => ({
      index: i,
      passed: outcome.perTest[i]?.passed ?? false,
      input: t.input,
      expected: t.expected,
    })),
    firstFailure: outcome.firstFailure,
    customRun: custom
      ? {
          stdout: custom.stdout,
          stderr: custom.stderr,
          exitCode: custom.exitCode,
          timedOut: custom.timedOut,
          durationMs: custom.durationMs,
        }
      : null,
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
  // guard: the profile, when given, must belong to this student
  let profileId = "";
  if (parsed.data.profileId) {
    const profile = profileStore.byId(parsed.data.profileId);
    if (!profile || profile.userId !== req.user!.id) {
      res.status(403).json({ error: "Unknown profile" });
      return;
    }
    profileId = profile.id;
  }
  const outcome = await executeAgainstTests(parsed.data.code, task.tests);
  const attempt = await attemptStore.createAttempt({
    userId: req.user!.id,
    profileId,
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

// ---- student profiles (Part 2) ----
// One student account can keep several solver identities. Attempts, drafts
// and statistics are scoped per profile. GET auto-creates a default profile
// so the face always has an active one.

const profileBodySchema = z.object({
  name: z.string().trim().min(2, "Name needs at least 2 characters").max(40),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  defaultLanguage: z.string().max(30).optional(),
  preferredDifficulty: z.enum(["Any", "Easy", "Medium", "Hard"]).optional(),
  editorPrefs: z
    .object({
      fontSize: z.number().min(12).max(18).optional(),
      minimap: z.boolean().optional(),
      wordWrap: z.boolean().optional(),
    })
    .optional(),
});

const MAX_PROFILES = 8;

function profileStats(userId: string, profileId: string) {
  const attempts = attemptStore
    .listAttemptsByUser(userId)
    .filter((a) => a.profileId === profileId);
  const attempted = new Set(attempts.map((a) => a.taskId));
  const solved = [...attempted].filter((tid) =>
    attempts.some((a) => a.taskId === tid && a.score === 100)
  ).length;
  const avg =
    attempts.length === 0
      ? null
      : Math.round(attempts.reduce((s, a) => s + a.score, 0) / attempts.length);
  return { attempted: attempted.size, solved, averageScore: avg, runs: attempts.length };
}

studentRouter.get("/profiles", async (req: AuthedRequest, res) => {
  let profiles = profileStore.listByUser(req.user!.id);
  if (profiles.length === 0) {
    const user = await users.byId(req.user!.id);
    profiles = [
      await profileStore.create({
        userId: req.user!.id,
        name: user ? `${user.name}'s profile`.slice(0, 40) : "My profile",
      }),
    ];
  }
  res.json({
    items: profiles.map((p) => ({ ...p, stats: profileStats(req.user!.id, p.id) })),
    colors: PROFILE_COLORS,
  });
});

studentRouter.post("/profiles", rateLimit(10, 60_000), async (req: AuthedRequest, res) => {
  const parsed = profileBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid profile" });
    return;
  }
  if (profileStore.listByUser(req.user!.id).length >= MAX_PROFILES) {
    res.status(400).json({ error: `Up to ${MAX_PROFILES} profiles per account` });
    return;
  }
  const profile = await profileStore.create({ userId: req.user!.id, ...parsed.data });
  res.json({ profile: { ...profile, stats: profileStats(req.user!.id, profile.id) } });
});

studentRouter.patch("/profiles/:id", async (req: AuthedRequest, res) => {
  const parsed = profileBodySchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid profile" });
    return;
  }
  const existing = profileStore.byId(req.params.id);
  if (!existing || existing.userId !== req.user!.id) {
    res.status(404).json({ error: "Profile not found" });
    return;
  }
  const updated = await profileStore.update(req.params.id, req.user!.id, parsed.data);
  res.json({ profile: updated ? { ...updated, stats: profileStats(req.user!.id, updated.id) } : null });
});

studentRouter.delete("/profiles/:id", async (req: AuthedRequest, res) => {
  const removed = await profileStore.remove(req.params.id, req.user!.id);
  if (!removed) {
    res.status(404).json({ error: "Profile not found" });
    return;
  }
  res.json({ ok: true });
});

// ---- per-profile code drafts (Part 1.2) ----

studentRouter.get("/drafts/:taskId", async (req: AuthedRequest, res) => {
  const profileId = typeof req.query.profileId === "string" ? req.query.profileId : "";
  const profile = profileStore.byId(profileId);
  if (!profile || profile.userId !== req.user!.id) {
    res.status(403).json({ error: "Unknown profile" });
    return;
  }
  const draft = profileStore.getDraft(profileId, req.params.taskId);
  res.json({ draft });
});

studentRouter.put("/drafts/:taskId", rateLimit(60, 60_000), async (req: AuthedRequest, res) => {
  const schema = z.object({
    profileId: z.string().min(1),
    code: z.string().max(50 * 1024),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid draft" });
    return;
  }
  const profile = profileStore.byId(parsed.data.profileId);
  if (!profile || profile.userId !== req.user!.id) {
    res.status(403).json({ error: "Unknown profile" });
    return;
  }
  const draft = await profileStore.saveDraft(parsed.data.profileId, req.params.taskId, parsed.data.code);
  res.json({ draft });
});
