import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function CodeBlock({
  code,
  maxHeight,
}: {
  code: string;
  maxHeight?: number;
}) {
  const [copied, setCopied] = useState(false);
  const lines = code.replace(/\n$/, "").split("\n");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = code;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="relative overflow-hidden rounded-control border border-line bg-inset">
      <button
        onClick={copy}
        className="absolute right-2.5 top-2.5 z-10 flex items-center gap-1.5 rounded-control border border-line bg-surface px-2.5 py-1 text-[12.5px] font-medium text-body shadow-sm transition-colors duration-[120ms] hover:border-muted"
      >
        {copied ? <Check size={13} className="text-success" /> : <Copy size={13} />}
        {copied ? "Copied" : "Copy"}
      </button>
      <div
        className="overflow-auto font-mono text-[14px] leading-[1.6]"
        style={maxHeight ? { maxHeight } : undefined}
      >
        <table className="w-full border-collapse">
          <tbody>
            {lines.map((line, i) => (
              <tr key={i} className="hover:bg-canvas/50">
                <td className="w-10 select-none border-r border-line/60 px-3 py-0.5 text-right text-[11px] text-muted/70">
                  {i + 1}
                </td>
                <td className="px-4 py-0.5 whitespace-pre text-ink">
                  {line || " "}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
