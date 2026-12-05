import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { Factory, BadgeCheck, Gauge, Signal, Trophy, Swords, Users, Target } from "lucide-react";
import { api } from "../lib/api";
import type { Stats } from "../lib/types";
import { StatCard } from "../components/StatCard";
import { CountUp } from "../components/CountUp";
import { SkeletonCard } from "../components/SkeletonCard";
import { SkeletonTable } from "../components/SkeletonTable";
import { EmptyState } from "../components/EmptyState";
import { TaskTable } from "../components/TaskTable";
import { PipelineStepper } from "../components/PipelineStepper";
import { useToast } from "../components/Toast";

const rise = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.18, ease: "easeOut" as const },
};

export function Dashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();

  const load = () => {
    setLoading(true);
    setFailed(false);
    api
      .stats()
      .then((s) => setStats(s))
      .catch((e) => {
        setFailed(true);
        toast("error", e.message);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-[24px] font-semibold tracking-tight text-ink">Dashboard</h1>
          <p className="mt-1 text-[14px] text-muted">
            The factory writes, solves, tests, and proves coding tasks.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {loading ? (
          Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)
        ) : failed ? (
          <div className="sm:col-span-2 xl:col-span-3">
            <EmptyState
              title="Could not load factory statistics"
              description="The API did not respond. Check that the server is running, then retry."
              action={
                <button className="btn-primary" onClick={load}>
                  Retry
                </button>
              }
            />
          </div>
        ) : stats && (
              <>
                <motion.div {...rise} transition={{ ...rise.transition, delay: 0 }}>
                  <StatCard label="Total Tasks Generated" value={stats.total_generated} icon={Factory} />
                </motion.div>
                <motion.div {...rise} transition={{ ...rise.transition, delay: 0.03 }}>
                  <StatCard label="Verified Tasks" value={stats.total_verified} icon={BadgeCheck} />
                </motion.div>
                <motion.div {...rise} transition={{ ...rise.transition, delay: 0.06 }}>
                  <StatCard
                    label="Validation Pass Rate"
                    value={`${stats.pass_rate_percent}%`}
                    icon={Gauge}
                  />
                </motion.div>
                <motion.div {...rise} transition={{ ...rise.transition, delay: 0.09 }}>
                  <StatCard label="Average Difficulty" value={stats.average_difficulty} icon={Signal} />
                </motion.div>
                <motion.div {...rise} transition={{ ...rise.transition, delay: 0.12 }}>
                  <StatCard label="Benchmark Runs" value={stats.benchmark_runs} icon={Trophy} />
                </motion.div>
                <motion.div {...rise} transition={{ ...rise.transition, delay: 0.15 }}>
                  <StatCard label="Student Attempts" value={stats.student_attempts} icon={Users} />
                </motion.div>
                <motion.div {...rise} transition={{ ...rise.transition, delay: 0.18 }}>
                  <StatCard
                    label="Average Human Score"
                    value={stats.average_human_score == null ? "No attempts" : `${stats.average_human_score}%`}
                    icon={Target}
                  />
                </motion.div>
                <motion.div {...rise} transition={{ ...rise.transition, delay: 0.21 }}>
                  {stats.best_pass_at_1 ? (
                    <StatCard
                      label={`Best pass@1 - ${stats.best_pass_at_1.solver_name}`}
                      value={`${stats.best_pass_at_1.percent}%`}
                      icon={Swords}
                    />
                  ) : (
                    <div className="card-hover rounded-card border border-line bg-surface p-5">
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-primary/10 text-primary">
                          <Swords size={18} />
                        </span>
                        <p className="text-[13px] font-medium text-ink">No benchmark runs yet</p>
                      </div>
                      <p className="mt-3 text-[12.5px] leading-relaxed text-muted">
                        Evaluate a solver against the library to fill this card - the sandbox scores every attempt.
                      </p>
                      <button className="btn-ghost mt-3 px-3 py-1.5 text-[12.5px]" onClick={() => navigate("/benchmarks")}>
                        Run the first evaluation
                      </button>
                    </div>
                  )}
                </motion.div>
              </>
            )}
      </div>

      <motion.div {...rise} transition={{ ...rise.transition, delay: 0.1 }} className="glass p-5">
        <h2 className="text-[16px] font-semibold text-ink">How the pipeline works</h2>
        <p className="mt-1 text-[12.5px] text-muted">
          Every candidate task passes through five stages before it may be called Verified.
        </p>
        <div className="mt-4">
          <PipelineStepper />
        </div>
        <div className="mt-5 grid grid-cols-1 gap-3 border-t border-line pt-4 sm:grid-cols-3">
          {[
            ["Executed in a sandbox", "The reference solution runs against every test input as a real python3 child process with a hard timeout."],
            ["Expected outputs computed by running code", "The LLM proposes test inputs only; expected outputs are produced by executing the solution, never by the model."],
            ["Naive solutions must fail", "A deliberately simplistic solution is generated and executed; it must fail at least one test or the suite is rejected as too weak."],
          ].map(([title, desc]) => (
            <div key={title} className="rounded-control bg-canvas/70 p-3.5">
              <p className="text-[14px] font-medium text-ink">{title}</p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-muted">{desc}</p>
            </div>
          ))}
        </div>
      </motion.div>

      <motion.div {...rise} transition={{ ...rise.transition, delay: 0.14 }} className="glass p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[16px] font-semibold text-ink">Recent tasks</h2>
          <button
            className="text-[12.5px] font-medium text-primary hover:text-primary-hover"
            onClick={() => navigate("/library")}
          >
            View all
          </button>
        </div>
        {loading ? (
          <SkeletonTable rows={5} />
        ) : stats && stats.recent.length ? (
          <TaskTable tasks={stats.recent} />
        ) : (
          <EmptyState
            title="No tasks yet"
            description="Generate your first task to populate the library. Each task is solved, tested, and proven in the sandbox before it is stored."
            action={
              <button className="btn-primary" onClick={() => navigate("/generate")}>
                Generate a task
              </button>
            }
          />
        )}
      </motion.div>
    </div>
  );
}
