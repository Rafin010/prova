import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Loader2,
  Play,
  Send,
  CheckCircle2,
  XCircle,
  Copy,
  Check,
  CircleAlert,
  TriangleAlert,
  ListChecks,
  TerminalSquare,
  ScrollText,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { api } from "../../lib/api";
import type {
  CodeDiagnostic,
  CustomRunResult,
  ProfileDraft,
  PublicRunSample,
  StudentAttempt,
  StudentTask,
} from "../../lib/types";
import { difficultyBadgeClass, formatDateTime, cx } from "../../lib/utils";
import { ProvaCodeEditor } from "../../components/ProvaCodeEditor";
import { parseTraceback } from "../../components/EvaluateIDE";
import { LanguageLabel } from "../../components/LanguageLogo";
import { ProfileSwitcher } from "../../components/ProfileSwitcher";
import { useProfiles } from "../../lib/profiles";
import { useToast } from "../../components/Toast";

// Part 1: the Student IDE. Same editor implementation as the Teacher IDE
// (ProvaCodeEditor with Monaco, server diagnostics and completions), opened on
// a task in solve mode. Bottom panel: OUTPUT | TESTS | DEBUG LOG | PROBLEMS,
// visible on open, resizable by dragging its top edge.

const STARTER = `import sys

def main():
    data = sys.stdin.read().split()
    # TODO: solve the problem
    print(data[0] if data else 0)

main()
`;

type RunResult = {
  status: string;
  passed: number;
  total: number;
  score: number;
  durationMs: number;
  perTest: Array<{ index: number; passed: boolean }>;
  publicSample: boolean;
  sampleCount?: number;
  hiddenCount?: number;
  tests: PublicRunSample[];
  firstFailure: { input: string; expected: string; actualOrError: string } | null;
  customRun?: CustomRunResult | null;
};

type LogLine = {
  at: number;
  level: "info" | "success" | "error" | "warning";
  text: string;
};

type BottomTab = "output" | "tests" | "log" | "problems";

const MIN_PANEL_H = 160;
const MAX_PANEL_H = 560;
const DEFAULT_PANEL_H = 260;

export function TaskAttempt() {
  const { id } = useParams<{ id: string }>();
  const { active } = useProfiles();
  const { toast } = useToast();
  const [task, setTask] = useState<StudentTask | null>(null);
  const [myAttempts, setMyAttempts] = useState<StudentAttempt[]>([]);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [code, setCode] = useState(STARTER);
  const [draftSavedAt, setDraftSavedAt] = useState<number | null>(null);
  const [running, setRunning] = useState(false);
  const [runningTests, setRunningTests] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [runResult, setRunResult] = useState<RunResult | null>(null);
  const [stdin, setStdin] = useState("");
  const [submitResult, setSubmitResult] = useState<StudentAttempt | null>(null);
  const [problems, setProblems] = useState<CodeDiagnostic[]>([]);
  const [runtimeError, setRuntimeError] = useState<{ line: number; message: string } | null>(null);
  const [tab, setTab] = useState<BottomTab>("output");
  const [panelOpen, setPanelOpen] = useState(true);
  const [panelH, setPanelH] = useState(DEFAULT_PANEL_H);
  const [log, setLog] = useState<LogLine[]>([]);
  const [copiedExample, setCopiedExample] = useState<number | null>(null);
  const outputRef = useRef<HTMLDivElement>(null);
  const openedAt = useRef(Date.now());

  const addLog = useCallback((level: LogLine["level"], text: string) => {
    setLog((prev) => [...prev, { at: Date.now(), level, text }]);
  }, []);

  // load task + this profile's attempt history + draft
  useEffect(() => {
    if (!id) return;
    setLoadError(null);
    setNotFound(false);
    api
      .studentTask(id, active?.id)
      .then((r) => {
        setTask(r.task);
        setMyAttempts(r.myAttempts);
        addLog("info", `IDE opened on task ${r.task.id} "${r.task.title}" (${r.task.language})`);
      })
      .catch((e) => {
        if (e instanceof Error && /not found/i.test(e.message)) setNotFound(true);
        else setLoadError(e instanceof Error ? e.message : "Could not load the task");
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, active?.id]);

  // restore the draft saved for this profile + task
  useEffect(() => {
    if (!id || !active) return;
    let alive = true;
    api
      .studentDraft(id, active.id)
      .then((r: { draft: ProfileDraft | null }) => {
        if (!alive) return;
        if (r.draft && r.draft.code.trim()) {
          setCode(r.draft.code);
          setDraftSavedAt(new Date(r.draft.updatedAt).getTime());
          addLog("info", `Draft restored from ${formatDateTime(r.draft.updatedAt)} (${active.name})`);
        } else {
          addLog("info", `No saved draft - opened with starter code for ${active.name}`);
        }
      })
      .catch((e) => alive && addLog("error", `Draft load failed: ${e instanceof Error ? e.message : "unknown error"}`));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, active?.id]);

  const saveDraft = useCallback(
    async (nextCode: string) => {
      if (!id || !active) return;
      try {
        const r = await api.studentSaveDraft(id, active.id, nextCode);
        setDraftSavedAt(new Date(r.draft.updatedAt).getTime());
        addLog("success", `Draft saved (${nextCode.split("\n").length} lines) for profile ${active.name}`);
      } catch (e) {
        addLog("error", `Draft save failed: ${e instanceof Error ? e.message : "unknown error"}`);
        toast("error", "Could not save the draft");
      }
    },
    [id, active, addLog, toast]
  );

  // debounced autosave while typing
  const autosaveTimer = useRef<number | null>(null);
  const latestCode = useRef(code);
  latestCode.current = code;
  useEffect(() => {
    if (!id || !active) return;
    if (autosaveTimer.current) window.clearTimeout(autosaveTimer.current);
    autosaveTimer.current = window.setTimeout(() => void saveDraft(latestCode.current), 1200);
    return () => {
      if (autosaveTimer.current) window.clearTimeout(autosaveTimer.current);
    };
  }, [code, id, active, saveDraft]);

  // also save on unmount so leaving mid-typing never loses work
  useEffect(() => {
    return () => {
      if (latestCode.current && latestCode.current.trim()) {
        void saveDraft(latestCode.current).catch(() => undefined);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, active?.id]);

  const doRun = useCallback(
    async (nextCode: string) => {
      if (!id || running) return;
      setRunning(true);
      setRunResult(null);
      setTab("output");
      addLog("info", `Run started - custom stdin (${stdin.length} chars)`);
      try {
        const r = await api.studentRun({ taskId: id, code: nextCode, stdin });
        setRunResult(r);
        if (r.customRun) {
          addLog(
            r.customRun.exitCode === 0 ? "success" : "error",
            `Custom run finished in ${(r.customRun.durationMs / 1000).toFixed(2)}s, exit code ${r.customRun.exitCode ?? "null"}${r.customRun.timedOut ? " (timed out)" : ""}`
          );
          if (r.customRun.exitCode !== 0) {
            const tb = parseTraceback(r.customRun.stderr);
            if (tb) {
              setRuntimeError(tb);
              addLog("error", `Runtime error on line ${tb.line}: ${tb.message}`);
            }
          }
        }
        addLog(
          "info",
          `Sample tests: ${r.passed}/${r.total} passed (${r.sampleCount ?? r.total} shown, ${r.hiddenCount ?? 0} hidden run on submit)`
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Run failed";
        setTab("output");
        addLog("error", `Run failed: ${msg}`);
        toast("error", msg);
      } finally {
        setRunning(false);
      }
    },
    [id, running, stdin, addLog, toast]
  );

  const doRunTests = useCallback(
    async (nextCode: string) => {
      if (!id || runningTests) return;
      setRunningTests(true);
      setTab("tests");
      addLog("info", "Run Tests started against the public sample");
      try {
        const r = await api.studentRun({ taskId: id, code: nextCode });
        setRunResult(r);
        addLog(
          r.status === "passed" ? "success" : "warning",
          `Run Tests finished: ${r.passed}/${r.total} sample tests passed in ${(r.durationMs / 1000).toFixed(2)}s`
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Run Tests failed";
        addLog("error", `Run Tests failed: ${msg}`);
        toast("error", msg);
      } finally {
        setRunningTests(false);
      }
    },
    [id, runningTests, addLog, toast]
  );

  const doSubmit = useCallback(async () => {
    if (!id || submitting) return;
    setSubmitting(true);
    setSubmitResult(null);
    setTab("tests");
    const started = Date.now();
    addLog("info", "Submit started - full test suite including hidden tests");
    try {
      const r = await api.studentSubmit({ taskId: id, code, profileId: active?.id });
      setSubmitResult(r.attempt);
      setMyAttempts((prev) => [r.attempt, ...prev].slice(0, 10));
      addLog(
        r.attempt.status === "passed" ? "success" : "warning",
        `Submit finished: ${r.attempt.passed}/${r.attempt.total} tests, score ${r.attempt.score}, ${(r.attempt.durationMs / 1000).toFixed(2)}s. Saved as attempt ${r.attempt.id}`
      );
      toast(
        r.attempt.status === "passed" ? "success" : "info",
        `Scored ${r.attempt.score}% (${r.attempt.passed}/${r.attempt.total} tests)`
      );
      void saveDraft(code);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Submit failed";
      addLog("error", `Submit failed after ${((Date.now() - started) / 1000).toFixed(1)}s: ${msg}`);
      toast("error", msg);
    } finally {
      setSubmitting(false);
    }
  }, [id, submitting, code, active?.id, addLog, toast, saveDraft]);

  // Ctrl+Shift+Enter runs tests even when focus is outside the editor
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && e.shiftKey) {
        e.preventDefault();
        void doRunTests(latestCode.current);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [doRunTests]);

  // resizable bottom panel
  const dragState = useRef<{ startY: number; startH: number } | null>(null);
  const onPanelDrag = (e: React.PointerEvent) => {
    e.preventDefault();
    dragState.current = { startY: e.clientY, startH: panelH };
    const move = (ev: PointerEvent) => {
      if (!dragState.current) return;
      const next = dragState.current.startH - (ev.clientY - dragState.current.startY);
      setPanelH(Math.min(MAX_PANEL_H, Math.max(MIN_PANEL_H, next)));
    };
    const up = () => {
      dragState.current = null;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const allProblems = useMemo(
    () => [
      ...problems,
      ...(runtimeError
        ? [{ ...runtimeError, column: 1, endLine: runtimeError.line, endColumn: 2, severity: "error" as const }]
        : []),
    ],
    [problems, runtimeError]
  );
  const errorCount = allProblems.filter((p) => p.severity === "error").length;
  const warningCount = allProblems.filter((p) => p.severity === "warning").length;

  const jumpTo = (d: { line: number; column: number }) => {
    window.dispatchEvent(new CustomEvent("prova-jump-to", { detail: { line: d.line, column: d.column } }));
  };

  const copyExample = async (i: number, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedExample(i);
      window.setTimeout(() => setCopiedExample(null), 1500);
    } catch {
      toast("error", "Clipboard is unavailable in this browser");
    }
  };

  if (notFound) {
    return (
      <div className="glass p-8 text-center">
        <p className="text-body">This task does not exist or is not available to students.</p>
        <Link to="/student/browse" className="btn-ghost mt-3">Back to Browse Tasks</Link>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="glass p-8 text-center">
        <p className="text-body">{loadError}</p>
        <button className="btn-ghost mt-3" onClick={() => window.location.reload()}>Retry</button>
      </div>
    );
  }

  if (!task) {
    return (
      <div className="glass p-10">
        <div className="skeleton h-6 w-2/3" />
        <div className="skeleton mt-3 h-4 w-full" />
        <div className="skeleton mt-2 h-4 w-5/6" />
      </div>
    );
  }

  const hiddenCount = runResult?.hiddenCount ?? Math.max((task.totalTests ?? 0) - 3, 0);

  return (
    <div className="space-y-4">
      {/* header row */}
      <div className="flex flex-wrap items-center gap-3">
        <Link
          to="/student/browse"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-primary hover:text-primary-hover"
        >
          <ArrowLeft size={14} />
          Browse Tasks
        </Link>
        <div className="ml-auto">
          <ProfileSwitcher />
        </div>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[20px] font-semibold tracking-tight text-ink">{task.title}</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[12.5px] text-muted">
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${difficultyBadgeClass(task.difficulty)}`}>
              {task.difficulty}
            </span>
            <span className="rounded-full border border-line px-2 py-0.5">{task.topic}</span>
            <span className="flex items-center gap-1.5 rounded-full border border-line px-2 py-0.5">
              <LanguageLabel name={task.language} size={14} />
            </span>
            {typeof task.totalTests === "number" && (
              <span>{task.totalTests} tests ({hiddenCount} hidden until submit)</span>
            )}
          </div>
        </div>
        <div className="flex gap-2">
          <button className="btn-ghost" onClick={() => void doRun(code)} disabled={running || submitting}>
            {running ? <Loader2 size={15} className="animate-spin" /> : <Play size={15} />}
            Run
          </button>
          <button className="btn-ghost" onClick={() => void doRunTests(code)} disabled={running || runningTests || submitting}>
            {runningTests ? <Loader2 size={15} className="animate-spin" /> : <ListChecks size={15} />}
            Run Tests
          </button>
          <button className="btn-primary" onClick={() => void doSubmit()} disabled={running || runningTests || submitting}>
            {submitting ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
            Submit
          </button>
        </div>
      </div>

      {/* main IDE grid: context | editor + panel */}
      <div className="grid gap-4 xl:grid-cols-[4fr_6fr]">
        {/* context column */}
        <div className="space-y-4 xl:max-h-[calc(100vh-220px)] xl:overflow-y-auto xl:pr-1">
          <div className="glass p-5">
            <h2 className="text-[15px] font-semibold text-ink">Statement</h2>
            <p className="mt-2 whitespace-pre-wrap text-[13.5px] leading-relaxed text-body">{task.statement}</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <p className="micro-label">Input format</p>
                <p className="mt-1 whitespace-pre-wrap text-[12.5px] text-body">{task.input_format}</p>
              </div>
              <div>
                <p className="micro-label">Output format</p>
                <p className="mt-1 whitespace-pre-wrap text-[12.5px] text-body">{task.output_format}</p>
              </div>
            </div>
            <p className="micro-label mt-4">Constraints</p>
            <ul className="mt-1 list-inside list-disc text-[12.5px] text-body">
              {task.constraints.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
          </div>

          <div className="glass p-5">
            <h2 className="text-[15px] font-semibold text-ink">Examples</h2>
            {task.examples.map((ex, i) => (
              <div key={i} className="mt-3 grid gap-2 sm:grid-cols-2">
                <div className="rounded-control border border-line bg-canvas p-3">
                  <div className="flex items-center justify-between">
                    <p className="micro-label">Example {i + 1} input</p>
                    <button
                      type="button"
                      onClick={() => void copyExample(i, ex.input)}
                      className="flex items-center gap-1 text-[11px] text-muted hover:text-primary"
                      title="Copy input"
                    >
                      {copiedExample === i ? <Check size={11} /> : <Copy size={11} />}
                      {copiedExample === i ? "Copied" : "Copy"}
                    </button>
                  </div>
                  <pre className="mt-1 overflow-x-auto whitespace-pre-wrap font-mono text-[12px] text-body">{ex.input}</pre>
                </div>
                <div className="rounded-control border border-line bg-canvas p-3">
                  <p className="micro-label">Expected output</p>
                  <pre className="mt-1 overflow-x-auto whitespace-pre-wrap font-mono text-[12px] text-body">{ex.output}</pre>
                </div>
              </div>
            ))}
          </div>

          <div className="glass p-5">
            <h2 className="text-[15px] font-semibold text-ink">
              Attempt history{active ? ` - ${active.name}` : ""}
            </h2>
            {myAttempts.length === 0 ? (
              <p className="mt-2 text-[12.5px] text-muted">No attempts on this task yet.</p>
            ) : (
              <ul className="mt-2 divide-y divide-line">
                {myAttempts.map((a) => (
                  <li key={a.id} className="flex items-center justify-between py-2">
                    <Link to={`/student/attempts/${a.id}`} className="text-[13px] text-primary hover:text-primary-hover">
                      {formatDateTime(a.createdAt)}
                    </Link>
                    <span className="flex items-center gap-2 text-[12.5px]">
                      {a.status === "passed" ? (
                        <CheckCircle2 size={13} className="text-success" />
                      ) : (
                        <XCircle size={13} className="text-danger" />
                      )}
                      <span className="text-muted">
                        {a.passed}/{a.total} - score {a.score}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* editor + bottom panel column */}
        <div className="min-w-0">
          <div className="glass overflow-hidden p-0">
            <ProvaCodeEditor
              key={`${task.id}-${active?.id ?? "none"}`}
              taskId={task.id}
              initialCode={code}
              resetCode={STARTER}
              onCodeChange={setCode}
              onRun={(c) => void doRun(c)}
              onRunTests={(c) => void doRunTests(c)}
              running={running || runningTests}
              language={task.language.toLowerCase() === "python" ? "python" : task.language.toLowerCase().replace(/[^a-z]/g, "") || "python"}
              editorFontSize={active?.editorPrefs.fontSize ?? 13.5}
              editorMinimap={active?.editorPrefs.minimap ?? true}
              editorWordWrap={active?.editorPrefs.wordWrap ?? false}
              onSaveDraft={saveDraft}
              draftSavedAt={draftSavedAt}
              resetLabel="Reset starter"
              resetTooltip="Restore the task starter code (typed confirmation)"
              runLabel="Run"
              runtimeError={runtimeError}
              onDiagnostics={setProblems}
              height={340}
            />
          </div>

          {/* bottom panel: visible by default, resizable, explicit toggle only */}
          <div className="glass mt-4 overflow-hidden p-0" data-testid="bottom-panel">
            <div
              onPointerDown={onPanelDrag}
              role="separator"
              aria-orientation="horizontal"
              aria-label="Resize panel height"
              className="flex h-2 cursor-row-resize items-center justify-center border-b border-line bg-canvas/40 hover:bg-primary/10"
            >
              <span className="h-0.5 w-10 rounded-full bg-line" />
            </div>
            <div
              role="tablist"
              aria-label="IDE panels"
              className="flex items-center gap-1 border-b border-line px-3 py-1.5"
            >
              {(
                [
                  ["output", "OUTPUT", <TerminalSquare key="o" size={13} />, 0],
                  ["tests", "TESTS", <ListChecks key="t" size={13} />, runResult ? runResult.passed : 0],
                  ["log", "DEBUG LOG", <ScrollText key="l" size={13} />, 0],
                  ["problems", "PROBLEMS", <CircleAlert key="p" size={13} />, allProblems.length],
                ] as const
              ).map(([key, label, icon, count]) => (
                <button
                  key={key}
                  role="tab"
                  aria-selected={tab === key}
                  onClick={() => setTab(key)}
                  className={cx(
                    "flex items-center gap-1.5 rounded-control px-3 py-1.5 text-[12px] font-semibold tracking-wide transition-colors duration-150",
                    tab === key ? "bg-canvas text-ink" : "text-muted hover:text-body"
                  )}
                >
                  {icon}
                  {label}
                  {count > 0 && (
                    <span className="rounded-full bg-primary-soft px-1.5 text-[10.5px] font-semibold text-primary">
                      {count}
                    </span>
                  )}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPanelOpen((v) => !v)}
                className="ml-auto flex h-7 w-7 items-center justify-center rounded-control text-muted hover:bg-canvas hover:text-body"
                aria-label={panelOpen ? "Collapse panel" : "Expand panel"}
                aria-pressed={!panelOpen}
              >
                {panelOpen ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
              </button>
            </div>

            {panelOpen && (
              <div style={{ height: panelH }} className="min-w-0 overflow-y-auto p-4">
                {/* OUTPUT */}
                {tab === "output" && (
                  <div className="space-y-3" ref={outputRef}>
                    <div>
                      <label htmlFor="stdin-box" className="micro-label">
                        Custom input (stdin)
                      </label>
                      <textarea
                        id="stdin-box"
                        value={stdin}
                        onChange={(e) => setStdin(e.target.value)}
                        rows={3}
                        placeholder="Type the input your program will read, then press Run"
                        className="input mt-1 font-mono text-[12.5px]"
                      />
                    </div>
                    {runResult?.customRun ? (
                      <>
                        <div>
                          <p className="micro-label mb-1">stdout</p>
                          <pre className="max-h-40 overflow-auto whitespace-pre-wrap rounded-control bg-[#17171C] p-3 font-mono text-[12.5px] text-[#E8E8F0]">
                            {runResult.customRun.stdout || "(empty)"}
                          </pre>
                        </div>
                        <div>
                          <p className="micro-label mb-1">stderr</p>
                          <pre
                            className={cx(
                              "max-h-40 overflow-auto whitespace-pre-wrap rounded-control p-3 font-mono text-[12.5px]",
                              runResult.customRun.stderr
                                ? "border border-danger/20 bg-danger/5 text-danger"
                                : "bg-[#17171C] text-[#8A8B96]"
                            )}
                          >
                            {runResult.customRun.stderr || "(empty)"}
                          </pre>
                        </div>
                        <p className="font-mono text-[12px] text-muted">
                          Finished in {(runResult.customRun.durationMs / 1000).toFixed(2)}s, exit code{" "}
                          {runResult.customRun.exitCode ?? "null"}
                          {runResult.customRun.timedOut ? " (timed out)" : ""} - sandbox, network disabled
                        </p>
                      </>
                    ) : (
                      <p className="py-4 text-center text-[13px] text-muted">
                        Press Run to execute your code once with the input above.
                      </p>
                    )}
                  </div>
                )}

                {/* TESTS */}
                {tab === "tests" && (
                  <div className="space-y-2">
                    {runResult == null ? (
                      <p className="py-6 text-center text-[13px] text-muted">
                        Press Run Tests to grade against the {runResult === null ? 3 : 0} public sample tests.
                      </p>
                    ) : (
                      <>
                        <p className="text-[12px] text-muted">
                          {runResult.sampleCount ?? runResult.tests.length} sample tests shown - {hiddenCount} more
                          hidden tests run on Submit. Hidden inputs and outputs are never displayed.
                        </p>
                        {runResult.tests.map((t) => (
                          <details
                            key={t.index}
                            open={!t.passed}
                            className={cx(
                              "rounded-control border px-3 py-2",
                              t.passed ? "border-line bg-canvas/50" : "border-danger/25 bg-danger/5"
                            )}
                          >
                            <summary className="flex cursor-pointer items-center justify-between gap-3 text-[13px]">
                              <span className="text-body">Test {t.index + 1}</span>
                              <span className="flex items-center gap-2">
                                {t.passed ? (
                                  <CheckCircle2 size={13} className="text-success" />
                                ) : (
                                  <XCircle size={13} className="text-danger" />
                                )}
                                <span className={t.passed ? "text-success" : "text-danger"}>
                                  {t.passed ? "Passed" : "Failed"}
                                </span>
                              </span>
                            </summary>
                            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                              <div className="rounded-control border border-line bg-surface p-2">
                                <p className="micro-label mb-1">Input</p>
                                <pre className="whitespace-pre-wrap font-mono text-[11.5px] text-ink">{t.input}</pre>
                              </div>
                              <div className="rounded-control border border-line bg-surface p-2">
                                <p className="micro-label mb-1">Expected</p>
                                <pre className="whitespace-pre-wrap font-mono text-[11.5px] text-ink">{t.expected}</pre>
                              </div>
                              <div className="rounded-control border border-danger/20 bg-surface p-2">
                                <p className="micro-label mb-1">Actual</p>
                                <pre className="whitespace-pre-wrap font-mono text-[11.5px] text-danger">
                                  {runResult.tests.find((x) => x.index === t.index)?.passed
                                    ? t.expected
                                    : runResult.firstFailure && runResult.firstFailure.input === t.input
                                      ? runResult.firstFailure.actualOrError
                                      : "(differs)"}
                                </pre>
                              </div>
                            </div>
                          </details>
                        ))}
                      </>
                    )}
                    {submitResult && (
                      <div className="mt-3 rounded-card border border-line bg-canvas/60 p-3">
                        <div className="flex flex-wrap items-center gap-3">
                          <span
                            className={cx(
                              "rounded-full px-2.5 py-1 text-[12px] font-semibold",
                              submitResult.status === "passed"
                                ? "bg-success/12 text-success"
                                : "bg-danger/10 text-danger"
                            )}
                          >
                            {submitResult.status === "passed" ? "All tests passed" : "Failed"}
                          </span>
                          <span className="text-[13.5px] font-semibold text-ink">
                            {submitResult.passed}/{submitResult.total} tests - score {submitResult.score}
                          </span>
                          <span className="text-[12px] text-muted">
                            {(submitResult.durationMs / 1000).toFixed(2)}s
                          </span>
                          <Link to={`/student/attempts/${submitResult.id}`} className="ml-auto text-[12.5px] text-primary hover:text-primary-hover">
                            View attempt
                          </Link>
                        </div>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {submitResult.perTest.map((t) => (
                            <span
                              key={t.index}
                              title={`Test ${t.index + 1}: ${t.passed ? "passed" : "failed"}`}
                              className={cx(
                                "flex h-6 w-6 items-center justify-center rounded text-[10.5px] font-semibold",
                                t.passed ? "bg-success/12 text-success" : "bg-danger/10 text-danger"
                              )}
                            >
                              {t.index + 1}
                            </span>
                          ))}
                        </div>
                        <p className="mt-2 text-[11.5px] text-muted">
                          Hidden tests are reported as pass/fail counts only.
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* DEBUG LOG */}
                {tab === "log" && (
                  <div>
                    <div className="mb-2 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          const text = log
                            .map((l) => `[${new Date(l.at).toLocaleTimeString()}] ${l.level.toUpperCase()} ${l.text}`)
                            .join("\n");
                          try {
                            await navigator.clipboard.writeText(text);
                            toast("success", "Debug log copied");
                          } catch {
                            toast("error", "Clipboard is unavailable in this browser");
                          }
                        }}
                        className="btn-ghost px-2.5 py-1 text-[11.5px]"
                      >
                        <Copy size={12} /> Copy log
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setLog([]);
                          addLog("info", "Log cleared");
                        }}
                        className="btn-ghost px-2.5 py-1 text-[11.5px]"
                      >
                        Clear log
                      </button>
                      <span className="ml-auto font-mono text-[11px] text-muted">session since {new Date(openedAt.current).toLocaleTimeString()}</span>
                    </div>
                    <div
                      role="log"
                      aria-live="polite"
                      className="max-h-full min-h-[160px] overflow-y-auto rounded-control bg-[#17171C] p-3 font-mono text-[12px] leading-relaxed text-[#E8E8F0]"
                    >
                      {log.length === 0 && <span className="text-[#8A8B96]">No events yet.</span>}
                      {log.map((l, i) => (
                        <div key={i} className="flex gap-2">
                          <span className="shrink-0 text-[#8A8B96]">{new Date(l.at).toLocaleTimeString()}</span>
                          <span
                            className={cx(
                              "break-words",
                              l.level === "error" && "text-[#F87171]",
                              l.level === "warning" && "text-[#FBBF24]",
                              l.level === "success" && "text-[#4ADE80]",
                              l.level === "info" && "text-[#E8E8F0]"
                            )}
                          >
                            {l.text}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* PROBLEMS */}
                {tab === "problems" && (
                  <div>
                    {allProblems.length === 0 ? (
                      <p className="flex items-center gap-2 py-6 text-[13px] text-muted">
                        <Check size={14} className="text-success" />
                        No problems found - live diagnostics run as you type.
                      </p>
                    ) : (
                      allProblems.map((d, i) => (
                        <button
                          key={`${d.line}-${d.column}-${i}`}
                          type="button"
                          onClick={() => jumpTo(d)}
                          className="flex w-full items-center gap-2 border-b border-line/60 px-1 py-1.5 text-left transition-colors duration-150 last:border-b-0 hover:bg-canvas/60"
                        >
                          {d.severity === "error" ? (
                            <CircleAlert size={13} className="shrink-0 text-danger" />
                          ) : (
                            <TriangleAlert size={13} className="shrink-0 text-warning" />
                          )}
                          <span className="min-w-0 flex-1 truncate text-[12.5px] text-body">{d.message}</span>
                          <span className="shrink-0 font-mono text-[11.5px] text-muted">
                            Ln {d.line}, Col {d.column}
                          </span>
                        </button>
                      ))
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
