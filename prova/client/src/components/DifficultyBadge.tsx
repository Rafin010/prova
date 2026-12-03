import { cx } from "../lib/utils";
import type { Difficulty } from "../lib/types";

const styles: Record<Difficulty, string> = {
  Easy: "bg-success/10 text-success border-success/20",
  Medium: "bg-warning/10 text-warning border-warning/20",
  Hard: "bg-danger/10 text-danger border-danger/20",
};

export function DifficultyBadge({ difficulty }: { difficulty: Difficulty }) {
  return (
    <span
      className={cx(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[12.5px] font-medium",
        styles[difficulty]
      )}
    >
      {difficulty}
    </span>
  );
}
