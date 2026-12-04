import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Link } from "react-router-dom";
import { Download } from "lucide-react";
import { api } from "../lib/api";
import { DIFFICULTIES, TOPICS, type TaskListItem } from "../lib/types";
import { TaskCard } from "../components/TaskCard";
import { Select } from "../components/Select";
import { EmptyState } from "../components/EmptyState";
import { useToast } from "../components/Toast";
import { cx } from "../lib/utils";

const STATUS_OPTIONS = ["All", "Verified", "Failed", "Duplicate"] as const;

function SkeletonGrid() {
  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="glass space-y-3 p-5">
          <div className="skeleton h-4 w-3/4" />
          <div className="skeleton h-3 w-1/4" />
          <div className="flex gap-2">
            <div className="skeleton h-5 w-16 rounded-full" />
            <div className="skeleton h-5 w-16 rounded-full" />
          </div>
          <div className="skeleton h-3 w-full" />
        </div>
      ))}
    </div>
  );
}

export function Library() {
  const [params, setParams] = useSearchParams();
  const [items, setItems] = useState<TaskListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [slowLoad, setSlowLoad] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const { toast } = useToast();

  const search = params.get("search") ?? "";
  const topic = params.get("topic") ?? "";
  const difficulty = params.get("difficulty") ?? "";
  const status = params.get("status") ?? "";
  const mine = params.get("mine") === "1";
  const [searchInput, setSearchInput] = useState(search);

  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      if (searchInput.trim() !== search) setParam("search", searchInput);
    }, 350);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  useEffect(() => {
    let alive = true;
    const t = window.setTimeout(() => alive && setSlowLoad(true), 250);
    setLoading(true);
    api
      .listTasks({
        search: search || undefined,
        topic: topic || undefined,
        difficulty: difficulty || undefined,
        status: status || undefined,
        mine: mine || undefined,
        limit: 60,
      })
      .then((r) => {
        if (!alive) return;
        setItems(r.items);
        setTotal(r.total);
        setHasLoaded(true);
      })
      .catch((e) => alive && toast("error", e.message))
      .finally(() => {
        if (!alive) return;
        window.clearTimeout(t);
        setSlowLoad(false);
        setLoading(false);
      });
    return () => {
      alive = false;
      window.clearTimeout(t);
    };
  }, [search, topic, difficulty, status, mine, toast]);

  const showSkeleton = useMemo(
    () => loading && (!hasLoaded || slowLoad),
    [loading, slowLoad, hasLoaded]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[24px] font-semibold tracking-tight text-ink">Task Library</h1>
          <p className="mt-1 text-[14px] text-muted">
            {total} task{total === 1 ? "" : "s"} in the factory library.
          </p>
          {/* D.6: ownership filter. Seed tasks belong to no user and show under All. */}
          <div className="mt-2 inline-flex rounded-[10px] border border-line bg-surface p-0.5" role="group" aria-label="Task ownership filter">
            {(["all", "mine"] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={m === "mine" ? mine : !mine}
                onClick={() => setParam("mine", m === "mine" ? "1" : "")}
                className={cx(
                  "rounded-[8px] px-3 py-1 text-[12.5px] font-medium transition-colors duration-[120ms]",
                  (m === "mine") === mine ? "bg-primary text-white" : "text-body hover:text-ink"
                )}
              >
                {m === "all" ? "All tasks" : "My tasks"}
              </button>
            ))}
          </div>
        </div>
        <a href={api.exportLibraryUrl} download className="btn-ghost">
          <Download size={15} />
          Export Library (JSON)
        </a>
      </div>

      {/* relative z-10: backdrop-filter on glass cards creates stacking contexts,
          so this bar (and its select dropdowns) must be elevated above the grid */}
      <div className="glass relative z-10 flex flex-wrap items-center gap-3 p-4">
        <input
          className="input max-w-xs"
          placeholder="Search title or statement..."
          value={searchInput}
          aria-label="Search tasks"
          onChange={(e) => setSearchInput(e.target.value)}
        />
        <Select
          className="w-44"
          ariaLabel="Filter by topic"
          value={topic}
          onChange={(v) => setParam("topic", v)}
          options={[
            { value: "", label: "All topics" },
            ...TOPICS.map((t) => ({ value: t, label: t })),
          ]}
        />
        <Select
          className="w-40"
          ariaLabel="Filter by difficulty"
          value={difficulty}
          onChange={(v) => setParam("difficulty", v)}
          options={[
            { value: "", label: "All difficulties" },
            ...DIFFICULTIES.map((d) => ({ value: d, label: d })),
          ]}
        />
        <Select
          className="w-36"
          ariaLabel="Filter by status"
          value={status}
          onChange={(v) => setParam("status", v)}
          options={STATUS_OPTIONS.map((s) => ({
            value: s === "All" ? "" : s,
            label: s === "All" ? "All statuses" : s,
          }))}
        />
        <span className="ml-auto text-[12.5px] text-muted">
          {loading ? "Loading..." : `${items.length} shown`}
        </span>
      </div>

      {showSkeleton ? (
        <SkeletonGrid />
      ) : items.length === 0 ? (
        <EmptyState
          title="No tasks match"
          description="Adjust the filters or generate a new task to grow the library."
          action={
            <Link to="/generate" className="btn-primary">
              Generate a task
            </Link>
          }
        />
      ) : (
        <div
          className={cx(
            "grid grid-cols-1 gap-5 transition-opacity duration-200 md:grid-cols-2 xl:grid-cols-3",
            loading && "opacity-60"
          )}
        >
          {items.map((t, i) => (
            <div
              key={t.id}
              style={{ animationDelay: `${Math.min(i, 12) * 30}ms` }}
              className="animate-[fadeUp_160ms_ease-out_both]"
            >
              <TaskCard task={t} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
