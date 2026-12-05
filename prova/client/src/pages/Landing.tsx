import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Check,
  ChevronDown,
  ShieldCheck,
  FlaskConical,
  GraduationCap,
  Presentation,
  Bot,
  Sparkles,
  Copy,
  Search,
  Play,
  BadgeCheck,
  ArrowRight,
} from "lucide-react";
import { api } from "../lib/api";
import { Reveal } from "../components/Reveal";
import { useAuth } from "../lib/auth";

// Same canonical list the generation form uses (components/GenerateForm.tsx);
// the marks are the official language SVGs shipped in client/public.
const LANGUAGES: Array<{ name: string; file: string }> = [
  { name: "Python", file: "python" },
  { name: "JavaScript", file: "javascript" },
  { name: "TypeScript", file: "typescript" },
  { name: "Java", file: "openjdk" },
  { name: "C", file: "c" },
  { name: "C++", file: "cplusplus" },
  { name: "C#", file: "csharp" },
  { name: "Go", file: "go" },
  { name: "Rust", file: "rust" },
  { name: "Kotlin", file: "kotlin" },
  { name: "Swift", file: "swift" },
  { name: "Ruby", file: "ruby" },
  { name: "PHP", file: "php" },
];

interface PublicStats {
  verified_tasks: number;
  topics: number;
  benchmark_runs: number;
  mean_validation_pass_rate: number;
}

// Official Prova mark (client/public/prova-logo.png). Rendered at natural
// aspect ratio; h-10 keeps it prominent in the navbar.
function Logo({ className = "h-10" }: { className?: string }) {
  return (
    <Link to="/" className="flex shrink-0 items-center" aria-label="Prova home">
      <img src="/prova-logo.png" alt="Prova" className={`w-auto object-contain ${className}`} draggable={false} />
    </Link>
  );
}

export function Landing() {
  const { user } = useAuth();
  const [stats, setStats] = useState<PublicStats | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  // If the API fails, the chips simply do not render - never invent numbers.
  useEffect(() => {
    api
      .publicStats()
      .then(setStats)
      .catch(() => setStats(null));
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const navLinks = [
    { href: "#how-it-works", label: "How It Works" },
    { href: "#two-faces", label: "For Teachers" },
    { href: "#two-faces", label: "For Students" },
    { href: "#solver-lab", label: "Solver Lab" },
  ];

  return (
    <div className="min-h-screen bg-canvas text-body">
      {/* 4.1 sticky header: frosted-glass navbar over the page */}
      <header
        className={`sticky top-0 z-30 border-b bg-white/65 backdrop-blur-xl transition-all duration-200 ${
          scrolled ? "border-line shadow-card" : "border-white/60"
        }`}
      >
        <div className={`mx-auto flex max-w-content items-center justify-between px-4 transition-all duration-200 md:px-7 ${scrolled ? "h-14" : "h-16"}`}>
          <Logo className={scrolled ? "h-9" : "h-10"} />
          <nav className="hidden items-center gap-7 md:flex" aria-label="Main">
            {navLinks.map((l) => (
              <a key={l.label} href={l.href} className="text-[13.5px] font-medium text-body transition-colors duration-150 hover:text-primary">
                {l.label}
              </a>
            ))}
          </nav>
          <div className="hidden items-center gap-2.5 md:flex">
            {user ? (
              <Link to={user.role === "STUDENT" ? "/student" : "/teacher"} className="btn-primary">
                Open dashboard
              </Link>
            ) : (
              <>
                <Link to="/signin" className="btn-ghost">Log In</Link>
                <Link to="/signup?role=student" className="btn-primary">Get Started</Link>
              </>
            )}
          </div>
          {/* mobile */}
          <button
            className="flex h-9 w-9 items-center justify-center rounded-control border border-line md:hidden"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Toggle menu"
            aria-expanded={menuOpen}
          >
            {menuOpen ? <ChevronDown size={16} className="rotate-180" /> : <ChevronDown size={16} />}
          </button>
        </div>
        {menuOpen && (
          <div className="border-t border-white/60 bg-white/80 px-4 py-3 backdrop-blur-xl md:hidden">
            {navLinks.map((l) => (
              <a
                key={l.label}
                href={l.href}
                onClick={() => setMenuOpen(false)}
                className="block py-2 text-[14px] font-medium text-body"
              >
                {l.label}
              </a>
            ))}
            <div className="mt-2 flex gap-2">
              <Link to="/signin" className="btn-ghost flex-1">Log In</Link>
              <Link to="/signup?role=student" className="btn-primary flex-1">Get Started</Link>
            </div>
          </div>
        )}
      </header>

      {/* 4.2 hero */}
      <section className="mx-auto grid max-w-content items-center gap-10 px-4 py-14 md:grid-cols-2 md:py-20 md:px-7">
        <Reveal>
          {/* official logo, presented large on a custom card */}
          <div className="glass inline-flex items-center gap-3.5 rounded-card px-4 py-3 shadow-card">
            <img
              src="/prova-icon.webp"
              alt="Prova logo"
              className="h-14 w-14 object-contain md:h-16 md:w-16"
              draggable={false}
            />
            <div>
              <p className="text-[19px] font-semibold tracking-tight text-ink">Prova</p>
              <p className="text-[12px] text-muted">AI Coding Task Factory</p>
            </div>
          </div>
          <h1 className="mt-5 text-[34px] font-semibold leading-[1.15] tracking-tight text-ink md:text-[42px]">
            Coding tasks that prove themselves.
          </h1>
          <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-muted">
            Prova generates original coding challenges, writes the reference solution, computes every expected output by
            real execution, and then benchmarks Human, LLM and Naive solvers against the result.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/signup?role=teacher" className="btn-primary">
              <Presentation size={15} />
              Start as a Teacher
            </Link>
            <Link to="/signup?role=student" className="btn-ghost">
              <GraduationCap size={15} />
              Try as a Student
            </Link>
          </div>
          {stats && (
            <div className="mt-7 flex flex-wrap gap-2.5">
              <span className="rounded-control border border-line bg-white px-3 py-1.5 text-[12.5px] font-medium text-body">
                {stats.verified_tasks} verified tasks
              </span>
              <span className="rounded-control border border-line bg-white px-3 py-1.5 text-[12.5px] font-medium text-body">
                {stats.topics} topics
              </span>
              <span className="rounded-control border border-line bg-white px-3 py-1.5 text-[12.5px] font-medium text-body">
                {stats.benchmark_runs} solver benchmark runs
              </span>
            </div>
          )}
        </Reveal>

        <Reveal delayMs={120}>
          {/* real product visual: a task card and its validation report */}
          <div className="space-y-3.5">
            <div className="glass p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-muted">Task</p>
                  <h3 className="mt-1 text-[15px] font-semibold text-ink">Prime Check and Divisor List</h3>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2.5 py-1 text-[11.5px] font-semibold text-primary">
                  <Check size={12} strokeWidth={3} />
                  Verified
                </span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2 text-[11.5px] text-muted">
                <span className="rounded-full border border-line px-2 py-0.5">Medium</span>
                <span className="rounded-full border border-line px-2 py-0.5">Math</span>
                <span className="rounded-full border border-line px-2 py-0.5">Python</span>
              </div>
              <div className="mt-4 rounded-control border border-line bg-canvas p-3 font-mono text-[11.5px] leading-relaxed text-body">
                <p className="text-muted"># test 7 of 10</p>
                <p>input: 100</p>
                <p>expected: 1 2 4 5 10 20 25 50 100</p>
                <p className="text-success">actual: 1 2 4 5 10 20 25 50 100 - PASS</p>
              </div>
            </div>
            <div className="glass p-5">
              <p className="text-[11px] uppercase tracking-wider text-muted">Validation report</p>
              <ul className="mt-2.5 space-y-2 text-[13px]">
                {[
                  { label: "Solvable by execution", icon: Play },
                  { label: "Deterministic (ran twice)", icon: ShieldCheck },
                  { label: "Naive solution fails", icon: Bot },
                  { label: "No duplicates", icon: Copy },
                ].map((r) => (
                  <li key={r.label} className="flex items-center gap-2">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary-soft text-primary">
                      <Check size={11} strokeWidth={3} />
                    </span>
                    <r.icon size={13} className="text-muted" />
                    <span className="text-body">{r.label}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Reveal>
      </section>

      {/* 4.3 trust strip */}
      <section className="border-y border-line bg-white">
        <div className="mx-auto flex max-w-content flex-wrap items-center justify-center gap-x-8 gap-y-2 px-4 py-4 text-[13px] font-medium text-body md:px-7">
          <span className="inline-flex items-center gap-2">
            <Play size={13} className="text-primary" /> Every task executed
          </span>
          <span className="inline-flex items-center gap-2">
            <BadgeCheck size={13} className="text-primary" /> 100 percent test pass required
          </span>
          <span className="inline-flex items-center gap-2">
            <Bot size={13} className="text-primary" /> Naive-solution tested
          </span>
          <span className="inline-flex items-center gap-2">
            <Search size={13} className="text-primary" /> Duplicate checked
          </span>
        </div>
      </section>

      {/* languages: official marks on custom cards, scrolling right to left,
          pausing on hover, static under prefers-reduced-motion */}
      <section className="border-b border-line bg-white py-12">
        <div className="mx-auto max-w-content px-4 md:px-7">
          <Reveal className="text-center">
            <h2 className="text-[22px] font-semibold tracking-tight text-ink md:text-[26px]">
              Every language your class speaks.
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-[13.5px] leading-relaxed text-muted">
              Problems, solutions and tests are authored per language with each language's official mark.
              Python execution is live in the sandbox today; more runtimes are on the way.
            </p>
          </Reveal>
        </div>
        <div className="lang-marquee mt-8 overflow-hidden" aria-label="Supported programming languages">
          <div className="lang-marquee-track">
            {[0, 1].map((copy) => (
              <div key={copy} className="flex gap-4 pr-4" aria-hidden={copy === 1}>
                {LANGUAGES.map((l) => (
                  <div
                    key={`${copy}-${l.name}`}
                    className="flex h-24 w-40 shrink-0 flex-col items-center justify-center gap-2.5 rounded-card border border-line bg-white shadow-card transition-transform duration-200 hover:-translate-y-0.5"
                  >
                    <img
                      src={`/lang-${l.file}.svg`}
                      alt={`${l.name} logo`}
                      className="h-11 w-11 object-contain"
                      draggable={false}
                    />
                    <span className="text-[13px] font-semibold text-body">{l.name}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4.4 how it works */}
      <section id="how-it-works" className="mx-auto max-w-content px-4 py-16 md:px-7">
        <Reveal>
          <h2 className="text-center text-[26px] font-semibold tracking-tight text-ink">How It Works</h2>
          <p className="mx-auto mt-2 max-w-xl text-center text-[14px] text-muted">
            The LLM proposes, execution disposes. No task is Verified without a real run.
          </p>
        </Reveal>
        <div className="mt-10 grid gap-4 md:grid-cols-3 lg:grid-cols-6">
          {[
            { n: 1, t: "Generate", d: "An original problem is written for a topic and difficulty." },
            { n: 2, t: "Solve", d: "A reference solution is produced by the LLM." },
            { n: 3, t: "Test", d: "Ten test inputs are proposed by the model." },
            { n: 4, t: "Execute", d: "Expected outputs are computed by running the solution." },
            { n: 5, t: "Verify", d: "Determinism and anti-triviality gates must pass." },
            { n: 6, t: "Package", d: "The task ships with its full validation report." },
          ].map((s, i) => (
            <Reveal key={s.n} delayMs={i * 80}>
              <div className="glass h-full p-4">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-[12.5px] font-semibold text-white">
                  {s.n}
                </span>
                <h3 className="mt-2.5 text-[14px] font-semibold text-ink">{s.t}</h3>
                <p className="mt-1 text-[12.5px] leading-relaxed text-muted">{s.d}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* 4.5 two faces */}
      <section id="two-faces" className="mx-auto max-w-content px-4 pb-16 md:px-7">
        <Reveal>
          <h2 className="text-center text-[26px] font-semibold tracking-tight text-ink">Two faces, one library</h2>
        </Reveal>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          <Reveal>
            <div className="glass card-hover h-full p-6">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-control bg-primary-soft text-primary">
                  <Presentation size={17} />
                </span>
                <h3 className="text-[17px] font-semibold text-ink">Teacher face</h3>
              </div>
              <ul className="mt-4 space-y-2.5 text-[13.5px] text-body">
                {[
                  "Generate original tasks through the 7-stage proven pipeline",
                  "Inspect the reference solution, tests and validation report",
                  "Watch real student attempts arrive against your tasks",
                ].map((p) => (
                  <li key={p} className="flex items-start gap-2">
                    <Check size={14} strokeWidth={3} className="mt-1 shrink-0 text-primary" />
                    {p}
                  </li>
                ))}
              </ul>
              <Link to="/signup?role=teacher" className="btn-primary mt-5">
                Teacher signup
                <ArrowRight size={14} />
              </Link>
            </div>
          </Reveal>
          <Reveal delayMs={100}>
            <div className="glass card-hover h-full p-6">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-control bg-primary-soft text-primary">
                  <GraduationCap size={17} />
                </span>
                <h3 className="text-[17px] font-semibold text-ink">Student face</h3>
              </div>
              <ul className="mt-4 space-y-2.5 text-[13.5px] text-body">
                {[
                  "Solve verified tasks in the Monaco editor",
                  "Run against the public sample, submit for the full suite",
                  "Benchmark LLM and Naive solvers in the Solver Lab",
                ].map((p) => (
                  <li key={p} className="flex items-start gap-2">
                    <Check size={14} strokeWidth={3} className="mt-1 shrink-0 text-primary" />
                    {p}
                  </li>
                ))}
              </ul>
              <Link to="/signup?role=student" className="btn-primary mt-5">
                Student signup
                <ArrowRight size={14} />
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      {/* 4.6 solver lab */}
      <section id="solver-lab" className="border-y border-line bg-white">
        <div className="mx-auto max-w-content px-4 py-16 md:px-7">
          <Reveal>
            <h2 className="text-center text-[26px] font-semibold tracking-tight text-ink">Solver Lab</h2>
            <p className="mx-auto mt-2 max-w-xl text-center text-[14px] text-muted">
              Three solvers, one suite, real executions only.
            </p>
          </Reveal>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {[
              {
                icon: FlaskConical,
                t: "Human solver",
                d: "You write the code. The sandbox grades it against the full hidden suite and saves the attempt.",
              },
              {
                icon: Sparkles,
                t: "LLM solver",
                d: "The model solves blind from the statement alone. Pass or fail is shown exactly as executed.",
              },
              {
                icon: Bot,
                t: "Naive solver",
                d: "A deliberately trivial baseline. If it ever passes everything, the tests are flagged as too weak.",
              },
            ].map((c, i) => (
              <Reveal key={c.t} delayMs={i * 80}>
                <div className="glass h-full p-5">
                  <c.icon size={19} className="text-primary" />
                  <h3 className="mt-2.5 text-[15px] font-semibold text-ink">{c.t}</h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{c.d}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 4.7 validation */}
      <section className="mx-auto max-w-content px-4 py-16 md:px-7">
        <Reveal>
          <h2 className="text-center text-[26px] font-semibold tracking-tight text-ink">Every task survives four checks</h2>
        </Reveal>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              t: "Solvability",
              d: "The reference solution is executed against every test. Any failure sends the task to repair or rejection.",
            },
            {
              t: "Determinism",
              d: "Every input runs twice. One differing byte rejects the task - no ambiguous answers.",
            },
            {
              t: "Anti-triviality",
              d: "A naive solution must fail at least one test, proving the suite can tell real work from guesses.",
            },
            {
              t: "Non-duplication",
              d: "Token similarity against every verified task. Above the threshold, the task is rejected as a duplicate.",
            },
          ].map((c, i) => (
            <Reveal key={c.t} delayMs={i * 80}>
              <div className="glass h-full p-5">
                <ShieldCheck size={18} className="text-primary" />
                <h3 className="mt-2.5 text-[15px] font-semibold text-ink">{c.t}</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{c.d}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* 4.8 final CTA */}
      <section className="bg-primary">
        <div className="mx-auto flex max-w-content flex-col items-center gap-4 px-4 py-12 text-center md:px-7">
          <h2 className="text-[24px] font-semibold tracking-tight text-white">
            Build your first verified task today.
          </h2>
          <Link
            to="/signup?role=teacher"
            className="inline-flex h-10 items-center justify-center rounded-control bg-white px-5 text-[14px] font-semibold text-primary transition-colors duration-150 hover:bg-white/90"
          >
            Get started
          </Link>
        </div>
      </section>

      {/* 4.9 footer */}
      <footer className="border-t border-line bg-white">
        <div className="mx-auto max-w-content px-4 py-12 md:px-7">
          <div className="grid gap-10 md:grid-cols-[1.5fr_1fr_1fr]">
            <div>
              <Logo className="h-11" />
              <p className="mt-3 max-w-xs text-[13px] leading-relaxed text-muted">
                AI Coding Task Factory. Generate original coding challenges, prove them with real execution, and
                benchmark Human, LLM and Naive solvers against them.
              </p>
            </div>
            <nav aria-label="Footer product">
              <p className="micro-label">Product</p>
              <ul className="mt-3 space-y-2.5 text-[13.5px] font-medium text-body">
                <li><a href="#how-it-works" className="transition-colors duration-150 hover:text-primary">How It Works</a></li>
                <li><a href="#two-faces" className="transition-colors duration-150 hover:text-primary">For Teachers</a></li>
                <li><a href="#two-faces" className="transition-colors duration-150 hover:text-primary">For Students</a></li>
                <li><a href="#solver-lab" className="transition-colors duration-150 hover:text-primary">Solver Lab</a></li>
              </ul>
            </nav>
            <nav aria-label="Footer get started">
              <p className="micro-label">Get started</p>
              <ul className="mt-3 space-y-2.5 text-[13.5px] font-medium text-body">
                <li><Link to="/signup?role=teacher" className="transition-colors duration-150 hover:text-primary">Sign up as a Teacher</Link></li>
                <li><Link to="/signup?role=student" className="transition-colors duration-150 hover:text-primary">Sign up as a Student</Link></li>
                <li><Link to="/signin" className="transition-colors duration-150 hover:text-primary">Log in</Link></li>
              </ul>
            </nav>
          </div>
          <div className="mt-10 flex flex-col items-center justify-between gap-2.5 border-t border-line pt-5 md:flex-row">
            <p className="text-[12.5px] text-muted">Copyright {new Date().getFullYear()} Prova. All rights reserved.</p>
            <p className="text-[12.5px] text-muted">Built for the Innodata AI Hackathon - Coding Task Factory</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
