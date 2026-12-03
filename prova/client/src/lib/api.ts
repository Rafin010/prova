import type {
  AppSettings,
  CodeDiagnostic,
  EvalLogRecord,
  EngineStatus,
  EvaluateResult,
  GenerateRequest,
  GenerationRun,
  RunSummary,
  Stats,
  TaskListItem,
  TaskPackage,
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
};
