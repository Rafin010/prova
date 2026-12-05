import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Search } from "lucide-react";
import { api } from "../../lib/api";
import type { StudentTask } from "../../lib/types";
import { Reveal } from "../../components/Reveal";
import { SkeletonCard } from "../../components/SkeletonCard";
import { EmptyState } from "../../components/EmptyState";
import { difficultyBadgeClass } from "../../lib/utils";

const DIFFICULTIES = ["Easy", "Medium", "Hard"];

export function BrowseTasks() {
  const [params, setParams] = useSearchParams();
  const [tasks, setTasks] = useState<StudentTask[] | null>(null);
  const [failed, setFailed] = useState(false);
  const q = params.get("q") ?? "";
  const topic = params.get("topic") ?? "";
  const difficulty = params.get("difficulty") ?? "";

  useEffect(() => {
    setTasks(null);
    api
      .studentTasks({ q, topic, difficulty })
      .then((r) => setTasks(r.items))
      .catch(() => setFailed(true));
  }, [q, topic, difficulty]);

  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  // topic filter options come from the tasks actually returned by the API
  const topics = Array.from(new Set((tasks ?? []).map((t) => t.topic))).sort();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[22px] font-semibold tracking-tight text-ink">Browse Tasks</h1>
        <p className="mt-1 text-[13.5px] text-muted">
          Only Verified tasks appear here. Reference solutions and hidden tests are never shown.
        </p>
      </div>

      <div className="glass flex flex-col gap-3 p-4 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            value={q}
            onChange={(e) => update("q", e.target.value)}
            placeholder="Search tasks..."
            aria-label="Search tasks"
            className="input pl-9"
          />
        </div>
        <div className="flex gap-2">
          <select value={topic} onChange={(e) => update("topic", e.target.value)} aria-label="Filter by topic" className="input">
            <option value="">All topics</option>
            {topics.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
          <div className="flex overflow-hidden rounded-control border border-line" role="group" aria-label="Filter by difficulty">
            <button
              type="button"
              onClick={() => update("difficulty", "")}
              className={`px-3 py-2 text-[13px] font-medium ${difficulty === "" ? "bg-primary text-white" : "bg-surface text-body hover:bg-canvas"}`}
            >
              All
            </button>
            {DIFFICULTIES.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => update("difficulty", d)}
                className={`px-3 py-2 text-[13px] font-medium ${difficulty === d ? "bg-primary text-white" : "bg-surface text-body hover:bg-canvas"}`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>
      </div>

      {failed ? (
        <div className="glass p-8 text-center">
          <p className="text-body">Could not load tasks.</p>
          <button className="btn-ghost mt-3" onClick={() => window.location.reload()}>
            Retry
          </button>
        </div>
      ) : tasks === null ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : tasks.length === 0 ? (
        <EmptyState
          title="No verified tasks match"
          description="Try clearing the search or filters. New verified tasks appear here as the factory produces them."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tasks.map((t, i) => (
            <Reveal key={t.id} delayMs={(i % 3) * 80}>
              <Link to={`/student/tasks/${t.id}`} className="glass card-hover flex h-full flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-[14.5px] font-semibold leading-snug text-ink">{t.title}</h2>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${difficultyBadgeClass(t.difficulty)}`}>
                    {t.difficulty}
                  </span>
                </div>
                <p className="mt-2 line-clamp-3 flex-1 text-[12.5px] leading-relaxed text-muted">{t.statement}</p>
                <div className="mt-3 flex items-center justify-between text-[12px] text-muted">
                  <span>{t.topic}</span>
                  {t.myBestScore != null ? (
                    <span className="font-semibold text-primary">Best {t.myBestScore}%</span>
                  ) : (
                    <span>{t.language}</span>
                  )}
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      )}
    </div>
  );
}
