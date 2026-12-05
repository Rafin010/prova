import { useEffect, useState } from "react";
import {
  Cpu,
  SlidersHorizontal,
  ShieldCheck,
  Palette,
  Database,
  KeyRound,
  Lock,
  Download,
  Trash2,
  RotateCcw,
  Loader2,
  AlertTriangle,
  X,
  Info,
  UserRound,
  Eye,
  EyeOff,
} from "lucide-react";
import { api } from "../lib/api";
import type { AppSettings, EngineStatus } from "../lib/types";
import { DIFFICULTIES, TOPICS, type Difficulty, type Topic } from "../lib/types";
import { cx } from "../lib/utils";
import { Select } from "../components/Select";
import { Toggle } from "../components/Toggle";
import { useToast } from "../components/Toast";
import { setReducedMotion } from "../lib/motion";
import { useAuth } from "../lib/auth";

const SECTIONS = [
  { id: "profile", label: "Profile", icon: UserRound, teacherOnly: false },
  { id: "engine", label: "AI Engine", icon: Cpu, teacherOnly: true },
  { id: "defaults", label: "Generation Defaults", icon: SlidersHorizontal, teacherOnly: true },
  { id: "validation", label: "Validation", icon: ShieldCheck, teacherOnly: true },
  { id: "appearance", label: "Appearance", icon: Palette, teacherOnly: false },
  { id: "data", label: "Data", icon: Database, teacherOnly: true },
  { id: "account", label: "Account", icon: KeyRound, teacherOnly: false },
] as const;

type SectionId = (typeof SECTIONS)[number]["id"];

const MODEL_OPTIONS = [
  { value: "qwen/qwen3-coder:free", label: "Qwen3 Coder (free)" },
  { value: "deepseek/deepseek-chat-v3-0324:free", label: "DeepSeek V4 Flash (free)" },
  { value: "meta-llama/llama-3.3-70b-instruct:free", label: "Llama 3.3 70B (free)" },
  { value: "gemini-2.0-flash", label: "Gemini 2.0 Flash" },
];

const DIFF_SELECTED: Record<Difficulty, string> = {
  Easy: "bg-success/12 text-success",
  Medium: "bg-warning/12 text-warning",
  Hard: "bg-danger/12 text-danger",
};

function SectionHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="border-b border-line pb-4">
      <h2 className="text-[16px] font-semibold text-ink">{title}</h2>
      <p className="mt-1 text-[12.5px] text-muted">{subtitle}</p>
    </div>
  );
}

function ProviderCard({
  name,
  connected,
  role,
}: {
  name: string;
  connected: boolean | null;
  role: string;
}) {
  return (
    <div className="rounded-control border border-line bg-canvas/60 p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[14px] font-medium text-ink">{name}</p>
          <p className="text-[12px] text-muted">{role}</p>
        </div>
        {connected == null ? (
          <span className="rounded-full border border-line bg-canvas px-2.5 py-0.5 text-[12.5px] text-muted">
            Checking...
          </span>
        ) : connected ? (
          <span className="rounded-full border border-success/20 bg-success/10 px-2.5 py-0.5 text-[12.5px] font-medium text-success">
            Connected
          </span>
        ) : (
          <span className="rounded-full border border-warning/20 bg-warning/10 px-2.5 py-0.5 text-[12.5px] font-medium text-warning">
            Not configured
          </span>
        )}
      </div>
    </div>
  );
}

function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  danger = false,
  requireText,
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  danger?: boolean;
  requireText?: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const [typed, setTyped] = useState("");
  useEffect(() => {
    if (open) setTyped("");
  }, [open]);
  if (!open) return null;
  const blocked = requireText != null && typed !== requireText;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onCancel}
    >
      <div
        className="glass w-full max-w-sm p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-[16px] font-semibold text-ink">{title}</h3>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close dialog"
            className="flex h-7 w-7 items-center justify-center rounded-control text-muted hover:bg-line/50 hover:text-ink"
          >
            <X size={15} />
          </button>
        </div>
        <p className="mt-2 text-[13.5px] text-body">{body}</p>
        {requireText != null && (
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={requireText}
            aria-label={`Type ${requireText} to confirm`}
            className="mt-3 w-full rounded-control border border-line bg-surface px-3 py-2 font-mono text-[13.5px] text-ink focus:border-primary"
          />
        )}
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="btn-ghost px-3 py-1.5 text-[13px]">
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={blocked || busy}
            className={cx(
              "flex items-center gap-2 rounded-control px-3 py-1.5 text-[13px] font-medium text-white transition-colors duration-[120ms] disabled:cursor-not-allowed disabled:opacity-50",
              danger ? "bg-danger hover:bg-danger/90" : "bg-primary hover:bg-primary-hover"
            )}
          >
            {busy && <Loader2 size={14} className="animate-spin" />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function Settings() {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [engine, setEngine] = useState<EngineStatus | null>(null);
  const [active, setActive] = useState<SectionId>("profile");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [savingDefaults, setSavingDefaults] = useState(false);
  const [savingValidation, setSavingValidation] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [dialog, setDialog] = useState<"clear-failed" | "reset-demo" | null>(null);
  const { toast } = useToast();
  const { user, setUser, signout } = useAuth();
  const isTeacher = user?.role === "TEACHER";
  const visibleSections = SECTIONS.filter((s) => !s.teacherOnly || isTeacher);
  const [nameDraft, setNameDraft] = useState("");
  const [instDraft, setInstDraft] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [savingPw, setSavingPw] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [accountDialog, setAccountDialog] = useState(false);

  // local draft copies for the two button-saved sections
  const [genDraft, setGenDraft] = useState<AppSettings["generation"] | null>(null);
  const [valDraft, setValDraft] = useState<AppSettings["validation"] | null>(null);

  useEffect(() => {
    if (user) {
      setNameDraft(user.name);
      setInstDraft(user.institution ?? "");
    }
  }, [user]);

  useEffect(() => {
    let alive = true;
    const enginePromise = isTeacher ? api.engineStatus() : Promise.resolve(null);
    Promise.all([api.getSettings(), enginePromise])
      .then(([s, e]) => {
        if (!alive) return;
        setSettings(s);
        setGenDraft(s.generation);
        setValDraft(s.validation);
        if (e) setEngine(e);
      })
      .catch((err) => alive && setLoadError(err instanceof Error ? err.message : "Could not load settings"));
    return () => {
      alive = false;
    };
  }, []);

  const put = async (patch: Partial<AppSettings>, message = "Saved"): Promise<AppSettings | null> => {
    try {
      const saved = await api.updateSettings(patch);
      setSettings(saved);
      return saved;
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Could not save settings");
      return null;
    }
  };

  if (loadError) {
    return (
      <div className="glass p-5">
        <div className="flex items-start gap-3">
          <AlertTriangle size={20} className="mt-0.5 shrink-0 text-warning" />
          <div>
            <h1 className="text-[16px] font-semibold text-ink">Settings unavailable</h1>
            <p className="mt-1 text-[13.5px] text-body">{loadError}</p>
          </div>
        </div>
      </div>
    );
  }

  if (!settings || !genDraft || !valDraft) {
    return (
      <div className="space-y-5">
        <div className="skeleton h-8 w-40" />
        <div className="glass space-y-3 p-5">
          <div className="skeleton h-3 w-48" />
          <div className="skeleton h-3 w-64" />
          <div className="skeleton h-3 w-56" />
        </div>
      </div>
    );
  }

  const openrouterConnected = engine
    ? engine.primary.provider === "openrouter"
      ? engine.primary.key_configured
      : engine.fallback.key_configured
    : null;
  const geminiConnected = engine
    ? engine.primary.provider === "gemini"
      ? engine.primary.key_configured
      : engine.fallback.key_configured
    : null;

  const applyMotion = async (motion: "full" | "reduced") => {
    setReducedMotion(motion === "reduced");
    await put({ appearance: { ...settings.appearance, motion } }, "Motion preference saved");
  };

  const applyDensity = async (density: "comfortable" | "compact") => {
    document.documentElement.dataset.density = density;
    await put({ appearance: { ...settings.appearance, density } }, "Density preference saved");
  };

  const saveGeneration = async () => {
    setSavingDefaults(true);
    await put({ generation: genDraft }, "Generation defaults saved");
    setSavingDefaults(false);
  };

  const saveValidation = async () => {
    setSavingValidation(true);
    await put({ validation: valDraft }, "Validation settings saved");
    setSavingValidation(false);
  };

  const saveName = async () => {
    if (!nameDraft.trim() || nameDraft.trim().length < 2) {
      toast("error", "Name must be at least 2 characters");
      return;
    }
    setSavingName(true);
    try {
      const { user: updated } = await api.updateProfile({
        name: nameDraft.trim(),
        institution: instDraft.trim(),
      });
      setUser(updated);
      toast("success", "Profile saved - the navbar shows the new name immediately.");
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Could not save the profile");
    } finally {
      setSavingName(false);
    }
  };

  const changePassword = async () => {
    if (newPw.length < 8 || !/[a-zA-Z]/.test(newPw) || !/[0-9]/.test(newPw)) {
      toast("error", "New password needs 8+ characters with a letter and a digit");
      return;
    }
    setSavingPw(true);
    try {
      await api.changePassword({ currentPassword: currentPw, newPassword: newPw });
      setCurrentPw("");
      setNewPw("");
      toast("success", "Password changed. Use the new password next time.");
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Could not change the password");
    } finally {
      setSavingPw(false);
    }
  };

  const deleteAccount = async () => {
    setDeleting(true);
    try {
      await api.deleteAccount(deleteConfirm);
      toast("info", "Account deleted. Your tasks and runs were removed; seed data is untouched.");
      setAccountDialog(false);
      await signout();
      window.location.href = "/";
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Could not delete the account");
      setDeleting(false);
    }
  };

  const clearFailed = async () => {
    setBusyAction("clear");
    try {
      const { removed } = await api.clearFailed();
      toast("success", `Removed ${removed} failed and duplicate record${removed === 1 ? "" : "s"}.`);
      setDialog(null);
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Could not clear failed tasks");
    } finally {
      setBusyAction(null);
    }
  };

  const resetDemo = async () => {
    setBusyAction("reset");
    try {
      const { restored } = await api.resetDemo();
      toast("success", `Demo data reset: ${restored} seed tasks restored.`);
      setDialog(null);
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Could not reset demo data");
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[24px] font-semibold tracking-tight text-ink">Settings</h1>
        <p className="mt-1 text-[14px] text-muted">
          Engine, generation defaults, validation, appearance, and data - all persisted on the server.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-[220px_minmax(0,1fr)]">
        {/* section nav: vertical on desktop, chip row on mobile */}
        <nav aria-label="Settings sections" className="min-w-0">
          <div className="flex gap-2 overflow-x-auto pb-1 md:flex-col md:overflow-visible md:pb-0">
            {visibleSections.map((s) => {
              const selected = active === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setActive(s.id)}
                  aria-current={selected ? "page" : undefined}
                  className={cx(
                    "flex shrink-0 items-center gap-2 rounded-control px-3 py-2 text-[13.5px] font-medium transition-colors duration-[120ms]",
                    selected
                      ? "bg-primary/10 text-primary"
                      : "bg-canvas text-body hover:bg-line/50 hover:text-ink"
                  )}
                >
                  <s.icon size={15} className="shrink-0" />
                  {s.label}
                </button>
              );
            })}
          </div>
        </nav>

        <div className="glass min-w-0 p-5">
          {active === "profile" && (
            <div className="space-y-5">
              <SectionHeader
                title="Profile"
                subtitle="Your display name appears in the navbar and as the author of runs."
              />
              <div className="flex items-center gap-4">
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-primary text-[20px] font-semibold text-white">
                  {user ? user.name.charAt(0).toUpperCase() : "?"}
                </span>
                <div>
                  <p className="text-[15px] font-semibold text-ink">{user?.name}</p>
                  <p className="text-[12.5px] text-muted">{user?.email}</p>
                </div>
              </div>
              <div className="max-w-sm">
                <label htmlFor="profile-inst" className="micro-label mb-1.5 block">
                  {user?.role === "STUDENT" ? "Institution or class" : "Institution or organisation"} (optional)
                </label>
                <input
                  id="profile-inst"
                  value={instDraft}
                  onChange={(e) => setInstDraft(e.target.value)}
                  className="input"
                />
              </div>
              <div className="max-w-sm">
                <label htmlFor="profile-name" className="micro-label mb-1.5 block">Display name</label>
                <div className="flex gap-2">
                  <input
                    id="profile-name"
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    className="input"
                  />
                  <button
                    type="button"
                    onClick={saveName}
                    disabled={
                      savingName ||
                      (nameDraft.trim() === user?.name && instDraft.trim() === (user?.institution ?? ""))
                    }
                    className="btn-primary shrink-0 px-4 py-2 text-[13.5px]"
                  >
                    {savingName && <Loader2 size={15} className="animate-spin" />}
                    Save
                  </button>
                </div>
                <p className="mt-1.5 text-[12.5px] text-muted">2 to 60 characters.</p>
              </div>
            </div>
          )}

          {active === "engine" && (
            <div className="space-y-5">
              <SectionHeader
                title="AI Engine"
                subtitle="Which provider writes candidates and how it falls back."
              />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <ProviderCard name="OpenRouter" connected={openrouterConnected} role="Free coder models" />
                <ProviderCard name="Gemini" connected={geminiConnected} role="Fallback provider" />
              </div>
              <div>
                <span id="primary-model-label" className="micro-label mb-1.5 block">
                  Primary model
                </span>
                <Select
                  ariaLabelledBy="primary-model-label"
                  value={settings.engine.primary_model}
                  options={MODEL_OPTIONS}
                  onChange={async (v) => {
                    await put(
                      {
                        engine: {
                          ...settings.engine,
                          primary_model: v as AppSettings["engine"]["primary_model"],
                        },
                      },
                      "Primary model saved"
                    );
                    api
                      .engineStatus()
                      .then((e) => setEngine(e))
                      .catch(() => undefined);
                  }}
                />
                <p className="mt-1.5 text-[12.5px] text-muted">
                  Used for every new run immediately, no restart needed.
                </p>
              </div>
              <div className="flex items-center justify-between gap-3 rounded-control border border-line bg-canvas/60 px-4 py-3">
                <div>
                  <p className="text-[14px] font-medium text-ink">Automatic fallback</p>
                  <p className="text-[12.5px] text-muted">
                    Use the second provider when the primary fails.
                  </p>
                </div>
                <Toggle
                  checked={settings.engine.fallback_enabled}
                  label="Automatic fallback"
                  onChange={async (v) => {
                    await put({ engine: { ...settings.engine, fallback_enabled: v } }, "Saved");
                  }}
                />
              </div>
              <div className="rounded-control border border-line bg-canvas/60 p-4">
                <div className="flex items-start gap-2.5">
                  <KeyRound size={16} className="mt-0.5 shrink-0 text-muted" />
                  <p className="text-[13px] text-body">
                    API keys are configured on the server in the .env file and never enter this page
                    or your browser.
                  </p>
                </div>
                <pre className="mt-3 overflow-x-auto rounded-control bg-inset p-3 font-mono text-[12.5px] leading-relaxed text-body">
OPENROUTER_API_KEY=your_key_here
GEMINI_API_KEY=your_key_here
                </pre>
              </div>
            </div>
          )}

          {active === "defaults" && (
            <div className="space-y-5">
              <SectionHeader
                title="Generation Defaults"
                subtitle="These values pre-fill the Generate form on load."
              />
              <div>
                <span id="default-topic-label" className="micro-label mb-1.5 block">
                  Default topic
                </span>
                <Select
                  ariaLabelledBy="default-topic-label"
                  value={genDraft.topic}
                  options={TOPICS.map((t) => ({ value: t, label: t }))}
                  onChange={(v) => setGenDraft({ ...genDraft, topic: v as Topic })}
                />
              </div>
              <div>
                <span className="micro-label mb-2 block">Default difficulty</span>
                <div className="grid grid-cols-3 gap-2" role="group" aria-label="Default difficulty">
                  {DIFFICULTIES.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setGenDraft({ ...genDraft, difficulty: d })}
                      aria-pressed={genDraft.difficulty === d}
                      className={cx(
                        "rounded-control px-3 py-2 text-[14px] font-medium transition-colors duration-[120ms]",
                        genDraft.difficulty === d
                          ? DIFF_SELECTED[d]
                          : "bg-canvas text-body hover:bg-line/50 hover:text-ink"
                      )}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label htmlFor="default-count" className="micro-label mb-2 flex justify-between">
                  <span>Default task count</span>
                  <span className="font-mono text-ink">{genDraft.count}</span>
                </label>
                <input
                  id="default-count"
                  type="range"
                  min={1}
                  max={20}
                  value={genDraft.count}
                  onChange={(e) => setGenDraft({ ...genDraft, count: Number(e.target.value) })}
                  className="w-full accent-primary"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="default-tests" className="micro-label mb-1.5 block">
                    Tests per task (8 to 12)
                  </label>
                  <input
                    id="default-tests"
                    type="number"
                    min={8}
                    max={12}
                    value={genDraft.tests_per_task}
                    onChange={(e) =>
                      setGenDraft({ ...genDraft, tests_per_task: Number(e.target.value) })
                    }
                    className="w-full rounded-control border border-line bg-surface px-2 py-1.5 font-mono text-[13.5px] text-ink focus:border-primary"
                  />
                </div>
                <div>
                  <label htmlFor="default-repairs" className="micro-label mb-1.5 block">
                    Repair attempts (0 to 3)
                  </label>
                  <input
                    id="default-repairs"
                    type="number"
                    min={0}
                    max={3}
                    value={genDraft.repair_attempts}
                    onChange={(e) =>
                      setGenDraft({ ...genDraft, repair_attempts: Number(e.target.value) })
                    }
                    className="w-full rounded-control border border-line bg-surface px-2 py-1.5 font-mono text-[13.5px] text-ink focus:border-primary"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={saveGeneration}
                  disabled={savingDefaults}
                  className="btn-primary px-4 py-2 text-[13.5px]"
                >
                  {savingDefaults && <Loader2 size={15} className="animate-spin" />}
                  Save defaults
                </button>
              </div>
            </div>
          )}

          {active === "validation" && (
            <div className="space-y-5">
              <SectionHeader
                title="Validation"
                subtitle="Sandbox behaviour and quality gate thresholds - read by every run."
              />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="sandbox-timeout" className="micro-label mb-1.5 block">
                    Sandbox timeout in seconds (1 to 10)
                  </label>
                  <input
                    id="sandbox-timeout"
                    type="number"
                    min={1}
                    max={10}
                    value={valDraft.timeout_s}
                    onChange={(e) => setValDraft({ ...valDraft, timeout_s: Number(e.target.value) })}
                    className="w-full rounded-control border border-line bg-surface px-2 py-1.5 font-mono text-[13.5px] text-ink focus:border-primary"
                  />
                </div>
                <div>
                  <label
                    htmlFor="dup-threshold"
                    className="micro-label mb-1.5 flex justify-between"
                  >
                    <span>Duplicate similarity threshold</span>
                    <span className="font-mono text-ink">{valDraft.duplicate_threshold.toFixed(2)}</span>
                  </label>
                  <input
                    id="dup-threshold"
                    type="range"
                    min={0.7}
                    max={0.95}
                    step={0.01}
                    value={valDraft.duplicate_threshold}
                    onChange={(e) =>
                      setValDraft({ ...valDraft, duplicate_threshold: Number(e.target.value) })
                    }
                    className="mt-2 w-full accent-primary"
                  />
                  {valDraft.duplicate_threshold < 0.75 && (
                    <p className="mt-1.5 text-[12.5px] text-warning">
                      Low thresholds reject more original tasks.
                    </p>
                  )}
                </div>
              </div>
              <div className="flex items-center justify-between gap-3 rounded-control border border-line bg-canvas/60 px-4 py-3">
                <div className="flex items-start gap-2.5">
                  <Lock size={15} className="mt-0.5 shrink-0 text-muted" />
                  <div>
                    <p className="text-[14px] font-medium text-ink">Determinism check</p>
                    <p className="text-[12.5px] text-muted">Core guarantee of Prova</p>
                  </div>
                </div>
                <Toggle checked label="Determinism check" disabled onChange={() => undefined} />
              </div>
              <div className="flex items-center justify-between gap-3 rounded-control border border-line bg-canvas/60 px-4 py-3">
                <div>
                  <p className="text-[14px] font-medium text-ink">Anti-triviality check default</p>
                  <p className="text-[12.5px] text-muted">
                    Naive solution must fail on generated tests.
                  </p>
                </div>
                <Toggle
                  checked={valDraft.anti_trivial_default}
                  label="Anti-triviality check default"
                  onChange={async (v) => {
                    setValDraft({ ...valDraft, anti_trivial_default: v });
                    await put(
                      { validation: { ...valDraft, anti_trivial_default: v } },
                      "Saved"
                    );
                  }}
                />
              </div>
              <div className="flex items-center justify-between gap-3 rounded-control border border-line bg-canvas/60 px-4 py-3">
                <div>
                  <p className="text-[14px] font-medium text-ink">Duplicate check default</p>
                  <p className="text-[12.5px] text-muted">
                    Reject tasks too similar to existing ones.
                  </p>
                </div>
                <Toggle
                  checked={valDraft.duplicate_default}
                  label="Duplicate check default"
                  onChange={async (v) => {
                    setValDraft({ ...valDraft, duplicate_default: v });
                    await put({ validation: { ...valDraft, duplicate_default: v } }, "Saved");
                  }}
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={saveValidation}
                  disabled={savingValidation}
                  className="btn-primary px-4 py-2 text-[13.5px]"
                >
                  {savingValidation && <Loader2 size={15} className="animate-spin" />}
                  Save validation settings
                </button>
              </div>
            </div>
          )}

          {active === "appearance" && (
            <div className="space-y-5">
              <SectionHeader
                title="Appearance"
                subtitle="Motion and density apply immediately across the app."
              />
              <div>
                <span id="motion-label" className="micro-label mb-1.5 block">
                  Motion
                </span>
                <Select
                  ariaLabelledBy="motion-label"
                  value={settings.appearance.motion}
                  options={[
                    { value: "full", label: "Full" },
                    { value: "reduced", label: "Reduced" },
                  ]}
                  onChange={(v) => void applyMotion(v as "full" | "reduced")}
                />
                <p className="mt-1.5 text-[12.5px] text-muted">
                  Reduced calms all animation, the same as prefers-reduced-motion.
                </p>
              </div>
              <div>
                <span className="micro-label mb-2 block">Interface density</span>
                <div className="grid grid-cols-2 gap-2" role="group" aria-label="Interface density">
                  {(["comfortable", "compact"] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => void applyDensity(d)}
                      aria-pressed={settings.appearance.density === d}
                      className={cx(
                        "rounded-control px-3 py-2 text-[14px] font-medium capitalize transition-colors duration-[120ms]",
                        settings.appearance.density === d
                          ? "bg-primary/10 text-primary"
                          : "bg-canvas text-body hover:bg-line/50 hover:text-ink"
                      )}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between gap-3 rounded-control border border-line bg-canvas/60 px-4 py-3 opacity-70">
                <div>
                  <p className="text-[14px] font-medium text-ink">Dark theme</p>
                  <p className="text-[12.5px] text-muted">Not available in this version.</p>
                </div>
                <span className="rounded-full bg-line px-2 py-0.5 text-[11.5px] font-semibold uppercase tracking-wide text-muted">
                  Soon
                </span>
              </div>
            </div>
          )}

          {active === "data" && (
            <div className="space-y-5">
              <SectionHeader
                title="Data"
                subtitle="Export or clean the task library. Actions apply immediately."
              />
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-line bg-canvas/60 px-4 py-3">
                  <div className="flex items-start gap-2.5">
                    <Download size={16} className="mt-0.5 shrink-0 text-muted" />
                    <div>
                      <p className="text-[14px] font-medium text-ink">Export library</p>
                      <p className="text-[12.5px] text-muted">
                        Download all Verified tasks as JSON.
                      </p>
                    </div>
                  </div>
                  <a href={api.exportLibraryUrl} download className="btn-ghost px-3 py-1.5 text-[13px]">
                    Export
                  </a>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-line bg-canvas/60 px-4 py-3">
                  <div className="flex items-start gap-2.5">
                    <Trash2 size={16} className="mt-0.5 shrink-0 text-muted" />
                    <div>
                      <p className="text-[14px] font-medium text-ink">Clear failed tasks</p>
                      <p className="text-[12.5px] text-muted">
                        Removes Failed and Duplicate records. Verified tasks are kept.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDialog("clear-failed")}
                    className="btn-ghost px-3 py-1.5 text-[13px]"
                  >
                    Clear...
                  </button>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-danger/20 bg-danger/5 px-4 py-3">
                  <div className="flex items-start gap-2.5">
                    <RotateCcw size={16} className="mt-0.5 shrink-0 text-danger" />
                    <div>
                      <p className="text-[14px] font-medium text-ink">Reset demo data</p>
                      <p className="text-[12.5px] text-body">
                        Restores the 12 seed tasks and removes everything else.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDialog("reset-demo")}
                    className="rounded-control border border-danger/40 bg-surface px-3 py-1.5 text-[13px] font-medium text-danger transition-colors duration-[120ms] hover:bg-danger/10"
                  >
                    Reset...
                  </button>
                </div>
              </div>
            </div>
          )}

          {active === "account" && (
            <div className="space-y-5">
              <SectionHeader
                title="Account"
                subtitle="Change your password, or delete the account permanently."
              />
              <div className="max-w-md space-y-3">
                <div>
                  <label htmlFor="acc-current" className="micro-label mb-1.5 block">Current password</label>
                  <div className="relative">
                    <input
                      id="acc-current"
                      type={showPw ? "text" : "password"}
                      value={currentPw}
                      onChange={(e) => setCurrentPw(e.target.value)}
                      autoComplete="current-password"
                      className="input pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPw((v) => !v)}
                      aria-label={showPw ? "Hide password" : "Show password"}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
                    >
                      {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
                <div>
                  <label htmlFor="acc-new" className="micro-label mb-1.5 block">New password</label>
                  <input
                    id="acc-new"
                    type={showPw ? "text" : "password"}
                    value={newPw}
                    onChange={(e) => setNewPw(e.target.value)}
                    autoComplete="new-password"
                    className="input"
                  />
                  <p className="mt-1.5 text-[12.5px] text-muted">
                    At least 8 characters, with one letter and one digit.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={changePassword}
                  disabled={savingPw || !currentPw || !newPw}
                  className="btn-primary px-4 py-2 text-[13.5px]"
                >
                  {savingPw && <Loader2 size={15} className="animate-spin" />}
                  Change password
                </button>
              </div>
              <div className="rounded-control border border-danger/25 bg-danger/5 p-4">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle size={16} className="mt-0.5 shrink-0 text-danger" />
                  <div className="flex-1">
                    <p className="text-[14px] font-medium text-ink">Delete account</p>
                    <p className="mt-0.5 text-[12.5px] text-body">
                      Removes your account, your generated tasks, and your evaluation runs. The 12 seed
                      tasks and other users data stay untouched. This cannot be undone.
                    </p>
                    <button
                      type="button"
                      onClick={() => setAccountDialog(true)}
                      className="mt-3 rounded-control border border-danger/40 bg-surface px-3 py-1.5 text-[13px] font-medium text-danger transition-colors duration-[120ms] hover:bg-danger/10"
                    >
                      Delete my account...
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={accountDialog}
        title="Delete account"
        body="This permanently removes your account, your generated tasks, and your evaluation runs. Type DELETE to confirm."
        confirmLabel="Delete account"
        danger
        requireText="DELETE"
        busy={deleting}
        onConfirm={deleteAccount}
        onCancel={() => setAccountDialog(false)}
      />

      <ConfirmDialog
        open={dialog === "clear-failed"}
        title="Clear failed tasks"
        body="This permanently removes all Failed and Duplicate records from the library. Verified tasks are kept."
        confirmLabel="Clear failed"
        danger
        busy={busyAction === "clear"}
        onConfirm={clearFailed}
        onCancel={() => setDialog(null)}
      />
      <ConfirmDialog
        open={dialog === "reset-demo"}
        title="Reset demo data"
        body="This deletes every task in the library and rebuilds the 12 seed tasks. Type RESET to confirm."
        confirmLabel="Reset data"
        danger
        requireText="RESET"
        busy={busyAction === "reset"}
        onConfirm={resetDemo}
        onCancel={() => setDialog(null)}
      />
    </div>
  );
}
