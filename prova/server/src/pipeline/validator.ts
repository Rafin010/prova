import { runPython } from "../sandbox/runner.js";
import type { TestCase } from "../schemas.js";
import { logger } from "../utils/logger.js";

export interface ValidationFailureDetail {
  failingInput: string;
  expected: string | null;
  actualOrError: string;
}

export interface ValidationOutcome {
  tests: TestCase[];
  solvable: boolean;
  deterministic: boolean;
  failureReason: string | null;
  // B.4: concrete failing-test facts handed to the repair prompt.
  failureDetail?: ValidationFailureDetail;
}

export function normalizeOutput(s: string): string {
  return s.replace(/\r\n/g, "\n").replace(/\n+$/, "");
}

/**
 * Validation steps 1-3 of Section G:
 * 1. compute expected outputs by executing the reference solution on each input
 * 2. determinism: run every input a second time; outputs must match exactly
 * 3. fill TestCase records; solvable means 100% passed
 */
export async function validateSolution(
  code: string,
  inputs: Array<{ input: string; edge_case: boolean }>,
  emit?: (msg: string) => void,
  timeoutMs: number = 5000
): Promise<ValidationOutcome> {
  const tests: TestCase[] = [];

  // Pass 1: expected outputs
  for (let i = 0; i < inputs.length; i++) {
    const tc = inputs[i];
    const res = await runPython(code, tc.input, timeoutMs);
    if (res.timedOut || res.exitCode !== 0) {
      emit?.(`test ${i + 1}/${inputs.length} - solution errored or timed out`);
      return {
        tests,
        solvable: false,
        deterministic: false,
        failureReason: "reference solution failed on its own tests",
        failureDetail: {
          failingInput: tc.input,
          expected: null,
          actualOrError: res.timedOut
            ? "[timed out]"
            : normalizeOutput(res.stderr).slice(0, 500) || `[exit ${res.exitCode}]`,
        },
      };
    }
    tests.push({
      input: tc.input,
      expected: normalizeOutput(res.stdout),
      actual: null,
      passed: null,
      edge_case: tc.edge_case,
    });
  }

  // Pass 2: determinism - second run on every input
  for (let i = 0; i < inputs.length; i++) {
    const res = await runPython(code, inputs[i].input, timeoutMs);
    const second = normalizeOutput(res.stdout);
    if (res.timedOut || res.exitCode !== 0 || second !== tests[i].expected) {
      emit?.(`test ${i + 1}/${inputs.length} - non-deterministic output`);
      return {
        tests,
        solvable: false,
        deterministic: false,
        failureReason: "non-deterministic output",
        failureDetail: {
          failingInput: inputs[i].input,
          expected: tests[i].expected,
          actualOrError: res.timedOut
            ? "[timed out]"
            : res.exitCode !== 0
              ? normalizeOutput(res.stderr).slice(0, 500) || `[exit ${res.exitCode}]`
              : second,
        },
      };
    }
  }

  // Pass 3: fill actual/passed (actual == expected for the reference solution)
  let passed = 0;
  for (const t of tests) {
    t.actual = t.expected;
    t.passed = true;
    passed++;
  }

  emit?.(`validation passed ${passed}/${tests.length} tests`);
  return {
    tests,
    solvable: passed === tests.length,
    deterministic: true,
    failureReason: null,
  };
}

/**
 * Anti-triviality gate inputs: run a naive solution against the computed
 * expected outputs. It must fail at least one test.
 */
export async function naiveFailsTests(
  naiveCode: string,
  tests: TestCase[]
): Promise<{ failsAtLeastOne: boolean; naiveResults: Array<{ input: string; expected: string; actual: string; passed: boolean }> }> {
  const results: Array<{ input: string; expected: string; actual: string; passed: boolean }> = [];
  for (const t of tests) {
    const res = await runPython(naiveCode, t.input);
    const actual = normalizeOutput(res.stdout);
    const passed = !res.timedOut && res.exitCode === 0 && actual === t.expected;
    results.push({ input: t.input, expected: t.expected, actual, passed });
    if (res.timedOut || res.exitCode !== 0) {
      // crashing counts as failing
    }
  }
  const failsAtLeastOne = results.some((r) => !r.passed);
  logger.info("Anti-triviality check", { failsAtLeastOne });
  return { failsAtLeastOne, naiveResults: results };
}
