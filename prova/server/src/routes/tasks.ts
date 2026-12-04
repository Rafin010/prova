import { Router } from "express";
import { repository } from "../store/repository.js";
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
