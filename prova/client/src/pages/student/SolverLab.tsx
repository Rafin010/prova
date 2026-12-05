import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Bot, Loader2, ShieldQuestion, Sparkles, TriangleAlert } from "lucide-react";
import { api } from "../../lib/api";
import type { StudentSolverRun, StudentTask } from "../../lib/types";
import { difficultyBadgeClass, formatDateTime } from "../../lib/utils";

type RunState =
  | { phase: "idle" }
  | { phase: "running"; solverType: "LLM" | "NAIVE" }
  | { phase: "done"; run: StudentSolverRun; weakTests?: boolean }
  | { phase: "error"; message: string };

function RunCard({ run, weakTests }: { run: StudentSolverRun; weakTests?: boolean }) {
  return (
    <div className="glass p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-[15px] font-semibold text-ink">
          {run.solverType === "LLM" ? <Sparkles size={15} className="text-primary" /> : <Bot size={15} className="text-primary" />}
          {run.solverType === "LLM" ? "LLM Solver" : "Naive Solver"}
        </h3>
        <span
          className={`rounded-full px-2.5 py-1 text-[12px] font-semibold ${
            run.status === "passed" ? "bg-[#E8F5E9] text-[#1E7D46]" : "bg-[#FDECEC] text-[#B33B3B]"
          }`}
        >
          {run.passed}/{run.total} tests - score {run.score}
        </span>
      </div>
      {weakTests && (
        <div className="mt-3 flex items-start gap-2 rounded-control border border-warning/30 bg-[#FFF4E0] px-3 py-2.5 text-[12.5px] text-[#B97E10]">
          <TriangleAlert size={14} className="mt-0.5 shrink-0" />
          <p>
            The naive solver passed every test. These tests may be too weak - the anti-triviality expectation is that a
            trivial solution fails.
          </p>
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {run.perTest.map((t) => (
          <span
            key={t.index}
            title={`Test ${t.index + 1}: ${t.passed ? "passed" : "failed"}`}
            className={`flex h-6 w-6 items-center justify-center rounded text-[10.5px] font-semibold ${
              t.passed ? "bg-[#E8F5E9] text-[#1E7D46]" : "bg-[#FDECEC] text-[#B33B3B]"
            }`}
          >
            {t.index + 1}
          </span>
        ))}
      </div>
      <p className="mt-3 text-[12px] text-muted">
        {run.solverType === "LLM" ? `${run.provider} - ${run.model}` : "Offline deterministic baseline"} -{" "}
        {(run.durationMs / 1000).toFixed(2)}s - saved {formatDateTime(run.createdAt)} -{" "}
        <Link to={`/student/attempts/${run.id}`} className="text-primary hover:text-primary-hover">
          open detail
        </Link>
      </p>
    </div>
  );
}

export function SolverLab() {
  const [params, setParams] = useSearchParams();
  const [tasks, setTasks] = useState<StudentTask[] | null>(null);
  const taskId = params.get("task") ?? "";
  const [runs, setRuns] = useState<RunState[]>([]);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    api
      .studentTasks({})
      .then((r) => setTasks(r.items))
      .catch(() => setLoadError(true));
  }, []);

  const selected = (tasks ?? []).find((t) => t.id === taskId) ?? null;

  const launch = async (solverType: "LLM" | "NAIVE") => {
    if (!taskId) return;
    setRuns((r) => [...r, { phase: "running", solverType }]);
    try {
      const res = await api.studentSolverRun({ taskId, solverType });
      setRuns((r) => [...r.slice(0, -1), { phase: "done", run: res.run, weakTests: res.weakTests }]);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Solver run failed";
      setRuns((r) => [...r.slice(0, -1), { phase: "error", message }]);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[22px] font-semibold tracking-tight text-ink">Solver Lab</h1>
        <p className="mt-1 text-[13.5px] text-muted">
          Run the LLM solver and the Naive solver against a verified task and compare them with your own attempts.
        </p>
      </div>

      <div className="glass p-4">
        <label htmlFor="sl-task" className="micro-label mb-1.5 block">Pick a verified task</label>
        <select
          id="sl-task"
          value={taskId}
          onChange={(e) => {
            const next = new URLSearchParams(params);
            if (e.target.value) next.set("task", e.target.value);
            else next.delete("task");
            setParams(next, { replace: true });
            setRuns([]);
          }}
          className="input"
        >
          <option value="">Select a task...</option>
          {(tasks ?? []).map((t) => (
            <option key={t.id} value={t.id}>
              {t.title} ({t.difficulty})
            </option>
          ))}
        </select>
        {loadError && <p className="mt-2 text-[12.5px] text-danger">Could not load the task list. Retry from the menu.</p>}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="glass flex flex-col p-5">
          <div className="flex items-center gap-2">
            <Sparkles size={17} className="text-primary" />
            <h2 className="text-[15px] font-semibold text-ink">LLM Solver</h2>
          </div>
          <p className="mt-1.5 flex-1 text-[13px] text-muted">
            The system's LLM writes a solution blind (statement only). It runs in the sandbox against the full suite -
            pass or fail, shown honestly.
          </p>
          <button className="btn-primary mt-3" disabled={!selected} onClick={() => launch("LLM")}>
            Run LLM solver
          </button>
        </div>
        <div className="glass flex flex-col p-5">
          <div className="flex items-center gap-2">
            <Bot size={17} className="text-primary" />
            <h2 className="text-[15px] font-semibold text-ink">Naive Solver</h2>
          </div>
          <p className="mt-1.5 flex-1 text-[13px] text-muted">
            A deliberately trivial offline solution. It is expected to fail at least one test - that is the proof these
            tasks are not trivial.
          </p>
          <button className="btn-ghost mt-3" disabled={!selected} onClick={() => launch("NAIVE")}>
            Run Naive solver
          </button>
        </div>
      </div>

      {runs.length > 0 && selected && (
        <div className="glass overflow-hidden">
          <div className="border-b border-line px-5 py-3">
            <h2 className="text-[15px] font-semibold text-ink">Results - {selected.title}</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-line text-[11px] uppercase tracking-wider text-muted">
                  <th className="px-5 py-2.5 font-medium">Solver</th>
                  <th className="px-5 py-2.5 font-medium">Passed</th>
                  <th className="px-5 py-2.5 font-medium">Total</th>
                  <th className="px-5 py-2.5 font-medium">Pass rate</th>
                  <th className="px-5 py-2.5 font-medium">Time</th>
                  <th className="px-5 py-2.5 font-medium">Verdict</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((r, i) => (
                  <tr key={i} className="border-b border-line/60 last:border-0 hover:bg-canvas/60">
                    <td className="px-5 py-3">
                      {r.phase === "running" ? (
                        <span className="flex items-center gap-2 text-muted">
                          <Loader2 size={13} className="animate-spin" />
                          {r.solverType === "LLM" ? "LLM Solver running..." : "Naive Solver running..."}
                        </span>
                      ) : r.phase === "done" ? (
                        r.run.solverType === "LLM" ? "LLM Solver" : "Naive Solver"
                      ) : (
                        (r as { solverType?: string }).solverType === "LLM" ? "LLM Solver" : "Naive Solver"
                      )}
                    </td>
                    <td className="px-5 py-3">
                      {r.phase === "done" ? r.run.passed : r.phase === "running" ? "-" : "0"}
                    </td>
                    <td className="px-5 py-3">{r.phase === "done" ? r.run.total : r.phase === "running" ? "-" : selected ? "10" : "-"}</td>
                    <td className="px-5 py-3">
                      {r.phase === "done" ? `${Math.round((r.run.passed / Math.max(1, r.run.total)) * 100)}%` : r.phase === "running" ? "-" : "0%"}
                    </td>
                    <td className="px-5 py-3">{r.phase === "done" ? `${(r.run.durationMs / 1000).toFixed(2)}s` : "-"}</td>
                    <td className="px-5 py-3">
                      {r.phase === "running" ? (
                        <span className="text-muted">running</span>
                      ) : r.phase === "error" ? (
                        <span className="text-danger">{r.message}</span>
                      ) : r.phase === "done" ? (
                        <span className={`font-semibold ${r.run.status === "passed" ? "text-[#1E7D46]" : "text-[#B33B3B]"}`}>
                          {r.run.status === "passed" ? "All tests passed" : "Failed some tests"}
                        </span>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {runs.filter((r): r is Extract<RunState, { phase: "done" }> => r.phase === "done").length > 0 && (
        <div className="space-y-4">
          {runs
            .filter((r): r is Extract<RunState, { phase: "done" }> => r.phase === "done")
            .map((r, i) => (
              <RunCard key={i} run={r.run} weakTests={r.weakTests} />
            ))}
        </div>
      )}

      {!selected && (
        <div className="glass flex items-start gap-3 p-5 text-[13px] text-muted">
          <ShieldQuestion size={16} className="mt-0.5 shrink-0 text-primary" />
          <p>Select a task above, then launch a solver. Your own submissions from the task page appear in the same comparison from My Attempts.</p>
        </div>
      )}
    </div>
  );
}
