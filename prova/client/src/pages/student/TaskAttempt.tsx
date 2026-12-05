import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Loader2, Play, Send, CheckCircle2, XCircle } from "lucide-react";
import { api } from "../../lib/api";
import type { PublicRunSample, StudentAttempt, StudentTask } from "../../lib/types";
import { ProvaCodeEditor } from "../../components/ProvaCodeEditor";
import { difficultyBadgeClass, formatDateTime } from "../../lib/utils";

const STARTER = `import sys

def main():
    data = sys.stdin.read().split()
    # TODO: solve the problem
    print(data[0] if data else 0)

main()
`;

type RunResult = {
  status: string;
  passed: number;
  total: number;
  score: number;
  durationMs: number;
  perTest: Array<{ index: number; passed: boolean }>;
  publicSample: boolean;
  tests: PublicRunSample[];
  firstFailure: { input: string; expected: string; actualOrError: string } | null;
};

export function TaskAttempt() {
  const { id } = useParams<{ id: string }>();
  const [task, setTask] = useState<StudentTask | null>(null);
  const [myAttempts, setMyAttempts] = useState<StudentAttempt[]>([]);
  const [notFound, setNotFound] = useState(false);
  const [code, setCode] = useState(STARTER);
  const [running, setRunning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [runResult, setRunResult] = useState<RunResult | null>(null);
  const [submitResult, setSubmitResult] = useState<StudentAttempt | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    api
      .studentTask(id)
      .then((r) => {
        setTask(r.task);
        setMyAttempts(r.myAttempts);
      })
      .catch(() => setNotFound(true));
  }, [id]);

  const doRun = async () => {
    if (!id) return;
    setRunning(true);
    setError(null);
    setRunResult(null);
    try {
      const r = await api.studentRun({ taskId: id, code });
      setRunResult(r);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Run failed");
    } finally {
      setRunning(false);
    }
  };

  const doSubmit = async () => {
    if (!id) return;
    setSubmitting(true);
    setError(null);
    setSubmitResult(null);
    try {
      const r = await api.studentSubmit({ taskId: id, code });
      setSubmitResult(r.attempt);
      setMyAttempts((prev) => [r.attempt, ...prev].slice(0, 10));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submit failed");
    } finally {
      setSubmitting(false);
    }
  };

  if (notFound) {
    return (
      <div className="glass p-8 text-center">
        <p className="text-body">This task does not exist or is not available to students.</p>
        <Link to="/student/browse" className="btn-ghost mt-3">Back to Browse Tasks</Link>
      </div>
    );
  }

  if (!task) {
    return (
      <div className="glass p-10">
        <div className="skeleton h-6 w-2/3" />
        <div className="skeleton mt-3 h-4 w-full" />
        <div className="skeleton mt-2 h-4 w-5/6" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <Link to="/student/browse" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-primary hover:text-primary-hover">
        <ArrowLeft size={14} />
        Browse Tasks
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-tight text-ink">{task.title}</h1>
          <div className="mt-1.5 flex items-center gap-2 text-[12.5px] text-muted">
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${difficultyBadgeClass(task.difficulty)}`}>
              {task.difficulty}
            </span>
            <span>{task.topic}</span>
            <span>- {task.language}</span>
          </div>
        </div>
        <div className="flex gap-2">
          <button className="btn-ghost" onClick={doRun} disabled={running || submitting}>
            {running ? <Loader2 size={15} className="animate-spin" /> : <Play size={15} />}
            Run
          </button>
          <button className="btn-primary" onClick={doSubmit} disabled={running || submitting}>
            {submitting ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
            Submit
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-card border border-danger/30 bg-[#FDECEC] px-4 py-3 text-[13.5px] text-[#B33B3B]">
          {error}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[5fr_4fr]">
        <div className="space-y-5">
          <div className="glass p-5">
            <h2 className="text-[15px] font-semibold text-ink">Statement</h2>
            <p className="mt-2 whitespace-pre-wrap text-[13.5px] leading-relaxed text-body">{task.statement}</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <p className="micro-label">Input format</p>
                <p className="mt-1 whitespace-pre-wrap text-[12.5px] text-body">{task.input_format}</p>
              </div>
              <div>
                <p className="micro-label">Output format</p>
                <p className="mt-1 whitespace-pre-wrap text-[12.5px] text-body">{task.output_format}</p>
              </div>
            </div>
            <p className="micro-label mt-4">Constraints</p>
            <ul className="mt-1 list-inside list-disc text-[12.5px] text-body">
              {task.constraints.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
          </div>

          <div className="glass p-5">
            <h2 className="text-[15px] font-semibold text-ink">Examples</h2>
            {task.examples.map((ex, i) => (
              <div key={i} className="mt-3 grid gap-2 sm:grid-cols-2">
                <div className="rounded-control border border-line bg-canvas p-3">
                  <p className="micro-label">Example {i + 1} input</p>
                  <pre className="mt-1 overflow-x-auto whitespace-pre-wrap font-mono text-[12px] text-body">{ex.input}</pre>
                </div>
                <div className="rounded-control border border-line bg-canvas p-3">
                  <p className="micro-label">Expected output</p>
                  <pre className="mt-1 overflow-x-auto whitespace-pre-wrap font-mono text-[12px] text-body">{ex.output}</pre>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-5">
          <div className="glass overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
              <span className="text-[12.5px] font-medium text-muted">solution.py - Python</span>
              <span className="text-[11.5px] text-muted">stdin to stdout</span>
            </div>
            <ProvaCodeEditor initialCode={STARTER} taskId={task.id} onCodeChange={setCode} height={340} />
          </div>

          {runResult && (
            <div className="glass p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-[15px] font-semibold text-ink">
                  Run result - public sample ({runResult.passed}/{runResult.total})
                </h2>
                {runResult.score === 100 ? (
                  <CheckCircle2 size={16} className="text-success" />
                ) : (
                  <XCircle size={16} className="text-danger" />
                )}
              </div>
              <ul className="mt-3 space-y-2">
                {runResult.tests.map((t) => (
                  <li key={t.index} className="rounded-control border border-line p-3">
                    <p className="flex items-center gap-2 text-[12.5px] font-medium">
                      {t.passed ? (
                        <CheckCircle2 size={13} className="text-success" />
                      ) : (
                        <XCircle size={13} className="text-danger" />
                      )}
                      Sample test {t.index + 1} - {t.passed ? "passed" : "failed"}
                    </p>
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      <div>
                        <p className="micro-label">Input</p>
                        <pre className="mt-0.5 whitespace-pre-wrap font-mono text-[11.5px] text-body">{t.input}</pre>
                      </div>
                      <div>
                        <p className="micro-label">Expected</p>
                        <pre className="mt-0.5 whitespace-pre-wrap font-mono text-[11.5px] text-body">{t.expected}</pre>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-[12px] text-muted">
                Submit grades your code against the full hidden suite.
              </p>
            </div>
          )}

          {submitResult && (
            <div className="glass p-5">
              <h2 className="text-[15px] font-semibold text-ink">Graded result</h2>
              <div className="mt-2 flex items-center gap-3">
                <span
                  className={`rounded-full px-2.5 py-1 text-[12px] font-semibold ${
                    submitResult.status === "passed" ? "bg-[#E8F5E9] text-[#1E7D46]" : "bg-[#FDECEC] text-[#B33B3B]"
                  }`}
                >
                  {submitResult.status === "passed" ? "All tests passed" : "Failed"}
                </span>
                <span className="text-[13.5px] font-semibold text-ink">
                  {submitResult.passed}/{submitResult.total} tests - score {submitResult.score}
                </span>
                <span className="text-[12px] text-muted">{(submitResult.durationMs / 1000).toFixed(2)}s</span>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {submitResult.perTest.map((t) => (
                  <span
                    key={t.index}
                    title={`Test ${t.index + 1}: ${t.passed ? "passed" : "failed"}`}
                    className={`flex h-6 w-6 items-center justify-center rounded text-[10.5px] font-semibold ${
                      t.passed ? "bg-[#E8F5E9] text-[#1E7D46]" : "bg-[#FDECEC] text-[#B33B3B]"
                    }`}
                  >
                    {t.index + 1}
                  </span>
                ))}
              </div>
              <p className="mt-2 text-[12px] text-muted">
                Hidden test inputs and expected outputs are not shown. Saved to{" "}
                <Link to={`/student/attempts/${submitResult.id}`} className="text-primary hover:text-primary-hover">
                  My Attempts
                </Link>
                .
              </p>
            </div>
          )}

          {myAttempts.length > 0 && (
            <div className="glass p-5">
              <h2 className="text-[15px] font-semibold text-ink">My attempts on this task</h2>
              <ul className="mt-2 divide-y divide-line">
                {myAttempts.map((a) => (
                  <li key={a.id} className="flex items-center justify-between py-2">
                    <Link to={`/student/attempts/${a.id}`} className="text-[13px] text-primary hover:text-primary-hover">
                      {formatDateTime(a.createdAt)}
                    </Link>
                    <span className="text-[12.5px] text-muted">
                      {a.passed}/{a.total} - score {a.score}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
