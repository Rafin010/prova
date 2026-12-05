import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, Check, Search, X, SlidersHorizontal } from "lucide-react";
import { api } from "../../lib/api";
import type { BrowseFacets, StudentTask } from "../../lib/types";
import { Reveal } from "../../components/Reveal";
import { SkeletonCard } from "../../components/SkeletonCard";
import { EmptyState } from "../../components/EmptyState";
import { Popup, PopupRow } from "../../components/Popup";
import { LanguageLabel, LanguageLogo, LANGUAGES } from "../../components/LanguageLogo";
import { ProfileSwitcher } from "../../components/ProfileSwitcher";
import { useProfiles } from "../../lib/profiles";
import { cx, difficultyBadgeClass } from "../../lib/utils";

// Part 3: /student/browse with custom filter popups (no native selects),
// official language logos, URL-synced state and professional task cards.

const DIFFICULTY_DOT: Record<string, string> = {
  Easy: "bg-[#1E7D46]",
  Medium: "bg-[#B97E10]",
  Hard: "bg-[#C93A3A]",
};

const STATUS_LABEL: Record<string, string> = {
  not_attempted: "Not attempted",
  attempted: "Attempted",
  solved: "Solved",
};

const SORTS = [
  { value: "newest", label: "Newest" },
  { value: "easiest", label: "Easiest first" },
  { value: "hardest", label: "Hardest first" },
  { value: "most_attempted", label: "Most attempted" },
] as const;

type Filters = {
  q: string;
  topic: string;
  difficulty: string;
  language: string;
  status: string;
  sort: string;
};

const FILTER_KEYS: Array<keyof Filters> = ["topic", "difficulty", "language", "status"];

function TaskCard({ t }: { t: StudentTask }) {
  const status = t.status ?? (t.myBestScore != null ? "attempted" : "not_attempted");
  return (
    <Link
      to={`/student/tasks/${t.id}`}
      className="card-hover flex h-full flex-col rounded-[14px] border border-line bg-surface p-[18px] transition-all duration-150 hover:border-primary/40"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5 text-[12.5px] font-medium text-body">
          <LanguageLogo name={t.language} />
          <span className="truncate">{t.language}</span>
        </span>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${difficultyBadgeClass(t.difficulty)}`}>
          {t.difficulty}
        </span>
      </div>
      <h2 className="mt-2.5 line-clamp-2 text-[16px] font-semibold leading-snug text-ink">{t.title}</h2>
      <p className="mt-1.5 line-clamp-3 flex-1 text-[13.5px] leading-relaxed text-muted">{t.statement}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-[11.5px] text-muted">
        <span className="rounded-full border border-line px-2 py-0.5">{t.topic}</span>
        {typeof t.totalTests === "number" && <span>{t.totalTests} tests</span>}
      </div>
      <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
        {status === "solved" ? (
          <span className="flex items-center gap-1.5 text-[12.5px] font-semibold text-success">
            <Check size={13} /> Solved
          </span>
        ) : status === "attempted" ? (
          <span className="text-[12.5px] font-semibold text-primary">Best: {t.myBestScore}%</span>
        ) : (
          <span className="text-[12.5px] text-muted">Not attempted</span>
        )}
        <span className="flex items-center gap-1 text-[12.5px] font-semibold text-primary">
          Solve
          <ArrowRight size={13} />
        </span>
      </div>
    </Link>
  );
}

export function BrowseTasks() {
  const [params, setParams] = useSearchParams();
  const { active, loading: profilesLoading } = useProfiles();

  const [tasks, setTasks] = useState<StudentTask[] | null>(null);
  const [facets, setFacets] = useState<BrowseFacets | null>(null);
  const [total, setTotal] = useState(0);
  const [failed, setFailed] = useState(false);
  const [searchDraft, setSearchDraft] = useState(params.get("q") ?? "");
  const profileIdRef = useRef<string | null>(null);

  const filters = useMemo<Filters>(
    () => ({
      q: params.get("q") ?? "",
      topic: params.get("topic") ?? "",
      difficulty: params.get("difficulty") ?? "",
      language: params.get("language") ?? "",
      status: params.get("status") ?? "",
      sort: params.get("sort") ?? "newest",
    }),
    [params]
  );

  const setFilter = (key: keyof Filters, value: string) => {
    const next = new URLSearchParams(params);
    if (value && !(key === "sort" && value === "newest")) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: false });
  };

  // Part 3.2: when there are no URL filters, the active profile's preferred
  // difficulty pre-applies - on first load and whenever the profile switches.
  const lastProfileForFallback = useRef<string | null>(null);
  useEffect(() => {
    if (profilesLoading || !active) return;
    if (lastProfileForFallback.current === active.id) return;
    lastProfileForFallback.current = active.id;
    if (!params.toString() && active.preferredDifficulty !== "Any") {
      const next = new URLSearchParams(params);
      next.set("difficulty", active.preferredDifficulty);
      setParams(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profilesLoading, active?.id]);

  // debounced search: typing updates the draft, then the URL
  useEffect(() => {
    const t = window.setTimeout(() => {
      if (searchDraft !== (params.get("q") ?? "")) {
        setFilter("q", searchDraft.trim());
      }
    }, 350);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchDraft]);

  // keep the draft in sync when the URL q changes from outside (Back button)
  useEffect(() => {
    setSearchDraft(params.get("q") ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.get("q")]);

  // fetch whenever filters or the active profile change
  const queryKey = `${filters.q}|${filters.topic}|${filters.difficulty}|${filters.language}|${filters.status}|${filters.sort}|${active?.id ?? ""}`;
  const [lastQueryKey, setLastQueryKey] = useState("");
  useEffect(() => {
    let alive = true;
    setFailed(false);
    if (lastQueryKey === queryKey && tasks !== null) return;
    setLastQueryKey(queryKey);
    setTasks(null);
    api
      .studentTasks({
        q: filters.q || undefined,
        topic: filters.topic || undefined,
        difficulty: filters.difficulty || undefined,
        language: filters.language || undefined,
        status: filters.status || undefined,
        sort: filters.sort,
        profileId: active?.id,
      })
      .then((r) => {
        if (!alive) return;
        setTasks(r.items);
        setFacets(r.facets);
        setTotal(r.total);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryKey]);

  const activeChips = FILTER_KEYS.filter((k) => filters[k]).map((k) => ({
    key: k,
    value: filters[k],
    label:
      k === "topic" ? "Topic" : k === "difficulty" ? "Difficulty" : k === "language" ? "Language" : "Status",
  }));
  const anyFilter = filters.q || activeChips.length > 0;

  const languages = useMemo(() => {
    const present = facets ? Object.keys(facets.language) : [];
    return LANGUAGES.filter((l) => present.includes(l.name));
  }, [facets]);

  return (
    <div className="space-y-5">
      {/* header row with the profile switcher on the right */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-ink">Browse Tasks</h1>
          <p className="mt-1 text-[13.5px] text-muted">
            Only Verified tasks appear here. Reference solutions and hidden tests are never shown.
          </p>
        </div>
        <ProfileSwitcher />
      </div>

      {/* active profile stats strip: real numbers from stored attempts */}
      {active && (
        <div className="glass flex flex-wrap items-center gap-x-6 gap-y-1.5 px-4 py-2.5 text-[12.5px] text-muted">
          <span className="font-semibold text-ink">{active.name}</span>
          <span>
            Attempted <b className="text-ink">{active.stats.attempted}</b>
          </span>
          <span>
            Solved <b className="text-ink">{active.stats.solved}</b>
          </span>
          <span>
            Average score{" "}
            <b className="text-ink">
              {active.stats.averageScore != null ? `${active.stats.averageScore}%` : "-"}
            </b>
          </span>
          {active.stats.attempted === 0 && <span className="text-primary">Solve your first task below.</span>}
        </div>
      )}

      {/* search + filter bar */}
      <div className="glass flex flex-col gap-3 p-4">
        <div className="flex flex-col gap-3 md:flex-row">
          <div className="relative flex-1">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
              placeholder="Search title and statement..."
              aria-label="Search tasks"
              className="input pl-9"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {/* difficulty */}
            <Popup label="Difficulty" value={filters.difficulty || "All"} active={!!filters.difficulty}>
              {(close) => (
                <>
                  {["", "Easy", "Medium", "Hard"].map((d) => (
                    <PopupRow
                      key={d || "all"}
                      selected={filters.difficulty === d}
                      onClick={() => {
                        setFilter("difficulty", d);
                        close();
                      }}
                    >
                      <span className={cx("h-2.5 w-2.5 shrink-0 rounded-full", d ? DIFFICULTY_DOT[d] : "bg-[#65676B]")} />
                      <span className="flex-1">{d || "All difficulties"}</span>
                      <span className="font-mono text-[11.5px] text-muted">
                        {d ? facets?.difficulty[d] ?? 0 : total}
                      </span>
                      {filters.difficulty === d && <Check size={13} className="text-primary" />}
                    </PopupRow>
                  ))}
                </>
              )}
            </Popup>
            {/* language */}
            <Popup label="Language" value={filters.language || "All"} active={!!filters.language}>
              {(close) => (
                <>
                  <PopupRow
                    selected={!filters.language}
                    onClick={() => {
                      setFilter("language", "");
                      close();
                    }}
                  >
                    <span className="flex-1">All languages</span>
                    <span className="font-mono text-[11.5px] text-muted">{total}</span>
                    {!filters.language && <Check size={13} className="text-primary" />}
                  </PopupRow>
                  {languages.map((l) => (
                    <PopupRow
                      key={l.name}
                      selected={filters.language === l.name}
                      onClick={() => {
                        setFilter("language", l.name);
                        close();
                      }}
                    >
                      <LanguageLogo name={l.name} />
                      <span className="flex-1">{l.name}</span>
                      <span className="font-mono text-[11.5px] text-muted">{facets?.language[l.name] ?? 0}</span>
                      {filters.language === l.name && <Check size={13} className="text-primary" />}
                    </PopupRow>
                  ))}
                </>
              )}
            </Popup>
            {/* topic */}
            <Popup label="Topic" value={filters.topic || "All"} active={!!filters.topic}>
              {(close) => (
                <>
                  <PopupRow
                    selected={!filters.topic}
                    onClick={() => {
                      setFilter("topic", "");
                      close();
                    }}
                  >
                    <span className="flex-1">All topics</span>
                    <span className="font-mono text-[11.5px] text-muted">{total}</span>
                    {!filters.topic && <Check size={13} className="text-primary" />}
                  </PopupRow>
                  {(facets ? Object.keys(facets.topic).sort() : []).map((tp) => (
                    <PopupRow
                      key={tp}
                      selected={filters.topic === tp}
                      onClick={() => {
                        setFilter("topic", tp);
                        close();
                      }}
                    >
                      <span className="flex-1">{tp}</span>
                      <span className="font-mono text-[11.5px] text-muted">{facets?.topic[tp] ?? 0}</span>
                      {filters.topic === tp && <Check size={13} className="text-primary" />}
                    </PopupRow>
                  ))}
                </>
              )}
            </Popup>
            {/* status (relative to the active profile) */}
            <Popup label="Status" value={STATUS_LABEL[filters.status] || "All"} active={!!filters.status}>
              {(close) => (
                <>
                  <PopupRow
                    selected={!filters.status}
                    onClick={() => {
                      setFilter("status", "");
                      close();
                    }}
                  >
                    <span className="flex-1">All statuses</span>
                    <span className="font-mono text-[11.5px] text-muted">{total}</span>
                    {!filters.status && <Check size={13} className="text-primary" />}
                  </PopupRow>
                  {(["not_attempted", "attempted", "solved"] as const).map((s) => (
                    <PopupRow
                      key={s}
                      selected={filters.status === s}
                      onClick={() => {
                        setFilter("status", s);
                        close();
                      }}
                    >
                      <span className="flex-1">{STATUS_LABEL[s]}</span>
                      <span className="font-mono text-[11.5px] text-muted">{facets?.status[s] ?? 0}</span>
                      {filters.status === s && <Check size={13} className="text-primary" />}
                    </PopupRow>
                  ))}
                </>
              )}
            </Popup>
            {/* sort */}
            <Popup label="Sort" value={SORTS.find((s) => s.value === filters.sort)?.label ?? "Newest"}>
              {(close) => (
                <>
                  {SORTS.map((s) => (
                    <PopupRow
                      key={s.value}
                      selected={filters.sort === s.value}
                      onClick={() => {
                        setFilter("sort", s.value);
                        close();
                      }}
                    >
                      <SlidersHorizontal size={13} className="shrink-0 text-muted" />
                      <span className="flex-1">{s.label}</span>
                      {filters.sort === s.value && <Check size={13} className="text-primary" />}
                    </PopupRow>
                  ))}
                </>
              )}
            </Popup>
          </div>
        </div>

        {/* removable chips + clear all */}
        {(activeChips.length > 0 || filters.q) && (
          <div className="flex flex-wrap items-center gap-2">
            {filters.q && (
              <button
                type="button"
                onClick={() => {
                  setSearchDraft("");
                  setFilter("q", "");
                }}
                className="flex items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-1 text-[12px] font-medium text-primary"
              >
                Search: {filters.q}
                <X size={12} />
              </button>
            )}
            {activeChips.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => setFilter(c.key, "")}
                className="flex items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-1 text-[12px] font-medium text-primary"
              >
                {c.label}: {c.value}
                <X size={12} />
              </button>
            ))}
            {activeChips.length >= 2 && (
              <button
                type="button"
                onClick={() => {
                  const next = new URLSearchParams();
                  if (filters.q) next.set("q", filters.q);
                  if (filters.sort && filters.sort !== "newest") next.set("sort", filters.sort);
                  setParams(next, { replace: false });
                }}
                className="text-[12px] font-medium text-muted underline-offset-2 hover:text-primary hover:underline"
              >
                Clear all
              </button>
            )}
          </div>
        )}
      </div>

      <p className="text-[12.5px] text-muted">
        {tasks === null ? "Loading tasks..." : `Showing ${tasks.length} of ${total} tasks`}
        {active ? ` for profile ${active.name}` : ""}
      </p>

      {failed ? (
        <div className="glass p-8 text-center">
          <p className="text-body">Could not load tasks.</p>
          <button
            className="btn-ghost mt-3"
            onClick={() => {
              setLastQueryKey("");
              setFailed(false);
            }}
          >
            Retry
          </button>
        </div>
      ) : tasks === null ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : tasks.length === 0 ? (
        <>
          <EmptyState
            title="No verified tasks match"
            description={
              anyFilter
                ? "Try clearing the search or the active filters."
                : "New verified tasks appear here as the factory produces them."
            }
          />
          {anyFilter && (
            <div className="-mt-2 text-center">
              <button
                type="button"
                onClick={() => {
                  setSearchDraft("");
                  setParams(new URLSearchParams(), { replace: false });
                }}
                className="btn-primary"
              >
                Clear filters
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {tasks.map((t, i) => (
            <Reveal key={t.id} delayMs={(i % 3) * 80}>
              <TaskCard t={t} />
            </Reveal>
          ))}
        </div>
      )}
    </div>
  );
}
