import { useEffect, useState, type CSSProperties } from "react";
import { Check, RotateCcw } from "lucide-react";

/**
 * Hero verification console. The test cases are real rows from
 * prova_0012 (Prime Check and Divisor List) in the seed data, so the panel
 * shows the same inputs and outputs the sandbox produced.
 */

type Case = { n: number; input: string; output: string; ms: string };

const CASES: Case[] = [
  { n: 5, input: "97", output: "prime 1 97", ms: "9.8" },
  { n: 6, input: "100", output: "composite 1 2 4 5 10 20 25 50 100", ms: "18.4" },
  { n: 7, input: "999983", output: "prime 1 999983", ms: "42.1" },
];

const REPORT = [
  { label: "Solvability", meta: "10 of 10", ms: "412 ms" },
  { label: "Determinism", meta: "run twice", ms: "824 ms" },
  { label: "Anti-triviality", meta: "naive 2 / 10", ms: "187 ms" },
  { label: "Non-duplication", meta: "score 0.00", ms: "96 ms" },
];

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

const delay = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

export function HeroConsole() {
  const reduced = usePrefersReducedMotion();
  const [runId, setRunId] = useState(0);
  const [caseIndex, setCaseIndex] = useState(0);

  useEffect(() => {
    if (reduced) return;
    const id = window.setInterval(() => {
      setCaseIndex((i) => (i + 1) % CASES.length);
    }, 4600);
    return () => window.clearInterval(id);
  }, [reduced, runId]);

  const active = CASES[caseIndex];

  const replay = () => {
    setCaseIndex(0);
    setRunId((r) => r + 1);
  };

  return (
    <div className="lp-console">
      <div className="lp-console__head">
        <div>
          <h2 className="lp-console__title">Prime Check and Divisor List</h2>
          <span className="lp-console__id">prova_0012</span>
          <div className="lp-tags">
            <span className="lp-tag">Easy</span>
            <span className="lp-tag">Math</span>
            <span className="lp-tag">Python</span>
          </div>
        </div>
        <span className="lp-verified">
          <span className="lp-verified__dot" aria-hidden="true" />
          <Check size={11} strokeWidth={3} aria-hidden="true" />
          Verified
        </span>
      </div>

      <div className="lp-run">
        <div className="lp-run__bar">
          <span className="lp-run__file">run_tests.py</span>
          <div className="lp-run__right">
            <span className="lp-run__meta">python 3.12</span>
            <button type="button" className="lp-replay" onClick={replay}>
              <RotateCcw size={10} strokeWidth={2} aria-hidden="true" />
              Replay
            </button>
          </div>
        </div>

        <div className="lp-run__body" aria-live="off">
          <div key={`${runId}-${caseIndex}`}>
            <div className="lp-ln lp-ln--cmd" style={delay(0)}>
              <span className="lp-ln__prompt">$</span>
              <span className="lp-ln__v lp-ln__v--dim">python3 run_tests.py --task prova_0012</span>
            </div>
            <div className="lp-ln lp-ln--cmd" style={delay(100)}>
              <span className="lp-ln__prompt">#</span>
              <span className="lp-ln__v lp-ln__v--dim">hidden suite: 10 tests, 3 edge cases</span>
            </div>
            <div className="lp-ln" style={delay(200)}>
              <span className="lp-ln__k">test</span>
              <span className="lp-ln__v">
                {String(active.n).padStart(2, "0")} / 10
                <span className="lp-ln__sp">input</span>
                {active.input}
              </span>
            </div>
            <div className="lp-ln" style={delay(300)}>
              <span className="lp-ln__k">expected</span>
              <span className="lp-ln__v lp-ln__v--dim">{active.output}</span>
            </div>
            <div className="lp-ln" style={delay(400)}>
              <span className="lp-ln__k">actual</span>
              <span className="lp-ln__v">{active.output}</span>
            </div>
            <div className="lp-ln" style={delay(500)}>
              <span className="lp-ln__k lp-ln__v--pass">PASS</span>
              <span className="lp-ln__v lp-ln__v--pass">
                {active.ms} ms
                {!reduced && <span className="lp-caret" aria-hidden="true" />}
              </span>
            </div>
          </div>
        </div>

        <div className="lp-run__foot">
          <div className="lp-bars" aria-hidden="true">
            {Array.from({ length: 10 }).map((_, i) => (
              <span
                key={i}
                className={`lp-bar lp-bar--pass${i === active.n - 1 && !reduced ? " lp-bar--live" : ""}`}
              />
            ))}
          </div>
          <div className="lp-run__summary">
            <span>10 / 10 tests passed</span>
            <span>suite 1.24 s</span>
          </div>
        </div>
      </div>

      <div className="lp-report">
        {REPORT.map((r, i) => (
          <div className="lp-report__cell" key={r.label}>
            <span className="lp-check" style={delay(160 + i * 90)} aria-hidden="true">
              <Check size={9} strokeWidth={3.2} />
            </span>
            <div>
              <p className="lp-report__label">{r.label}</p>
              <div className="lp-report__meta">
                <span>{r.meta}</span>
                <span className="lp-report__ms">{r.ms}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
