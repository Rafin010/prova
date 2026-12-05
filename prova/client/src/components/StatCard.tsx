import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { CountUp } from "./CountUp";

export function StatCard({
  label,
  value,
  icon: Icon,
  hint,
}: {
  label: string;
  value: ReactNode;
  icon: LucideIcon;
  hint?: string;
}) {
  return (
    <div className="glass card-hover p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="micro-label">{label}</p>
          <p className="mt-2 text-[28px] font-semibold leading-none text-ink">
            {typeof value === "number" ? <CountUp value={value} /> : value}
          </p>
          {hint && <p className="mt-2 text-[12.5px] text-muted">{hint}</p>}
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-control bg-primary/8 text-primary">
          <Icon size={18} strokeWidth={2} />
        </div>
      </div>
    </div>
  );
}
