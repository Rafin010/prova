import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, FlaskConical, History, Target } from "lucide-react";
import { api } from "../../lib/api";
import type { StudentDashboard as Data } from "../../lib/types";
import { CountUp } from "../../components/CountUp";
import { Reveal } from "../../components/Reveal";
import { SkeletonCard } from "../../components/SkeletonCard";
import { formatDateTime, difficultyBadgeClass } from "../../lib/utils";

export function StudentDashboard() {
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    api
      .studentDashboard()
      .then(setData)
      .catch(() => setFailed(true));
  }, []);

  if (failed) {
    return (
      <div className="glass p-8 text-center">
        <p className="text-body">Could not load your dashboard.</p>
        <button className="btn-ghost mt-3" onClick={() => window.location.reload()}>
          Retry
        </button>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <SkeletonCard key={i} />
        ))}
      </div>
    );
  }

  const stats = [
    { label: "Tasks available", value: data.tasksAvailable, icon: BookOpen, to: "/student/browse" },
    { label: "My attempts", value: data.myAttempts, icon: Target, to: "/student/attempts" },
    { label: "Solver runs", value: data.solverRuns, icon: FlaskConical, to: "/student/solver-lab" },
    { label: "My average score", value: data.myAverageScore, icon: History, to: "/student/attempts" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[22px] font-semibold tracking-tight text-ink">Student Dashboard</h1>
        <p className="mt-1 text-[13.5px] text-muted">
          Solve verified tasks and benchmark Human, LLM and Naive solvers against them.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s, i) => (
          <Reveal key={s.label} delayMs={i * 80}>
            <Link to={s.to} className="glass card-hover block p-5">
              <div className="flex items-center justify-between">
                <p className="micro-label">{s.label}</p>
                <s.icon size={16} className="text-primary" />
              </div>
              <p className="mt-2 text-[28px] font-semibold text-ink">
                <CountUp value={s.value} />
              </p>
            </Link>
          </Reveal>
        ))}
      </div>

      <Reveal delayMs={120}>
        <div className="glass p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-ink">Recent attempts</h2>
            <Link to="/student/browse" className="text-[13px] font-medium text-primary hover:text-primary-hover">
              Browse tasks
            </Link>
          </div>
          {data.recent.length === 0 ? (
            <p className="mt-4 text-[13.5px] text-muted">
              No attempts yet. Browse tasks to start your first attempt.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {data.recent.map((a) => (
                <li key={a.id}>
                  <Link
                    to={`/student/attempts/${a.id}`}
                    className="flex items-center justify-between py-2.5 transition-colors duration-150 hover:bg-canvas/60"
                  >
                    <span className="text-[13.5px] text-ink">{a.taskId}</span>
                    <span className="flex items-center gap-3">
                      <span className="text-[12.5px] text-muted">{formatDateTime(a.createdAt)}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11.5px] font-semibold ${
                          a.status === "passed" ? "bg-[#E8F5E9] text-[#1E7D46]" : "bg-[#FDECEC] text-[#B33B3B]"
                        }`}
                      >
                        {a.passed}/{a.total}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Reveal>

      <Reveal delayMs={160}>
        <div className="glass p-5">
          <h2 className="text-[15px] font-semibold text-ink">Start solving</h2>
          <p className="mt-1 text-[13.5px] text-muted">
            Pick a verified task, write your solution in the editor, run it against the public sample, then submit for
            the full grading.
          </p>
          <Link to="/student/browse" className="btn-primary mt-3">
            <BookOpen size={15} />
            Browse tasks
          </Link>
        </div>
      </Reveal>
    </div>
  );
}
