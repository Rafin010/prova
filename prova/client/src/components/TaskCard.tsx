import { useNavigate } from "react-router-dom";
import type { TaskListItem } from "../lib/types";
import { formatDate, similarityLabel, cx } from "../lib/utils";
import { StatusBadge } from "./StatusBadge";
import { DifficultyBadge } from "./DifficultyBadge";

export function TaskCard({ task }: { task: TaskListItem }) {
  const navigate = useNavigate();
  return (
    <button
      onClick={() => navigate(`/tasks/${task.id}`)}
      className={cx(
        "glass card-hover w-full p-5 text-left",
        "flex flex-col gap-3"
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-[14px] font-semibold text-ink">{task.title}</h3>
          <p className="mt-0.5 font-mono text-[12.5px] text-muted">{task.id}</p>
        </div>
        <StatusBadge status={task.validation.status} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full border border-line bg-canvas px-2.5 py-0.5 text-[12.5px] font-medium text-body">
          {task.topic}
        </span>
        <DifficultyBadge difficulty={task.difficulty} />
      </div>
      <div className="flex items-center justify-between border-t border-line pt-3 text-[12.5px] text-muted">
        <span>
          Tests{" "}
          <span className="font-mono text-body">
            {task.validation.tests_passed}/{task.validation.tests_total}
          </span>
        </span>
        <span>
          Duplicate{" "}
          <span className="font-mono text-body">
            {similarityLabel(task.validation.duplicate_score)}
          </span>
        </span>
        <span>{formatDate(task.provenance.generated_at)}</span>
      </div>
    </button>
  );
}
