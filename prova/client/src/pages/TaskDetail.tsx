import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import { api } from "../lib/api";
import type { TaskPackage } from "../lib/types";
import { EvaluateIDE } from "../components/EvaluateIDE";
import { SolverPanel } from "../components/SolverPanel";
import { StudentResults } from "../components/StudentResults";
import { StatusBadge } from "../components/StatusBadge";
import { DifficultyBadge } from "../components/DifficultyBadge";
import { ValidationReport } from "../components/ValidationReport";
import { CodeBlock } from "../components/CodeBlock";
import { TestResultsTable } from "../components/TestResultsTable";
import { ExportButton } from "../components/ExportButton";
import { SkeletonDetail } from "../components/SkeletonDetail";
import { EmptyState } from "../components/EmptyState";
import { useToast } from "../components/Toast";
import { formatDateTime } from "../lib/utils";

export function TaskDetail() {
  const { id } = useParams<{ id: string }>();
  const [task, setTask] = useState<TaskPackage | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [tab, setTab] = useState<"solution" | "tests">("solution");
  const { toast } = useToast();

  useEffect(() => {
    if (!id) return;
    let alive = true;
    setLoading(true);
    setNotFound(false);
    api
      .getTask(id)
      .then((t) => alive && setTask(t))
      .catch((e) => {
        if (!alive) return;
        if (e.status === 404) setNotFound(true);
        else toast("error", e.message);
      })
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [id, toast]);

  if (loading) {
    return (
      <div className="space-y-5">
        <SkeletonDetail />
      </div>
    );
  }

  if (notFound || !task) {
    return (
      <EmptyState
        title="Task not found"
        description="The requested task does not exist in the library."
        action={
          <Link to="/library" className="btn-ghost">
            Back to Library
          </Link>
        }
      />
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
      className="space-y-5"
    >
      <div>
        <Link
          to="/library"
          className="mb-3 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-muted hover:text-ink"
        >
          <ArrowLeft size={14} /> Back to Library
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-[24px] font-semibold tracking-tight text-ink">{task.title}</h1>
          <span className="rounded-full border border-line bg-canvas px-2.5 py-0.5 text-[12.5px] font-medium text-body">
            {task.topic}
          </span>
          <DifficultyBadge difficulty={task.difficulty} />
          <StatusBadge status={task.validation.status} />
          <div className="ml-auto">
            <ExportButton taskId={task.id} />
          </div>
        </div>
      </div>

      <ValidationReport validation={task.validation} />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="glass space-y-5 p-5">
          <h2 className="text-[16px] font-semibold text-ink">Problem statement</h2>
          <div className="space-y-3 text-[14px] leading-relaxed text-body">
            {task.statement.split(/\n{2,}/).map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-4 border-t border-line pt-4 sm:grid-cols-2">
            <div>
              <p className="micro-label mb-1.5">Input format</p>
              <p className="text-[14px] text-body">{task.input_format}</p>
            </div>
            <div>
              <p className="micro-label mb-1.5">Output format</p>
              <p className="text-[14px] text-body">{task.output_format}</p>
            </div>
          </div>
          <div>
            <p className="micro-label mb-1.5">Constraints</p>
            <ul className="list-disc space-y-1 pl-5 text-[14px] text-body">
              {task.constraints.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
          </div>
          <div>
            <p className="micro-label mb-2">Examples</p>
            <div className="space-y-3">
              {task.examples.map((ex, i) => (
                <div key={i} className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="rounded-control border border-line bg-inset p-3">
                    <p className="micro-label mb-1.5">Input</p>
                    <pre className="whitespace-pre-wrap font-mono text-[12.5px] text-ink">{ex.input}</pre>
                  </div>
                  <div className="rounded-control border border-line bg-inset p-3">
                    <p className="micro-label mb-1.5">Output</p>
                    <pre className="whitespace-pre-wrap font-mono text-[12.5px] text-ink">{ex.output}</pre>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <p className="border-t border-line pt-4 text-[12.5px] text-muted">
            {task.id} - {task.language} - generated by {task.provenance.model} (
            {task.provenance.pipeline_version}) on{" "}
            {formatDateTime(task.provenance.generated_at)}
          </p>
        </div>

        <div className="glass p-5">
          <div role="tablist" aria-label="Task sections" className="mb-4 flex gap-1 rounded-control border border-line bg-canvas p-1">
            {(
              [
                ["solution", "Reference Solution"],
                ["tests", `Test Cases (${task.tests.length})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                role="tab"
                aria-selected={tab === key}
                onClick={() => setTab(key)}
                className={`flex-1 rounded-control px-3 py-1.5 text-[12.5px] font-medium transition-colors duration-[120ms] ${
                  tab === key
                    ? "bg-surface text-ink shadow-sm"
                    : "text-muted hover:text-body"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {tab === "solution" ? (
            <CodeBlock code={task.reference_solution} />
          ) : (
            <TestResultsTable tests={task.tests} showActual />
          )}
        </div>
      </div>

      <EvaluateIDE task={task} />
      <SolverPanel task={task} />
      <StudentResults taskId={task.id} />
    </motion.div>
  );
}
