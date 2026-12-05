import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, XCircle } from "lucide-react";
import { api } from "../../lib/api";
import type { StudentAttempt, StudentSolverRun, StudentTask } from "../../lib/types";
import { formatDateTime } from "../../lib/utils";

type Detail =
  | { kind: "attempt"; attempt: StudentAttempt; task: StudentTask | null }
  | { kind: "solverRun"; solverRun: StudentSolverRun; task: StudentTask | null };

export function AttemptDetail() {
  const { id } = useParams<{ id: string }>();
  const [detail, setDetail] = useState<Detail | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!id) return;
    api
      .studentAttempt(id)
      .then((r) => {
        if (r.kind === "attempt" && r.attempt) {
          setDetail({ kind: "attempt", attempt: r.attempt, task: r.task });
        } else if (r.kind === "solverRun" && r.solverRun) {
          setDetail({ kind: "solverRun", solverRun: r.solverRun, task: r.task });
        } else {
          setNotFound(true);
        }
      })
      .catch(() => setNotFound(true));
  }, [id]);

  if (notFound) {
    return (
      <div className="glass p-8 text-center">
        <p className="text-body">This record does not exist or belongs to another student.</p>
        <Link to="/student/attempts" className="btn-ghost mt-3">Back to My Attempts</Link>
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="glass p-10">
        <div className="skeleton h-6 w-1/3" />
        <div className="skeleton mt-4 h-40 w-full" />
      </div>
    );
  }

  const isAttempt = detail.kind === "attempt";
  const record = isAttempt ? detail.attempt : detail.solverRun;
  const passed = record.passed;
  const total = record.total;
  const solverTypeLabel = isAttempt
    ? "Human attempt"
    : detail.solverRun.solverType === "LLM"
      ? `LLM Solver (${detail.solverRun.provider} - ${detail.solverRun.model})`
      : "Naive Solver (offline)";

  return (
    <div className="space-y-5">
      <Link to="/student/attempts" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-primary hover:text-primary-hover">
        <ArrowLeft size={14} />
        My Attempts
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-tight text-ink">
            {detail.task?.title ?? record.taskId}
          </h1>
          <p className="mt-1 text-[12.5px] text-muted">
            {solverTypeLabel} - {formatDateTime(record.createdAt)} - {(record.durationMs / 1000).toFixed(2)}s
          </p>
        </div>
        <span
          className={`rounded-full px-3 py-1.5 text-[13px] font-semibold ${
            record.status === "passed" ? "bg-[#E8F5E9] text-[#1E7D46]" : "bg-[#FDECEC] text-[#B33B3B]"
          }`}
        >
          {record.status === "passed" ? "All tests passed" : "Failed"} - {passed}/{total}
        </span>
      </div>

      <div className="glass p-5">
        <h2 className="text-[15px] font-semibold text-ink">Per-test results</h2>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {record.perTest.map((t) => (
            <span
              key={t.index}
              className={`flex h-7 w-7 items-center justify-center rounded text-[11px] font-semibold ${
                t.passed ? "bg-[#E8F5E9] text-[#1E7D46]" : "bg-[#FDECEC] text-[#B33B3B]"
              }`}
              title={`Test ${t.index + 1}: ${t.passed ? "passed" : "failed"}`}
            >
              {t.passed ? <CheckCircle2 size={13} /> : <XCircle size={13} />}
            </span>
          ))}
        </div>
        <p className="mt-2 text-[12px] text-muted">
          Hidden test inputs and expected outputs are never shown - only which tests passed.
        </p>
      </div>

      <div className="glass overflow-hidden">
        <div className="border-b border-line px-4 py-2.5">
          <span className="text-[12.5px] font-medium text-muted">Submitted code</span>
        </div>
        <pre className="max-h-[420px] overflow-auto bg-canvas p-4 font-mono text-[12px] leading-relaxed text-body">
          {record.code}
        </pre>
      </div>

      {detail.task && (
        <div className="glass p-5">
          <h2 className="text-[15px] font-semibold text-ink">Task statement</h2>
          <p className="mt-2 whitespace-pre-wrap text-[13.5px] leading-relaxed text-body">{detail.task.statement}</p>
          <Link to={`/student/tasks/${detail.task.id}`} className="btn-ghost mt-3">
            Open task
          </Link>
        </div>
      )}
    </div>
  );
}
