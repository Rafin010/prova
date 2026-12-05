import type {
  AppSettings,
  BenchmarkData,
  CodeDiagnostic,
  EvalLogRecord,
  EvalRunRecord,
  EngineStatus,
  EvaluateResult,
  GenerateRequest,
  GenerationRun,
  PublicStats,
  RunSummary,
  Solver,
  SolverProvider,
  Stats,
  TaskListItem,
  TaskPackage,
  User,
  PerTest,
  PublicRunSample,
  StudentAttempt,
  StudentSolverRun,
  StudentTask,
  StudentDashboard,
  TaskStudentResults,
  StudentProfile,
  ProfileDraft,
  BrowseFacets,
  CustomRunResult,
} from "./types";

export class ApiRequestError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = (await res.json()) as { error?: string };
      if (body.error) message = body.error;
    } catch {
      /* keep default */
    }
    throw new ApiRequestError(message, res.status);
  }
  return (await res.json()) as T;
}

export interface TaskQuery {
  topic?: string;
  difficulty?: string;
  status?: string;
  search?: string;
  mine?: boolean;
  limit?: number;
  offset?: number;
}

export const api = {
  listTasks: (q: TaskQuery = {}) => {
    const params = new URLSearchParams();
    if (q.topic) params.set("topic", q.topic);
    if (q.difficulty) params.set("difficulty", q.difficulty);
    if (q.status) params.set("status", q.status);
    if (q.search) params.set("search", q.search);
    if (q.mine) params.set("mine", "1");
    if (q.limit != null) params.set("limit", String(q.limit));
    if (q.offset != null) params.set("offset", String(q.offset));
    const qs = params.toString();
    return request<{ items: TaskListItem[]; total: number }>(
      `/api/tasks${qs ? `?${qs}` : ""}`
    );
  },

  getTask: (id: string) => request<TaskPackage>(`/api/tasks/${id}`),

  stats: () => request<Stats>("/api/stats"),

  startGenerate: (body: GenerateRequest) =>
    request<{ run_id: string }>("/api/generate", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  getRun: (runId: string) => request<GenerationRun>(`/api/generate/${runId}`),

  cancelRun: (runId: string) =>
    request<{ cancelling: boolean }>(`/api/generate/${runId}/cancel`, { method: "POST" }),

  listRuns: () => request<RunSummary[]>("/api/generate/runs"),

  engineStatus: () => request<EngineStatus>("/api/engine/status"),

  getSettings: () => request<AppSettings>("/api/settings"),

  updateSettings: (patch: Partial<AppSettings>) =>
    request<AppSettings>("/api/settings", {
      method: "PUT",
      body: JSON.stringify(patch),
    }),

  clearFailed: () => request<{ removed: number }>("/api/data/clear-failed", { method: "POST" }),

  resetDemo: () => request<{ restored: number }>("/api/data/reset-demo", { method: "POST" }),

  startEvaluateLog: (taskId: string, solutionCode: string) =>
    request<{ job_id: string }>("/api/evaluate/log", {
      method: "POST",
      body: JSON.stringify({ task_id: taskId, solution_code: solutionCode }),
    }),

  getEvaluateLog: (jobId: string) =>
    request<EvalLogRecord>(`/api/evaluate/log/${jobId}`),

  codeCheck: (code: string) =>
    request<{ diagnostics: CodeDiagnostic[] }>("/api/code/check", {
      method: "POST",
      body: JSON.stringify({ code }),
    }),

  evaluate: (taskId: string, solutionCode: string) =>
    request<EvaluateResult>("/api/evaluate", {
      method: "POST",
      body: JSON.stringify({ task_id: taskId, solution_code: solutionCode }),
    }),

  exportTaskUrl: (id: string) => `/api/tasks/${id}/export`,
  exportLibraryUrl: "/api/export/library",

  // ---- auth ----
  signup: (body: { name: string; email: string; password: string; role: "TEACHER" | "STUDENT"; institution?: string }) =>
    request<{ user: User }>("/api/auth/signup", { method: "POST", body: JSON.stringify(body) }),

  signin: (body: { email: string; password: string }) =>
    request<{ user: User }>("/api/auth/signin", { method: "POST", body: JSON.stringify(body) }),

  demoSignin: () => request<{ user: User }>("/api/auth/demo", { method: "POST" }),

  demoStudentSignin: () => request<{ user: User }>("/api/auth/demo-student", { method: "POST" }),

  // ---- student face (Section 9.2) ----

  studentTasks: (query?: {
    q?: string;
    topic?: string;
    difficulty?: string;
    language?: string;
    status?: string;
    sort?: string;
    profileId?: string;
  }) => {
    const p = new URLSearchParams();
    if (query?.q) p.set("q", query.q);
    if (query?.topic) p.set("topic", query.topic);
    if (query?.difficulty) p.set("difficulty", query.difficulty);
    if (query?.language) p.set("language", query.language);
    if (query?.status) p.set("status", query.status);
    if (query?.sort) p.set("sort", query.sort);
    if (query?.profileId) p.set("profileId", query.profileId);
    const qs = p.toString();
    return request<{ items: StudentTask[]; total: number; facets: BrowseFacets }>(
      `/api/student/tasks${qs ? `?${qs}` : ""}`
    );
  },

  studentTask: (id: string, profileId?: string) =>
    request<{ task: StudentTask; myAttempts: StudentAttempt[] }>(
      `/api/student/tasks/${id}${profileId ? `?profileId=${profileId}` : ""}`
    ),

  studentProfiles: () =>
    request<{ items: StudentProfile[]; colors: string[] }>("/api/student/profiles"),

  studentCreateProfile: (body: {
    name: string;
    color?: string;
    defaultLanguage?: string;
    preferredDifficulty?: string;
    editorPrefs?: { fontSize?: number; minimap?: boolean; wordWrap?: boolean };
  }) => request<{ profile: StudentProfile }>("/api/student/profiles", { method: "POST", body: JSON.stringify(body) }),

  studentUpdateProfile: (
    id: string,
    body: {
      name?: string;
      color?: string;
      defaultLanguage?: string;
      preferredDifficulty?: string;
      editorPrefs?: { fontSize?: number; minimap?: boolean; wordWrap?: boolean };
    }
  ) => request<{ profile: StudentProfile }>(`/api/student/profiles/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  }),

  studentDeleteProfile: (id: string) =>
    request<{ ok: boolean }>(`/api/student/profiles/${id}`, { method: "DELETE" }),

  studentDraft: (taskId: string, profileId: string) =>
    request<{ draft: ProfileDraft | null }>(
      `/api/student/drafts/${taskId}?profileId=${encodeURIComponent(profileId)}`
    ),

  studentSaveDraft: (taskId: string, profileId: string, code: string) =>
    request<{ draft: ProfileDraft }>(`/api/student/drafts/${taskId}`, {
      method: "PUT",
      body: JSON.stringify({ profileId, code }),
    }),

  studentRun: (body: { taskId: string; code: string; stdin?: string }) =>
    request<{
      status: string;
      passed: number;
      total: number;
      score: number;
      durationMs: number;
      perTest: PerTest[];
      publicSample: boolean;
      sampleCount?: number;
      hiddenCount?: number;
      tests: PublicRunSample[];
      firstFailure: { input: string; expected: string; actualOrError: string } | null;
      customRun?: CustomRunResult | null;
    }>("/api/student/run", { method: "POST", body: JSON.stringify(body) }),

  studentSubmit: (body: { taskId: string; code: string; profileId?: string }) =>
    request<{ attempt: StudentAttempt }>("/api/student/submit", { method: "POST", body: JSON.stringify(body) }),

  studentSolverRun: (body: { taskId: string; solverType: "LLM" | "NAIVE" }) =>
    request<{ run: StudentSolverRun; weakTests?: boolean }>("/api/student/solver-run", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  studentAttempts: () =>
    request<{ attempts: StudentAttempt[]; solverRuns: StudentSolverRun[] }>("/api/student/attempts"),

  studentAttempt: (id: string) =>
    request<{ kind: "attempt" | "solverRun"; attempt?: StudentAttempt; solverRun?: StudentSolverRun; task: StudentTask | null }>(
      `/api/student/attempts/${id}`
    ),

  studentDashboard: () => request<StudentDashboard>("/api/student/dashboard"),

  taskResults: (id: string) => request<TaskStudentResults>(`/api/tasks/${id}/results`),

  signout: () => request<{ ok: boolean }>("/api/auth/signout", { method: "POST" }),

  me: () => request<{ user: User | null }>("/api/auth/me"),

  updateProfile: (body: { name: string; institution?: string }) =>
    request<{ user: User }>("/api/auth/profile", { method: "PUT", body: JSON.stringify(body) }),

  changePassword: (body: { currentPassword: string; newPassword: string }) =>
    request<{ ok: boolean }>("/api/auth/change-password", { method: "POST", body: JSON.stringify(body) }),

  deleteAccount: (confirm: string) =>
    request<{ ok: boolean }>("/api/auth/delete-account", { method: "POST", body: JSON.stringify({ confirm }) }),

  forgotPassword: (email: string) =>
    request<{ ok: boolean; emailSent: boolean; message?: string }>("/api/auth/forgot", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),

  resetPassword: (token: string, password: string) =>
    request<{ ok: boolean }>(`/api/auth/reset/${token}`, {
      method: "POST",
      body: JSON.stringify({ password }),
    }),

  // ---- landing ----
  publicStats: () => request<PublicStats>("/api/stats/public"),

  // ---- Student face ----
  listSolvers: () => request<Solver[]>("/api/solvers"),

  listSolverProviders: () =>
    request<{ providers: SolverProvider[] }>("/api/solvers/providers"),

  createSolver: (body: { name: string; provider: string; model: string }) =>
    request<Solver>("/api/solvers", { method: "POST", body: JSON.stringify(body) }),

  renameSolver: (id: string, name: string) =>
    request<Solver>(`/api/solvers/${id}`, { method: "PATCH", body: JSON.stringify({ name }) }),

  deleteSolver: (id: string) =>
    request<{ ok: boolean }>(`/api/solvers/${id}`, { method: "DELETE" }),

  startEvalRun: (body: { solverId: string; taskIds: string[] }) =>
    request<EvalRunRecord>("/api/evals", { method: "POST", body: JSON.stringify(body) }),

  listEvalRuns: () => request<EvalRunRecord[]>("/api/evals"),

  getEvalRun: (id: string) => request<EvalRunRecord>(`/api/evals/${id}`),

  cancelEvalRun: (id: string) =>
    request<{ cancelling: boolean }>(`/api/evals/${id}/cancel`, { method: "POST" }),

  runManual: (taskId: string, code: string) =>
    request<{
      run_id: string;
      status: "passed" | "failed" | "error";
      tests_passed: number;
      tests_total: number;
      score: number;
      duration_ms: number;
      first_failure: { input: string; expected: string; actualOrError: string } | null;
    }>("/api/evals/manual", { method: "POST", body: JSON.stringify({ taskId, code }) }),

  benchmarks: () => request<BenchmarkData>("/api/benchmarks"),
};
