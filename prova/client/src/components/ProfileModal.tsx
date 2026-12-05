import { useEffect, useState } from "react";
import { Loader2, Trash2, X } from "lucide-react";
import { api } from "../lib/api";
import { useProfiles } from "../lib/profiles";
import { useToast } from "./Toast";
import { Popup, PopupRow } from "./Popup";
import { LanguageLogo, LANGUAGES } from "./LanguageLogo";
import { Check } from "lucide-react";
import { cx } from "../lib/utils";
import type { StudentProfile } from "../lib/types";

// Part 2.3: profile create/edit modal - display name, avatar colour, default
// language (popup with official logos), preferred difficulty, and editor
// preferences that take effect in the Student IDE immediately.

const DIFFICULTY_DOT: Record<string, string> = {
  Easy: "bg-[#1E7D46]",
  Medium: "bg-[#B97E10]",
  Hard: "bg-[#C93A3A]",
  Any: "bg-[#65676B]",
};

export function ProfileModal({
  mode,
  profile,
  onClose,
  onSaved,
}: {
  mode: "create" | "edit";
  profile: StudentProfile | null;
  onClose: () => void;
  onSaved: (activeId?: string) => void | Promise<void>;
}) {
  const { colors, refresh, setActiveId, activeId } = useProfiles();
  const { toast } = useToast();
  const [name, setName] = useState(profile?.name ?? "");
  const [color, setColor] = useState(profile?.color ?? colors[0] ?? "#1877F2");
  const [language, setLanguage] = useState(profile?.defaultLanguage ?? "Python");
  const [difficulty, setDifficulty] = useState(profile?.preferredDifficulty ?? "Any");
  const [fontSize, setFontSize] = useState(profile?.editorPrefs.fontSize ?? 13.5);
  const [minimap, setMinimap] = useState(profile?.editorPrefs.minimap ?? true);
  const [wordWrap, setWordWrap] = useState(profile?.editorPrefs.wordWrap ?? false);
  const [saving, setSaving] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Escape closes (delete confirm first to avoid accidental double actions).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const dirty =
    mode === "create" ||
    name !== profile?.name ||
    color !== profile?.color ||
    language !== profile?.defaultLanguage ||
    difficulty !== profile?.preferredDifficulty ||
    fontSize !== profile?.editorPrefs.fontSize ||
    minimap !== profile?.editorPrefs.minimap ||
    wordWrap !== profile?.editorPrefs.wordWrap;

  const save = async () => {
    const trimmed = name.trim();
    if (trimmed.length < 2 || trimmed.length > 40) {
      setError("Name needs 2 to 40 characters.");
      return;
    }
    setSaving(true);
    setError(null);
    const body = {
      name: trimmed,
      color,
      defaultLanguage: language,
      preferredDifficulty: difficulty,
      editorPrefs: { fontSize, minimap, wordWrap },
    };
    try {
      if (mode === "create") {
        const r = await api.studentCreateProfile(body);
        await refresh();
        setActiveId(r.profile.id);
      } else if (profile) {
        await api.studentUpdateProfile(profile.id, body);
        await refresh();
      }
      await onSaved(mode === "create" ? undefined : profile?.id);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the profile");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!profile) return;
    if (deleteConfirm !== profile.name) {
      setError('Type the profile name exactly to confirm deletion.');
      return;
    }
    setDeleting(true);
    try {
      await api.studentDeleteProfile(profile.id);
      const remaining = (await api.studentProfiles()).items;
      if (remaining.length > 0) {
        // keep pointing at a live profile (prefer the previous active)
        setActiveId(activeId && remaining.some((p) => p.id === activeId) ? activeId : remaining[0].id);
      }
      await refresh();
      toast("success", "Profile deleted");
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete the profile");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#17171F]/35 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={mode === "create" ? "New profile" : "Edit profile"}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-card border border-line bg-surface p-6 shadow-[0_16px_50px_rgba(23,23,31,0.18)]">
        <div className="flex items-center justify-between">
          <h2 className="text-[16px] font-semibold text-ink">
            {mode === "create" ? "New profile" : "Edit profile"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-7 w-7 items-center justify-center rounded-control text-muted hover:bg-canvas hover:text-body"
          >
            <X size={15} />
          </button>
        </div>

        {error && (
          <p className="mt-3 rounded-control border border-danger/25 bg-danger/8 px-3 py-2 text-[12.5px] text-danger">
            {error}
          </p>
        )}

        <label className="micro-label mt-4 block" htmlFor="profile-name-input">
          Display name
        </label>
        <input
          id="profile-name-input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={40}
          className="input mt-1"
          placeholder="2 to 40 characters"
        />

        <p className="micro-label mt-4">Avatar colour</p>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {colors.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`Colour ${c}`}
              aria-pressed={color === c}
              onClick={() => setColor(c)}
              className={cx(
                "flex h-8 w-8 items-center justify-center rounded-full transition-transform duration-150",
                color === c ? "ring-2 ring-ink/60 ring-offset-2" : "hover:scale-105"
              )}
              style={{ backgroundColor: c }}
            >
              {color === c && <Check size={14} className="text-white" />}
            </button>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <div>
            <p className="micro-label">Default language</p>
            <div className="mt-1">
              <Popup label="Language" value={language} panelClassName="w-full min-w-0">
                {(close) => (
                  <>
                    {LANGUAGES.map((l) => (
                      <PopupRow
                        key={l.name}
                        selected={language === l.name}
                        onClick={() => {
                          setLanguage(l.name);
                          close();
                        }}
                      >
                        <LanguageLogo name={l.name} />
                        <span className="flex-1">{l.name}</span>
                        {language === l.name && <Check size={13} className="text-primary" />}
                      </PopupRow>
                    ))}
                  </>
                )}
              </Popup>
            </div>
          </div>
          <div>
            <p className="micro-label">Preferred difficulty</p>
            <div className="mt-1">
              <Popup label="Difficulty" value={difficulty} panelClassName="w-full min-w-0">
                {(close) => (
                  <>
                    {["Any", "Easy", "Medium", "Hard"].map((d) => (
                      <PopupRow
                        key={d}
                        selected={difficulty === d}
                        onClick={() => {
                          setDifficulty(d as typeof difficulty);
                          close();
                        }}
                      >
                        <span className={cx("h-2.5 w-2.5 rounded-full", DIFFICULTY_DOT[d])} />
                        <span className="flex-1">{d}</span>
                        {difficulty === d && <Check size={13} className="text-primary" />}
                      </PopupRow>
                    ))}
                  </>
                )}
              </Popup>
            </div>
          </div>
        </div>

        <p className="micro-label mt-4">Editor preferences</p>
        <div className="mt-2 space-y-2.5 rounded-control border border-line bg-canvas/50 p-3">
          <div className="flex items-center gap-3">
            <label htmlFor="font-size-slider" className="w-20 shrink-0 text-[12.5px] text-body">
              Font size
            </label>
            <input
              id="font-size-slider"
              type="range"
              min={12}
              max={18}
              step={0.5}
              value={fontSize}
              onChange={(e) => setFontSize(Number(e.target.value))}
              className="flex-1 accent-[#1877F2]"
            />
            <span className="w-10 text-right font-mono text-[12px] text-muted">{fontSize}px</span>
          </div>
          <label className="flex items-center gap-2.5 text-[12.5px] text-body">
            <input type="checkbox" checked={minimap} onChange={(e) => setMinimap(e.target.checked)} className="accent-[#1877F2]" />
            Minimap
          </label>
          <label className="flex items-center gap-2.5 text-[12.5px] text-body">
            <input type="checkbox" checked={wordWrap} onChange={(e) => setWordWrap(e.target.checked)} className="accent-[#1877F2]" />
            Word wrap
          </label>
        </div>

        <div className="mt-5 flex items-center gap-2">
          {mode === "edit" && (
            <button
              type="button"
              onClick={() => void remove()}
              disabled={deleting || deleteConfirm !== profile?.name}
              title="Type the profile name below to enable deletion"
              className="btn-ghost flex items-center gap-1.5 px-3 py-2 text-[12.5px] text-danger hover:bg-danger/8 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {deleting ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
              Delete
            </button>
          )}
          <div className="ml-auto flex items-center gap-2">
            {mode === "edit" && (
              <input
                value={deleteConfirm}
                onChange={(e) => setDeleteConfirm(e.target.value)}
                placeholder="Profile name to confirm delete"
                aria-label="Type the profile name to confirm deletion"
                className="input h-10 w-[190px] text-[12px]"
              />
            )}
            <button type="button" onClick={onClose} className="btn-ghost px-3 py-2 text-[13px]">
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void save()}
              disabled={saving || !dirty}
              className="btn-primary px-4 py-2 text-[13px] disabled:opacity-50"
            >
              {saving && <Loader2 size={14} className="animate-spin" />}
              {mode === "create" ? "Create profile" : "Save changes"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
