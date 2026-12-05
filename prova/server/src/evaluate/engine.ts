import { repository } from "../store/repository.js";
import {
  evalStore,
  solverStore,
  evalRunSchema,
  type EvalRun,
  type EvalResult,
  type Solver,
} from "../store/evals.js";
import { strippedTaskView } from "./solverView.js";
import { naiveSolverCode, llmSolverCode } from "./solvers.js";
import { runPython } from "../sandbox/runner.js";
import { normalizeOutput } from "../pipeline/validator.js";
import { getSettings } from "../store/settings.js";
import { logger } from "../utils/logger.js";

/**
 * C.4 - execution engine. Runs are processed sequentially, one task at a
 * time. Cancel stops after the current task. Every solver executes through
 * the same sandbox path; scores come from real executions only.
 */

const cancelRequested = new Set<string>();

export function requestCancel(runId: string): boolean {
  const run = evalStore.getRun(runId);
  if (!run || (run.status !== "queued" && run.status !== "running")) return false;
  cancelRequested.add(runId);
  return true;
}

export interface TaskRunOutcome {
  status: "passed" | "failed" | "error";
  testsPassed: number;
  testsTotal: number;
  score: number;
  durationMs: number;
  solverCode: string;
  firstFailure: { input: string; expected: string; actualOrError: string } | null;
  /** per-test pass/fail by index (never carries expected outputs) */
  perTest: Array<{ index: number; passed: boolean }>;
}

/** Runs solver code against one task's tests in the sandbox. */
export async function runSolverAgainstTask(
  solver: Solver,
  taskId: string
): Promise<TaskRunOutcome> {
  const task = await repository.get(taskId);
  if (!task) {
    return {
      status: "error",
      testsPassed: 0,
      testsTotal: 0,
      score: 0,
      durationMs: 0,
      solverCode: "",
      firstFailure: null,
      perTest: [],
    };
  }
  const started = Date.now();
  const timeoutMs = getSettings().validation.timeout_s * 1000;

  // C.1: only the stripped view ever reaches solver-facing code.
  const view = strippedTaskView(task);
  let code: string;
  try {
    if (solver.type === "naive") {
      code = naiveSolverCode(view);
    } else if (solver.type === "llm") {
      const res = await llmSolverCode(view, solver);
      if (!res) {
        return {
          status: "error",
          testsPassed: 0,
          testsTotal: task.tests.length,
          score: 0,
          durationMs: Date.now() - started,
          solverCode: "",
          firstFailure: null,
          perTest: [],
        };
      }
      code = res.code;
    } else {
      // human runs never go through the background engine (manual endpoint)
      return {
        status: "error",
        testsPassed: 0,
        testsTotal: task.tests.length,
        score: 0,
        durationMs: 0,
        solverCode: "",
        firstFailure: null,
        perTest: [],
      };
    }
  } catch (err) {
    logger.warn(`solver code generation failed for ${taskId}`, err);
    return {
      status: "error",
      testsPassed: 0,
      testsTotal: task.tests.length,
      score: 0,
      durationMs: Date.now() - started,
      solverCode: "",
      firstFailure: null,
      perTest: [],
    };
  }

  return executeAgainstTests(code, task.tests, Date.now() - started);
}

/** Shared by the background engine and the synchronous manual (human) run. */
export async function executeAgainstTests(
  code: string,
  tests: Array<{ input: string; expected: string }>,
  generationMs = 0
): Promise<TaskRunOutcome> {
  const started = Date.now();
  const timeoutMs = getSettings().validation.timeout_s * 1000;
  let passed = 0;
  let firstFailure: { input: string; expected: string; actualOrError: string } | null = null;
  const perTest: Array<{ index: number; passed: boolean }> = [];
  let index = 0;

  for (const t of tests) {
    let actual = "";
    let ok = false;
    try {
      const r = await runPython(code, t.input, timeoutMs);
      actual = r.timedOut ? "[timed out]" : normalizeOutput(r.stdout);
      const errText =
        !r.timedOut && r.exitCode !== 0
          ? normalizeOutput(r.stderr).slice(0, 300) || `[exit ${r.exitCode}]`
          : "";
      ok = !r.timedOut && r.exitCode === 0 && actual === t.expected;
      if (!ok && !firstFailure) {
        firstFailure = {
          input: t.input,
          expected: t.expected,
          actualOrError: errText || actual || "[no output]",
        };
      }
    } catch (err) {
      logger.warn("sandbox execution failed during evaluation", err);
      actual = "[runner error]";
      if (!firstFailure) {
        firstFailure = { input: t.input, expected: t.expected, actualOrError: "[runner error]" };
      }
    }
    perTest.push({ index, passed: ok });
    index++;
    if (ok) passed++;
  }

  const total = tests.length;
  return {
    status: total > 0 && passed === total ? "passed" : "failed",
    testsPassed: passed,
    testsTotal: total,
    score: total === 0 ? 0 : Math.round((passed / total) * 100),
    durationMs: generationMs + (Date.now() - started),
    solverCode: code,
    firstFailure,
    perTest,
  };
}

/** Processes one run to completion (or cancellation) sequentially. */
export async function processRun(runId: string): Promise<void> {
  const fresh = evalStore.getRun(runId);
  if (!fresh) return;
  const run = evalRunSchema.parse(fresh) as EvalRun;
  const solver = solverStore.get(run.solverId);
  run.status = "running";
  evalStore.updateRun(run);

  if (!solver) {
    run.status = "failed";
    run.finishedAt = new Date().toISOString();
    evalStore.updateRun(run);
    return;
  }

  for (let i = 0; i < run.taskIds.length; i++) {
    if (cancelRequested.has(runId)) {
      cancelRequested.delete(runId);
      run.status = "cancelled";
      run.finishedAt = new Date().toISOString();
      evalStore.updateRun(run);
      logger.info(`eval run ${runId} cancelled at ${i}/${run.taskIds.length}`);
      return;
    }
    const taskId = run.taskIds[i];
    const outcome = await runSolverAgainstTask(solver, taskId);
    const result: EvalResult = {
      id: `res_${runId}_${taskId}`,
      runId,
      taskId,
      status: outcome.status,
      testsPassed: outcome.testsPassed,
      testsTotal: outcome.testsTotal,
      score: outcome.score,
      durationMs: outcome.durationMs,
      solverCode: outcome.solverCode,
      firstFailure: outcome.firstFailure,
    };
    evalStore.addResult(result);
    run.progress = { done: i + 1, total: run.taskIds.length };
    evalStore.updateRun(run);
    logger.info(
      `eval run ${runId}: ${taskId} ${outcome.status} ${outcome.testsPassed}/${outcome.testsTotal}`
    );
  }

  run.status = "completed";
  run.finishedAt = new Date().toISOString();
  evalStore.updateRun(run);
}
