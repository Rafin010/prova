import { Router } from "express";
import { z } from "zod";
import { solverStore, NAIVE_SOLVER_ID } from "../store/evals.js";
import { evalStore } from "../store/evals.js";
import { config } from "../config.js";

export const solversRouter = Router();

const createSolverSchema = z.object({
  name: z.string().trim().min(1, "Give the solver a name").max(60),
  provider: z.enum(["openrouter", "gemini"]),
  model: z.string().trim().min(1, "Enter a model id").max(120),
});

const renameSchema = z.object({
  name: z.string().trim().min(1).max(60),
});

function withStats(solver: ReturnType<typeof solverStore.list>[number]) {
  // Lifetime stats from real stored results only.
  const runs = evalStore.listRuns().filter((r) => r.solverId === solver.id);
  const runIds = new Set(runs.map((r) => r.id));
  const results = evalStore.allResults().filter((r) => runIds.has(r.runId));
  const attempted = results.length;
  const passedCount = results.filter((r) => r.status === "passed").length;
  return {
    ...solver,
    runs: runs.length,
    attempted,
    passed: passedCount,
    pass_at_1: attempted === 0 ? null : Math.round((passedCount / attempted) * 100),
  };
}

solversRouter.get("/", (_req, res) => {
  res.json(solverStore.list().map(withStats));
});

// Providers actually configured in env (booleans only, never key material).
solversRouter.get("/providers", (_req, res) => {
  res.json({
    providers: [
      { id: "openrouter", configured: Boolean(config.OPENROUTER_API_KEY), default_model: config.LLM_PRIMARY_MODEL },
      { id: "gemini", configured: Boolean(config.GEMINI_API_KEY), default_model: config.LLM_FALLBACK_MODEL },
    ],
  });
});

solversRouter.post("/", (req, res) => {
  const parsed = createSolverSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid request" });
    return;
  }
  const { name, provider, model } = parsed.data;
  const providerConfigured = provider === "openrouter" ? config.OPENROUTER_API_KEY : config.GEMINI_API_KEY;
  if (!providerConfigured) {
    res.status(400).json({ error: `The ${provider} provider has no API key configured on the server` });
    return;
  }
  const solver = solverStore.create({ name, type: "llm", provider, model });
  res.status(201).json(withStats(solver));
});

solversRouter.patch("/:id", async (req, res) => {
  const parsed = renameSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid request" });
    return;
  }
  const updated = await solverStore.rename(req.params.id, parsed.data.name);
  if (!updated) {
    res.status(404).json({ error: "Solver not found" });
    return;
  }
  res.json(withStats(updated));
});

solversRouter.delete("/:id", (req, res) => {
  if (req.params.id === NAIVE_SOLVER_ID) {
    res.status(400).json({ error: "The built-in Naive solver cannot be deleted" });
    return;
  }
  const ok = solverStore.remove(req.params.id);
  if (!ok) {
    res.status(404).json({ error: "Solver not found" });
    return;
  }
  res.json({ ok: true });
});
