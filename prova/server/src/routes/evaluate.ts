import { Router } from "express";
import { evaluateRequestSchema } from "../schemas.js";
import { repository } from "../store/repository.js";
import { runPython } from "../sandbox/runner.js";
import { normalizeOutput } from "../pipeline/validator.js";
import { startEvaluateJob, getEvaluateJob } from "../evaluate/jobs.js";
import { logger } from "../utils/logger.js";
import { rateLimit } from "../utils/rateLimit.js";

export const evaluateRouter = Router();


// Structured execution record with a real per-phase log.
// The job runs in the background; the client polls GET /log/:jobId.
evaluateRouter.post("/log", rateLimit(20, 60_000), async (req, res) => {
  const parsed = evaluateRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" });
    return;
  }
  const { task_id, solution_code } = parsed.data;
  const task = await repository.get(task_id);
  if (!task) {
    res.status(404).json({ error: "Task not found" });
    return;
  }
  const job = startEvaluateJob(task, solution_code);
  res.status(202).json({ job_id: job.id });
});

evaluateRouter.get("/log/:jobId", rateLimit(240, 60_000), (req, res) => {
  const job = getEvaluateJob(req.params.jobId);
  if (!job) {
    res.status(404).json({ error: "Evaluation job not found or expired" });
    return;
  }
  res.json({
    job_id: job.id,
    task_id: job.task_id,
    status: job.status,
    log: job.log,
    stdout: job.stdout,
    stderr: job.stderr,
    exit_code: job.exit_code,
    duration_ms: job.duration_ms,
    total: job.tests.length,
    tests: job.tests,
  });
});

const normalize = normalizeOutput;

evaluateRouter.post("/", rateLimit(10, 60_000), async (req, res) => {
  const parsed = evaluateRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" });
    return;
  }
  const { task_id, solution_code } = parsed.data;
  const task = await repository.get(task_id);
  if (!task) {
    res.status(404).json({ error: "Task not found" });
    return;
  }

  const started = Date.now();
  const results: Array<{
    input: string;
    expected: string;
    actual: string;
    passed: boolean;
    durationMs: number;
  }> = [];
  let passed = 0;

  for (const t of task.tests) {
    try {
      const r = await runPython(solution_code, t.input);
      const actual = normalize(r.stdout);
      const ok = !r.timedOut && r.exitCode === 0 && actual === t.expected;
      if (ok) passed++;
      results.push({
        input: t.input,
        expected: t.expected,
        actual: r.timedOut ? "[timed out]" : actual || (r.stderr ? `[exit ${r.exitCode}] ${normalize(r.stderr).slice(0, 200)}` : ""),
        passed: ok,
        durationMs: r.durationMs,
      });
    } catch (err) {
      logger.warn("evaluate run failed", err);
      results.push({
        input: t.input,
        expected: t.expected,
        actual: "[runner error]",
        passed: false,
        durationMs: 0,
      });
    }
  }

  res.json({
    passed,
    total: task.tests.length,
    results,
    totalDurationMs: Date.now() - started,
  });
});
