import { useEffect } from "react";
import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  LibraryBig,
  FilePlus2,
  PanelLeftClose,
  PanelLeftOpen,
  Settings2 as SettingsIcon,
  Bot,
  Trophy,
  GraduationCap,
  BookOpen,
  FlaskConical,
  History,
} from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { cx } from "../lib/utils";
import { useToast } from "./Toast";

const teacherNav = [
  { to: "/teacher", label: "Dashboard", icon: LayoutDashboard },
  { to: "/teacher/generate", label: "Generate Task", icon: FilePlus2 },
  { to: "/teacher/library", label: "Task Library", icon: LibraryBig },
  { to: "/teacher/solvers", label: "Solvers", icon: Bot },
  { to: "/teacher/benchmarks", label: "Benchmarks", icon: Trophy },
];

const studentNav = [
  { to: "/student", label: "Dashboard", icon: LayoutDashboard },
  { to: "/student/browse", label: "Browse Tasks", icon: BookOpen },
  { to: "/student/solver-lab", label: "Solver Lab", icon: FlaskConical },
  { to: "/student/attempts", label: "My Attempts", icon: History },
];

function navFor(role: "TEACHER" | "STUDENT") {
  return role === "TEACHER" ? teacherNav : studentNav;
}

const NAV_ITEM =
  "flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-[14px] font-medium transition-colors duration-[120ms]";

const NAV_ITEM_ACTIVE = "bg-primary/10 text-primary";
// idle items stay transparent; only the hovered item gets a fill
const NAV_ITEM_IDLE = "text-body hover:bg-line/40 hover:text-ink";

function LogoMark({ onClick }: { onClick?: () => void }) {
  // wordmark PNG is wide (about 2.4:1); render at natural aspect so the
  // sidebar header has no dead space above or below it
  const img = (
    <img
      src="/prova-logo.png"
      alt="Prova"
      className="h-11 w-auto object-contain"
      draggable={false}
    />
  );
  if (!onClick) {
    return <div className="flex shrink-0 items-center">{img}</div>;
  }
  return (
    <button
      onClick={onClick}
      aria-label="Expand sidebar"
      className="flex shrink-0 items-center"
    >
      {img}
    </button>
  );
}

/**
 * Collapsed-rail logo: shows the small Prova mark; hovering it reveals the
 * expand icon in its place, and clicking expands the sidebar.
 */
function CollapsedLogo({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-label="Expand sidebar"
      title="Expand sidebar"
      className="group relative flex h-10 w-10 items-center justify-center rounded-[10px] transition-colors duration-[120ms] hover:bg-canvas"
    >
      <img
        src="/prova-icon.webp"
        alt="Prova"
        width={26}
        height={26}
        draggable={false}
        className="object-contain transition-opacity duration-[120ms] group-hover:opacity-0"
      />
      <PanelLeftOpen
        size={18}
        strokeWidth={2}
        className="absolute text-body opacity-0 transition-opacity duration-[120ms] group-hover:opacity-100"
      />
    </button>
  );
}

function FullNav({ onClose }: { onClose?: () => void }) {
  const { user } = useAuth();
  const nav = navFor(user?.role ?? "TEACHER");
  return (
    <>
      {nav.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === "/teacher" || to === "/student"}
          onClick={onClose}
          className={({ isActive }) =>
            cx(
              NAV_ITEM,
              isActive ? NAV_ITEM_ACTIVE : NAV_ITEM_IDLE
            )
          }
        >
          <Icon size={17} strokeWidth={2} />
          {label}
        </NavLink>
      ))}
    </>
  );
}

function IconNav() {
  const { user } = useAuth();
  const nav = navFor(user?.role ?? "TEACHER");
  return (
    <>
      {nav.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === "/teacher" || to === "/student"}
          aria-label={label}
          title={label}
          className={({ isActive }) =>
            cx(
              "flex h-10 w-10 items-center justify-center rounded-[10px] transition-colors duration-[120ms]",
              isActive
                ? "bg-primary/10 text-primary"
                : "text-muted hover:bg-line/40 hover:text-ink"
            )
          }
        >
          <Icon size={18} strokeWidth={2} />
        </NavLink>
      ))}
    </>
  );
}

function SettingsNavItem({ onClose }: { onClose?: () => void }) {
  const { user } = useAuth();
  const settingsPath = user?.role === "STUDENT" ? "/student/settings" : "/teacher/settings";
  return (
    <NavLink
      to={settingsPath}
      onClick={onClose}
      className={({ isActive }) =>
        cx(
          NAV_ITEM,
          "w-full",
          isActive ? NAV_ITEM_ACTIVE : NAV_ITEM_IDLE
        )
      }
    >
      <SettingsIcon size={17} strokeWidth={2} />
      Settings
    </NavLink>
  );
}

function SettingsIconNavItem() {
  const { user } = useAuth();
  const settingsPath = user?.role === "STUDENT" ? "/student/settings" : "/teacher/settings";
  return (
    <NavLink
      to={settingsPath}
      aria-label="Settings"
      title="Settings"
      className={({ isActive }) =>
        cx(
          "flex h-10 w-10 items-center justify-center rounded-[10px] transition-colors duration-[120ms]",
          isActive
            ? "bg-primary/10 text-primary"
            : "text-muted hover:bg-line/40 hover:text-ink"
        )
      }
    >
      <SettingsIcon size={18} strokeWidth={2} />
    </NavLink>
  );
}

export function Sidebar({
  verifiedCount,
  mobileOpen,
  onClose,
  collapsed,
  onToggleCollapse,
}: {
  verifiedCount: number | null;
  mobileOpen: boolean;
  onClose: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}) {
  const { toast } = useToast();
  const { user } = useAuth();

  // Mobile drawer: close on Escape and lock body scroll while open.
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileOpen, onClose]);

  const handleExport = async () => {
    try {
      const res = await fetch(api.exportLibraryUrl);
      if (!res.ok) throw new Error(`Export failed (${res.status})`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "prova-library.json";
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Library export failed");
    }
  };

  const fullContent = (
    <div className="flex h-full flex-col">
      {/* no divider under the logo: the header blends into the nav */}
      <div className="flex h-16 shrink-0 items-center justify-between px-4">
        <LogoMark />
        <button
          onClick={onToggleCollapse}
          aria-label="Collapse sidebar"
          title="Collapse sidebar"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] text-muted transition-colors duration-[120ms] hover:bg-canvas hover:text-ink"
        >
          <PanelLeftClose size={16} />
        </button>
      </div>

      <nav className="mt-9 flex-1 space-y-1.5 px-3">
        <FullNav onClose={onClose} />
      </nav>

      <div className={cx("px-3 pb-2", user?.role === "STUDENT" && "hidden")}>
        <div className="border border-line bg-canvas/70 p-3.5">
          <p className="micro-label">Factory status</p>
          <p className="mt-1.5 text-[24px] font-semibold text-ink">
            {verifiedCount == null ? "-" : verifiedCount}
          </p>
          <p className="text-[12.5px] text-muted">verified tasks in library</p>
          <button
            onClick={handleExport}
            className="mt-3 text-[12.5px] font-medium text-primary hover:text-primary-hover"
          >
            Export library (JSON)
          </button>
        </div>
      </div>

      {/* pinned to the bottom of the sidebar */}
      <div className="border-t border-line px-3 py-2.5">
        <SettingsNavItem onClose={onClose} />
      </div>
    </div>
  );

  const iconContent = (
    <div className="flex h-full flex-col items-center pt-3">
      <CollapsedLogo onClick={onToggleCollapse} />
      <nav className="mt-6 flex flex-col items-center gap-1">
        <IconNav />
      </nav>
      {/* pinned to the bottom of the icon rail */}
      <div className="mt-auto flex flex-col items-center border-t border-line pt-2 pb-2">
        <SettingsIconNavItem />
      </div>
    </div>
  );

  return (
    <>
      {/* desktop / tablet: collapsible */}
      <aside
        className={cx(
          "glass-sidebar fixed inset-y-0 left-0 z-30 hidden md:block transition-[width] duration-200",
          collapsed ? "w-[64px]" : "w-[248px]"
        )}
      >
        {collapsed ? iconContent : fullContent}
      </aside>

      {/* mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-ink/20" onClick={onClose} />
          <aside className="glass-sidebar absolute inset-y-0 left-0 w-[260px]">
            <div className="flex h-full flex-col">
              {fullContent}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
