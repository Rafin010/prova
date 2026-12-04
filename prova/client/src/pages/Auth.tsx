import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Code2, Eye, EyeOff, Loader2, AlertTriangle } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { cx } from "../lib/utils";

function passwordStrength(pw: string): { score: 0 | 1 | 2 | 3; label: string } {
  // 4 flat segments computed from length + character classes
  let classes = 0;
  if (/[a-z]/.test(pw)) classes++;
  if (/[A-Z]/.test(pw)) classes++;
  if (/[0-9]/.test(pw)) classes++;
  if (/[^a-zA-Z0-9]/.test(pw)) classes++;
  if (pw.length < 8) return { score: pw.length === 0 ? 0 : 1, label: pw.length ? "Weak" : "" };
  if (pw.length >= 12 && classes >= 3) return { score: 3, label: "Strong" };
  if (pw.length >= 8 && classes >= 2) return { score: 2, label: "Good" };
  return { score: 1, label: "Fair" };
}

function StrengthMeter({ pw }: { pw: string }) {
  const { score, label } = passwordStrength(pw);
  if (!pw) return null;
  const colors = ["bg-danger", "bg-warning", "bg-primary/60", "bg-success"];
  return (
    <div className="mt-2">
      <div className="flex gap-1.5">
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className={cx("h-1.5 flex-1 rounded-full transition-colors", i <= score ? colors[score] : "bg-line")}
          />
        ))}
      </div>
      <p className="mt-1 text-[12px] text-muted">{label}</p>
    </div>
  );
}

function PasswordInput({
  value,
  onChange,
  label,
  autoComplete,
  error,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
  autoComplete?: string;
  error?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <label className="micro-label mb-1.5 block">{label}</label>
      <div className="relative">
        <input
          type={show ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          className={cx("input pr-10", error && "border-danger")}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? "Hide password" : "Show password"}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
        >
          {show ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>
      {error && <p className="mt-1 text-[12.5px] text-danger">{error}</p>}
    </div>
  );
}

function AuthShell({ children, title }: { children: React.ReactNode; title: string }) {
  return (
    <div className="dot-grid flex min-h-screen items-center justify-center px-4 py-10">
      <div className="glass w-full max-w-md p-7">
        <Link to="/" className="mx-auto flex w-fit items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-control bg-primary text-white">
            <Code2 size={17} />
          </span>
          <span className="text-[17px] font-semibold tracking-tight text-ink">Prova</span>
        </Link>
        <h1 className="mt-6 text-center text-[21px] font-semibold tracking-tight text-ink">{title}</h1>
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}

function ErrorBanner({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="mb-4 flex items-start gap-2.5 rounded-control border border-danger/25 bg-danger/8 px-3.5 py-2.5">
      <AlertTriangle size={15} className="mt-0.5 shrink-0 text-danger" />
      <p className="text-[13px] text-danger">{message}</p>
    </div>
  );
}

export function SignIn() {
  const { signin, demoSignin, demoEnabled } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get("next") || "/dashboard";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [busy, setBusy] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);

  const go = () => navigate(next, { replace: true });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: typeof fieldErrors = {};
    if (!/^\S+@\S+\.\S+$/.test(email)) errs.email = "Enter a valid email address";
    if (!password) errs.password = "Enter your password";
    setFieldErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    setError(null);
    try {
      await signin(email, password);
      go();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed");
      setBusy(false);
    }
  };

  const demo = async () => {
    setDemoBusy(true);
    setError(null);
    try {
      await demoSignin();
      go();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Demo sign in failed");
      setDemoBusy(false);
    }
  };

  return (
    <AuthShell title="Sign in to Prova">
      <ErrorBanner message={error} />
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="si-email" className="micro-label mb-1.5 block">Email</label>
          <input
            id="si-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            className={cx("input", fieldErrors.email && "border-danger")}
          />
          {fieldErrors.email && <p className="mt-1 text-[12.5px] text-danger">{fieldErrors.email}</p>}
        </div>
        <PasswordInput
          label="Password"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
          error={fieldErrors.password}
        />
        <button type="submit" disabled={busy} className="btn-primary w-full">
          {busy && <Loader2 size={16} className="animate-spin" />}
          Sign in
        </button>
      </form>
      {demoEnabled && (
        <button onClick={demo} disabled={demoBusy} className="btn-ghost mt-2.5 w-full">
          {demoBusy && <Loader2 size={16} className="animate-spin" />}
          Use demo account
        </button>
      )}
      <div className="mt-5 flex items-center justify-between text-[13px]">
        <Link to="/forgot" className="text-primary hover:text-primary-hover">Forgot password?</Link>
        <Link to="/signup" className="text-primary hover:text-primary-hover">Create an account</Link>
      </div>
    </AuthShell>
  );
}

export function SignUp() {
  const { signup } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get("next") || "/dashboard";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ name?: string; email?: string; password?: string }>({});
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: typeof fieldErrors = {};
    if (name.trim().length < 2) errs.name = "Name must be at least 2 characters";
    if (!/^\S+@\S+\.\S+$/.test(email)) errs.email = "Enter a valid email address";
    if (password.length < 8 || !/[a-zA-Z]/.test(password) || !/[0-9]/.test(password))
      errs.password = "At least 8 characters with one letter and one digit";
    setFieldErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    setError(null);
    try {
      await signup(name.trim(), email, password);
      navigate(next, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign up failed");
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Create your account">
      <ErrorBanner message={error} />
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="su-name" className="micro-label mb-1.5 block">Display name</label>
          <input
            id="su-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
            className={cx("input", fieldErrors.name && "border-danger")}
          />
          {fieldErrors.name && <p className="mt-1 text-[12.5px] text-danger">{fieldErrors.name}</p>}
        </div>
        <div>
          <label htmlFor="su-email" className="micro-label mb-1.5 block">Email</label>
          <input
            id="su-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            className={cx("input", fieldErrors.email && "border-danger")}
          />
          {fieldErrors.email && <p className="mt-1 text-[12.5px] text-danger">{fieldErrors.email}</p>}
        </div>
        <div>
          <PasswordInput
            label="Password"
            value={password}
            onChange={setPassword}
            autoComplete="new-password"
            error={fieldErrors.password}
          />
          <StrengthMeter pw={password} />
        </div>
        <button type="submit" disabled={busy} className="btn-primary w-full">
          {busy && <Loader2 size={16} className="animate-spin" />}
          Create account
        </button>
      </form>
      <p className="mt-5 text-center text-[13px] text-muted">
        Already have an account?{" "}
        <Link to="/signin" className="text-primary hover:text-primary-hover">Sign in</Link>
      </p>
    </AuthShell>
  );
}

export function Forgot() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState<{ emailSent: boolean; message?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setError("Enter a valid email address");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await api.forgotPassword(email);
      setSent(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start the reset");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Reset your password">
      <ErrorBanner message={error} />
      {sent ? (
        <div className="space-y-4">
          {sent.emailSent ? (
            <p className="text-[13.5px] text-body">
              If an account exists for that email, a reset link is on its way. It expires in one hour.
            </p>
          ) : (
            <p className="text-[13.5px] text-body">
              {sent.message ??
                "Email delivery is not configured on this deployment, so no reset email can be sent. Ask the operator to set the SMTP environment variables."}
            </p>
          )}
          <Link to="/signin" className="btn-ghost w-full">Back to sign in</Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="fp-email" className="micro-label mb-1.5 block">Email</label>
            <input
              id="fp-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              className="input"
            />
          </div>
          <button type="submit" disabled={busy} className="btn-primary w-full">
            {busy && <Loader2 size={16} className="animate-spin" />}
            Send reset link
          </button>
          <p className="text-center text-[13px]">
            <Link to="/signin" className="text-primary hover:text-primary-hover">Back to sign in</Link>
          </p>
        </form>
      )}
    </AuthShell>
  );
}

export function Reset() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ password?: string; confirm?: string }>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: typeof fieldErrors = {};
    if (password.length < 8 || !/[a-zA-Z]/.test(password) || !/[0-9]/.test(password))
      errs.password = "At least 8 characters with one letter and one digit";
    if (password !== confirm) errs.confirm = "Passwords do not match";
    setFieldErrors(errs);
    if (Object.keys(errs).length || !token) return;
    setBusy(true);
    setError(null);
    try {
      await api.resetPassword(token, password);
      setDone(true);
      setTimeout(() => navigate("/signin", { replace: true }), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reset failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Choose a new password">
      <ErrorBanner message={error} />
      {done ? (
        <p className="text-[13.5px] text-body">
          Password updated. Taking you to sign in...
        </p>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <div>
            <PasswordInput
              label="New password"
              value={password}
              onChange={setPassword}
              autoComplete="new-password"
              error={fieldErrors.password}
            />
            <StrengthMeter pw={password} />
          </div>
          <PasswordInput
            label="Confirm new password"
            value={confirm}
            onChange={setConfirm}
            autoComplete="new-password"
            error={fieldErrors.confirm}
          />
          <button type="submit" disabled={busy} className="btn-primary w-full">
            {busy && <Loader2 size={16} className="animate-spin" />}
            Update password
          </button>
        </form>
      )}
    </AuthShell>
  );
}
