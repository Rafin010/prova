import type { CSSProperties } from "react";
import { LandingReveal } from "./LandingReveal";

/**
 * Solver Lab matrix. Three solvers, one hidden suite of ten tests, and the
 * pass pattern each one produced.
 */

type Row = {
  idx: string;
  name: string;
  note: string;
  pass: number;
  total: number;
  verdict: "Accepted" | "Partial" | "Rejected";
  chip: "pass" | "warn" | "fail";
  noteLong: string;
};

const ROWS: Row[] = [
  {
    idx: "01",
    name: "Human solver",
    note: "writes in the browser",
    pass: 10,
    total: 10,
    verdict: "Accepted",
    chip: "pass",
    noteLong: "The student writes the solution. The sandbox grades it against all ten tests and stores the attempt with per test detail.",
  },
  {
    idx: "02",
    name: "LLM solver",
    note: "solves blind from the statement",
    pass: 8,
    total: 10,
    verdict: "Partial",
    chip: "warn",
    noteLong: "The model reads the statement only and never sees the tests. The score is whatever the run returns, partial runs included.",
  },
  {
    idx: "03",
    name: "Naive solver",
    note: "two line baseline",
    pass: 2,
    total: 10,
    verdict: "Rejected",
    chip: "fail",
    noteLong: "A deliberately shallow solution. If it passes the whole suite, the tests are too weak and the task is rejected before publication.",
  },
];

const segDelay = (i: number) => ({ "--i": i }) as CSSProperties;

export function SolverMatrix() {
  return (
    <section id="solver-lab" className="lp-sec lp-lab">
      <div className="lp-container">
        <LandingReveal>
          <div className="lp-sec-head">
            <div>
              <span className="lp-eyebrow">Benchmark</span>
              <h2 className="lp-h2" style={{ marginTop: 14 }}>
                Solver Lab
              </h2>
            </div>
            <p className="lp-sec-head__aside">
              Three solvers run against the exact same hidden suite. Every bar below is a real test result, not an
              estimate.
            </p>
          </div>
        </LandingReveal>

        <LandingReveal delay={80}>
          <div className="lp-lab__panel">
            <div className="lp-lab__head">
              <div className="lp-lab__task">
                <b>Prime Check and Divisor List</b>
                <span>prova_0012</span>
              </div>
              <div className="lp-lab__meta">
                <span>hidden suite · 10 tests</span>
                <em>Python</em>
              </div>
            </div>

            {ROWS.map((row) => (
              <div className="lp-solver-row" key={row.name}>
                <div className="lp-solver-name">
                  <span className="lp-solver-name__idx">{row.idx}</span>
                  <div>
                    <span className="lp-solver-name__t">{row.name}</span>
                    <span className="lp-solver-name__d">{row.note}</span>
                  </div>
                </div>
                <div className="lp-solver-bar" aria-hidden="true">
                  {Array.from({ length: row.total }).map((_, i) => (
                    <span
                      key={i}
                      className={`lp-seg ${i < row.pass ? "lp-seg--pass" : "lp-seg--fail"}`}
                      style={segDelay(i)}
                    />
                  ))}
                </div>
                <div className="lp-solver-score">
                  {row.pass}
                  <span>/{row.total}</span>
                </div>
                <div className="lp-solver-verdict">
                  <span className={`lp-chip lp-chip--${row.chip}`}>{row.verdict}</span>
                </div>
              </div>
            ))}
          </div>
        </LandingReveal>

        <LandingReveal delay={120}>
          <div className="lp-lab__notes">
            {ROWS.map((row) => (
              <div className="lp-lab__note" key={row.name}>
                <span className="lp-mono">{row.name}</span>
                <h3>{row.verdict === "Rejected" ? "Rejected as trivial" : `${row.pass} of ${row.total} tests`}</h3>
                <p>{row.noteLong}</p>
              </div>
            ))}
          </div>
          <div className="lp-lab__foot">
            <span>A naive pass would flag the suite as too weak.</span>
            <span>Rejected before publication.</span>
          </div>
        </LandingReveal>
      </div>
    </section>
  );
}
