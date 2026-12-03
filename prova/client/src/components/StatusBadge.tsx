import { CheckCircle2, XCircle, Copy } from "lucide-react";
import { cx } from "../lib/utils";
import type { Status } from "../lib/types";

const styles: Record<Status, { cls: string; icon: typeof CheckCircle2 }> = {
  Verified: { cls: "bg-success/10 text-success border-success/20", icon: CheckCircle2 },
  Failed: { cls: "bg-danger/10 text-danger border-danger/20", icon: XCircle },
  Duplicate: { cls: "bg-warning/10 text-warning border-warning/20", icon: Copy },
};

export function StatusBadge({ status }: { status: Status }) {
  const { cls, icon: Icon } = styles[status];
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[12.5px] font-medium",
        cls
      )}
    >
      <Icon size={13} strokeWidth={2.2} />
      {status}
    </span>
  );
}
