import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Code2,
  BadgeCheck,
  Swords,
  Sparkles,
  ShieldCheck,
  Copy,
  Target,
  MonitorPlay,
  Package,
  ArrowRight,
  GraduationCap,
  Users,
} from "lucide-react";
import { api } from "../lib/api";
import type { PublicStats } from "../lib/types";
import { useAuth } from "../lib/auth";

function StatChip({ label, value, loading }: { label: string; value: number | null; loading: boolean }) {
  if (loading) {
    return <div className="skeleton h-14 w-40 rounded-full" />;
  }
  if (value == null) return null; // API failed: hide chips, never invent numbers
  return (
    <div className="glass flex items-center gap-2.5 rounded-full px-5 py-2.5">
      <span className="font-mono text-[18px] font-semibold text-ink">{value}</span>
      <span className="text-[12.5px] text-muted">{label}</span>
    </div>
  );
}

function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2.5">
      <span className="flex h-8 w-8 items-center justify-center rounded-control bg-primary text-white">
        <Code2 size={16} />
      </span>
      <span className="text-[16px] font-semibold tracking-tight text-ink">Prova</span>
    </Link>
  );
}

const PIPELINE_STAGES = [
  "Generate problem",
  "Generate solution",
  "Generate tests",
  "Execute and compute outputs",
  "Determinism check",
  "Anti-triviality gate",
  "Package and export",
];

const FEATURES = [
  {
    icon: BadgeCheck,
    title: "Execution-computed answers",
    desc: "Expected outputs are produced by running the reference solution in a sandbox, never by asking a model.",
  },
  {
    icon: Target,
    title: "Anti-triviality gate",
    desc: "A deliberately naive solution must fail at least one test, or the task is rejected as too weak.",
  },
  {
    icon: Copy,
    title: "Duplicate detection",
    desc: "New candidates are compared against the whole library and near-duplicates are rejected.",
  },
  {
    icon: Swords,
    title: "Blind solver benchmarks",
    desc: "AI solvers attempt tasks with only the problem statement. The sandbox scores them, pass@1.",
  },
  {
    icon: MonitorPlay,
    title: "Monaco IDE with live diagnostics",
    desc: "A real in-browser editor with syntax checking, a problems panel, and a live execution log.",
  },
  {
    icon: Package,
    title: "Exportable task packages",
    desc: "Every verified task is a self-contained JSON package: statement, tests, solution, provenance.",
  },
];

export function Landing() {
  const [stats, setStats] = useState<PublicStats | null>(null);
  const [loading, setLoading] = useState(true);
  const { user, demoEnabled, demoSignin } = useAuth();
  const [demoBusy, setDemoBusy] = useState(false);

  useEffect(() => {
    api
      .publicStats()
      .then(setStats)
      .catch(() => setStats(null))
      .finally(() => setLoading(false));
  }, []);

  const startDemo = async () => {
    setDemoBusy(true);
    try {
      await demoSignin();
      window.location.href = "/dashboard";
    } catch {
      setDemoBusy(false);
    }
  };

  return (
    <div className="dot-grid min-h-screen">
      <header className="sticky top-0 z-20 border-b border-line bg-white/70 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 md:px-6">
          <Logo />
          <nav className="hidden items-center gap-6 text-[13.5px] font-medium text-body md:flex">
            <a href="#how" className="hover:text-ink">How it works</a>
            <a href="#faces" className="hover:text-ink">Two faces</a>
            <a href="#features" className="hover:text-ink">Features</a>
          </nav>
          <div className="flex items-center gap-2.5">
            {user ? (
              <Link to="/dashboard" className="btn-primary px-4 py-2 text-[13.5px]">
                Open dashboard
                <ArrowRight size={15} />
              </Link>
            ) : (
              <>
                <Link to="/signin" className="btn-ghost px-4 py-2 text-[13.5px]">
                  Sign in
                </Link>
                <Link to="/signup" className="btn-primary px-4 py-2 text-[13.5px]">
                  Get started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* hero */}
      <section className="mx-auto max-w-6xl px-4 pb-16 pt-20 text-center md:px-6 md:pt-28">
        <h1 className="mx-auto max-w-3xl text-[34px] font-semibold leading-tight tracking-tight text-ink md:text-[52px]">
          Coding tasks that grade themselves.
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-[15px] leading-relaxed text-muted md:text-[17px]">
          Prova generates coding challenges, proves every one of them by executing reference
          solutions against real tests, and benchmarks AI solvers against the result.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link to="/signup" className="btn-primary px-6 py-2.5 text-[14.5px]">
            Get started
          </Link>
          {demoEnabled && (
            <button onClick={startDemo} disabled={demoBusy} className="btn-ghost px-6 py-2.5 text-[14.5px]">
              {demoBusy ? "Opening the demo..." : "Try the demo"}
            </button>
          )}
        </div>
        <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
          <StatChip label="verified tasks" value={loading ? null : stats?.verified_tasks ?? null} loading={loading} />
          <StatChip label="topics" value={loading ? null : stats?.topics ?? null} loading={loading} />
          <StatChip label="benchmark runs" value={loading ? null : stats?.benchmark_runs ?? null} loading={loading} />
        </div>
        {!loading && stats == null && (
          <p className="mt-4 text-[12.5px] text-muted">
            Live statistics are unavailable right now - the numbers below come only from the real API.
          </p>
        )}
      </section>

      {/* how it works */}
      <section id="how" className="mx-auto max-w-6xl px-4 py-16 md:px-6">
        <h2 className="text-center text-[26px] font-semibold tracking-tight text-ink">How it works</h2>
        <p className="mx-auto mt-2 max-w-xl text-center text-[14px] text-muted">
          Three steps, all backed by real execution. Nothing is trusted because a model said so.
        </p>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {[
            {
              step: "1",
              icon: Sparkles,
              title: "Generate",
              desc: "Pick a topic and difficulty. Prova writes an original problem, a reference solution, and a test suite.",
            },
            {
              step: "2",
              icon: ShieldCheck,
              title: "Validate",
              desc: "Expected outputs are computed by executing the reference. A determinism re-check and an anti-triviality gate must both pass.",
            },
            {
              step: "3",
              icon: Swords,
              title: "Evaluate",
              desc: "Solvers attempt the task blind, seeing only the statement. The sandbox scores every attempt.",
            },
          ].map((c) => (
            <div key={c.step} className="glass p-6">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <c.icon size={17} />
                </span>
                <span className="font-mono text-[13px] font-semibold text-muted">Step {c.step}</span>
              </div>
              <h3 className="mt-4 text-[17px] font-semibold text-ink">{c.title}</h3>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">{c.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* two faces */}
      <section id="faces" className="mx-auto max-w-6xl px-4 py-16 md:px-6">
        <h2 className="text-center text-[26px] font-semibold tracking-tight text-ink">Two faces, one library</h2>
        <div className="mt-10 grid gap-5 md:grid-cols-2">
          <div className="glass p-7">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-control bg-primary/10 text-primary">
                <GraduationCap size={19} />
              </span>
              <h3 className="text-[19px] font-semibold text-ink">Teacher face</h3>
            </div>
            <p className="mt-3 text-[13.5px] text-muted">Creates and verifies coding tasks.</p>
            <ul className="mt-4 space-y-2.5 text-[13.5px] text-body">
              {[
                "Generate original problems, solutions, and tests",
                "Every answer computed by executing real code",
                "Determinism, anti-triviality, and duplicate gates",
                "Monaco IDE with live diagnostics on every task",
              ].map((t) => (
                <li key={t} className="flex items-start gap-2">
                  <BadgeCheck size={15} className="mt-0.5 shrink-0 text-primary" />
                  {t}
                </li>
              ))}
            </ul>
            <Link to="/dashboard" className="btn-primary mt-6 px-5 py-2 text-[13.5px]">
              Open the factory
            </Link>
          </div>
          <div className="glass p-7">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-control bg-primary/10 text-primary">
                <Users size={19} />
              </span>
              <h3 className="text-[19px] font-semibold text-ink">Student face</h3>
            </div>
            <p className="mt-3 text-[13.5px] text-muted">Solvers are benchmarked against the library.</p>
            <ul className="mt-4 space-y-2.5 text-[13.5px] text-body">
              {[
                "LLM, naive, and human solvers",
                "Blind attempts: statement only, never the answers",
                "Per-test results with real sandbox executions",
                "Leaderboard with pass@1 and per-topic scores",
              ].map((t) => (
                <li key={t} className="flex items-start gap-2">
                  <BadgeCheck size={15} className="mt-0.5 shrink-0 text-primary" />
                  {t}
                </li>
              ))}
            </ul>
            <Link to="/benchmarks" className="btn-primary mt-6 px-5 py-2 text-[13.5px]">
              See the benchmarks
            </Link>
          </div>
        </div>
      </section>

      {/* pipeline strip */}
      <section className="mx-auto max-w-6xl px-4 py-16 md:px-6">
        <h2 className="text-center text-[26px] font-semibold tracking-tight text-ink">The validation pipeline</h2>
        <p className="mx-auto mt-2 max-w-xl text-center text-[14px] text-muted">
          Seven stages stand between a model's idea and a Verified task.
        </p>
        <div className="glass mt-10 overflow-x-auto p-6">
          <div className="flex min-w-[760px] items-center">
            {PIPELINE_STAGES.map((stage, i) => (
              <div key={stage} className="flex flex-1 items-center last:flex-none">
                <div className="flex flex-col items-center text-center">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary font-mono text-[13px] font-semibold text-white">
                    {i + 1}
                  </span>
                  <span className="mt-2 w-24 text-[11.5px] leading-snug text-body">{stage}</span>
                </div>
                {i < PIPELINE_STAGES.length - 1 && <div className="mx-2 mb-6 h-px flex-1 bg-line" />}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* features */}
      <section id="features" className="mx-auto max-w-6xl px-4 py-16 md:px-6">
        <h2 className="text-center text-[26px] font-semibold tracking-tight text-ink">Features</h2>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="glass p-6">
              <span className="flex h-9 w-9 items-center justify-center rounded-control bg-primary/10 text-primary">
                <f.icon size={17} />
              </span>
              <h3 className="mt-4 text-[15.5px] font-semibold text-ink">{f.title}</h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* tech row */}
      <section className="mx-auto max-w-6xl px-4 py-10 md:px-6">
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {["React", "TypeScript", "Node", "Express", "Monaco", "OpenRouter", "Gemini"].map((t) => (
            <span
              key={t}
              className="rounded-full border border-line bg-white/60 px-4 py-1.5 text-[12.5px] font-medium text-body"
            >
              {t}
            </span>
          ))}
        </div>
      </section>

      {/* final CTA */}
      <section className="mx-auto max-w-6xl px-4 py-16 md:px-6">
        <div className="rounded-card bg-primary px-8 py-14 text-center">
          <h2 className="text-[26px] font-semibold tracking-tight text-white md:text-[32px]">
            Build your first verified task.
          </h2>
          <p className="mx-auto mt-2 max-w-md text-[14px] text-white/80">
            Free AI models write, the sandbox proves, and the benchmarks tell the truth.
          </p>
          <Link
            to="/signup"
            className="mt-7 inline-flex min-h-[40px] items-center justify-center gap-2 rounded-[10px] bg-white px-6 py-2.5 text-[14px] font-medium text-primary transition-transform duration-150 hover:scale-[0.99]"
          >
            Get started
            <ArrowRight size={16} />
          </Link>
        </div>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-8 text-[13px] text-muted md:px-6">
          <div>
            <span className="font-semibold text-ink">Prova</span>
            <span className="ml-2">AI Coding Task Factory</span>
          </div>
          <div className="flex items-center gap-5">
            <Link to="/signin" className="hover:text-ink">Sign in</Link>
            {import.meta.env.VITE_REPO_URL && (
              <a href={import.meta.env.VITE_REPO_URL} target="_blank" rel="noreferrer" className="hover:text-ink">
                GitHub
              </a>
            )}
            <span>Copyright {new Date().getFullYear()}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
