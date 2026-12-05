import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { ChevronDown } from "lucide-react";
import { cx } from "../lib/utils";

// Part 3.2: the shared custom popup pattern. A button trigger opens a floating
// panel anchored under it: closes on outside click and Escape, keyboard
// navigable with arrows and Enter, and focus returns to the trigger.

export interface PopupProps {
  label: string;
  /** Shown inside the trigger button next to the label. */
  triggerContent?: ReactNode;
  /** Value text rendered in the trigger; falls back to `label`. */
  value?: string;
  active?: boolean;
  panelClassName?: string;
  children: (close: () => void) => ReactNode;
}

export function Popup({ label, triggerContent, value, active, panelClassName, children }: PopupProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  // outside click
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("pointerdown", onDown);
    return () => window.removeEventListener("pointerdown", onDown);
  }, [open]);

  const onKeyDown = (e: ReactKeyboardEvent) => {
    if (e.key === "Escape") {
      setOpen(false);
      triggerRef.current?.focus();
      return;
    }
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }
    // arrow keys walk the focusable rows inside the panel
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const rows = Array.from(
        wrapRef.current?.querySelectorAll<HTMLElement>("[data-popup-row]") ?? []
      );
      if (rows.length === 0) return;
      const idx = rows.findIndex((r) => r === document.activeElement);
      const next =
        e.key === "ArrowDown"
          ? rows[(idx + 1 + rows.length) % rows.length]
          : rows[(idx - 1 + rows.length) % rows.length];
      next?.focus();
    }
  };

  return (
    <div ref={wrapRef} className="relative" onKeyDown={onKeyDown}>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className={cx(
          "flex h-10 min-w-[130px] items-center gap-2 rounded-control border px-3 text-[13px] font-medium transition-colors duration-150",
          open
            ? "border-primary ring-2 ring-primary/15"
            : active
              ? "border-primary/40 bg-primary-soft text-primary"
              : "border-line bg-surface text-body hover:border-primary/40"
        )}
      >
        {triggerContent ?? (
          <>
            <span className="text-muted">{label}</span>
            <span className="min-w-0 flex-1 truncate text-left text-ink">{value || label}</span>
          </>
        )}
        <ChevronDown size={14} className={cx("shrink-0 text-muted transition-transform duration-150", open && "rotate-180")} />
      </button>
      {open && (
        <div
          id={panelId}
          role="listbox"
          aria-label={label}
          className={cx(
            "absolute left-0 top-[calc(100%+6px)] z-40 min-w-[220px] rounded-[12px] border border-line bg-surface py-1.5 shadow-[0_8px_30px_rgba(23,23,31,0.12)]",
            panelClassName
          )}
        >
          {children(() => {
            setOpen(false);
            triggerRef.current?.focus();
          })}
        </div>
      )}
    </div>
  );
}

export interface PopupRowProps {
  selected?: boolean;
  onClick: () => void;
  children: ReactNode;
}

/** One selectable row inside a Popup. Focusable for arrow-key navigation. */
export function PopupRow({ selected, onClick, children }: PopupRowProps) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={!!selected}
      data-popup-row=""
      onClick={onClick}
      className={cx(
        "flex w-full items-center gap-2.5 px-3 py-2 text-left text-[13px] transition-colors duration-150 hover:bg-canvas",
        selected && "bg-primary-soft/60"
      )}
    >
      {children}
    </button>
  );
}
