import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Menu, Search, Plus, LogOut, Settings2, ChevronDown } from "lucide-react";
import { useAuth } from "../lib/auth";

export function Topbar({ onMenu }: { onMenu: () => void }) {
  const navigate = useNavigate();
  const { user, signout } = useAuth();
  const isStudent = user?.role === "STUDENT";
  const home = isStudent ? "/student" : "/teacher";
  const [query, setQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    navigate(isStudent ? `/student/browse?q=${encodeURIComponent(query.trim())}` : `/teacher/library?search=${encodeURIComponent(query.trim())}`);
  };

  // close the user menu on outside click or Escape
  useEffect(() => {
    if (!menuOpen) return;
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const doSignout = async () => {
    setMenuOpen(false);
    await signout();
    navigate("/", { replace: true });
  };

  return (
    <header className="glass rounded-none sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-line px-4 md:px-6">
      <button
        className="flex h-9 w-9 items-center justify-center rounded-control border border-line text-body hover:bg-canvas md:hidden"
        onClick={onMenu}
        aria-label="Open menu"
      >
        <Menu size={18} />
      </button>
      <form onSubmit={submit} className="relative flex-1 max-w-md">
        <Search
          size={16}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
        />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search tasks..."
          aria-label="Search tasks"
          className="input pl-9"
        />
      </form>
      <div className="ml-auto flex items-center gap-2.5">
        <button
          className={isStudent ? "hidden" : "btn-primary"}
          onClick={() => navigate("/teacher/generate")}
        >
          <Plus size={16} />
          <span className="hidden sm:inline">Generate Task</span>
          <span className="sm:hidden">Generate</span>
        </button>

        {user && (
          <div className="relative" ref={menuRef}>
            <button
              onClick={() => setMenuOpen((o) => !o)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              className="flex min-h-[40px] items-center gap-2 rounded-[10px] border border-line bg-white/70 px-2.5 py-1.5 transition-colors duration-[120ms] hover:border-primary"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-[13px] font-semibold text-white">
                {user.name.charAt(0).toUpperCase()}
              </span>
              <span className="hidden max-w-[140px] truncate text-[13.5px] font-medium text-ink md:inline">
                {user.name}
              </span>
              <ChevronDown size={14} className="text-muted" />
            </button>
            {menuOpen && (
              <div
                role="menu"
                className="glass absolute right-0 top-[calc(100%+6px)] z-30 w-52 rounded-[12px] p-1.5 shadow-[0_12px_40px_rgba(23,23,28,0.14)]"
              >
                <button
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    navigate(isStudent ? "/student/settings?section=profile" : "/teacher/settings?section=profile");
                  }}
                  className="flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-[13.5px] text-body hover:bg-canvas hover:text-ink"
                >
                  <Settings2 size={15} />
                  Profile settings
                </button>
                <button
                  role="menuitem"
                  onClick={doSignout}
                  className="flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-[13.5px] text-body hover:bg-canvas hover:text-ink"
                >
                  <LogOut size={15} />
                  Sign out
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
