import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import { cx } from "../lib/utils";

export interface SelectOption {
  value: string;
  label: string;
  /** optional leading icon, rendered in the trigger and the popup rows */
  icon?: ReactNode;
  /** disabled options render muted and cannot be picked */
  disabled?: boolean;
  /** optional trailing tag, e.g. "Soon" */
  tag?: string;
}

export function Select({
  value,
  options,
  onChange,
  placeholder = "Select...",
  disabled = false,
  searchable = false,
  className,
  ariaLabel,
  ariaLabelledBy,
}: {
  value: string;
  options: SelectOption[];
  onChange?: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  /** shows a search input inside the popup that filters options */
  searchable?: boolean;
  className?: string;
  ariaLabel?: string;
  ariaLabelledBy?: string;
}) {
  const [open, setOpen] = useState(false);
  const [dropUp, setDropUp] = useState(false);
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const ref = useRef<HTMLDivElement>(null);
  const selected = options.find((o) => o.value === value);

  const filtered = query.trim()
    ? options.filter((o) => o.label.toLowerCase().includes(query.trim().toLowerCase()))
    : options;

  const toggle = () => {
    if (disabled) return;
    if (!open && ref.current) {
      const rect = ref.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      setDropUp(spaceBelow < 340);
      setQuery("");
    }
    setOpen((o) => !o);
  };

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className={cx("relative", className)}>
      <button
        type="button"
        disabled={disabled}
        onClick={toggle}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        className={cx(
          "flex w-full items-center justify-between gap-2 rounded-control border border-line bg-surface px-3 py-2 text-left text-sm transition-colors duration-[120ms]",
          disabled
            ? "cursor-not-allowed opacity-60"
            : "hover:border-muted focus:border-primary",
          open && !disabled && "border-primary"
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          {selected?.icon}
          <span className={cx("truncate", selected ? "text-ink" : "text-muted")}>
            {selected ? selected.label : placeholder}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-2">
          {selected?.tag && (
            <span className="rounded-full bg-line px-1.5 py-px text-[10.5px] font-semibold uppercase tracking-wide text-muted">
              {selected.tag}
            </span>
          )}
          <ChevronDown
            size={15}
            className={cx(
              "text-muted transition-transform duration-150",
              open && "rotate-180"
            )}
          />
        </span>
      </button>

      {open && !disabled && (
        <div
          role="listbox"
          className={cx(
            "absolute left-0 right-0 z-30 max-h-80 overflow-y-auto rounded-control border border-line bg-surface pb-1 shadow-card",
            dropUp ? "bottom-full mb-1" : "top-full mt-1"
          )}
        >
          {searchable && (
            <div className="sticky top-0 z-10 border-b border-line bg-surface p-2">
              <div className="flex items-center gap-2 rounded-control border border-line bg-canvas px-2.5 py-1.5 focus-within:border-primary">
                <Search size={14} className="shrink-0 text-muted" />
                <input
                  ref={searchRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") setOpen(false);
                    e.stopPropagation();
                  }}
                  placeholder="Search..."
                  aria-label="Filter options"
                  className="w-full bg-transparent text-[13.5px] text-ink outline-none placeholder:text-muted"
                />
              </div>
            </div>
          )}
          {filtered.length === 0 && (
            <p className="px-3 py-2.5 text-[13.5px] text-muted">No matches</p>
          )}
          {filtered.map((o) => (
            <button
              key={o.value}
              type="button"
              role="option"
              aria-selected={o.value === value}
              aria-disabled={o.disabled || undefined}
              onClick={() => {
                if (o.disabled) return;
                onChange?.(o.value);
                setOpen(false);
              }}
              className={cx(
                "flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[14px] transition-colors duration-[100ms]",
                o.disabled
                  ? "cursor-not-allowed text-muted"
                  : o.value === value
                    ? "bg-primary/8 font-medium text-primary"
                    : "text-body hover:bg-canvas"
              )}
            >
              <span className="flex min-w-0 items-center gap-2">
                {o.icon}
                <span className="truncate">{o.label}</span>
              </span>
              <span className="flex shrink-0 items-center gap-2">
                {o.tag && (
                  <span className="rounded-full bg-line px-1.5 py-px text-[10.5px] font-semibold uppercase tracking-wide text-muted">
                    {o.tag}
                  </span>
                )}
                {o.value === value && <Check size={14} strokeWidth={2.5} />}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
