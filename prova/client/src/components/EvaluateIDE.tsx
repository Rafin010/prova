import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Pause, Trash2, Play, FileCode2, Loader2, Trophy } from "lucide-react";
import { api } from "../lib/api";
import type { EvalLogRecord, TaskPackage } from "../lib/types";
import { cx } from "../lib/utils";
import { useToast } from "./Toast";
import { ProvaCodeEditor } from "./ProvaCodeEditor";

const POLL_MS = 500;

function StatusChip({ ok, label }: { ok: boolean | null; label: string }) {
  return (
    <span
      className={cx(
        "rounded-full px-2.5 py-0.5 text-[12px] font-medium",
        ok == null
          ? "bg-line/60 text-muted"
          : ok
            ? "bg-success/10 text-success"
            : "bg-danger/10 text-danger"
      )}
    >
      {label}
    </span>
  );
}

function LogPanel({ record }: { record: EvalLogRecord }) {
  const logRef = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const [clearedAt, setClearedAt] = useState(0);
  const events = record.log.slice(clearedAt);

  useEffect(() => {
    if (!paused && logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [events.length, paused]);

  return (
    <div className="relative">
      <div className="absolute right-2 top-2 z-10 flex gap-1">
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-pressed={paused}
          aria-label={paused ? "Resume auto-scroll" : "Pause auto-scroll"}
          className="flex h-7 w-7 items-center justify-center rounded-control text-[#8A8B96] transition-colors duration-[120ms] hover:bg-white/10 hover:text-[#E8E8F0]"
        >
          {paused ? <Play size={14} /> : <Pause size={14} />}
        </button>
        <button
          type="button"
          onClick={() => setClearedAt(record.log.length)}
          aria-label="Clear log"
          className="flex h-7 w-7 items-center justify-center rounded-control text-[#8A8B96] transition-colors duration-[120ms] hover:bg-white/10 hover:text-[#E8E8F0]"
        >
          <Trash2 size={14} />
        </button>
      </div>
      <div
        ref={logRef}
        role="log"
        aria-live="polite"
        className="h-56 overflow-y-auto rounded-control bg-[#17171C] p-3 font-mono text-[12.5px] leading-relaxed text-[#E8E8F0]"
      >
        {events.length === 0 && <span className="text-[#8A8B96]">Waiting for sandbox events...</span>}
        {events.map((e, i) => (
          <div key={clearedAt + i} className="flex gap-2">
            <span className="shrink-0 text-[#8A8B96]">{new Date(e.at).toLocaleTimeString()}</span>
            <span
              className={cx(
                "break-words",
                e.level === "error" && "text-[#F87171]",
                e.level === "warn" && "text-[#FBBF24]"
              )}
            >
              {e.line}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

// Pulls the failing line and exception out of a Python traceback so the
// editor can place a marker on the exact line.
export function parseTraceback(stderr: string): { line: number; message: string } | null {
  if (!stderr.includes("Traceback")) return null;
  const lines = stderr.split(/\r?\n/).filter((l) => l.trim().length > 0);
  let line = 0;
  for (const l of lines) {
    const m = l.match(/File "[^"]*", line (\d+)/);
    if (m) line = parseInt(m[1], 10);
  }
  let message = "";
  for (let i = lines.length - 1; i >= 0; i--) {
    const m = lines[i].match(/^([A-Za-z_][\w.]*(?:Error|Exception|Warning|Interrupt|Exit))(?::\s*(.*))?$/);
    if (m) {
      message = m[2] ? `${m[1]}: ${m[2]}` : m[1];
      break;
    }
  }
  if (!message) return null;
  return { line: line || 1, message };
}

export function EvaluateIDE({ task }: { task: TaskPackage }) {
  const [running, setRunning] = useState(false);
  const [record, setRecord] = useState<EvalLogRecord | null>(null);
  const [tab, setTab] = useState<"output" | "tests" | "log">("log");
  const [jobId, setJobId] = useState<string | null>(null);
  const [runtimeError, setRuntimeError] = useState<{ line: number; message: string } | null>(null);
  // per-task code survives navigating between tasks
  const codeMap = useRef<Map<string, string>>(new Map());
  // C.2(c): result of the benchmarked human attempt (POST /api/evals/manual)
  const [manualBusy, setManualBusy] = useState(false);
  const [manualResult, setManualResult] = useState<{
    run_id: string;
    status: string;
    tests_passed: number;
    tests_total: number;
    score: number;
  } | null>(null);
  const { toast } = useToast();

  const run = useCallback(
    async (code: string) => {
      if (running || !code.trim()) return;
      setRunning(true);
      setRecord(null);
      setRuntimeError(null);
      setTab("log");
      try {
        const { job_id } = await api.startEvaluateLog(task.id, code);
        setJobId(job_id);
      } catch (e) {
        toast("error", e instanceof Error ? e.message : "Could not start the run");
        setRunning(false);
      }
    },
    [running, task.id, toast]
  );

  const runRef = useRef(run);
  useEffect(() => {
    runRef.current = run;
  }, [run]);

  // Ctrl/Cmd+Enter also runs when focus is outside the editor
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        runRef.current(codeMap.current.get(task.id) ?? task.reference_solution);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [task.id, task.reference_solution]);

  // poll the job while running
  useEffect(() => {
    if (!running || !jobId) return;
    let alive = true;
    const tick = async () => {
      try {
        const r = await api.getEvaluateLog(jobId);
        if (!alive) return;
        setRecord(r);
        if (r.status !== "running") {
          setRunning(false);
          return;
        }
        window.setTimeout(tick, POLL_MS);
      } catch {
        if (alive) window.setTimeout(tick, POLL_MS);
      }
    };
    void tick();
    return () => {
      alive = false;
    };
  }, [running, jobId]);

  // surface runtime failures as editor markers
  useEffect(() => {
    if (record && record.status !== "running" && record.stderr) {
      const parsed = parseTraceback(record.stderr);
      if (parsed) setRuntimeError(parsed);
    }
  }, [record]);

  // C.2(c): run the current code against the hidden tests as a benchmarked
  // "Human (manual)" attempt. Scores are computed from real executions.
  const runManual = useCallback(async () => {
    const code = codeMap.current.get(task.id) ?? task.reference_solution;
    if (!code.trim()) {
      toast("error", "Write some code first");
      return;
    }
    setManualBusy(true);
    try {
      const res = await api.runManual(task.id, code);
      setManualResult(res);
      toast(
        res.status === "passed" ? "success" : "info",
        `Benchmarked: ${res.tests_passed}/${res.tests_total} tests (${res.score}%). Recorded as Human (manual).`
      );
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Could not run the benchmarked attempt");
    } finally {
      setManualBusy(false);
    }
  }, [task.id, task.reference_solution, toast]);

  const finished = record != null && record.status !== "running";
  const passedCount = record?.tests.filter((t) => t.passed).length ?? 0;
  const failedTests = record?.tests.filter((t) => !t.passed) ?? [];

  return (
    <div className="glass overflow-hidden p-0">
      {/* IDE top bar */}
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <FileCode2 size={16} className="shrink-0 text-muted" />
          <span className="truncate text-[14px] font-semibold text-ink">{task.title}</span>
          <span className="hidden font-mono text-[12px] text-muted sm:inline">{task.id}</span>
        </div>
        <span className="flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-canvas px-2.5 py-0.5 text-[12.5px] font-medium text-body">
          <img src="/lang-python.svg" alt="" className="h-3.5 w-3.5" draggable={false} />
          Python
        </span>
        <div className="ml-auto flex items-center gap-2.5">
          {manualResult && (
            <span className="flex items-center gap-1.5 text-[12.5px] text-muted">
              Human attempt:
              <span
                className={cx(
                  "rounded-full px-2 py-0.5 font-mono text-[12px] font-medium",
                  manualResult.status === "passed" ? "bg-success/12 text-success" : "bg-warning/12 text-warning"
                )}
              >
                {manualResult.tests_passed}/{manualResult.tests_total} - {manualResult.score}%
              </span>
              <Link to={`/benchmarks/${manualResult.run_id}`} className="text-primary hover:text-primary-hover">
                View run
              </Link>
            </span>
          )}
          <button
            onClick={() => void runManual()}
            disabled={manualBusy || running}
            className="btn-ghost shrink-0 px-3 py-1.5 text-[12.5px]"
            title="Run this code against the hidden tests as a benchmarked Human (manual) attempt"
          >
            {manualBusy ? <Loader2 size={14} className="animate-spin" /> : <Trophy size={14} />}
            Benchmark me
          </button>
        </div>
      </div>

      {/* editor + console */}
      <div className="grid grid-cols-1 lg:grid-cols-2">
        <div className="min-w-0 border-b border-line lg:border-b-0 lg:border-r">
          <ProvaCodeEditor
            key={task.id}
            taskId={task.id}
            initialCode={codeMap.current.get(task.id) ?? task.reference_solution}
            resetCode={task.reference_solution}
            onCodeChange={(c) => codeMap.current.set(task.id, c)}
            onRun={(c) => void run(c)}
            running={running}
            runtimeError={runtimeError}
          />
        </div>

        <div className="min-w-0">
          <div
            role="tablist"
            aria-label="Console sections"
            className="flex gap-1 border-b border-line px-4 py-2"
          >
            {(
              [
                ["output", "Output"],
                ["tests", `Test Results${record ? ` (${passedCount}/${record.total})` : ""}`],
                ["log", "Log"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                role="tab"
                aria-selected={tab === key}
                onClick={() => setTab(key)}
                className={cx(
                  "rounded-control px-3 py-1.5 text-[12.5px] font-medium transition-colors duration-[120ms]",
                  tab === key ? "bg-canvas text-ink" : "text-muted hover:text-body"
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="p-4">
            {tab === "log" &&
              (record ? (
                <LogPanel record={record} />
              ) : (
                <div className="h-56 rounded-control bg-[#17171C] p-3 font-mono text-[12.5px] text-[#8A8B96]">
                  Press Run to execute in the sandbox - live log appears here.
                </div>
              ))}

            {tab === "output" && (
              <div className="space-y-3">
                {record == null ? (
                  <p className="py-8 text-center text-[13.5px] text-muted">No run yet.</p>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center gap-2 rounded-control border border-line bg-canvas/60 px-3 py-2">
                      <StatusChip ok={record.exit_code === 0} label={`Exit code ${record.exit_code ?? "null"}`} />
                      <span className="font-mono text-[12.5px] text-body">
                        {(record.duration_ms / 1000).toFixed(2)}s
                      </span>
                      <span className="text-[11.5px] text-muted">
                        Ran in sandbox - network disabled
                      </span>
                    </div>
                    <div>
                      <p className="micro-label mb-1.5">stdout</p>
                      <pre className="max-h-40 overflow-auto whitespace-pre-wrap rounded-control bg-[#17171C] p-3 font-mono text-[12.5px] text-[#E8E8F0]">
                        {record.stdout || "(empty)"}
                      </pre>
                    </div>
                    <div>
                      <p className="micro-label mb-1.5">stderr</p>
                      <pre
                        className={cx(
                          "max-h-40 overflow-auto whitespace-pre-wrap rounded-control p-3 font-mono text-[12.5px]",
                          record.stderr
                            ? "border border-danger/20 bg-danger/5 text-danger"
                            : "bg-[#17171C] text-[#8A8B96]"
                        )}
                      >
                        {record.stderr || "(empty)"}
                      </pre>
                    </div>
                  </>
                )}
              </div>
            )}

            {tab === "tests" && (
              <div>
                {record == null ? (
                  <p className="py-8 text-center text-[13.5px] text-muted">No run yet.</p>
                ) : record.tests.length === 0 ? (
                  <p className="py-8 text-center text-[13.5px] text-muted">
                    {finished ? "No test results recorded." : "Running..."}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {record.tests.map((t) => (
                      <details
                        key={t.index}
                        className={cx(
                          "rounded-control border px-3 py-2",
                          t.passed ? "border-line bg-canvas/50" : "border-danger/25 bg-danger/5"
                        )}
                      >
                        <summary className="flex cursor-pointer items-center justify-between gap-3 text-[13.5px]">
                          <span className="text-body">
                            Test {t.index + 1}
                            {t.input ? ` - input ${t.input.slice(0, 30)}` : ""}
                          </span>
                          <span className="flex items-center gap-2">
                            <span className="font-mono text-[12px] text-muted">{t.duration_ms} ms</span>
                            <StatusChip ok={t.passed} label={t.passed ? "Passed" : "Failed"} />
                          </span>
                        </summary>
                        {!t.passed && (
                          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <div className="rounded-control border border-line bg-surface p-2">
                              <p className="micro-label mb-1">Expected</p>
                              <pre className="whitespace-pre-wrap font-mono text-[12px] text-ink">
                                {t.expected || "(empty)"}
                              </pre>
                            </div>
                            <div className="rounded-control border border-danger/20 bg-surface p-2">
                              <p className="micro-label mb-1">Actual</p>
                              <pre className="whitespace-pre-wrap font-mono text-[12px] text-danger">
                                {t.actual || "(empty)"}
                              </pre>
                            </div>
                          </div>
                        )}
                      </details>
                    ))}
                    {failedTests.length === 0 && (
                      <p className="text-[12.5px] text-muted">
                        All {record.total} tests passed.
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
