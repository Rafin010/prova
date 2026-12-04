import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Ban, ChevronDown, Loader2 } from "lucide-react";
import { api } from "../lib/api";
import type { EvalResultRecord, EvalRunRecord } from "../lib/types";
import { useToast } from "../components/Toast";
import { SkeletonTable } from "../components/SkeletonTable";
import { formatDateTime } from "../lib/utils";
import { cx } from "../lib/utils";

const STATUS_BADGE: Record<EvalRunRecord["status"], { label: string; cls: string }> = {
  queued: { label: "Queued", cls: "bg-line text-body" },
  running: { label: "Running", cls: "bg-warning/12 text-warning" },
  completed: { label: "Completed", cls: "bg-success/12 text-success" },
  failed: { label: "Failed", cls: "bg-danger/12 text-danger" },
  cancelled: { label: "Cancelled", cls: "bg-line text-muted" },
};

function ResultBadge({ result }: { result: EvalResultRecord }) {
  const map = {
    passed: { label: "Passed", cls: "bg-success/12 text-success" },
    failed: { label: "Failed", cls: "bg-danger/12 text-danger" },
    error: { label: "Error", cls: "bg-warning/12 text-warning" },
  } as const;
  const badge = map[result.status];
  return (
    <span className={cx("inline-block rounded-full px-2.5 py-0.5 text-[11.5px] font-medium", badge.cls)}>
      {badge.label}
    </span>
  );
}

function ResultRow({
  result,
  index,
  findTask,
}: {
  result: EvalResultRecord;
  index: number;
  findTask: (id: string) => { id: string; title: string; topic: string; difficulty: string } | undefined;
}) {
  const [open, setOpen] = useState(false);
  const task = findTask(result.taskId);

  return (
    <>
      <tr
        onClick={() => setOpen((o) => !o)}
        className="cursor-pointer border-b border-line/60 last:border-0 hover:bg-white/50"
      >
        <td className="py-2.5 pl-5 pr-4">
          <div className="flex items-center gap-2">
            <ChevronDown
              size={14}
              className={cx("shrink-0 text-muted transition-transform duration-150", open && "rotate-180")}
            />
            <span className="font-mono text-[12px] text-muted">{String(index + 1).padStart(2, "0")}</span>
          </div>
        </td>
        <td className="py-2.5 pr-4 text-body">{task?.title ?? result.taskId}</td>
        <td className="py-2.5 pr-4 text-muted">{task?.topic ?? "-"}</td>
        <td className="py-2.5 pr-4 text-muted">{task?.difficulty ?? "-"}</td>
        <td className="py-2.5 pr-4"><ResultBadge result={result} /></td>
        <td className="py-2.5 pr-4 text-right font-mono text-body">
          {result.testsPassed}/{result.testsTotal}
        </td>
        <td className="py-2.5 pr-4 text-right font-mono text-body">{result.score}%</td>
        <td className="py-2.5 pr-5 text-right font-mono text-muted">
          {(result.durationMs / 1000).toFixed(1)}s
        </td>
      </tr>
      {open && (
        <tr className="border-b border-line/60 bg-canvas/40">
          <td colSpan={8} className="px-5 py-4">
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              <div>
                <p className="micro-label mb-2">Solver code (read-only)</p>
                <pre className="max-h-72 overflow-auto rounded-control border border-line bg-white p-3 font-mono text-[12px] leading-relaxed text-body">
                  {result.solverCode || "(no code - the solver failed to produce any)"}
                </pre>
              </div>
              <div>
                <p className="micro-label mb-2">First failing test</p>
                {result.firstFailure ? (
                  <div className="space-y-2.5">
                    <div className="rounded-control border border-line bg-white p-3">
                      <p className="micro-label">Input</p>
                      <pre className="mt-1 whitespace-pre-wrap font-mono text-[12px] text-body">{result.firstFailure.input || "(empty)"}</pre>
                    </div>
                    <div className="rounded-control border border-line bg-white p-3">
                      <p className="micro-label">Expected</p>
                      <pre className="mt-1 whitespace-pre-wrap font-mono text-[12px] text-success">{result.firstFailure.expected || "(none)"}</pre>
                    </div>
                    <div className="rounded-control border border-line bg-white p-3">
                      <p className="micro-label">Actual or error</p>
                      <pre className="mt-1 whitespace-pre-wrap font-mono text-[12px] text-danger">{result.firstFailure.actualOrError || "(none)"}</pre>
                    </div>
                  </div>
                ) : (
                  <p className="text-[13px] text-muted">
                    {result.status === "passed" ? "No failing test - every test passed." : "No failure detail recorded."}
                  </p>
                )}
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

export function RunDetail() {
  const { id } = useParams<{ id: string }>();
  const [run, setRun] = useState<EvalRunRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tasksIndex, setTasksIndex] = useState<Record<string, { id: string; title: string; topic: string; difficulty: string }>>({});
  const [cancelling, setCancelling] = useState(false);
  const { toast } = useToast();

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const r = await api.getEvalRun(id);
      setRun(r);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Run not found");
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  // live auto-refresh while the run is active
  useEffect(() => {
    if (!run || (run.status !== "running" && run.status !== "queued")) return;
    const t = window.setInterval(() => void load(), 1000);
    return () => window.clearInterval(t);
  }, [run, load]);

  useEffect(() => {
    api
      .listTasks({ limit: 200 })
      .then((r) =>
        setTasksIndex(
          Object.fromEntries(
            r.items.map((t) => [t.id, { id: t.id, title: t.title, topic: t.topic, difficulty: t.difficulty }])
          )
        )
      )
      .catch(() => setTasksIndex({}));
  }, []);

  const cancel = async () => {
    if (!run) return;
    setCancelling(true);
    try {
      await api.cancelEvalRun(run.id);
      toast("info", "Cancelling after the current task...");
      void load();
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Could not cancel the run");
    } finally {
      setCancelling(false);
    }
  };

  const lookup = (taskId: string) => tasksIndex[taskId];

  if (error) {
    return (
      <div className="space-y-4">
        <Link to="/benchmarks" className="inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-ink">
          <ArrowLeft size={14} /> All runs
        </Link>
        <div className="glass p-6 text-center">
          <p className="text-[14px] text-danger">{error}</p>
        </div>
      </div>
    );
  }

  if (!run) {
    return (
      <div className="space-y-5">
        <div className="skeleton h-8 w-56" />
        <div className="glass p-5"><SkeletonTable rows={4} /></div>
      </div>
    );
  }

  const active = run.status === "running" || run.status === "queued";

  return (
    <div className="space-y-5">
      <Link to="/benchmarks" className="inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-ink">
        <ArrowLeft size={14} /> All runs
      </Link>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-mono text-[22px] font-semibold tracking-tight text-ink">{run.id}</h1>
          <p className="mt-1 text-[13.5px] text-muted">
            {run.solver?.name ?? "unknown solver"} - started {formatDateTime(run.startedAt)}
            {run.authorName ? ` - by ${run.authorName}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className={cx("rounded-full px-3 py-1 text-[12.5px] font-medium", STATUS_BADGE[run.status].cls)}>
            {STATUS_BADGE[run.status].label}
          </span>
          {active && (
            <button onClick={cancel} disabled={cancelling} className="btn-ghost px-3 py-1.5 text-[13px]">
              {cancelling ? <Loader2 size={14} className="animate-spin" /> : <Ban size={14} />}
              Cancel
            </button>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="glass p-4">
          <p className="micro-label">Mean score</p>
          <p className="mt-1 font-mono text-[24px] font-semibold text-ink">{run.mean_score == null ? "-" : `${run.mean_score}%`}</p>
        </div>
        <div className="glass p-4">
          <p className="micro-label">Pass@1</p>
          <p className="mt-1 font-mono text-[24px] font-semibold text-ink">{run.pass_at_1 == null ? "-" : `${run.pass_at_1}%`}</p>
        </div>
        <div className="glass p-4">
          <p className="micro-label">Progress</p>
          <p className="mt-1 font-mono text-[24px] font-semibold text-ink">
            {run.progress.done}/{run.progress.total}
          </p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
            <div
              className="h-full rounded-full bg-primary transition-all duration-300"
              style={{ width: `${run.progress.total === 0 ? 0 : (run.progress.done / run.progress.total) * 100}%` }}
            />
          </div>
        </div>
      </div>

      <div className="glass overflow-hidden p-0">
        <div className="border-b border-line px-5 pb-3 pt-4">
          <h2 className="text-[16px] font-semibold text-ink">Results matrix</h2>
          {active && <p className="mt-0.5 text-[12.5px] text-muted">Refreshing live - one task at a time.</p>}
        </div>
        {run.results.length === 0 ? (
          <p className="px-5 py-6 text-center text-[13px] text-muted">
            {active ? "The first task is being attempted..." : "No results were recorded for this run."}
          </p>
        ) : (
          <div className="overflow-x-auto pb-2">
            <table className="w-full min-w-[720px] text-left text-[13px]">
              <thead>
                <tr className="border-b border-line">
                  <th className="py-2 pl-5 pr-4 font-medium"><span className="micro-label">#</span></th>
                  <th className="py-2 pr-4 font-medium"><span className="micro-label">Task</span></th>
                  <th className="py-2 pr-4 font-medium"><span className="micro-label">Topic</span></th>
                  <th className="py-2 pr-4 font-medium"><span className="micro-label">Difficulty</span></th>
                  <th className="py-2 pr-4 font-medium"><span className="micro-label">Result</span></th>
                  <th className="py-2 pr-4 text-right font-medium"><span className="micro-label">Tests</span></th>
                  <th className="py-2 pr-4 text-right font-medium"><span className="micro-label">Score</span></th>
                  <th className="py-2 pr-5 text-right font-medium"><span className="micro-label">Time</span></th>
                </tr>
              </thead>
              <tbody>
                {run.results.map((r, i) => (
                  <ResultRow key={r.id} result={r} index={i} findTask={lookup} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
