import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../lib/api";
import type { StudentAttempt, StudentSolverRun } from "../../lib/types";
import { Reveal } from "../../components/Reveal";
import { EmptyState } from "../../components/EmptyState";
import { formatDateTime } from "../../lib/utils";

export function MyAttempts() {
  const [attempts, setAttempts] = useState<StudentAttempt[] | null>(null);
  const [runs, setRuns] = useState<StudentSolverRun[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    api
      .studentAttempts()
      .then((r) => {
        setAttempts(r.attempts);
        setRuns(r.solverRuns);
      })
      .catch(() => setFailed(true));
  }, []);

  if (failed) {
    return (
      <div className="glass p-8 text-center">
        <p className="text-body">Could not load your history.</p>
        <button className="btn-ghost mt-3" onClick={() => window.location.reload()}>
          Retry
        </button>
      </div>
    );
  }

  if (attempts === null || runs === null) {
    return (
      <div className="glass p-10">
        <div className="skeleton h-6 w-1/3" />
        <div className="skeleton mt-4 h-12 w-full" />
        <div className="skeleton mt-2 h-12 w-full" />
      </div>
    );
  }

  const empty = attempts.length === 0 && runs.length === 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[22px] font-semibold tracking-tight text-ink">My Attempts</h1>
        <p className="mt-1 text-[13.5px] text-muted">
          Every submission you made and every solver run you triggered, newest first.
        </p>
      </div>

      {empty ? (
        <EmptyState
          title="No attempts yet"
          description="Browse tasks to start your first attempt, or open the Solver Lab to benchmark the LLM and Naive solvers."
          action={
            <Link to="/student/browse" className="btn-primary">
              Browse tasks
            </Link>
          }
        />
      ) : (
        <div className="space-y-5">
          {attempts.length > 0 && (
            <Reveal>
              <div className="glass overflow-hidden">
                <div className="border-b border-line px-5 py-3">
                  <h2 className="text-[15px] font-semibold text-ink">Human attempts</h2>
                </div>
                <ul className="divide-y divide-line">
                  {attempts.map((a) => (
                    <li key={a.id} className="transition-colors duration-150 hover:bg-canvas/60">
                      <Link to={`/student/attempts/${a.id}`} className="flex items-center justify-between px-5 py-3">
                        <span className="text-[13.5px] text-ink">{a.taskId}</span>
                        <span className="flex items-center gap-4">
                          <span className="text-[12px] text-muted">{formatDateTime(a.createdAt)}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11.5px] font-semibold ${
                              a.status === "passed" ? "bg-[#E8F5E9] text-[#1E7D46]" : "bg-[#FDECEC] text-[#B33B3B]"
                            }`}
                          >
                            {a.passed}/{a.total}
                          </span>
                          <span className="w-12 text-right text-[13px] font-semibold text-ink">{a.score}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>
          )}

          {runs.length > 0 && (
            <Reveal delayMs={80}>
              <div className="glass overflow-hidden">
                <div className="border-b border-line px-5 py-3">
                  <h2 className="text-[15px] font-semibold text-ink">Solver runs</h2>
                </div>
                <ul className="divide-y divide-line">
                  {runs.map((r) => (
                    <li key={r.id} className="transition-colors duration-150 hover:bg-canvas/60">
                      <Link to={`/student/attempts/${r.id}`} className="flex items-center justify-between px-5 py-3">
                        <span className="flex items-center gap-2 text-[13.5px] text-ink">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                              r.solverType === "LLM" ? "bg-primary-soft text-primary" : "bg-line text-body"
                            }`}
                          >
                            {r.solverType}
                          </span>
                          {r.taskId}
                        </span>
                        <span className="flex items-center gap-4">
                          <span className="text-[12px] text-muted">{formatDateTime(r.createdAt)}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11.5px] font-semibold ${
                              r.status === "passed" ? "bg-[#E8F5E9] text-[#1E7D46]" : "bg-[#FDECEC] text-[#B33B3B]"
                            }`}
                          >
                            {r.passed}/{r.total}
                          </span>
                          <span className="w-12 text-right text-[13px] font-semibold text-ink">{r.score}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>
          )}
        </div>
      )}
    </div>
  );
}
