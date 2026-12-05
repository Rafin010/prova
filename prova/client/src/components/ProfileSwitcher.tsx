import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Plus, Pencil, Search, Users } from "lucide-react";
import { api } from "../lib/api";
import { useProfiles } from "../lib/profiles";
import { useToast } from "./Toast";
import { ProfileModal } from "./ProfileModal";
import { cx } from "../lib/utils";
import type { StudentProfile } from "../lib/types";

// Part 2.2: the profile switcher. A glass pill showing the active profile's
// avatar, name and a small badge; clicking opens a searchable popup of
// profiles with real solved counts and average scores.

export function ProfileAvatar({ profile, size = 26 }: { profile: StudentProfile; size?: number }) {
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-full font-semibold text-white"
      style={{ width: size, height: size, backgroundColor: profile.color, fontSize: size * 0.46 }}
      aria-hidden
    >
      {profile.name.charAt(0).toUpperCase()}
    </span>
  );
}

export function ProfileSwitcher() {
  const { profiles, active, setActiveId, refresh } = useProfiles();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [modalState, setModalState] = useState<{ mode: "create" } | { mode: "edit"; profile: StudentProfile } | null>(
    null
  );
  const wrapRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? profiles.filter((p) => p.name.toLowerCase().includes(q)) : profiles;
  }, [profiles, query]);

  if (!active) return null;

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="flex items-center gap-2 rounded-full border border-line bg-surface py-1 pl-1 pr-2.5 transition-colors duration-150 hover:border-primary/40"
        title="Switch student profile"
      >
        <ProfileAvatar profile={active} />
        <span className="max-w-[140px] truncate text-[13px] font-semibold text-ink">{active.name}</span>
        <span className="hidden rounded-full bg-primary-soft px-1.5 py-0.5 text-[10.5px] font-semibold text-primary sm:inline">
          {active.stats.solved} solved
        </span>
        <ChevronDown size={13} className={cx("text-muted transition-transform duration-150", open && "rotate-180")} />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Student profiles"
          className="absolute right-0 top-[calc(100%+6px)] z-50 w-[300px] rounded-[12px] border border-line bg-surface py-1.5 shadow-[0_8px_30px_rgba(23,23,31,0.14)]"
        >
          <div className="px-3 pb-1.5">
            <div className="relative">
              <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search profiles..."
                aria-label="Search profiles"
                className="h-8 w-full rounded-control border border-line bg-canvas pl-8 pr-2 text-[12.5px] text-body focus:border-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="max-h-[260px] overflow-y-auto">
            {filtered.length === 0 && (
              <p className="px-3 py-2 text-[12.5px] text-muted">No profile matches "{query}".</p>
            )}
            {filtered.map((p) => (
              <button
                key={p.id}
                type="button"
                role="option"
                aria-selected={p.id === active.id}
                onClick={() => {
                  setActiveId(p.id);
                  setOpen(false);
                }}
                className={cx(
                  "flex w-full items-center gap-2.5 px-3 py-2 text-left transition-colors duration-150 hover:bg-canvas",
                  p.id === active.id && "bg-primary-soft/60"
                )}
              >
                <ProfileAvatar profile={p} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold text-ink">{p.name}</span>
                  <span className="block text-[11.5px] text-muted">
                    {p.stats.solved} solved - avg {p.stats.averageScore != null ? `${p.stats.averageScore}%` : "-"}
                  </span>
                </span>
                <span
                  role="button"
                  tabIndex={0}
                  aria-label={`Edit ${p.name}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setModalState({ mode: "edit", profile: p });
                    setOpen(false);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.stopPropagation();
                      setModalState({ mode: "edit", profile: p });
                      setOpen(false);
                    }
                  }}
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-control text-muted hover:bg-line/60 hover:text-body"
                >
                  <Pencil size={12.5} />
                </span>
                {p.id === active.id && <Check size={14} className="shrink-0 text-primary" />}
              </button>
            ))}
          </div>

          <div className="mt-1 border-t border-line px-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setModalState({ mode: "create" });
                setOpen(false);
              }}
              className="flex w-full items-center gap-2 rounded-control px-2 py-2 text-[13px] font-medium text-primary transition-colors duration-150 hover:bg-primary-soft"
            >
              <Plus size={14} />
              New profile
            </button>
            <div className="mt-1 flex items-center gap-1.5 pb-1 pt-1.5 text-[11px] text-muted">
              <Users size={11} />
              {active.stats.attempted} attempted - {active.stats.runs} submissions
            </div>
          </div>
        </div>
      )}

      {modalState && (
        <ProfileModal
          mode={modalState.mode}
          profile={modalState.mode === "edit" ? modalState.profile : null}
          onClose={() => setModalState(null)}
          onSaved={async (id) => {
            await refresh();
            toast("success", "Profile saved");
            if (id) setActiveId(id);
          }}
        />
      )}
    </div>
  );
}
