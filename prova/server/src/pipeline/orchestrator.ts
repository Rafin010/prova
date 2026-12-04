import { randomUUID } from "node:crypto";
import { generateProblem } from "./problemGenerator.js";
import { generateSolution } from "./solutionGenerator.js";
import { generateTests } from "./testGenerator.js";
import { validateSolution } from "./validator.js";
import { runQualityGates } from "./qualityGates.js";
import { repository, nextTaskId } from "../store/repository.js";
import { getSettings } from "../store/settings.js";
import { saveRunSummary } from "../store/runs.js";
import {
  taskPackageSchema,
  type Difficulty,
  type GenerateRequest,
  type ProblemDraft,
  type TaskPackage,
  type TestCase,
  type Topic,
  type GenerateRunResult,
} from "../schemas.js";
import { logger } from "../utils/logger.js";

export interface RunEvent {
  at: string;
  message: string;
}

export interface GenerationRun {
  run_id: string;
  requested: number;
  completed: number;
  verified: number;
  failed: number;
  duplicates: number;
  stage: string;
  events: RunEvent[];
  results: GenerateRunResult[];
  cancelled: boolean;
  started_at: string;
}

const runs = new Map<string, GenerationRun>();

export function getRun(runId: string): GenerationRun | null {
  return runs.get(runId) ?? null;
}

export function cancelRun(runId: string): boolean {
  const run = runs.get(runId);
  if (!run || run.stage === "done" || run.stage === "cancelled") return false;
  run.cancelled = true;
  emit(run, "cancel requested - stopping after the current candidate");
  return true;
}

export interface RunOptions {
  testsPerTask: number;
  repairAttempts: number;
  antiTrivial: boolean;
  duplicate: boolean;
  timeoutMs: number;
  duplicateThreshold: number;
}

export function runOptionsFromSettings(): RunOptions {
  const s = getSettings();
  return {
    testsPerTask: s.generation.tests_per_task,
    repairAttempts: s.generation.repair_attempts,
    antiTrivial: s.validation.anti_trivial_default,
    duplicate: s.validation.duplicate_default,
    timeoutMs: s.validation.timeout_s * 1000,
    duplicateThreshold: s.validation.duplicate_threshold,
  };
}

function emit(run: GenerationRun, message: string) {
  run.events.push({ at: new Date().toISOString(), message });
  if (run.events.length > 200) run.events.splice(0, run.events.length - 200);
}

function buildRepairFeedback(
  reason: string,
  detail:
    | { failingInput: string; expected: string | null; actualOrError: string }
    | undefined,
  solutionCode: string
): string {
  if (!detail) return reason;
  return [
    `The current solution FAILED validation. Reason: ${reason}.`,
    "",
    "Failing test input (stdin):",
    detail.failingInput || "(empty input)",
    "",
    detail.expected == null
      ? "Expected output: (none - the solution itself errored or timed out)"
      : `Expected output:\n${detail.expected}`,
    "",
    `Actual output or error:\n${detail.actualOrError}`,
    "",
    "Current solution code that produced this failure:",
    solutionCode,
  ].join("\n");
}

interface PackageArgs {
  id: string;
  draft: ProblemDraft;
  topic: Topic;
  difficulty: Difficulty;
  solutionCode: string;
  tests: TestCase[];
  model: string;
  status: "Verified" | "Failed" | "Duplicate";
  failureReason: string | null;
  attempts: number;
  solvable: boolean;
  deterministic: boolean;
  testsPassed: number;
  antiTrivialPassed: boolean | null;
  antiTrivialCheck: string;
  duplicateCheck: string;
  duplicateThreshold: number;
  duplicateScore: number;
  createdBy: string | null;
}

function buildPackage(args: PackageArgs): TaskPackage {
  const now = new Date().toISOString();
  return taskPackageSchema.parse({
    id: args.id,
    title: args.draft.title,
    topic: args.topic,
    difficulty: args.difficulty,
    language: "Python",
    statement: args.draft.statement,
    input_format: args.draft.input_format,
    output_format: args.draft.output_format,
    constraints: args.draft.constraints,
    examples: args.draft.examples,
    reference_solution: args.solutionCode,
    tests: args.tests,
    validation: {
      solvable: args.solvable,
      tests_passed: args.testsPassed,
      tests_total: args.tests.length,
      deterministic: args.deterministic,
      anti_trivial_passed: args.antiTrivialPassed,
      duplicate_score: args.duplicateScore,
      status: args.status,
      failure_reason: args.failureReason,
      attempts: args.attempts,
      validated_at: now,
    },
    provenance: {
      model: args.model,
      pipeline_version: "1.0",
      generated_at: now,
    },
    created_by: args.createdBy,
  });
}

async function saveFailedCandidate(
  run: GenerationRun,
  label: string,
  body: GenerateRequest,
  opts: RunOptions,
  draft: ProblemDraft | null,
  solutionCode: string,
  testInputs: Array<{ input: string; edge_case: boolean }>,
  outcome: { tests: TestCase[]; solvable: boolean; deterministic: boolean; failureReason: string | null },
  attempts: number,
  model: string,
  failureReason: string,
  createdBy: string | null
) {
  const all = await repository.list();
  const id = nextTaskId(all);
  // Merge executed results with unrun inputs so the failure record always has
  // a full test list (indices align because validation fills tests in order).
  const tests: TestCase[] = testInputs.map((t, i) =>
    outcome.tests[i] ?? {
      input: t.input,
      expected: "",
      actual: null,
      passed: false,
      edge_case: t.edge_case,
    }
  );
  // A TaskPackage requires at least 8 tests; early LLM failures that never
  // reached test generation cannot form a valid package, so they are only logged.
  if (!draft || tests.length < 8) {
    emit(run, `${label}: ${failureReason} (no package persisted)`);
    return;
  }
  const pkg = buildPackage({
    id,
    draft,
    topic: body.topic,
    difficulty: body.difficulty,
    solutionCode,
    tests,
    model,
    status: "Failed",
    failureReason,
    attempts,
    solvable: outcome.solvable,
    deterministic: outcome.deterministic,
    testsPassed: outcome.tests.filter((t) => t.passed === true).length,
    antiTrivialPassed: null,
    duplicateScore: 0,
    antiTrivialCheck: "Skipped",
    duplicateCheck: "Skipped",
    duplicateThreshold: opts.duplicateThreshold,
    createdBy,
  });
  await repository.save(pkg);
  emit(run, `${label}: ${id} FAILED - ${failureReason}`);
}

async function processCandidate(
  run: GenerationRun,
  body: GenerateRequest,
  opts: RunOptions,
  index: number,
  createdBy: string | null
): Promise<"Verified" | "Failed" | "Duplicate" | "error"> {
  const label = `candidate ${index + 1}/${run.requested}`;

  // Stage 2: problem generation
  run.stage = "problem";
  emit(run, `${label}: generating problem (${body.topic}, ${body.difficulty})`);
  let draft: ProblemDraft;
  let model = "unknown";
  try {
    const res = await generateProblem(body.topic, body.difficulty);
    draft = res.data;
    model = `${res.provider}/${res.model}`;
    emit(run, `${label}: problem draft "${draft.title}" (${model})`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    emit(run, `${label}: problem generation failed - ${msg}`);
    throw new Error(`problem generation failed: ${msg}`);
  }

  // Stage 3: solution generation
  run.stage = "solution";
  emit(run, `${label}: generating reference solution`);
  let solutionCode: string;
  try {
    const res = await generateSolution(draft);
    solutionCode = res.data.code;
    model = `${res.provider}/${res.model}`;
    emit(run, `${label}: reference solution received`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    emit(run, `${label}: solution generation failed - ${msg}`);
    await saveFailedCandidate(run, label, body, opts, draft, "", [], {
      tests: [], solvable: false, deterministic: false, failureReason: null,
    }, 0, model, `solution generation failed: ${msg}`, createdBy);
    return "Failed";
  }

  // Stage 4: test generation
  run.stage = "tests";
  emit(run, `${label}: generating test inputs`);
  let testInputs: Array<{ input: string; edge_case: boolean }>;
  try {
    const res = await generateTests(draft);
    model = `${res.provider}/${res.model}`;
    const edgeSet = new Set(res.data.edge_case_indices);
    testInputs = res.data.inputs.slice(0, opts.testsPerTask).map((input, i) => ({
      input,
      edge_case: edgeSet.has(i) || i >= res.data.inputs.length - 3,
    }));
    emit(run, `${label}: ${testInputs.length} test inputs proposed`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    emit(run, `${label}: test generation failed - ${msg}`);
    await saveFailedCandidate(run, label, body, opts, draft, solutionCode, [], {
      tests: [], solvable: false, deterministic: false, failureReason: null,
    }, 1, model, `test generation failed: ${msg}`, createdBy);
    return "Failed";
  }

  // Stage 5: sandbox validation with repair loop (max 2 repairs)
  run.stage = "validation";
  let outcome = await validateSolution(
    solutionCode,
    testInputs,
    (m) => emit(run, `${label}: ${m}`),
    opts.timeoutMs
  );
  let attempts = 1;
  let failureReason: string | null = outcome.failureReason;

  while (!outcome.solvable && attempts <= opts.repairAttempts) {
    attempts++;
    emit(run, `${label}: repair attempt ${attempts - 1}/${opts.repairAttempts} - ${failureReason}`);
    try {
      // B.4: the repair prompt carries the concrete failing test (input,
      // expected, actual or error) plus the current solution, not a generic string.
      const feedback = buildRepairFeedback(failureReason ?? "validation failed", outcome.failureDetail, solutionCode);
      if (outcome.failureDetail) {
        emit(
          run,
          `${label}: repair context - input "${outcome.failureDetail.failingInput.slice(0, 80)}"` +
            `, expected ${outcome.failureDetail.expected == null ? "(solution errored)" : `"${outcome.failureDetail.expected.slice(0, 80)}"`}` +
            `, got "${outcome.failureDetail.actualOrError.slice(0, 80)}"`
        );
      }
      const repair = await generateSolution(draft, feedback);
      solutionCode = repair.data.code;
      emit(run, `${label}: repaired solution received, re-validating`);
      outcome = await validateSolution(
        solutionCode,
        testInputs,
        (m) => emit(run, `${label}: ${m}`),
        opts.timeoutMs
      );
      failureReason = outcome.failureReason;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      failureReason = `repair failed: ${msg}`;
      emit(run, `${label}: ${failureReason}`);
      break;
    }
  }

  if (!outcome.solvable || !outcome.deterministic) {
    const reason = failureReason ?? "validation failed";
    emit(run, `${label}: validation failed - ${reason}`);
    await saveFailedCandidate(run, label, body, opts, draft, solutionCode, testInputs, outcome, attempts, model, reason, createdBy);
    return "Failed";
  }

  const tests: TestCase[] = outcome.tests;

  // Stage 6: quality gates
  run.stage = "duplicates";
  const gates = await runQualityGates(draft, tests, (m) => emit(run, `${label}: ${m}`), {
    antiTrivial: opts.antiTrivial,
    duplicate: opts.duplicate,
    duplicateThreshold: opts.duplicateThreshold,
  });

  // Stage 7: packaging
  run.stage = "packaging";
  const all = await repository.list();
  const id = nextTaskId(all);
  const pkg = buildPackage({
    id,
    draft,
    topic: body.topic,
    difficulty: body.difficulty,
    solutionCode,
    tests,
    model,
    status: gates.status,
    failureReason: gates.failureReason,
    attempts,
    solvable: outcome.solvable,
    deterministic: outcome.deterministic,
    testsPassed: tests.filter((t) => t.passed === true).length,
    antiTrivialPassed: gates.antiTrivialPassed,
    duplicateScore: gates.duplicateScore,
    antiTrivialCheck: gates.antiTrivialCheck,
    duplicateCheck: gates.duplicateCheck,
    duplicateThreshold: opts.duplicateThreshold,
    createdBy,
  });
  await repository.save(pkg);

  run.results.push({
    id: pkg.id,
    title: pkg.title,
    topic: pkg.topic,
    difficulty: pkg.difficulty,
    tests_passed: pkg.validation.tests_passed,
    tests_total: pkg.validation.tests_total,
    duplicate_score: pkg.validation.duplicate_score,
    status: pkg.validation.status,
  });

  if (pkg.validation.status === "Verified") {
    emit(run, `${label}: ${id} VERIFIED - "${draft.title}"`);
  } else {
    emit(run, `${label}: ${id} ${pkg.validation.status} - ${gates.failureReason}`);
  }
  return pkg.validation.status;
}

export function startRun(body: GenerateRequest, overrides?: Partial<RunOptions>, createdBy: string | null = null): GenerationRun {
  const opts: RunOptions = { ...runOptionsFromSettings(), ...overrides };
  const run: GenerationRun = {
    run_id: `run_${randomUUID().slice(0, 8)}`,
    requested: body.count,
    completed: 0,
    verified: 0,
    failed: 0,
    duplicates: 0,
    stage: "queued",
    events: [],
    results: [],
    cancelled: false,
    started_at: new Date().toISOString(),
  };
  runs.set(run.run_id, run);
  emit(run, `run started: ${body.count} x ${body.topic} ${body.difficulty}`);
  emit(
    run,
    `config: tests ${opts.testsPerTask}, repairs ${opts.repairAttempts}, timeout ${opts.timeoutMs}ms, duplicate threshold ${opts.duplicateThreshold.toFixed(2)}, anti-triviality ${opts.antiTrivial ? "on" : "SKIPPED"}, duplicate gate ${opts.duplicate ? "on" : "SKIPPED"}`
  );

  // sequential processing to respect free-tier rate limits
  void (async () => {
    for (let i = 0; i < body.count; i++) {
      if (run.cancelled) {
        run.stage = "cancelled";
        emit(run, `run cancelled after ${run.completed} of ${run.requested} candidates`);
        persistSummary(run, body, opts);
        return;
      }
      let status: "Verified" | "Failed" | "Duplicate" | "error" = "error";
      try {
        status = await processCandidate(run, body, opts, i, createdBy);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        emit(run, `candidate ${i + 1}: unexpected error - ${msg}`);
        logger.error("Pipeline candidate crashed", err);
      }
      run.completed++;
      if (status === "Verified") run.verified++;
      else if (status === "Duplicate") run.duplicates++;
      else run.failed++;
    }
    run.stage = "done";
    emit(run, `run finished: ${run.verified} verified, ${run.failed} failed, ${run.duplicates} duplicates`);
    persistSummary(run, body, opts);
    setTimeout(() => runs.delete(run.run_id), 10 * 60 * 1000).unref?.();
  })();

  return run;
}

function persistSummary(run: GenerationRun, body: GenerateRequest, opts: RunOptions): void {
  saveRunSummary({
    run_id: run.run_id,
    started_at: run.started_at,
    finished_at: new Date().toISOString(),
    status: run.cancelled ? "cancelled" : "completed",
    topic: body.topic,
    difficulty: body.difficulty,
    requested: run.requested,
    verified: run.verified,
    failed: run.failed,
    duplicates: run.duplicates,
    duration_ms: Date.now() - new Date(run.started_at).getTime(),
  });
}
