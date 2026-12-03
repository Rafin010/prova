import { cx } from "../lib/utils";

export function Toggle({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cx(
        "relative h-6 w-11 shrink-0 rounded-full border transition-colors duration-[120ms]",
        checked ? "border-primary bg-primary" : "border-line bg-canvas",
        disabled && "cursor-not-allowed opacity-50"
      )}
    >
      <span
        className={cx(
          "absolute top-1/2 -translate-y-1/2 rounded-full bg-surface shadow-sm transition-[left] duration-[120ms]",
          checked ? "left-[22px]" : "left-[3px]"
        )}
        style={{ height: 18, width: 18 }}
      />
    </button>
  );
}
