import { useState, type ReactNode } from "react";
import { LandingReveal } from "./LandingReveal";

/**
 * Six stage pipeline. Every artifact below is the shape the server actually
 * writes for prova_0012, trimmed to the lines that matter.
 */

type Stage = {
  num: string;
  name: string;
  role: string;
  title: string;
  desc: string;
  spec: Array<{ k: string; v: string }>;
  file: string;
  lang: string;
  code: ReactNode;
};

const K = ({ children }: { children: ReactNode }) => <span className="lp-tok-key">{children}</span>;
const S = ({ children }: { children: ReactNode }) => <span className="lp-tok-str">{children}</span>;
const N = ({ children }: { children: ReactNode }) => <span className="lp-tok-num">{children}</span>;
const D = ({ children }: { children: ReactNode }) => <span className="lp-tok-dim">{children}</span>;
const F = ({ children }: { children: ReactNode }) => <span className="lp-tok-fn">{children}</span>;

const STAGES: Stage[] = [
  {
    num: "01",
    name: "Generate",
    role: "AUTHOR",
    title: "An original problem, written to spec",
    desc: "A topic, a difficulty and a language go in. A statement, an input format, an output format and constraints come out.",
    spec: [
      { k: "model", v: "llm.primary" },
      { k: "schema", v: "task.v1" },
      { k: "retries", v: "2" },
    ],
    file: "schema.json",
    lang: "json",
    code: (
      <>
        <div>{"{"}</div>
        <div>{'  '}<K>"id"</K>: <S>"prova_0012"</S>,</div>
        <div>{'  '}<K>"title"</K>: <S>"Prime Check and Divisor List"</S>,</div>
        <div>{'  '}<K>"topic"</K>: <S>"Math"</S>,</div>
        <div>{'  '}<K>"difficulty"</K>: <S>"Easy"</S>,</div>
        <div>{'  '}<K>"constraints"</K>: [<S>"1 &lt;= n &lt;= 10^9"</S>],</div>
        <div>{'  '}<K>"language"</K>: <S>"Python"</S></div>
        <div>{"}"}</div>
      </>
    ),
  },
  {
    num: "02",
    name: "Solve",
    role: "SOLVE",
    title: "A reference solution that actually runs",
    desc: "The model writes Python for the problem it just authored. The code is stored with the task and never shown to solvers.",
    spec: [
      { k: "runtime", v: "python 3.12" },
      { k: "lines", v: "18" },
      { k: "source", v: "model" },
    ],
    file: "solution.py",
    lang: "python",
    code: (
      <>
        <div><K>def</K> <F>divisors</F>(n: <K>int</K>) -&gt; <K>list</K>[<K>int</K>]:</div>
        <div>{"    "}out = []</div>
        <div>{"    "}<K>for</K> d <K>in</K> <F>range</F>(<N>1</N>, <K>int</K>(n ** <N>0.5</N>) + <N>1</N>):</div>
        <div>{"        "}<K>if</K> n % d == <N>0</N>:</div>
        <div>{"            "}out.<F>append</F>(d)</div>
        <div>{"            "}<K>if</K> d != n // d:</div>
        <div>{"                "}out.<F>append</F>(n // d)</div>
        <div>{"    "}<K>return</K> <F>sorted</F>(out)</div>
      </>
    ),
  },
  {
    num: "03",
    name: "Test",
    role: "TEST",
    title: "Ten inputs, edge cases included",
    desc: "The model proposes ten inputs. Expected outputs stay null until stage 04 computes them by running the reference solution.",
    spec: [
      { k: "count", v: "10" },
      { k: "edge cases", v: "3" },
      { k: "expected", v: "null" },
    ],
    file: "tests.json",
    lang: "json",
    code: (
      <>
        <div>[</div>
        <div>{'  '}{"{"} <K>"input"</K>: <S>"97"</S>,{"     "}<K>"expected"</K>: <D>null</D> {"}"},</div>
        <div>{'  '}{"{"} <K>"input"</K>: <S>"100"</S>,{"    "}<K>"expected"</K>: <D>null</D> {"}"},</div>
        <div>{'  '}{"{"} <K>"input"</K>: <S>"1"</S>,{"      "}<K>"expected"</K>: <D>null</D> {"}"},</div>
        <div>{'  '}{"{"} <K>"input"</K>: <S>"999983"</S>, <K>"expected"</K>: <D>null</D> {"}"},</div>
        <div>{'  '}{"{"} <K>"input"</K>: <S>"1024"</S>,{"   "}<K>"expected"</K>: <D>null</D> {"}"}</div>
        <div>]</div>
      </>
    ),
  },
  {
    num: "04",
    name: "Execute",
    role: "EXECUTE",
    title: "Expected outputs from a real process",
    desc: "Every input runs through the sandbox. Stdout becomes the expected output. Nothing is inferred, nothing is copied from the model.",
    spec: [
      { k: "runs", v: "20" },
      { k: "sandbox", v: "subprocess" },
      { k: "timeout", v: "2.0 s" },
    ],
    file: "run.log",
    lang: "log",
    code: (
      <>
        <div><D>$ python3 run_tests.py --task prova_0012</D></div>
        <div>test 01/10  input 97      <span style={{ color: "#34d399" }}>PASS</span>   9.8 ms</div>
        <div>test 02/10  input 100     <span style={{ color: "#34d399" }}>PASS</span>  18.4 ms</div>
        <div>test 03/10  input 1       <span style={{ color: "#34d399" }}>PASS</span>   8.1 ms</div>
        <div>test 04/10  input 999983  <span style={{ color: "#34d399" }}>PASS</span>  42.1 ms</div>
        <div>test 05/10  input 1024    <span style={{ color: "#34d399" }}>PASS</span>  11.6 ms</div>
        <div><D>10 / 10 passed in 1.24 s</D></div>
      </>
    ),
  },
  {
    num: "05",
    name: "Verify",
    role: "VERIFY",
    title: "Four gates, one decision",
    desc: "Solvability, determinism, anti-triviality and duplication are checked in order. A failure sends the task back for repair or rejects it.",
    spec: [
      { k: "gates", v: "4" },
      { k: "result", v: "Verified" },
      { k: "attempts", v: "1" },
    ],
    file: "validation.json",
    lang: "json",
    code: (
      <>
        <div>{"{"}</div>
        <div>{'  '}<K>"solvable"</K>: <span style={{ color: "#34d399" }}>true</span>,</div>
        <div>{'  '}<K>"tests_passed"</K>: <S>"10/10"</S>,</div>
        <div>{'  '}<K>"deterministic"</K>: <span style={{ color: "#34d399" }}>true</span>,</div>
        <div>{'  '}<K>"anti_trivial"</K>: <span style={{ color: "#34d399" }}>true</span>,</div>
        <div>{'  '}<K>"duplicate_score"</K>: <N>0.0</N>,</div>
        <div>{'  '}<K>"status"</K>: <S>"Verified"</S></div>
        <div>{"}"}</div>
      </>
    ),
  },
  {
    num: "06",
    name: "Package",
    role: "PACKAGE",
    title: "A task that ships with its evidence",
    desc: "Task, solution, tests and report are written as one artifact with a content hash and a publish timestamp.",
    spec: [
      { k: "hash", v: "sha256" },
      { k: "files", v: "4" },
      { k: "status", v: "published" },
    ],
    file: "manifest.json",
    lang: "json",
    code: (
      <>
        <div>{"{"}</div>
        <div>{'  '}<K>"task"</K>: <S>"prova_0012"</S>,</div>
        <div>{'  '}<K>"hash"</K>: <S>"sha256:4f2a91c7"</S>,</div>
        <div>{'  '}<K>"files"</K>: [<S>"task.json"</S>, <S>"solution.py"</S>,</div>
        <div>{'            '}<S>"tests.json"</S>, <S>"validation.json"</S>],</div>
        <div>{'  '}<K>"published"</K>: <S>"2026-12-03T20:16:40Z"</S></div>
        <div>{"}"}</div>
      </>
    ),
  },
];

export function Pipeline() {
  const [active, setActive] = useState(0);
  const stage = STAGES[active];

  return (
    <section id="how-it-works" className="lp-sec lp-pipeline">
      <div className="lp-container">
        <LandingReveal>
          <div className="lp-sec-head">
            <div>
              <span className="lp-eyebrow">Pipeline</span>
              <h2 className="lp-h2" style={{ marginTop: 14 }}>
                Six stages. One verified artifact.
              </h2>
            </div>
            <p className="lp-sec-head__aside">
              The model proposes. Execution decides. Each stage leaves a file on disk that you can open and read.
            </p>
          </div>
        </LandingReveal>

        <LandingReveal delay={80}>
          <div className="lp-rail" role="group" aria-label="Pipeline stages">
            <div className="lp-rail__line" aria-hidden="true">
              <span className="lp-rail__trace" />
            </div>
            {STAGES.map((s, i) => (
              <button
                key={s.num}
                type="button"
                className="lp-stage"
                aria-pressed={i === active}
                onClick={() => setActive(i)}
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
              >
                <span className="lp-stage__node">{s.num}</span>
                <span className="lp-stage__label">{s.name}</span>
              </button>
            ))}
          </div>
        </LandingReveal>

        <LandingReveal delay={140}>
          <div className="lp-stage-panel">
            <div className="lp-stage-copy" key={stage.num}>
              <div className="lp-stage-copy__kicker">
                Stage {stage.num} <span>/ {stage.role}</span>
              </div>
              <h3>{stage.title}</h3>
              <p>{stage.desc}</p>
              <div className="lp-stage-spec">
                {stage.spec.map((row) => (
                  <div className="lp-stage-spec__row" key={row.k}>
                    <span>{row.k}</span>
                    <b>{row.v}</b>
                  </div>
                ))}
              </div>
            </div>
            <div className="lp-stage-code">
              <div className="lp-stage-code__bar">
                <span style={{ fontSize: 10.5, color: "#cbd5e1" }}>{stage.file}</span>
                <span>{stage.lang}</span>
              </div>
              <pre key={stage.num} className="lp-code-fade">
                <code>{stage.code}</code>
              </pre>
            </div>
          </div>
        </LandingReveal>
      </div>
    </section>
  );
}
