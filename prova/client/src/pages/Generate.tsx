import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import type {
  AppSettings,
  GenerateRequest,
  GenerationRun,
  RunSummary,
  Topic,
  Difficulty,
} from "../lib/types";
import { GenerateForm } from "../components/GenerateForm";
import { RunPanel } from "../components/RunPanel";
import { useToast } from "../components/Toast";
import { formatDateTime } from "../lib/utils";

const POLL_MS = 1000;

const MODEL_LABELS: Record<string, string> = {
  "qwen/qwen3-coder:free": "Qwen3 Coder (free)",
  "deepseek/deepseek-chat-v3-0324:free": "DeepSeek V4 Flash (free)",
  "meta-llama/llama-3.3-70b-instruct:free": "Llama 3.3 70B (free)",
  "gemini-2.0-flash": "Gemini 2.0 Flash",
};

function RecentRuns({ refreshKey }: { refreshKey: number }) {
  const [runs, setRuns] = useState<RunSummary[] | null>(null);

  useEffect(() => {
    let alive = true;
    api
      .listRuns()
      .then((r) => alive && setRuns(r))
      .catch(() => alive && setRuns([]));
    return () => {
      alive = false;
    };
  }, [refreshKey]);

  return (
    <div className="glass p-5">
      <div className="border-b border-line pb-3">
        <h2 className="text-[16px] font-semibold text-ink">Recent runs</h2>
        <p className="mt-0.5 text-[12.5px] text-muted">The last five generation runs in this factory.</p>
      </div>
      {runs === null ? (
        <div className="mt-4 space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="skeleton h-8 w-full rounded-control" />
          ))}
        </div>
      ) : runs.length === 0 ? (
        <p className="mt-4 text-[13.5px] text-muted">No runs yet in this session.</p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="micro-label border-b border-line">
                <th className="py-2 pr-4 font-medium">Started</th>
                <th className="py-2 pr-4 font-medium">Topic</th>
                <th className="py-2 pr-4 font-medium">Difficulty</th>
                <th className="py-2 pr-4 text-right font-medium">Requested</th>
                <th className="py-2 pr-4 text-right font-medium">Verified</th>
                <th className="py-2 pr-4 text-right font-medium">Failed</th>
                <th className="py-2 text-right font-medium">Duration</th>
              </tr>
            </thead>
            <tbody>
              {runs.slice(0, 5).map((r) => (
                <tr key={r.run_id} className="border-b border-line/60 last:border-0">
                  <td className="py-2.5 pr-4 text-muted">{formatDateTime(r.started_at)}</td>
                  <td className="py-2.5 pr-4 text-body">{r.topic}</td>
                  <td className="py-2.5 pr-4 text-body">{r.difficulty}</td>
                  <td className="py-2.5 pr-4 text-right font-mono text-body">{r.requested}</td>
                  <td className="py-2.5 pr-4 text-right font-mono text-success">{r.verified}</td>
                  <td className="py-2.5 pr-4 text-right font-mono text-danger">{r.failed}</td>
                  <td className="py-2.5 text-right font-mono text-muted">
                    {(r.duration_ms / 1000).toFixed(1)}s
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function Generate() {
  const [run, setRun] = useState<GenerationRun | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [defaults, setDefaults] = useState<AppSettings["generation"] | null>(null);
  const [runsKey, setRunsKey] = useState(0);
  const navigate = useNavigate();
  const { toast } = useToast();
  const pollRef = useRef<number | null>(null);
  const lastBodyRef = useRef<GenerateRequest | null>(null);

  const stopPolling = useCallback(() => {
    if (pollRef.current != null) {
      window.clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  useEffect(() => stopPolling, [stopPolling]);

  useEffect(() => {
    let alive = true;
    api
      .getSettings()
      .then((s) => alive && setDefaults(s.generation))
      .catch(() => {
        /* defaults are optional prefill */
      });
    return () => {
      alive = false;
    };
  }, []);

  const startPolling = useCallback(
    (runId: string) => {
      stopPolling();
      const tick = async () => {
        try {
          const r = await api.getRun(runId);
          setRun(r);
          const finished = r.stage === "done" || r.stage === "cancelled";
          if (finished) {
            stopPolling();
            setRunsKey((k) => k + 1);
            toast(
              r.stage === "cancelled" ? "info" : "success",
              r.stage === "cancelled"
                ? `Run cancelled: ${r.verified} verified before stopping.`
                : `Run complete: ${r.verified} verified, ${r.failed} failed.`
            );
          }
        } catch {
          /* transient poll failure; keep polling */
        }
      };
      void tick();
      pollRef.current = window.setInterval(tick, POLL_MS);
    },
    [stopPolling, toast]
  );

  const submit = useCallback(
    async (body: GenerateRequest) => {
      setStarting(true);
      setError(null);
      setRun(null);
      lastBodyRef.current = body;
      try {
        const { run_id } = await api.startGenerate(body);
        startPolling(run_id);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to start generation");
        toast("error", "The run could not start.");
      } finally {
        setStarting(false);
      }
    },
    [startPolling, toast]
  );

  const cancel = useCallback(async () => {
    if (!run) return;
    try {
      await api.cancelRun(run.run_id);
      toast("info", "Cancelling after the current candidate...");
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Could not cancel the run");
    }
  }, [run, toast]);

  const busy = starting || (run != null && run.stage !== "done" && run.stage !== "cancelled");

  const retry = useCallback(() => {
    if (lastBodyRef.current) void submit(lastBodyRef.current);
  }, [submit]);

  const generateMore = useCallback(() => {
    setRun(null);
    setError(null);
  }, []);

  const defaultsProp = useMemo(
    () =>
      defaults
        ? {
            topic: defaults.topic as Topic,
            difficulty: defaults.difficulty as Difficulty,
            count: defaults.count,
            tests_per_task: defaults.tests_per_task,
            repair_attempts: defaults.repair_attempts,
            anti_trivial: true,
            duplicate: true,
          }
        : undefined,
    [defaults]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[24px] font-semibold tracking-tight text-ink">Generate Tasks</h1>
          <p className="mt-1 text-[14px] text-muted">
            Create original coding tasks and watch each one get proven by execution.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[400px_minmax(0,1fr)]">
        <div className="min-w-0 lg:sticky lg:top-20 lg:self-start">
          <GenerateForm onSubmit={submit} onCancel={cancel} busy={busy} defaults={defaultsProp} />
        </div>
        <div className="min-w-0">
          <RunPanel
            run={run}
            starting={starting}
            error={error}
            onRetry={retry}
            onViewLibrary={() => navigate("/library")}
            onGenerateMore={generateMore}
          />
        </div>
      </div>

      <RecentRuns refreshKey={runsKey} />
    </div>
  );
}
