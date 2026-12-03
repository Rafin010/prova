import { CheckCircle2, XCircle, ShieldCheck, CopyCheck, MinusCircle } from "lucide-react";
import type { Validation } from "../lib/types";
import { cx, formatDateTime, similarityLabel } from "../lib/utils";

function CheckRow({
  label,
  ok,
  skipped,
  detail,
}: {
  label: string;
  ok: boolean;
  skipped?: boolean;
  detail: string;
}) {
  return (
    <div className="flex items-center gap-3">
      {skipped ? (
        <MinusCircle size={17} className="shrink-0 text-muted" />
      ) : ok ? (
        <CheckCircle2 size={17} className="shrink-0 text-success" />
      ) : (
        <XCircle size={17} className="shrink-0 text-danger" />
      )}
      <div className="min-w-0">
        <p className="text-[14px] font-medium text-ink">{label}</p>
        <p
          className={cx(
            "text-[12.5px]",
            skipped ? "text-muted" : ok ? "text-muted" : "text-danger"
          )}
        >
          {detail}
        </p>
      </div>
    </div>
  );
}

export function ValidationReport({ validation }: { validation: Validation }) {
  const threshold = validation.duplicate_threshold ?? 0.85;
  const antiSkipped =
    validation.anti_trivial_check === "Skipped" || validation.anti_trivial_passed === null;
  const dupSkipped = validation.duplicate_check === "Skipped";
  const dupClean = validation.duplicate_score < threshold;
  const dupOk = validation.status === "Verified" ? dupClean : true;
  return (
    <div className="glass p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-[16px] font-semibold text-ink">Validation Report</h2>
        <span
          className={cx(
            "rounded-full border px-2.5 py-0.5 text-[12.5px] font-medium",
            validation.status === "Verified"
              ? "border-success/20 bg-success/10 text-success"
              : validation.status === "Duplicate"
                ? "border-warning/20 bg-warning/10 text-warning"
                : "border-danger/20 bg-danger/10 text-danger"
          )}
        >
          {validation.status}
        </span>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <CheckRow
          label="Solvable"
          ok={validation.solvable}
          detail={`Tests passed ${validation.tests_passed} of ${validation.tests_total}`}
        />
        <CheckRow
          label="Deterministic"
          ok={validation.deterministic}
          detail="Outputs stable across two runs"
        />
        <CheckRow
          label="Anti-Trivial"
          ok={validation.anti_trivial_passed === true}
          skipped={antiSkipped}
          detail={
            antiSkipped
              ? "Skipped by request for this run"
              : "Naive solution failed as required"
          }
        />
        <div className="flex items-center gap-3">
          {dupSkipped ? (
            <MinusCircle size={17} className="shrink-0 text-muted" />
          ) : dupOk ? (
            <ShieldCheck size={17} className="shrink-0 text-success" />
          ) : (
            <CopyCheck size={17} className="shrink-0 text-warning" />
          )}
          <div className="min-w-0">
            <p className="text-[14px] font-medium text-ink">Duplicate Check</p>
            <p
              className={cx(
                "text-[12.5px]",
                dupSkipped ? "text-muted" : dupOk ? "text-muted" : "text-warning"
              )}
            >
              {dupSkipped
                ? "Skipped by request for this run"
                : `Score ${similarityLabel(validation.duplicate_score)} - ${
                    dupClean ? "Clean" : "Near-duplicate"
                  }`}
            </p>
          </div>
        </div>
      </div>
      {validation.failure_reason && (
        <div className="mt-4 rounded-control border border-danger/20 bg-danger/5 px-4 py-3 text-[12.5px] text-danger">
          {validation.failure_reason} (attempts: {validation.attempts})
        </div>
      )}
      {validation.status === "Verified" && !validation.failure_reason && (
        <p className="mt-4 text-[12.5px] text-muted">
          Verified on {formatDateTime(validation.validated_at)} after {validation.attempts} attempt
          {validation.attempts === 1 ? "" : "s"}.
        </p>
      )}
    </div>
  );
}
