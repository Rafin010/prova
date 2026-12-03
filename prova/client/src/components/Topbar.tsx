import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Menu, Search, Plus } from "lucide-react";

export function Topbar({ onMenu }: { onMenu: () => void }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    navigate(`/library?search=${encodeURIComponent(query.trim())}`);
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
      <div className="ml-auto">
        <button
          className="btn-primary"
          onClick={() => navigate("/generate")}
        >
          <Plus size={16} />
          <span className="hidden sm:inline">Generate Task</span>
          <span className="sm:hidden">Generate</span>
        </button>
      </div>
    </header>
  );
}
