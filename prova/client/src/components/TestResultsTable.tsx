import type { TestCase } from "../lib/types";
import { cx } from "../lib/utils";

function Cell({ value }: { value: string | null }) {
  if (value == null) return <span className="text-muted">-</span>;
  const display = value.length > 120 ? `${value.slice(0, 117)}...` : value;
  return (
    <pre className="max-w-[220px] overflow-hidden whitespace-pre-wrap break-all font-mono text-[12.5px] leading-snug text-body">
      {display}
    </pre>
  );
}

export function TestResultsTable({
  tests,
  showActual = true,
}: {
  tests: TestCase[];
  showActual?: boolean;
}) {
  return (
    <div className="overflow-x-auto rounded-control border border-line">
      <table className="w-full text-left text-[12.5px]">
        <thead>
          <tr className="border-b border-line bg-canvas/60 text-[11px] uppercase tracking-wider text-muted">
            <th className="px-3 py-2 font-medium">#</th>
            <th className="px-3 py-2 font-medium">Input</th>
            <th className="px-3 py-2 font-medium">Expected</th>
            {showActual && <th className="px-3 py-2 font-medium">Actual</th>}
            <th className="px-3 py-2 font-medium">Result</th>
            <th className="px-3 py-2 font-medium">Edge</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {tests.map((t, i) => (
            <tr key={i} className="align-top">
              <td className="px-3 py-2.5 font-mono text-muted">{i + 1}</td>
              <td className="px-3 py-2.5"><Cell value={t.input} /></td>
              <td className="px-3 py-2.5"><Cell value={t.expected} /></td>
              {showActual && <td className="px-3 py-2.5"><Cell value={t.actual} /></td>}
              <td className="px-3 py-2.5">
                {t.passed == null ? (
                  <span className="text-muted">-</span>
                ) : t.passed ? (
                  <span className="inline-flex rounded-full bg-success/10 px-2 py-0.5 text-[12.5px] font-medium text-success">Pass</span>
                ) : (
                  <span className="inline-flex rounded-full bg-danger/10 px-2 py-0.5 text-[12.5px] font-medium text-danger">Fail</span>
                )}
              </td>
              <td className="px-3 py-2.5">
                {t.edge_case && (
                  <span className={cx("inline-flex rounded-full border border-line bg-canvas px-2 py-0.5 text-[11px] font-medium text-muted")}>
                    edge
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
