import { Router } from "express";
import { repository } from "../store/repository.js";
import { evalStore, solverStore } from "../store/evals.js";
import { users } from "../store/users.js";

export const benchmarksRouter = Router();

// C.5: leaderboard aggregates computed from stored results only.
benchmarksRouter.get("/", async (_req, res) => {
  const runs = evalStore.listRuns();
  const allResults = evalStore.allResults();
  const tasks = await repository.list();

  const solvers = solverStore.list().map((solver) => {
    const solverRunIds = new Set(runs.filter((r) => r.solverId === solver.id).map((r) => r.id));
    const results = allResults.filter((r) => solverRunIds.has(r.runId));
    const attempted = results.length;
    const passedCount = results.filter((r) => r.status === "passed").length;
    const meanScore =
      attempted === 0 ? null : Math.round(results.reduce((a, r) => a + r.score, 0) / attempted);
    const meanDuration =
      attempted === 0
        ? null
        : Math.round(results.reduce((a, r) => a + r.durationMs, 0) / attempted);

    // per-topic mean score for this solver
    const topicAcc = new Map<string, { sum: number; n: number }>();
    for (const r of results) {
      const task = tasks.find((t) => t.id === r.taskId);
      if (!task) continue;
      const cur = topicAcc.get(task.topic) ?? { sum: 0, n: 0 };
      cur.sum += r.score;
      cur.n += 1;
      topicAcc.set(task.topic, cur);
    }
    const by_topic = Object.fromEntries(
      [...topicAcc.entries()].map(([topic, { sum, n }]) => [topic, Math.round(sum / n)])
    );

    return {
      id: solver.id,
      name: solver.name,
      type: solver.type,
      model: solver.model ?? null,
      tasks_attempted: attempted,
      tasks_passed: passedCount,
      pass_at_1: attempted === 0 ? null : Math.round((passedCount / attempted) * 100),
      mean_score: meanScore,
      mean_duration_ms: meanDuration,
      runs: solverRunIds.size,
      by_topic,
    };
  });

  const runSummaries = await Promise.all(
    runs.map(async (r) => {
      const results = allResults.filter((x) => x.runId === r.id);
      const passed = results.filter((x) => x.status === "passed").length;
      const attempted = results.length;
      const solver = solverStore.get(r.solverId);
      const author = await users.byId(r.createdBy);
      return {
        id: r.id,
        started_at: r.startedAt,
        status: r.status,
        solver_id: r.solverId,
        solver_name: solver?.name ?? "unknown solver",
        author_name: author?.name ?? null,
        tasks_total: r.taskIds.length,
        tasks_attempted: attempted,
        tasks_passed: passed,
        mean_score:
          attempted === 0 ? null : Math.round(results.reduce((a, x) => a + x.score, 0) / attempted),
      };
    })
  );

  res.json({ solvers, runs: runSummaries });
});
