import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api } from "./api";
import type { StudentProfile } from "./types";
import { useAuth } from "./auth";

// Part 2: client state for student profiles. The active profile id is kept in
// localStorage per signed-in user, so switching accounts never carries a
// profile across. Profile CRUD lives here too so every consumer re-renders.

interface ProfilesState {
  profiles: StudentProfile[];
  colors: string[];
  active: StudentProfile | null;
  activeId: string | null;
  loading: boolean;
  setActiveId: (id: string) => void;
  refresh: () => Promise<void>;
  reloadAndActivate: (id: string) => Promise<void>;
}

const ProfilesContext = createContext<ProfilesState | null>(null);

const STORAGE_KEY = "prova-active-student-profile";

export function ProfileProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [profiles, setProfiles] = useState<StudentProfile[]>([]);
  const [colors, setColors] = useState<string[]>([]);
  const [activeId, setActiveIdState] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const r = await api.studentProfiles();
    setProfiles(r.items);
    setColors(r.colors);
    setActiveIdState((current) => {
      if (current && r.items.some((p) => p.id === current)) return current;
      const stored = localStorage.getItem(`${STORAGE_KEY}:${user?.id ?? ""}`);
      if (stored && r.items.some((p) => p.id === stored)) return stored;
      return r.items[0]?.id ?? null;
    });
  }, [user?.id]);

  useEffect(() => {
    if (!user || user.role !== "STUDENT") {
      setProfiles([]);
      setActiveIdState(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    refresh()
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, [user, refresh]);

  const setActiveId = useCallback(
    (id: string) => {
      setActiveIdState(id);
      localStorage.setItem(`${STORAGE_KEY}:${user?.id ?? ""}`, id);
    },
    [user?.id]
  );

  const reloadAndActivate = useCallback(
    async (id: string) => {
      await refresh();
      setActiveId(id);
    },
    [refresh, setActiveId]
  );

  const value = useMemo<ProfilesState>(
    () => ({
      profiles,
      colors,
      active: profiles.find((p) => p.id === activeId) ?? profiles[0] ?? null,
      activeId: activeId ?? profiles[0]?.id ?? null,
      loading,
      setActiveId,
      refresh,
      reloadAndActivate,
    }),
    [profiles, colors, activeId, loading, setActiveId, refresh, reloadAndActivate]
  );

  return <ProfilesContext.Provider value={value}>{children}</ProfilesContext.Provider>;
}

export function useProfiles(): ProfilesState {
  const ctx = useContext(ProfilesContext);
  if (!ctx) throw new Error("useProfiles must be used inside ProfileProvider");
  return ctx;
}
