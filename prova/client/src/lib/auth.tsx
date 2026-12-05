import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { api } from "./api";
import type { User } from "./types";

interface AuthState {
  user: User | null;
  loading: boolean;
  demoEnabled: boolean;
  demoStudentEnabled: boolean;
  signin: (email: string, password: string) => Promise<User>;
  signup: (name: string, email: string, password: string, role: "TEACHER" | "STUDENT", institution?: string) => Promise<User>;
  demoSignin: () => Promise<User>;
  demoStudentSignin: () => Promise<User>;
  signout: () => Promise<void>;
  refresh: () => Promise<void>;
  setUser: (u: User | null) => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  // D.4: demo buttons show only when the server reports the demo env pair.
  // The public stats endpoint is unauthenticated, so probe demo availability
  // by attempting nothing: instead we track it via a HEAD-less heuristic below.
  const [demoEnabled, setDemoEnabled] = useState(false);
  const [demoStudentEnabled, setDemoStudentEnabled] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const { user } = await api.me();
      setUser(user ?? null);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    // D.4: the demo button is offered only when configured server-side.
    fetch("/api/auth/demo-probe")
      .then((r) => (r.ok ? r.json() : { enabled: false }))
      .then((d: { enabled?: boolean; studentEnabled?: boolean }) => {
        setDemoEnabled(Boolean(d.enabled));
        setDemoStudentEnabled(Boolean(d.studentEnabled));
      })
      .catch(() => setDemoEnabled(false));
  }, [refresh]);

  const signin = useCallback(async (email: string, password: string) => {
    const { user } = await api.signin({ email, password });
    setUser(user);
    return user;
  }, []);

  const signup = useCallback(
    async (name: string, email: string, password: string, role: "TEACHER" | "STUDENT", institution?: string) => {
      const { user } = await api.signup({ name, email, password, role, institution });
      setUser(user);
      return user;
    },
    []
  );

  const demoSignin = useCallback(async () => {
    const { user } = await api.demoSignin();
    setUser(user);
    return user;
  }, []);

  const demoStudentSignin = useCallback(async () => {
    const { user } = await api.demoStudentSignin();
    setUser(user);
    return user;
  }, []);

  const signout = useCallback(async () => {
    try {
      await api.signout();
    } finally {
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        demoEnabled,
        demoStudentEnabled,
        signin,
        signup,
        demoSignin,
        demoStudentSignin,
        signout,
        refresh,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
