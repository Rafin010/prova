import { Router } from "express";
import { repository } from "../store/repository.js";
import { attemptStore } from "../store/attempts.js";
import { users } from "../store/users.js";
import { listTasksQuerySchema, type TaskPackage } from "../schemas.js";
import type { AuthedRequest } from "../auth/middleware.js";

export const tasksRouter = Router();

function toListItem(t: TaskPackage) {
  const { reference_solution: _omit, ...rest } = t;
  return rest;
}

tasksRouter.get("/", async (req: AuthedRequest, res) => {
  const parsed = listTasksQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid query" });
    return;
  }
  const q = parsed.data;
  let all = await repository.list();

  if (q.topic) all = all.filter((t) => t.topic === q.topic);
  if (q.difficulty) all = all.filter((t) => t.difficulty === q.difficulty);
  if (q.status) all = all.filter((t) => t.validation.status === q.status);
  // D.6: "mine" keeps only tasks created by the signed-in user (seed tasks excluded).
  if (q.mine === "1" || q.mine === "true") {
    const uid = req.user?.id;
    all = all.filter((t) => t.created_by != null && t.created_by === uid);
  }
  if (q.search) {
    const s = q.search.toLowerCase();
    all = all.filter(
      (t) =>
        t.title.toLowerCase().includes(s) ||
        t.statement.toLowerCase().includes(s) ||
        t.id.toLowerCase().includes(s)
    );
  }

  const total = all.length;
  const offset = q.offset ?? 0;
  const limit = q.limit ?? 50;
  const items = all.slice(offset, offset + limit).map(toListItem);
  res.json({ items, total });
});

// Section 8.2: real student activity for one task (teacher face only).
tasksRouter.get("/:id/results", async (req, res) => {
  const task = await repository.get(req.params.id);
  if (!task) {
    res.status(404).json({ error: "Task not found" });
    return;
  }
  const attempts = attemptStore.listAttemptsByTask(task.id);
  const runs = attemptStore.listSolverRunsByTask(task.id);
  const rows = [
    ...attempts.map((a) => ({
      kind: "attempt" as const,
      id: a.id,
      solverType: "HUMAN" as const,
      passed: a.passed,
      total: a.total,
      score: a.score,
      durationMs: a.durationMs,
      createdAt: a.createdAt,
    })),
    ...runs.map((r) => ({
      kind: "solverRun" as const,
      id: r.id,
      solverType: r.solverType,
      passed: r.passed,
      total: r.total,
      score: r.score,
      durationMs: r.durationMs,
      createdAt: r.createdAt,
    })),
  ];
  const names = new Map<string, string>();
  await Promise.all(
    rows.map(async (row) => {
      const userId = attempts.find((a) => a.id === row.id)?.userId ?? runs.find((r) => r.id === row.id)?.triggeredBy;
      if (!userId) return;
      if (!names.has(userId)) {
        const u = await users.byId(userId);
        names.set(userId, u?.name ?? "Unknown user");
      }
    })
  );
  res.json({
    items: rows.map((row) => {
      const userId = attempts.find((a) => a.id === row.id)?.userId ?? runs.find((r) => r.id === row.id)?.triggeredBy;
      return { ...row, studentName: userId ? names.get(userId) ?? "Unknown user" : "Unknown user" };
    }),
  });
});

tasksRouter.get("/:id/export", async (req, res) => {
  const task = await repository.get(req.params.id);
  if (!task) {
    res.status(404).json({ error: "Task not found" });
    return;
  }
  res.setHeader("Content-Type", "application/json");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="prova-task-${task.id}.json"`
  );
  res.send(JSON.stringify(task, null, 2));
});

tasksRouter.get("/:id", async (req, res) => {
  const task = await repository.get(req.params.id);
  if (!task) {
    res.status(404).json({ error: "Task not found" });
    return;
  }
  res.json(task);
});
