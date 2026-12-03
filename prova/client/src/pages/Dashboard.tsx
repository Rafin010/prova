import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { Factory, BadgeCheck, Gauge, Signal } from "lucide-react";
import { api } from "../lib/api";
import type { Stats } from "../lib/types";
import { StatCard } from "../components/StatCard";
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

function avgDifficultyLabel(stats: Stats | null): string {
  if (!stats) return "-";
  const counts = stats.by_difficulty ?? {};
  const entries = Object.entries(counts).filter(([, v]) => v > 0);
  if (!entries.length) return "-";
  const order = ["Easy", "Medium", "Hard"];
  const idx = entries.reduce((best, [d]) => {
    const cur = order.indexOf(d);
    const bestIdx = order.indexOf(best);
    return cur > bestIdx ? d : best;
  }, entries[0][0]);
  return idx;
}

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

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)
        ) : failed ? (
          <div className="sm:col-span-2 xl:col-span-4">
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
                  <StatCard label="Average Difficulty" value={avgDifficultyLabel(stats)} icon={Signal} />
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
