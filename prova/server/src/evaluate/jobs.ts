import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { runPython } from "../sandbox/runner.js";
import { normalizeOutput } from "../pipeline/validator.js";
import { getSettings } from "../store/settings.js";
import type { TaskPackage } from "../schemas.js";

export interface EvalLogLine {
  at: string;
  line: string;
  level: "info" | "warn" | "error";
}

export interface EvalTestResult {
  index: number;
  input: string;
  expected: string;
  actual: string;
  passed: boolean;
  duration_ms: number;
}

export interface EvalJob {
  id: string;
  task_id: string;
  status: "running" | "done" | "error";
  started_at: string;
  log: EvalLogLine[];
  stdout: string;
  stderr: string;
  exit_code: number | null;
  duration_ms: number;
  tests: EvalTestResult[];
}

const jobs = new Map<string, EvalJob>();

// keep the last 20 jobs, evict after 15 minutes
function evict() {
  const now = Date.now();
  for (const [id, job] of jobs) {
    if (now - new Date(job.started_at).getTime() > 15 * 60 * 1000) jobs.delete(id);
  }
  while (jobs.size > 20) {
    const oldest = [...jobs.entries()].sort(
      (a, b) => new Date(a[1].started_at).getTime() - new Date(b[1].started_at).getTime()
    )[0];
    if (oldest) jobs.delete(oldest[0]);
  }
}

function log(job: EvalJob, line: string, level: EvalLogLine["level"] = "info") {
  job.log.push({ at: new Date().toISOString(), line, level });
}

function compileStep(job: EvalJob, dir: string, interpreter: string): { ok: boolean; ms: number } {
  const codePath = path.join(dir, "solution.py");
  const started = Date.now();
  const res = spawnSync(interpreter, ["-m", "py_compile", codePath], {
    cwd: dir,
    timeout: Math.min(getSettings().validation.timeout_s * 1000, 5000),
    windowsHide: true,
    encoding: "utf8",
  });
  const ms = Date.now() - started;
  if (res.status === 0) {
    log(job, `compile ok (${ms} ms)`);
    return { ok: true, ms };
  }
  const err = (res.stderr || "compile failed").trim().split("\n")[0];
  log(job, `compile failed - ${err}`, "error");
  return { ok: false, ms };
}

export function startEvaluateJob(task: TaskPackage, solutionCode: string): EvalJob {
  evict();
  const job: EvalJob = {
    id: `eval_${Math.random().toString(36).slice(2, 10)}`,
    task_id: task.id,
    status: "running",
    started_at: new Date().toISOString(),
    log: [],
    stdout: "",
    stderr: "",
    exit_code: null,
    duration_ms: 0,
    tests: [],
  };
  jobs.set(job.id, job);

  void (async () => {
    const runStart = Date.now();
    try {
      const codeBytes = Buffer.byteLength(solutionCode, "utf8");
      log(job, "preparing sandbox");
      log(job, `writing solution.py (${codeBytes} bytes)`);

      // compile check first, with its own temp dir
      let interpreter = "python";
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), "prova-eval-"));
      try {
        fs.writeFileSync(path.join(dir, "solution.py"), solutionCode, "utf8");
        const detect = spawnSync("python3", ["--version"], { encoding: "utf8", timeout: 5000, windowsHide: true });
        interpreter = !detect.error && detect.status === 0 ? "python3" : "python";
        const compile = compileStep(job, dir, interpreter);
        if (!compile.ok) {
          job.status = "error";
          job.stderr = "compile failed";
          job.exit_code = 1;
          job.duration_ms = Date.now() - runStart;
          log(job, `run finished - exit code 1 - ${(job.duration_ms / 1000).toFixed(2)}s`, "error");
          return;
        }
      } finally {
        fs.rmSync(dir, { recursive: true, force: true });
      }

      log(job, `running ${task.tests.length} tests sequentially`);
      const timeoutMs = getSettings().validation.timeout_s * 1000;
      let passed = 0;

      for (let i = 0; i < task.tests.length; i++) {
        const t = task.tests[i];
        const r = await runPython(solutionCode, t.input, timeoutMs);
        const actual = normalizeOutput(r.stdout);
        const ok = !r.timedOut && r.exitCode === 0 && actual === t.expected;
        if (ok) passed++;
        job.tests.push({
          index: i,
          input: t.input,
          expected: t.expected,
          actual: r.timedOut ? "[timed out]" : actual || (r.stderr ? `[exit ${r.exitCode}] ${normalizeOutput(r.stderr).slice(0, 200)}` : ""),
          passed: ok,
          duration_ms: r.durationMs,
        });
        if (r.stdout) job.stdout += r.stdout;
        if (r.stderr) job.stderr += r.stderr;
        job.exit_code = r.exitCode;
        if (ok) {
          log(job, `test ${i + 1} - passed (${r.durationMs} ms)`);
        } else if (r.timedOut) {
          log(job, `test ${i + 1} - FAILED: timed out after ${timeoutMs} ms`, "error");
        } else {
          log(
            job,
            `test ${i + 1} - FAILED: expected '${t.expected.slice(0, 60)}' got '${(actual || r.stderr || "[empty]").slice(0, 60)}'`,
            "error"
          );
        }
      }

      job.status = "done";
      job.duration_ms = Date.now() - runStart;
      log(job, `run finished - ${passed}/${task.tests.length} tests passed - ${(job.duration_ms / 1000).toFixed(2)}s`);
    } catch (err) {
      job.status = "error";
      job.duration_ms = Date.now() - runStart;
      const msg = err instanceof Error ? err.message : String(err);
      log(job, `sandbox error - ${msg}`, "error");
      job.stderr = msg;
    }
  })();

  return job;
}

export function getEvaluateJob(id: string): EvalJob | null {
  return jobs.get(id) ?? null;
}
