import { useEffect, useState } from "react";
import { api } from "../lib/api";
import type { TaskStudentResults } from "../lib/types";

function solverLabel(t: "HUMAN" | "LLM" | "NAIVE"): string {
  if (t === "HUMAN") return "Human";
  if (t === "LLM") return "LLM solver";
  return "Naive solver";
}

/**
 * Section 8.2: real student activity for this task, loaded from the API.
 */
export function StudentResults({ taskId }: { taskId: string }) {
  const [data, setData] = useState<TaskStudentResults | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    api
      .taskResults(taskId)
      .then(setData)
      .catch(() => setFailed(true));
  }, [taskId]);

  return (
    <div className="glass p-5">
      <h2 className="text-[16px] font-semibold text-ink">Student Results</h2>
      <p className="mt-1 text-[12.5px] text-muted">
        Attempts and solver runs recorded against this task, newest first.
      </p>
      {failed ? (
        <p className="mt-4 text-[13.5px] text-danger">Could not load student results.</p>
      ) : data === null ? (
        <div className="mt-4 space-y-2">
          <div className="skeleton h-10 w-full" />
          <div className="skeleton h-10 w-full" />
        </div>
      ) : data.items.length === 0 ? (
        <p className="mt-4 text-[13.5px] text-muted">
          No student attempts on this task yet. Attempts appear here as students solve it.
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="border-b border-line text-[11px] uppercase tracking-wider text-muted">
                <th className="py-2 pr-4 font-medium">Student</th>
                <th className="py-2 pr-4 font-medium">Solver</th>
                <th className="py-2 pr-4 text-right font-medium">Passed</th>
                <th className="py-2 pr-4 text-right font-medium">Score</th>
                <th className="py-2 text-right font-medium">Date</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((r) => (
                <tr key={`${r.kind}-${r.id}`} className="border-b border-line/60 transition-colors duration-150 last:border-0 hover:bg-canvas/60">
                  <td className="py-2.5 pr-4 font-medium text-ink">{r.studentName}</td>
                  <td className="py-2.5 pr-4 text-body">{solverLabel(r.solverType)}</td>
                  <td className="py-2.5 pr-4 text-right text-body">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11.5px] font-semibold ${
                        r.passed === r.total ? "bg-[#E8F5E9] text-[#1E7D46]" : "bg-[#FDECEC] text-[#B33B3B]"
                      }`}
                    >
                      {r.passed}/{r.total}
                    </span>
                  </td>
                  <td className="py-2.5 pr-4 text-right font-semibold text-ink">{r.score}</td>
                  <td className="py-2.5 text-right text-[12px] text-muted">{r.createdAt.slice(0, 10)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
