import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  FileText,
  Code2,
  ListChecks,
  ShieldCheck,
  CopyCheck,
  Check,
} from "lucide-react";
import { cx } from "../lib/utils";

export interface StageDef {
  id: string;
  label: string;
  description: string;
  icon: typeof FileText;
}

export const PIPELINE_STAGES: StageDef[] = [
  { id: "problem", label: "Problem", description: "LLM writes an original problem statement", icon: FileText },
  { id: "solution", label: "Solution", description: "LLM writes a reference solution in Python", icon: Code2 },
  { id: "tests", label: "Tests", description: "LLM proposes inputs; execution computes outputs", icon: ListChecks },
  { id: "validation", label: "Validation", description: "Sandbox runs prove the solution passes every test", icon: ShieldCheck },
  { id: "duplicates", label: "Duplicates", description: "Similarity gate rejects near-copies of the library", icon: CopyCheck },
];

const ROW_MIN_WIDTH = 640;

export function PipelineStepper({
  activeStage,
  compact = false,
  showDescriptions = true,
}: {
  activeStage?: string | null;
  compact?: boolean;
  showDescriptions?: boolean;
}) {
  // Row layout depends on the container width, not the viewport: the same
  // stepper sits full-width on the Dashboard and half-width on Generate.
  const ref = useRef<HTMLDivElement>(null);
  const [row, setRow] = useState(false);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      setRow(entries[0].contentRect.width >= ROW_MIN_WIDTH);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={cx("flex gap-2", row && !compact ? "flex-row items-stretch" : "flex-col")}
    >
      {PIPELINE_STAGES.map((stage, i) => {
        const Icon = stage.icon;
        const active = activeStage === stage.id;
        const done = activeStage == null ? false : isDone(activeStage, stage.id);
        return (
          <div
            key={stage.id}
            className={cx(
              "flex items-center gap-3",
              row && !compact ? "min-w-0 flex-1" : ""
            )}
          >
            <div
              className={cx(
                "flex items-center gap-2.5 rounded-control border px-3 py-2 transition-colors duration-200",
                row && !compact && "min-w-0",
                done
                  ? "border-success/30 bg-success/8 text-success"
                  : active
                    ? "border-primary/40 bg-primary/8 text-primary stage-active"
                    : "border-line bg-canvas/60 text-muted"
              )}
            >
              {done ? <Check size={15} strokeWidth={2.5} /> : <Icon size={15} strokeWidth={2} />}
              <div className="min-w-0">
                <span className="block text-[12.5px] font-medium">{stage.label}</span>
                {showDescriptions && !compact && (
                  <span className="block text-[11px] leading-tight text-muted">
                    {stage.description}
                  </span>
                )}
              </div>
            </div>
            {row && !compact && i < PIPELINE_STAGES.length - 1 && (
              <div className="h-px w-4 shrink-0 bg-line" />
            )}
          </div>
        );
      })}
    </div>
  );
}

const ORDER = ["problem", "solution", "tests", "validation", "duplicates", "done"];
function isDone(activeStage: string, stageId: string): boolean {
  const a = ORDER.indexOf(activeStage);
  const s = ORDER.indexOf(stageId);
  return a > s && a !== -1 && s !== -1;
}
