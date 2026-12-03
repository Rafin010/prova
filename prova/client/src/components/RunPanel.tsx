import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Check,
  Factory,
  Pause,
  Play,
  Trash2,
  ArrowRight,
  Sparkles,
  AlertTriangle,
  Loader2,
} from "lucide-react";
import { cx } from "../lib/utils";
import type { GenerateRunResult, GenerationRun } from "../lib/types";
import { StatusBadge } from "./StatusBadge";
import { DifficultyBadge } from "./DifficultyBadge";

const STAGES = ["Input", "Problem", "Solution", "Tests", "Validation", "Quality Gates", "Packaging"];

function stageIndex(run: GenerationRun): number {
  if (run.stage === "done") return STAGES.length;
  const map: Record<string, number> = {
    queued: 0,
    problem: 1,
    solution: 2,
    tests: 3,
    validation: 4,
    duplicates: 5,
    packaging: 6,
  };
  return map[run.stage] ?? 0;
}

function VerticalStepper({ active, done }: { active: number; done: boolean }) {
  return (
    <ol className="space-y-0" aria-label="Pipeline stages">
      {STAGES.map((label, i) => {
        const isDone = done ? true : i < active;
        const isActive = !done && i === active;
        return (
          <li key={label} className="flex gap-3">
            <div className="flex flex-col items-center">
              <span
                className={cx(
                  "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[11px]",
                  isDone
                    ? "border-success bg-success/10 text-success"
                    : isActive
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-line bg-canvas text-muted"
                )}
              >
                {isDone ? (
                  <Check size={12} strokeWidth={3} />
                ) : isActive ? (
                  <span className="prova-pulse h-2 w-2 rounded-full bg-primary" />
                ) : (
                  <span className="h-1.5 w-1.5 rounded-full bg-line" />
                )}
              </span>
              {i < STAGES.length - 1 && (
                <span className={cx("w-px flex-1", isDone ? "bg-success/30" : "bg-line")} style={{ minHeight: 14 }} />
              )}
            </div>
            <span
              className={cx(
                "pb-3 text-[13.5px] leading-5",
                isDone ? "text-ink" : isActive ? "font-medium text-primary" : "text-muted"
              )}
            >
              {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function ResultCard({ result }: { result: GenerateRunResult }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className="glass p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-[14px] font-semibold text-ink">{result.title}</h3>
          <p className="mt-0.5 font-mono text-[12.5px] text-muted">{result.id}</p>
        </div>
        <StatusBadge status={result.status} />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="rounded-full border border-line bg-canvas px-2.5 py-0.5 text-[12.5px] font-medium text-body">
          {result.topic}
        </span>
        <DifficultyBadge difficulty={result.difficulty} />
      </div>
      <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5 text-[12.5px] text-muted">
        <span>
          Tests{" "}
          <span className="font-mono text-body">
            {result.tests_passed}/{result.tests_total}
          </span>
        </span>
        <span>
          Duplicate <span className="font-mono text-body">{result.duplicate_score.toFixed(2)}</span>
        </span>
      </div>
    </motion.div>
  );
}

function ResultSkeleton() {
  return (
    <div className="glass p-4" aria-hidden="true">
      <div className="flex items-start justify-between">
        <div className="space-y-2">
          <div className="skeleton h-3.5 w-40" />
          <div className="skeleton h-3 w-24" />
        </div>
        <div className="skeleton h-6 w-16 rounded-full" />
      </div>
      <div className="mt-3 flex gap-2">
        <div className="skeleton h-5 w-16 rounded-full" />
        <div className="skeleton h-5 w-14 rounded-full" />
      </div>
      <div className="mt-3 border-t border-line pt-2.5">
        <div className="skeleton h-3 w-32" />
      </div>
    </div>
  );
}

function EventLog({ run }: { run: GenerationRun }) {
  const logRef = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const [clearedAt, setClearedAt] = useState(0);

  useEffect(() => {
    if (!paused && logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [run.events.length, paused]);

  const events = run.events.slice(clearedAt);

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <p className="micro-label">Event log</p>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-pressed={paused}
            aria-label={paused ? "Resume auto-scroll" : "Pause auto-scroll"}
            className="flex h-7 w-7 items-center justify-center rounded-control text-muted transition-colors duration-[120ms] hover:bg-line/50 hover:text-ink"
          >
            {paused ? <Play size={14} /> : <Pause size={14} />}
          </button>
          <button
            type="button"
            onClick={() => setClearedAt(run.events.length)}
            aria-label="Clear event log"
            className="flex h-7 w-7 items-center justify-center rounded-control text-muted transition-colors duration-[120ms] hover:bg-line/50 hover:text-ink"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>
      <div
        ref={logRef}
        role="log"
        aria-live="polite"
        className="h-44 overflow-y-auto rounded-control bg-[#17171C] p-3 font-mono text-[12.5px] leading-relaxed text-[#E8E8F0]"
      >
        {events.length === 0 && <span className="text-[#8A8B96]">Waiting for pipeline events...</span>}
        {events.map((e, i) => (
          <div key={clearedAt + i} className="flex gap-2">
            <span className="shrink-0 text-[#8A8B96]">
              {new Date(e.at).toLocaleTimeString()}
            </span>
            <span className="break-words">{e.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function IdlePanel() {
  return (
    <div className="glass flex flex-col items-center px-6 py-12 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-card bg-canvas text-muted">
        <Factory size={22} strokeWidth={1.8} />
      </div>
      <h3 className="mt-4 text-[16px] font-semibold text-ink">No run yet</h3>
      <p className="mt-1.5 max-w-sm text-[14px] text-muted">
        Choose a topic and difficulty, then generate. Each finished task appears here with its
        proof.
      </p>
    </div>
  );
}

export function RunPanel({
  run,
  starting,
  error,
  onRetry,
  onViewLibrary,
  onGenerateMore,
}: {
  run: GenerationRun | null;
  starting: boolean;
  error: string | null;
  onRetry: () => void;
  onViewLibrary: () => void;
  onGenerateMore: () => void;
}) {
  const navigate = useNavigate();

  if (error && !run) {
    return (
      <div className="glass p-5">
        <div className="flex items-start gap-3">
          <AlertTriangle size={20} className="mt-0.5 shrink-0 text-warning" />
          <div className="min-w-0">
            <h2 className="text-[16px] font-semibold text-ink">Run could not start</h2>
            <p className="mt-1 text-[13.5px] text-body">{error}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => navigate("/settings")}
                className="btn-primary px-3 py-1.5 text-[13px]"
              >
                Open Settings
              </button>
              <button
                type="button"
                onClick={onRetry}
                className="btn-ghost px-3 py-1.5 text-[13px]"
              >
                Retry
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (starting && !run) {
    return (
      <div className="glass p-5">
        <div className="flex items-center gap-3">
          <Loader2 size={18} className="animate-spin text-primary" />
          <p className="text-[14px] text-body">Starting run...</p>
        </div>
        <div className="mt-4 space-y-2">
          <div className="skeleton h-3 w-48" />
          <div className="skeleton h-3 w-64" />
          <div className="skeleton h-3 w-40" />
        </div>
      </div>
    );
  }

  if (!run) return <IdlePanel />;

  const finished = run.stage === "done" || run.stage === "cancelled";
  const pct = Math.round((run.completed / Math.max(run.requested, 1)) * 100);
  const pendingCount = Math.max(run.requested - run.completed, 0);
  const cancelled = run.stage === "cancelled";

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
      className="glass space-y-5 p-5"
    >
      <div className="border-b border-line pb-4">
        <div className="flex items-center justify-between">
          <h2 className="text-[16px] font-semibold text-ink">
            {finished ? (cancelled ? "Run cancelled" : "Run complete") : "Run in progress"}
          </h2>
          <p className="font-mono text-[12.5px] text-muted">{run.run_id}</p>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13.5px]">
          <span className="font-mono text-body">
            {run.completed} of {run.requested} completed
          </span>
          <span className="font-mono text-success">{run.verified} verified</span>
          <span className="font-mono text-danger">{run.failed} failed</span>
          {run.duplicates > 0 && (
            <span className="font-mono text-warning">{run.duplicates} duplicates</span>
          )}
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line">
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-300 ease-out"
            style={{ width: `${finished ? 100 : pct}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-[minmax(150px,180px)_1fr]">
        <div>
          <p className="micro-label mb-3">Pipeline</p>
          <VerticalStepper active={stageIndex(run)} done={finished} />
        </div>
        <EventLog run={run} />
      </div>

      {(run.results.length > 0 || pendingCount > 0) && (
        <div>
          <p className="micro-label mb-2">Results</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {run.results.map((r) => (
              <ResultCard key={r.id} result={r} />
            ))}
            {!finished &&
              Array.from({ length: pendingCount }).map((_, i) => <ResultSkeleton key={`s-${i}`} />)}
          </div>
        </div>
      )}

      {finished && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-line bg-canvas/60 px-4 py-3">
          <p className="text-[13.5px] text-body">
            <span className="font-mono text-success">{run.verified}</span> verified,{" "}
            <span className="font-mono text-danger">{run.failed}</span> failed,{" "}
            <span className="font-mono text-warning">{run.duplicates}</span> duplicates
            {cancelled ? " before cancellation" : ""}
          </p>
          <div className="flex gap-2">
            <button onClick={onViewLibrary} className="btn-primary px-3 py-1.5 text-[13px]">
              View in Library <ArrowRight size={14} className="inline" />
            </button>
            <button onClick={onGenerateMore} className="btn-ghost px-3 py-1.5 text-[13px]">
              <Sparkles size={14} className="inline" /> Generate More
            </button>
          </div>
        </div>
      )}
    </motion.div>
  );
}
