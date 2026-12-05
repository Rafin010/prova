import { Fragment, useEffect, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Bot,
  Check,
  CopyCheck,
  Menu,
  Play,
  Presentation,
  Repeat2,
  GraduationCap,
  X,
} from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { LandingReveal } from "../components/landing/LandingReveal";
import { HeroConsole } from "../components/landing/HeroConsole";
import { Pipeline } from "../components/landing/Pipeline";
import { SolverMatrix } from "../components/landing/SolverMatrix";
import { BotIcon, CopyCheckIcon, ShieldIcon, TerminalIcon } from "../components/landing/icons";
import "../styles/landing.css";

interface PublicStats {
  verified_tasks: number;
  topics: number;
  benchmark_runs: number;
  mean_validation_pass_rate: number;
}

// Marks are the official language SVGs shipped in client/public. Python is the
// only runtime that executes in the sandbox today, so it carries the live tag.
const LANGUAGES: Array<{ name: string; file: string; live?: boolean }> = [
  { name: "Python", file: "python", live: true },
  { name: "C++", file: "cplusplus" },
  { name: "C#", file: "csharp" },
  { name: "Go", file: "go" },
  { name: "Rust", file: "rust" },
  { name: "Kotlin", file: "kotlin" },
  { name: "Swift", file: "swift" },
  { name: "Ruby", file: "ruby" },
  { name: "JavaScript", file: "javascript" },
  { name: "TypeScript", file: "typescript" },
  { name: "Java", file: "openjdk" },
  { name: "C", file: "c" },
  { name: "PHP", file: "php" },
];

const NAV_LINKS = [
  { href: "#how-it-works", label: "How It Works" },
  { href: "#for-teachers", label: "For Teachers" },
  { href: "#for-students", label: "For Students" },
  { href: "#solver-lab", label: "Solver Lab" },
];

const rise = (i: number) => ({ "--i": i }) as CSSProperties;

function Mark() {
  return (
    <Link to="/" className="lp-mark" aria-label="Prova home">
      <img src="/prova-logo-trim.png" alt="" className="lp-mark__logo" draggable={false} />
    </Link>
  );
}

export function Landing() {
  const { user } = useAuth();
  const [stats, setStats] = useState<PublicStats | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  // If the API fails the metrics bar is simply absent. No invented numbers.
  useEffect(() => {
    api
      .publicStats()
      .then(setStats)
      .catch(() => setStats(null));
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const metrics = stats
    ? [
        { value: stats.verified_tasks.toLocaleString(), label: "Verified tasks" },
        { value: String(stats.topics), label: "Topics covered" },
        { value: stats.benchmark_runs.toLocaleString(), label: "Benchmark runs" },
        {
          value: `${Number.isInteger(stats.mean_validation_pass_rate)
            ? stats.mean_validation_pass_rate
            : stats.mean_validation_pass_rate.toFixed(1)}%`,
          label: "Verified rate",
        },
      ]
    : [];

  return (
    <div className="lp-root">
      <a
        href="#main"
        style={{
          position: "absolute",
          left: -9999,
          top: 0,
          zIndex: 100,
        }}
        onFocus={(e) => {
          e.currentTarget.style.left = "16px";
          e.currentTarget.style.top = "12px";
          e.currentTarget.style.padding = "8px 12px";
          e.currentTarget.style.background = "#fff";
          e.currentTarget.style.border = "1px solid #e5e7eb";
          e.currentTarget.style.borderRadius = "6px";
        }}
        onBlur={(e) => {
          e.currentTarget.style.left = "-9999px";
        }}
      >
        Skip to content
      </a>

      <header className="lp-nav" data-scrolled={scrolled}>
        <div className="lp-nav__inner">
          <Mark />

          <nav className="lp-nav__links" aria-label="Main">
            {NAV_LINKS.map((l) => (
              <a key={l.label} href={l.href} className="lp-nav__link">
                {l.label}
              </a>
            ))}
          </nav>

          <div className="lp-nav__actions">
            {user ? (
              <Link to={user.role === "STUDENT" ? "/student" : "/teacher"} className="lp-btn lp-btn--primary lp-btn--sm">
                Open dashboard
                <ArrowRight size={13} strokeWidth={2} aria-hidden="true" />
              </Link>
            ) : (
              <>
                <Link to="/signin" className="lp-btn lp-btn--ghost">
                  Log In
                </Link>
                <Link to="/signup?role=student" className="lp-btn lp-btn--primary lp-btn--sm">
                  Get Started
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="lp-nav__burger"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            aria-controls="lp-mobile-menu"
          >
            {menuOpen ? <X size={17} /> : <Menu size={17} />}
          </button>
        </div>

        {menuOpen && (
          <div className="lp-nav__sheet" id="lp-mobile-menu">
            {NAV_LINKS.map((l) => (
              <a key={l.label} href={l.href} onClick={() => setMenuOpen(false)}>
                {l.label}
              </a>
            ))}
            <div className="lp-nav__sheet-cta">
              {user ? (
                <Link
                  to={user.role === "STUDENT" ? "/student" : "/teacher"}
                  className="lp-btn lp-btn--primary"
                  onClick={() => setMenuOpen(false)}
                >
                  Open dashboard
                </Link>
              ) : (
                <>
                  <Link to="/signin" className="lp-btn lp-btn--secondary" onClick={() => setMenuOpen(false)}>
                    Log In
                  </Link>
                  <Link
                    to="/signup?role=student"
                    className="lp-btn lp-btn--primary"
                    onClick={() => setMenuOpen(false)}
                  >
                    Get Started
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main id="main">
        {/* ------------------------------------------------------------- hero */}
        <section className="lp-hero">
          <div className="lp-container lp-hero__grid">
            <div className="lp-hero__copy">
              <h1 className="lp-h1 lp-rise" style={rise(0)}>
                Coding tasks that prove themselves.
              </h1>

              <p className="lp-hero__sub lp-rise" style={rise(1)}>
                An original challenge, a reference solution, ten tests executed in a real sandbox, and a benchmark
                against human, LLM and naive solvers. No task ships without a passing run.
              </p>

              <div className="lp-hero__cta lp-rise" style={rise(2)}>
                <Link to="/signup?role=teacher" className="lp-btn lp-btn--primary">
                  <Presentation size={15} strokeWidth={1.8} aria-hidden="true" />
                  Start as a Teacher
                </Link>
                <Link to="/signup?role=student" className="lp-btn lp-btn--secondary">
                  <GraduationCap size={15} strokeWidth={1.8} aria-hidden="true" />
                  Try as a Student
                </Link>
              </div>

              {metrics.length > 0 && (
                <div className="lp-metrics lp-rise" style={rise(3)}>
                  {metrics.map((m) => (
                    <div className="lp-metric" key={m.label}>
                      <span className="lp-metric__value">{m.value}</span>
                      <span className="lp-metric__label">{m.label}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lp-hero__aside lp-rise" style={rise(2)}>
              <HeroConsole />
            </div>
          </div>
        </section>

        {/* --------------------------------------------------- guarantees strip */}
        <section className="lp-guarantees" aria-label="Verification guarantees">
          <div className="lp-container">
            <div className="lp-guarantees__grid">
              {[
                { icon: TerminalIcon, title: "Every task executed", sub: "10 tests, real sandbox" },
                { icon: ShieldIcon, title: "100% test pass required", sub: "one failure blocks it" },
                { icon: BotIcon, title: "Naive solution tested", sub: "must fail one test" },
                { icon: CopyCheckIcon, title: "Duplicate checked", sub: "similarity below 0.85" },
              ].map((g) => (
                <div className="lp-guarantee" key={g.title}>
                  <span className="lp-guarantee__icon">
                    <g.icon size={15} />
                  </span>
                  <div>
                    <p className="lp-guarantee__title">{g.title}</p>
                    <p className="lp-guarantee__sub">{g.sub}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------- languages */}
        <section className="lp-lang" aria-labelledby="lp-lang-title">
          <div className="lp-container">
            <LandingReveal>
              <div className="lp-lang__head">
                <div>
                  <span className="lp-eyebrow">Coverage</span>
                  <h2 className="lp-h2" id="lp-lang-title" style={{ marginTop: 14 }}>
                    Every language your class speaks.
                  </h2>
                </div>
                <p className="lp-lang__note">
                  Tasks are authored in the language you teach. Python executes live in the sandbox today, and more
                  runtimes follow.
                </p>
              </div>
            </LandingReveal>
          </div>

          <div className="lp-marquee" aria-label="Supported languages">
            <div className="lp-marquee__track">
              {[0, 1].map((copy) => (
                <div className="lp-marquee__group" key={copy} aria-hidden={copy === 1}>
                  {LANGUAGES.map((l) => (
                    <div className="lp-langcard" key={`${copy}-${l.name}`}>
                      <img src={`/lang-${l.file}.svg`} alt="" draggable={false} />
                      <span className="lp-langcard__name">{l.name}</span>
                      {l.live && (
                        <span className="lp-langcard__live" title="Executes live in the sandbox">
                          Live
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </section>

        <Pipeline />

        {/* -------------------------------------------------------- workspaces */}
        <section id="two-faces" className="lp-sec lp-workspaces">
          <div className="lp-container">
            <LandingReveal>
              <div className="lp-sec-head">
                <div>
                  <span className="lp-eyebrow">Workspaces</span>
                  <h2 className="lp-h2" style={{ marginTop: 14 }}>
                    Two workflows, one verified library
                  </h2>
                </div>
                <p className="lp-sec-head__aside">
                  Teachers author and verify. Students solve against the same suite. Both read from one task library,
                  so a problem published once is graded the same way for everyone.
                </p>
              </div>
            </LandingReveal>

            <div className="lp-workspaces__grid">
              <LandingReveal>
                <article className="lp-ws" id="for-teachers">
                  <div className="lp-ws__head">
                    <span className="lp-ws__icon">
                      <Presentation size={17} strokeWidth={1.7} aria-hidden="true" />
                    </span>
                    <div>
                      <span className="lp-ws__role">Authoring workspace</span>
                      <h3 className="lp-ws__title">For Teachers</h3>
                    </div>
                  </div>

                  <div className="lp-ws__preview">
                    <div className="lp-prev__bar">
                      <span>pipeline · prova_0012</span>
                      <span>6 / 6 stages</span>
                    </div>
                    <div className="lp-prev__body">
                      <div className="lp-prev__pipe">
                        {Array.from({ length: 6 }).map((_, i) => (
                          <Fragment key={i}>
                            <span className="lp-prev__node">
                              <Check size={10} strokeWidth={3.2} aria-hidden="true" />
                            </span>
                            {i < 5 && <span className="lp-prev__connector" aria-hidden="true" />}
                          </Fragment>
                        ))}
                      </div>
                      <div className="lp-prev__rows">
                        <div className="lp-prev__row">
                          <span>tests</span>
                          <b>10 / 10 passed</b>
                        </div>
                        <div className="lp-prev__row">
                          <span>determinism</span>
                          <b>run twice, equal</b>
                        </div>
                        <div className="lp-prev__row">
                          <span>anti-triviality</span>
                          <b>naive 2 / 10</b>
                        </div>
                        <div className="lp-prev__row">
                          <span>duplicate</span>
                          <b>similarity 0.00</b>
                        </div>
                      </div>
                    </div>
                  </div>

                  <ul className="lp-ws__points">
                    <li>
                      <Check size={14} strokeWidth={2.6} aria-hidden="true" />
                      Generate tasks through the six-stage pipeline, then read the full validation report.
                    </li>
                    <li>
                      <Check size={14} strokeWidth={2.6} aria-hidden="true" />
                      Inspect the reference solution and all ten tests before a task is published.
                    </li>
                    <li>
                      <Check size={14} strokeWidth={2.6} aria-hidden="true" />
                      Watch student attempts arrive with per-test results and timings.
                    </li>
                  </ul>

                  <div className="lp-ws__foot">
                    <Link to="/signup?role=teacher" className="lp-btn lp-btn--primary">
                      Start as a Teacher
                      <ArrowRight size={14} strokeWidth={2} className="lp-btn__arrow" aria-hidden="true" />
                    </Link>
                    <span className="lp-mono" style={{ fontSize: 10, letterSpacing: "0.08em", color: "#64748b" }}>
                      AUTHORING
                    </span>
                  </div>
                </article>
              </LandingReveal>

              <LandingReveal delay={90}>
                <article className="lp-ws" id="for-students">
                  <div className="lp-ws__head">
                    <span className="lp-ws__icon">
                      <GraduationCap size={17} strokeWidth={1.7} aria-hidden="true" />
                    </span>
                    <div>
                      <span className="lp-ws__role">Student sandbox</span>
                      <h3 className="lp-ws__title">For Students</h3>
                    </div>
                  </div>

                  <div className="lp-ws__preview lp-ws__preview--dark">
                    <div className="lp-prev__bar lp-prev__bar--dark">
                      <span>solution.py</span>
                      <span>python 3.12</span>
                    </div>
                    <div className="lp-prev__body">
                      <div className="lp-prev__code">
                        <div>
                          <span className="lp-tok-key">def</span> <span className="lp-tok-fn">solve</span>(n):
                        </div>
                        <div>{"    "}out = []</div>
                        <div>
                          {"    "}
                          <span className="lp-tok-key">for</span> d <span className="lp-tok-key">in</span>{" "}
                          <span className="lp-tok-fn">range</span>(<span className="lp-tok-num">1</span>, n +{" "}
                          <span className="lp-tok-num">1</span>):
                        </div>
                        <div>
                          {"        "}
                          <span className="lp-tok-key">if</span> n % d == <span className="lp-tok-num">0</span>: out.
                          <span className="lp-tok-fn">append</span>(d)
                        </div>
                        <div>
                          {"    "}
                          <span className="lp-tok-key">return</span> out
                        </div>
                      </div>
                      <div className="lp-prev__out">
                        <span>sample 2 / 2 passed</span>
                        <span>41 ms</span>
                      </div>
                    </div>
                  </div>

                  <ul className="lp-ws__points">
                    <li>
                      <Check size={14} strokeWidth={2.6} aria-hidden="true" />
                      Solve verified tasks in a Monaco editor with Python execution in the sandbox.
                    </li>
                    <li>
                      <Check size={14} strokeWidth={2.6} aria-hidden="true" />
                      Run the public sample first, then submit for the hidden suite.
                    </li>
                    <li>
                      <Check size={14} strokeWidth={2.6} aria-hidden="true" />
                      Benchmark LLM and naive solvers in the Solver Lab against the same tests.
                    </li>
                  </ul>

                  <div className="lp-ws__foot">
                    <Link to="/signup?role=student" className="lp-btn lp-btn--secondary">
                      Try as a Student
                      <ArrowRight size={14} strokeWidth={2} className="lp-btn__arrow" aria-hidden="true" />
                    </Link>
                    <span className="lp-mono" style={{ fontSize: 10, letterSpacing: "0.08em", color: "#64748b" }}>
                      PRACTICE
                    </span>
                  </div>
                </article>
              </LandingReveal>
            </div>
          </div>
        </section>

        <SolverMatrix />

        {/* ------------------------------------------------------------- gates */}
        <section className="lp-sec lp-sec--white">
          <div className="lp-container">
            <LandingReveal>
              <div className="lp-sec-head">
                <div>
                  <span className="lp-eyebrow">Quality</span>
                  <h2 className="lp-h2" style={{ marginTop: 14 }}>
                    Every task survives four checks
                  </h2>
                </div>
                <p className="lp-sec-head__aside">
                  A task is marked Verified only when all four gates pass. Any failure sends it back for repair or
                  rejects it outright.
                </p>
              </div>
            </LandingReveal>

            <LandingReveal delay={80}>
              <div className="lp-gates">
                <div className="lp-gate">
                  <div className="lp-gate__top">
                    <span className="lp-gate__index">Gate 01</span>
                    <span className="lp-gate__icon">
                      <Play size={16} strokeWidth={1.5} aria-hidden="true" />
                    </span>
                  </div>
                  <h3>Solvability</h3>
                  <p>
                    The reference solution runs against every test. A single failing output blocks the task before it
                    reaches a student.
                  </p>
                  <div className="lp-gate__viz">
                    <div className="lp-viz-line">
                      <span>executed</span>
                      <b>10 / 10</b>
                    </div>
                    <div className="lp-viz-line">
                      <span>exit code 0</span>
                      <b>412 ms</b>
                    </div>
                  </div>
                </div>

                <div className="lp-gate">
                  <div className="lp-gate__top">
                    <span className="lp-gate__index">Gate 02</span>
                    <span className="lp-gate__icon">
                      <Repeat2 size={16} strokeWidth={1.5} aria-hidden="true" />
                    </span>
                  </div>
                  <h3>Determinism</h3>
                  <p>
                    Every input runs twice. One differing byte rejects the task, so an answer cannot drift between two
                    runs of the same code.
                  </p>
                  <div className="lp-gate__viz">
                    <div className="lp-viz-line">
                      <span>run 1</span>
                      <b>sha 4f2a91c7</b>
                    </div>
                    <div className="lp-viz-line">
                      <span>
                        run 2 <span className="ok">match</span>
                      </span>
                      <b>sha 4f2a91c7</b>
                    </div>
                  </div>
                </div>

                <div className="lp-gate">
                  <div className="lp-gate__top">
                    <span className="lp-gate__index">Gate 03</span>
                    <span className="lp-gate__icon">
                      <Bot size={16} strokeWidth={1.5} aria-hidden="true" />
                    </span>
                  </div>
                  <h3>Anti-triviality</h3>
                  <p>
                    A naive solution must fail at least one test. A suite that a two-line guess can pass proves nothing
                    about the student who solved it.
                  </p>
                  <div className="lp-gate__viz">
                    <div className="lp-viz-line">
                      <span>naive score</span>
                      <b>2 / 10</b>
                    </div>
                    <div className="lp-viz-line">
                      <span>verdict</span>
                      <span className="lp-chip lp-chip--fail">rejected</span>
                    </div>
                  </div>
                </div>

                <div className="lp-gate">
                  <div className="lp-gate__top">
                    <span className="lp-gate__index">Gate 04</span>
                    <span className="lp-gate__icon">
                      <CopyCheck size={16} strokeWidth={1.5} aria-hidden="true" />
                    </span>
                  </div>
                  <h3>Non-duplication</h3>
                  <p>
                    Every statement is compared against the verified library. Above the similarity threshold, the task
                    is rejected as a duplicate.
                  </p>
                  <div className="lp-gate__viz">
                    <div className="lp-viz-inline">
                      <span>similarity</span>
                      <b>0.14</b>
                    </div>
                    <div className="lp-meter" aria-hidden="true">
                      <span className="lp-meter__fill" />
                      <span className="lp-meter__mark" />
                    </div>
                    <div className="lp-viz-inline">
                      <span>threshold 0.85</span>
                      <span className="ok">below limit</span>
                    </div>
                  </div>
                </div>
              </div>
            </LandingReveal>
          </div>
        </section>

        {/* --------------------------------------------------------------- CTA */}
        <section className="lp-cta-wrap">
          <div className="lp-container">
            <LandingReveal>
              <div className="lp-cta">
                <div className="lp-cta__inner">
                  <div>
                    <h2>Build your first verified task today.</h2>
                    <p>One task. Ten tests. Four gates.</p>
                    <div className="lp-cta__actions">
                      <Link to="/signup?role=teacher" className="lp-btn lp-btn--primary">
                        Start as a Teacher
                        <ArrowRight size={14} strokeWidth={2} className="lp-btn__arrow" aria-hidden="true" />
                      </Link>
                      <Link to="/signup?role=student" className="lp-btn lp-btn--onDark">
                        Try as a Student
                      </Link>
                    </div>
                  </div>
                  <div className="lp-cta__receipt" aria-hidden="true">
                    <div>
                      <span>status</span>
                      <b className="ok">Verified</b>
                    </div>
                    <div>
                      <span>tests</span>
                      <b>10 / 10</b>
                    </div>
                    <div>
                      <span>gates</span>
                      <b>4 / 4</b>
                    </div>
                    <div>
                      <span>hash</span>
                      <b>4f2a91c7</b>
                    </div>
                  </div>
                </div>
              </div>
            </LandingReveal>
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-container">
          <div className="lp-footer__grid">
            <div className="lp-footer__brand">
              <Mark />
              <p>
                An AI coding task factory. Generates original challenges, proves them with real execution, and
                benchmarks human, LLM and naive solvers against the same suite.
              </p>
            </div>

            <nav aria-label="Product">
              <p className="lp-footer__label">Product</p>
              <ul className="lp-footer__list">
                {NAV_LINKS.map((l) => (
                  <li key={l.label}>
                    <a href={l.href}>{l.label}</a>
                  </li>
                ))}
              </ul>
            </nav>

            <nav aria-label="Get started">
              <p className="lp-footer__label">Get Started</p>
              <ul className="lp-footer__list">
                <li>
                  <Link to="/signup?role=teacher">Sign up as a Teacher</Link>
                </li>
                <li>
                  <Link to="/signup?role=student">Sign up as a Student</Link>
                </li>
                <li>
                  <Link to="/signin">Log in</Link>
                </li>
              </ul>
            </nav>
          </div>

          <div className="lp-footer__bottom">
            <p>Copyright {new Date().getFullYear()} Prova. All rights reserved.</p>
            <p className="lp-mono">Built for the Innodata AI Hackathon: Coding Task Factory</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
