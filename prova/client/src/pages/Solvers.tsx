import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Bot, Plus, Trash2, Loader2, X, Cpu, Zap, Trophy } from "lucide-react";
import { api } from "../lib/api";
import type { Solver, SolverProvider } from "../lib/types";
import { useToast } from "../components/Toast";
import { EmptyState } from "../components/EmptyState";
import { cx } from "../lib/utils";

const TYPE_BADGE: Record<Solver["type"], { label: string; cls: string }> = {
  llm: { label: "LLM", cls: "bg-primary/10 text-primary" },
  naive: { label: "Naive baseline", cls: "bg-warning/12 text-warning" },
  human: { label: "Human", cls: "bg-success/12 text-success" },
};

function AddSolverModal({
  providers,
  onClose,
  onCreated,
}: {
  providers: SolverProvider[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const configured = providers.filter((p) => p.configured);
  const [name, setName] = useState("");
  const [provider, setProvider] = useState(configured[0]?.id ?? "openrouter");
  const [model, setModel] = useState(configured[0]?.default_model ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Give the solver a name");
      return;
    }
    if (!model.trim()) {
      setError("Enter a model id");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.createSolver({ name: name.trim(), provider, model: model.trim() });
      toast("success", "Solver created");
      onCreated();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the solver");
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Add solver"
      onClick={onClose}
    >
      <div className="glass w-full max-w-md p-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-[16px] font-semibold text-ink">Add LLM solver</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="flex h-7 w-7 items-center justify-center rounded-control text-muted hover:bg-line/50 hover:text-ink"
          >
            <X size={15} />
          </button>
        </div>
        <p className="mt-1 text-[12.5px] text-muted">
          The API key stays on the server. You only pick the provider and model id.
        </p>
        {error && <p className="mt-3 text-[12.5px] text-danger">{error}</p>}
        <form onSubmit={submit} className="mt-4 space-y-4" noValidate>
          <div>
            <label htmlFor="solver-name" className="micro-label mb-1.5 block">Name</label>
            <input
              id="solver-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Qwen3 Coder"
              className="input"
            />
          </div>
          <div>
            <label htmlFor="solver-provider" className="micro-label mb-1.5 block">Provider</label>
            {configured.length === 0 ? (
              <p className="text-[13px] text-warning">
                No provider has an API key on the server. Set OPENROUTER_API_KEY or GEMINI_API_KEY first.
              </p>
            ) : (
              <select
                id="solver-provider"
                value={provider}
                onChange={(e) => {
                  setProvider(e.target.value as SolverProvider["id"]);
                  const p = configured.find((x) => x.id === e.target.value);
                  if (p) setModel(p.default_model);
                }}
                className="input"
              >
                {configured.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.id === "openrouter" ? "OpenRouter" : "Gemini"}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div>
            <label htmlFor="solver-model" className="micro-label mb-1.5 block">Model id</label>
            <input
              id="solver-model"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="input font-mono text-[13px]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="btn-ghost px-3 py-1.5 text-[13px]">
              Cancel
            </button>
            <button type="submit" disabled={busy || configured.length === 0} className="btn-primary px-4 py-1.5 text-[13px]">
              {busy && <Loader2 size={14} className="animate-spin" />}
              Create solver
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function Solvers() {
  const [solvers, setSolvers] = useState<Solver[] | null>(null);
  const [providers, setProviders] = useState<SolverProvider[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [deleting, setDeleting] = useState<Solver | null>(null);
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();

  const load = () => {
    api
      .listSolvers()
      .then(setSolvers)
      .catch((e) => toast("error", e instanceof Error ? e.message : "Could not load solvers"));
    api
      .listSolverProviders()
      .then((r) => setProviders(r.providers))
      .catch(() => setProviders([]));
  };

  useEffect(load, []); // eslint-disable-line react-hooks/exhaustive-deps

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await api.deleteSolver(deleting.id);
      toast("success", `Removed ${deleting.name}`);
      setDeleting(null);
      load();
    } catch (err) {
      toast("error", err instanceof Error ? err.message : "Could not delete the solver");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[24px] font-semibold tracking-tight text-ink">Solvers</h1>
          <p className="mt-1 text-[14px] text-muted">
            Every solver runs the same tasks blind and is scored by the same sandbox.
          </p>
        </div>
        <button className="btn-primary" onClick={() => setModalOpen(true)}>
          <Plus size={16} />
          Add solver
        </button>
      </div>

      {solvers === null ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 2 }).map((_, i) => <div key={i} className="skeleton h-36 rounded-card" />)}
        </div>
      ) : solvers.length === 0 ? (
        <EmptyState
          title="No solvers yet"
          description="Add an LLM solver to start benchmarking, or run an evaluation with the built-in Naive baseline from the Benchmarks page."
          action={
            <button className="btn-primary" onClick={() => setModalOpen(true)}>
              Add solver
            </button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {solvers.map((s) => (
            <div key={s.id} className="glass p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-control bg-primary/10 text-primary">
                    {s.type === "human" ? <Zap size={16} /> : <Bot size={16} />}
                  </span>
                  <div>
                    <p className="text-[15px] font-semibold text-ink">{s.name}</p>
                    <span className={cx("mt-0.5 inline-block rounded-full px-2 py-0.5 text-[11.5px] font-medium", TYPE_BADGE[s.type].cls)}>
                      {TYPE_BADGE[s.type].label}
                    </span>
                  </div>
                </div>
                {s.type === "llm" && (
                  <button
                    onClick={() => setDeleting(s)}
                    aria-label={`Delete ${s.name}`}
                    className="flex h-8 w-8 items-center justify-center rounded-control text-muted hover:bg-danger/10 hover:text-danger"
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
              {s.model && (
                <p className="mt-3 flex items-center gap-1.5 font-mono text-[12.5px] text-muted">
                  <Cpu size={13} />
                  {s.provider ? `${s.provider} / ${s.model}` : s.model}
                </p>
              )}
              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-3 text-center">
                <div>
                  <p className="font-mono text-[17px] font-semibold text-ink">{s.runs ?? 0}</p>
                  <p className="text-[11.5px] text-muted">runs</p>
                </div>
                <div>
                  <p className="font-mono text-[17px] font-semibold text-ink">{s.attempted ?? 0}</p>
                  <p className="text-[11.5px] text-muted">tasks tried</p>
                </div>
                <div>
                  <p className="font-mono text-[17px] font-semibold text-ink">
                    {s.pass_at_1 == null ? "-" : `${s.pass_at_1}%`}
                  </p>
                  <p className="text-[11.5px] text-muted">pass@1</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="glass flex items-center justify-between gap-3 p-4">
        <p className="text-[13px] text-muted">
          Ready to measure them? Run an evaluation from the Benchmarks page.
        </p>
        <Link to="/benchmarks" className="btn-ghost px-3 py-1.5 text-[13px]">
          <Trophy size={14} />
          Benchmarks
        </Link>
      </div>

      {modalOpen && (
        <AddSolverModal providers={providers} onClose={() => setModalOpen(false)} onCreated={load} />
      )}

      {deleting && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Delete solver"
          onClick={() => setDeleting(null)}
        >
          <div className="glass w-full max-w-sm p-5" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-[16px] font-semibold text-ink">Delete {deleting.name}?</h3>
            <p className="mt-2 text-[13.5px] text-body">
              Past evaluation results stay on the leaderboard, but this solver can no longer run.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button onClick={() => setDeleting(null)} className="btn-ghost px-3 py-1.5 text-[13px]">
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                disabled={busy}
                className="flex items-center gap-2 rounded-control bg-danger px-3 py-1.5 text-[13px] font-medium text-white hover:bg-danger/90 disabled:opacity-50"
              >
                {busy && <Loader2 size={14} className="animate-spin" />}
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
