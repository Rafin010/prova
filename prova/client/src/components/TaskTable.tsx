import { ChevronRight } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import type { TaskListItem } from "../lib/types";
import { similarityLabel } from "../lib/utils";
import { StatusBadge } from "./StatusBadge";
import { DifficultyBadge } from "./DifficultyBadge";

export function TaskTable({ tasks }: { tasks: TaskListItem[] }) {
  const navigate = useNavigate();
  return (
    <div className="glass overflow-x-auto">
      <table className="w-full min-w-[720px] text-left text-[14px]">
        <thead>
          <tr className="border-b border-line text-[11px] uppercase tracking-wider text-muted">
            <th className="px-5 py-3 font-medium">Title</th>
            <th className="px-4 py-3 font-medium">Topic</th>
            <th className="px-4 py-3 font-medium">Difficulty</th>
            <th className="px-4 py-3 font-medium">Tests</th>
            <th className="px-4 py-3 font-medium">Duplicate</th>
            <th className="px-4 py-3 font-medium">Status</th>
            <th className="px-4 py-3" />
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {tasks.map((t) => (
            <tr
              key={t.id}
              onClick={() => navigate(`/tasks/${t.id}`)}
              className="cursor-pointer transition-colors duration-[120ms] hover:bg-canvas/60"
            >
              <td className="px-5 py-3.5">
                <Link
                  to={`/tasks/${t.id}`}
                  className="font-medium text-ink hover:text-primary"
                >
                  {t.title}
                </Link>
                <div className="font-mono text-[12.5px] text-muted">{t.id}</div>
              </td>
              <td className="px-4 py-3.5 text-body">{t.topic}</td>
              <td className="px-4 py-3.5">
                <DifficultyBadge difficulty={t.difficulty} />
              </td>
              <td className="px-4 py-3.5 font-mono text-[12.5px] text-body">
                {t.validation.tests_passed}/{t.validation.tests_total}
              </td>
              <td className="px-4 py-3.5 font-mono text-[12.5px] text-body">
                {similarityLabel(t.validation.duplicate_score)}
              </td>
              <td className="px-4 py-3.5">
                <StatusBadge status={t.validation.status} />
              </td>
              <td className="px-4 py-3.5 text-muted">
                <ChevronRight size={16} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
