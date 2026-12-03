import { Router } from "express";
import { generateRequestSchema } from "../schemas.js";
import { getRun, startRun, cancelRun } from "../pipeline/orchestrator.js";
import { listRunSummaries } from "../store/runs.js";
import { missingKeyNames } from "../llm/adapter.js";

export const generateRouter = Router();

generateRouter.post("/", (req, res) => {
  const missing = missingKeyNames();
  if (missing.length === 2) {
    res.status(503).json({
      error: `No LLM provider configured. Set ${missing.join(" or ")} in the server environment.`,
    });
    return;
  }

  const parsed = generateRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" });
    return;
  }
  const body = parsed.data;
  const run = startRun(body, {
    ...(body.tests_per_task != null ? { testsPerTask: body.tests_per_task } : {}),
    ...(body.repair_attempts != null ? { repairAttempts: body.repair_attempts } : {}),
    ...(body.gates != null
      ? { antiTrivial: body.gates.anti_trivial, duplicate: body.gates.duplicate }
      : {}),
  });
  res.status(202).json({ run_id: run.run_id });
});

// Run summaries, newest first - must be registered before /:runId.
generateRouter.get("/runs", (_req, res) => {
  res.json(listRunSummaries(20));
});

generateRouter.post("/:runId/cancel", (req, res) => {
  const ok = cancelRun(req.params.runId);
  if (!ok) {
    res.status(404).json({ error: "No active run with that id" });
    return;
  }
  res.json({ cancelling: true });
});

generateRouter.get("/:runId", (req, res) => {
  const run = getRun(req.params.runId);
  if (!run) {
    res.status(404).json({ error: "Run not found" });
    return;
  }
  res.json(run);
});
