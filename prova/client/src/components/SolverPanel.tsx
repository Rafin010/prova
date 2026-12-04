import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bot, Play, Loader2 } from "lucide-react";
import { api } from "../lib/api";
import type { Solver, TaskPackage } from "../lib/types";
import { useToast } from "./Toast";

/**
 * C.6(d): "Evaluate solvers" panel on the task detail page. Creates a
 * single-task run with the chosen solver and links to its run detail.
 */
export function SolverPanel({ task }: { task: TaskPackage }) {
  const [solvers, setSolvers] = useState<Solver[]>([]);
  const [solverId, setSolverId] = useState("");
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    api
      .listSolvers()
      .then((s) => {
        setSolvers(s);
        if (s.length > 0) setSolverId(s[0].id);
      })
      .catch(() => setSolvers([]));
  }, []);

  const run = async () => {
    if (!solverId) {
      toast("error", "Add a solver first (Solvers page)");
      return;
    }
    setBusy(true);
    try {
      const runRec = await api.startEvalRun({ solverId, taskIds: [task.id] });
      toast("success", "Evaluation started");
      navigate(`/benchmarks/${runRec.id}`);
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Could not start the evaluation");
      setBusy(false);
    }
  };

  return (
    <div className="glass flex flex-wrap items-center gap-3 p-5">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-primary/10 text-primary">
        <Bot size={17} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[14.5px] font-semibold text-ink">Evaluate solvers on this task</p>
        <p className="text-[12.5px] text-muted">
          A solver sees only the statement - never the reference solution or the tests.
        </p>
      </div>
      <label htmlFor="solver-pick" className="sr-only">Pick a solver</label>
      <select
        id="solver-pick"
        value={solverId}
        onChange={(e) => setSolverId(e.target.value)}
        className="input w-auto min-w-[180px]"
      >
        {solvers.length === 0 ? (
          <option value="">No solvers yet</option>
        ) : (
          solvers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)
        )}
      </select>
      <button onClick={() => void run()} disabled={busy || solvers.length === 0} className="btn-primary shrink-0">
        {busy ? <Loader2 size={15} className="animate-spin" /> : <Play size={15} />}
        Run
      </button>
    </div>
  );
}
