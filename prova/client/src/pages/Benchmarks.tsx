import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Play, Trophy, Loader2, X, Search, RotateCcw } from "lucide-react";
import { api } from "../lib/api";
import type { BenchmarkData, BenchmarkSolver, TaskListItem } from "../lib/types";
import { TOPICS, DIFFICULTIES } from "../lib/types";
import { useToast } from "../components/Toast";
import { EmptyState } from "../components/EmptyState";
import { formatDateTime } from "../lib/utils";
import { cx } from "../lib/utils";

type SortKey = "name" | "tasks_attempted" | "tasks_passed" | "pass_at_1" | "mean_score" | "mean_duration_ms";

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  queued: { label: "Queued", cls: "bg-line text-body" },
  running: { label: "Running", cls: "bg-warning/12 text-warning" },
  completed: { label: "Completed", cls: "bg-success/12 text-success" },
  failed: { label: "Failed", cls: "bg-danger/12 text-danger" },
  cancelled: { label: "Cancelled", cls: "bg-line text-muted" },
};

function ScoreBar({ score }: { score: number }) {
  return (
    <div className="flex items-center justify-end gap-2">
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-line">
        <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, score)}%` }} />
      </div>
      <span className="w-9 text-right font-mono text-[12.5px] text-ink">{score}%</span>
    </div>
  );
}

function RunBuilderModal({
  solvers,
  onClose,
  onStarted,
}: {
  solvers: Array<{ id: string; name: string; type: string }>;
  onClose: () => void;
  onStarted: () => void;
}) {
  const [tasks, setTasks] = useState<TaskListItem[] | null>(null);
  const [search, setSearch] = useState("");
  const [topic, setTopic] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [solverId, setSolverId] = useState(solvers[0]?.id ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    api
      .listTasks({ status: "Verified", limit: 200 })
      .then((r) => setTasks(r.items))
      .catch((e) => {
        setError(e instanceof Error ? e.message : "Could not load tasks");
        setTasks([]);
      });
  }, []);

  const filtered = useMemo(() => {
    if (!tasks) return [];
    const s = search.toLowerCase();
    return tasks.filter(
      (t) =>
        (!topic || t.topic === topic) &&
        (!difficulty || t.difficulty === difficulty) &&
        (!s || t.title.toLowerCase().includes(s) || t.id.toLowerCase().includes(s))
    );
  }, [tasks, search, topic, difficulty]);

  const allFilteredSelected = filtered.length > 0 && filtered.every((t) => selected.has(t.id));

  const toggleAll = () => {
    const next = new Set(selected);
    if (allFilteredSelected) filtered.forEach((t) => next.delete(t.id));
    else filtered.forEach((t) => next.add(t.id));
    setSelected(next);
  };

  const start = async () => {
    if (!solverId) {
      setError("Pick a solver");
      return;
    }
    if (selected.size === 0) {
      setError("Select at least one task");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const run = await api.startEvalRun({ solverId, taskIds: [...selected] });
      toast("success", "Evaluation started");
      onStarted();
      onClose();
      navigate(`/benchmarks/${run.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start the run");
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="New evaluation"
      onClick={onClose}
    >
      <div className="glass flex max-h-[85vh] w-full max-w-xl flex-col p-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-[16px] font-semibold text-ink">New evaluation</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="flex h-7 w-7 items-center justify-center rounded-control text-muted hover:bg-line/50 hover:text-ink"
          >
            <X size={15} />
          </button>
        </div>
        {error && <p className="mt-3 text-[12.5px] text-danger">{error}</p>}

        <div className="mt-4">
          <label htmlFor="run-solver" className="micro-label mb-1.5 block">Solver</label>
          <select id="run-solver" value={solverId} onChange={(e) => setSolverId(e.target.value)} className="input">
            {solvers.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>

        <div className="mt-4">
          <span className="micro-label mb-1.5 block">Tasks (Verified only)</span>
          <div className="flex flex-wrap gap-2">
            <div className="relative min-w-[160px] flex-1">
              <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search tasks..."
                className="input py-1.5 pl-8 text-[13px]"
              />
            </div>
            <select value={topic} onChange={(e) => setTopic(e.target.value)} className="input w-auto py-1.5 text-[13px]">
              <option value="">All topics</option>
              {TOPICS.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} className="input w-auto py-1.5 text-[13px]">
              <option value="">All difficulty</option>
              {DIFFICULTIES.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
        </div>

        <div className="mt-3 min-h-[180px] flex-1 overflow-y-auto rounded-control border border-line">
          {tasks === null ? (
            <div className="space-y-2 p-3">
              {Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton h-8 rounded-control" />)}
            </div>
          ) : filtered.length === 0 ? (
            <p className="p-4 text-center text-[13px] text-muted">No Verified tasks match these filters.</p>
          ) : (
            <ul className="divide-y divide-line/60">
              <li>
                <label className="flex cursor-pointer items-center gap-2.5 bg-canvas/60 px-3 py-2 text-[13px] font-medium text-ink">
                  <input type="checkbox" checked={allFilteredSelected} onChange={toggleAll} />
                  Select all shown ({filtered.length})
                </label>
              </li>
              {filtered.map((t) => (
                <li key={t.id}>
                  <label className="flex cursor-pointer items-center gap-2.5 px-3 py-2 text-[13px] text-body hover:bg-canvas/60">
                    <input
                      type="checkbox"
                      checked={selected.has(t.id)}
                      onChange={() => {
                        const next = new Set(selected);
                        if (next.has(t.id)) next.delete(t.id);
                        else next.add(t.id);
                        setSelected(next);
                      }}
                    />
                    <span className="flex-1 truncate">{t.title}</span>
                    <span className="text-[11.5px] text-muted">{t.topic} - {t.difficulty}</span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between gap-3">
          <p className="text-[12.5px] text-muted">{selected.size} task{selected.size === 1 ? "" : "s"} selected</p>
          <div className="flex gap-2">
            <button onClick={onClose} className="btn-ghost px-3 py-1.5 text-[13px]">Cancel</button>
            <button onClick={start} disabled={busy || selected.size === 0} className="btn-primary px-4 py-1.5 text-[13px]">
              {busy ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />}
              Start evaluation
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Benchmarks() {
  const [data, setData] = useState<BenchmarkData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>("pass_at_1");
  const [builderOpen, setBuilderOpen] = useState(false);
  const [builders, setBuilders] = useState<Array<{ id: string; name: string; type: string }> | null>(null);
  const [demoBusy, setDemoBusy] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();

  const load = () => {
    setLoadError(null);
    api
      .benchmarks()
      .then(setData)
      .catch((e) => setLoadError(e instanceof Error ? e.message : "Could not load benchmarks"));
    api
      .listSolvers()
      .then((s) => setBuilders(s.map((x) => ({ id: x.id, name: x.name, type: x.type }))))
      .catch(() => setBuilders([]));
  };

  useEffect(load, []); // eslint-disable-line react-hooks/exhaustive-deps

  const sorted = useMemo(() => {
    if (!data) return [];
    const list = [...data.solvers];
    list.sort((a, b) => {
      if (sortKey === "name") return a.name.localeCompare(b.name);
      const av = a[sortKey] ?? -1;
      const bv = b[sortKey] ?? -1;
      if (typeof av === "string" || typeof bv === "string") return 0;
      return (bv as number) - (av as number);
    });
    return list;
  }, [data, sortKey]);

  const runDemo = async () => {
    if (!builders || builders.length === 0) return;
    const naive = builders.find((s) => s.type === "naive");
    if (!naive) return;
    setDemoBusy(true);
    try {
      // C.7: one Easy, one Medium, one Hard Verified task - a real run with honest low scores.
      const res = await api.listTasks({ status: "Verified", limit: 200 });
      const unique = [...new Set(
        (["Easy", "Medium", "Hard"] as const)
          .map((d) => res.items.find((t) => t.difficulty === d))
          .filter((t): t is TaskListItem => Boolean(t))
          .map((t) => t.id)
      )];
      if (unique.length === 0) {
        toast("error", "No Verified tasks available for the demo run");
        setDemoBusy(false);
        return;
      }
      const run = await api.startEvalRun({ solverId: naive.id, taskIds: unique });
      toast("success", "Demo evaluation started");
      setBuilderOpen(false);
      navigate(`/benchmarks/${run.id}`);
    } catch (err) {
      toast("error", err instanceof Error ? err.message : "Could not start the demo run");
      setDemoBusy(false);
    }
  };

  const th = (key: SortKey, label: string, align: "left" | "right" = "right") => (
    <th className={cx("py-2 pr-4 font-medium", align === "right" && "text-right")}>
      <button
        onClick={() => setSortKey(key)}
        className={cx("micro-label hover:text-ink", sortKey === key && "text-primary")}
      >
        {label}
      </button>
    </th>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[24px] font-semibold tracking-tight text-ink">Benchmarks</h1>
          <p className="mt-1 text-[14px] text-muted">
            Solvers attempt tasks blind; the sandbox scores every attempt.
          </p>
        </div>
        <button
          className="btn-primary"
          onClick={() => (builders && builders.length > 0 ? setBuilderOpen(true) : toast("error", "No solvers available"))}
        >
          <Play size={16} />
          New evaluation
        </button>
      </div>

      {loadError ? (
        <EmptyState
          title="Could not load benchmarks"
          description={loadError}
          action={<button className="btn-primary" onClick={load}>Retry</button>}
        />
      ) : data === null ? (
        <div className="space-y-5">
          <div className="skeleton h-48 rounded-card" />
          <div className="skeleton h-64 rounded-card" />
        </div>
      ) : (
        <>
          {/* leaderboard */}
          <div className="glass overflow-hidden p-0">
            <div className="border-b border-line px-5 pb-3 pt-4">
              <h2 className="flex items-center gap-2 text-[16px] font-semibold text-ink">
                <Trophy size={16} className="text-primary" />
                Leaderboard
              </h2>
            </div>
            {sorted.length === 0 || sorted.every((s) => s.tasks_attempted === 0) ? (
              <div className="p-6">
                <EmptyState
                  title="No evaluation results yet"
                  description="Run the demo evaluation: the Naive baseline takes on three seed tasks (Easy, Medium, Hard) and the sandbox scores it live. It will honestly score low - that is the point: these tests are hard to fool."
                  action={
                    <button className="btn-primary" onClick={runDemo} disabled={demoBusy}>
                      {demoBusy ? <Loader2 size={15} className="animate-spin" /> : <Play size={15} />}
                      Run demo evaluation
                    </button>
                  }
                />
              </div>
            ) : (
              <div className="overflow-x-auto px-5 pb-4">
                <table className="w-full min-w-[640px] text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-line">
                      {th("name", "Solver", "left")}
                      {th("tasks_attempted", "Tasks")}
                      {th("tasks_passed", "Passed")}
                      {th("pass_at_1", "Pass@1")}
                      {th("mean_score", "Mean score")}
                      {th("mean_duration_ms", "Avg time")}
                    </tr>
                  </thead>
                  <tbody>
                    {sorted.map((s) => (
                      <tr key={s.id} className="border-b border-line/60 last:border-0 hover:bg-white/50">
                        <td className="py-2.5 pr-4">
                          <p className="font-medium text-ink">{s.name}</p>
                          <p className="text-[11.5px] text-muted">
                            {s.type === "llm" ? s.model ?? "LLM" : s.type === "naive" ? "offline baseline" : "manual"}
                          </p>
                        </td>
                        <td className="py-2.5 pr-4 text-right font-mono text-body">{s.tasks_attempted}</td>
                        <td className="py-2.5 pr-4 text-right font-mono text-body">{s.tasks_passed}</td>
                        <td className="py-2.5 pr-4 text-right font-mono text-body">
                          {s.pass_at_1 == null ? "-" : `${s.pass_at_1}%`}
                        </td>
                        <td className="py-2.5 pr-4">
                          {s.mean_score == null ? (
                            <p className="text-right font-mono text-muted">-</p>
                          ) : (
                            <ScoreBar score={s.mean_score} />
                          )}
                        </td>
                        <td className="py-2.5 text-right font-mono text-muted">
                          {s.mean_duration_ms == null ? "-" : `${(s.mean_duration_ms / 1000).toFixed(1)}s`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* runs list */}
          <div className="glass overflow-hidden p-0">
            <div className="border-b border-line px-5 pb-3 pt-4">
              <h2 className="text-[16px] font-semibold text-ink">Evaluation runs</h2>
            </div>
            {data.runs.length === 0 ? (
              <p className="px-5 py-6 text-center text-[13px] text-muted">No runs yet.</p>
            ) : (
              <div className="overflow-x-auto px-5 pb-4">
                <table className="w-full min-w-[640px] text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-line">
                      <th className="py-2 pr-4 font-medium"><span className="micro-label">Date</span></th>
                      <th className="py-2 pr-4 font-medium"><span className="micro-label">Solver</span></th>
                      <th className="py-2 pr-4 font-medium"><span className="micro-label">Author</span></th>
                      <th className="py-2 pr-4 text-right font-medium"><span className="micro-label">Tasks</span></th>
                      <th className="py-2 pr-4 text-right font-medium"><span className="micro-label">Mean score</span></th>
                      <th className="py-2 pr-4 font-medium"><span className="micro-label">Status</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.runs.map((r) => (
                      <tr
                        key={r.id}
                        onClick={() => navigate(`/benchmarks/${r.id}`)}
                        className="cursor-pointer border-b border-line/60 last:border-0 hover:bg-white/50"
                      >
                        <td className="py-2.5 pr-4 text-muted">{formatDateTime(r.started_at)}</td>
                        <td className="py-2.5 pr-4 text-body">{r.solver_name}</td>
                        <td className="py-2.5 pr-4 text-muted">{r.author_name ?? "-"}</td>
                        <td className="py-2.5 pr-4 text-right font-mono text-body">
                          {r.tasks_attempted}/{r.tasks_total}
                        </td>
                        <td className="py-2.5 pr-4 text-right font-mono text-body">
                          {r.mean_score == null ? "-" : `${r.mean_score}%`}
                        </td>
                        <td className="py-2.5 pr-4">
                          <span className={cx("rounded-full px-2.5 py-0.5 text-[11.5px] font-medium", STATUS_BADGE[r.status].cls)}>
                            {STATUS_BADGE[r.status].label}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {builderOpen && builders && (
        <RunBuilderModal solvers={builders} onClose={() => setBuilderOpen(false)} onStarted={load} />
      )}
    </div>
  );
}
