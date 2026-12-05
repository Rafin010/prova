import express from "express";
import fs from "node:fs";
import path from "node:path";
import cookieParser from "cookie-parser";
import { fileURLToPath } from "node:url";
import { config } from "./config.js";
import { authRouter, ensureDemoUser, demoConfigured } from "./routes/auth.js";
import { attachUser, requireAuth, requireRole, requireJwtSecret } from "./auth/middleware.js";
import { studentRouter } from "./routes/student.js";
import { attemptStore } from "./store/attempts.js";
import { tasksRouter } from "./routes/tasks.js";
import { generateRouter } from "./routes/generate.js";
import { evaluateRouter } from "./routes/evaluate.js";
import { engineRouter } from "./routes/engine.js";
import { settingsRouter } from "./routes/settings.js";
import { codeRouter } from "./routes/codecheck.js";
import { dataRouter } from "./routes/data.js";
import { solversRouter } from "./routes/solvers.js";
import { evaluateApiRouter } from "./routes/evaluateApi.js";
import { benchmarksRouter } from "./routes/benchmarks.js";
import { repository, ready } from "./store/repository.js";
import { evalStore, evalRunCount, ensureNaiveSolver, solverStore } from "./store/evals.js";
import { logger } from "./utils/logger.js";
import { rateLimit } from "./utils/rateLimit.js";

const app = express();

// ---- security middleware ----
app.disable("x-powered-by");
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  if (config.NODE_ENV === "production") {
    // G.4: conservative CSP that still allows Google Fonts (the app's only
    // external origin) and Monaco's blob: workers.
    res.setHeader(
      "Content-Security-Policy",
      [
        "default-src 'self'",
        "script-src 'self'",
        "worker-src 'self' blob:",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' data: https://fonts.gstatic.com",
        "img-src 'self' data:",
        "connect-src 'self'",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-ancestors 'none'",
      ].join("; ")
    );
  }
  next();
});

// G.5: request log - method, path, status, duration. No bodies, no secrets.
app.use((req, res, next) => {
  const started = Date.now();
  res.on("finish", () => {
    logger.info(`${req.method} ${req.originalUrl.split("?")[0]} ${res.statusCode} ${Date.now() - started}ms`);
  });
  next();
});

const allowedOrigin = process.env.NODE_ENV === "production"
  ? false
  : config.CLIENT_ORIGIN;
app.use((req, res, next) => {
  if (allowedOrigin && req.headers.origin === allowedOrigin) {
    res.setHeader("Access-Control-Allow-Origin", allowedOrigin);
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  }
  if (req.method === "OPTIONS") {
    res.sendStatus(204);
    return;
  }
  next();
});

// ---- rate limiting (in-memory) ----
// B.1: strict limits belong to POST creation endpoints only, never to the
// GET status/poll routes (the client polls every 1s during a run).
app.use("/api", rateLimit(600, 60_000));

// ---- body parsing with tight limits ----
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());
app.use(attachUser);

// ---- routes ----
const bootTime = Date.now();
app.get("/api/health", (_req, res) =>
  res.json({ ok: true, version: "1.0.0", uptimeSeconds: Math.floor((Date.now() - bootTime) / 1000) })
);
app.use("/api/auth", authRouter);

// D.2: public aggregates for the landing page. No user data, no auth.
app.get("/api/stats/public", async (_req, res) => {
  const all = await repository.list();
  const verified = all.filter((t) => t.validation.status === "Verified");
  const topics = new Set(all.map((t) => t.topic));
  res.json({
    verified_tasks: verified.length,
    topics: topics.size,
    benchmark_runs: evalRunCount(),
    mean_validation_pass_rate: all.length === 0 ? 0 : Math.round((verified.length / all.length) * 1000) / 10,
  });
});

// ---- auth guard: every remaining /api route needs a signed-in user ----
app.use("/api", (req, res, next) => {
  if (req.path === "/health" || req.path.startsWith("/auth/") || req.path === "/stats/public") {
    next();
    return;
  }
  requireAuth(req, res, next);
});

app.get("/api/export/library", async (_req, res) => {
  const all = await repository.list();
  const verified = all.filter((t) => t.validation.status === "Verified");
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Content-Disposition", 'attachment; filename="prova-library.json"');
  res.send(JSON.stringify(verified, null, 2));
});
// Section 2.3: role enforcement happens on the server for every protected route.
app.use("/api/student", requireRole("STUDENT"), studentRouter);
app.use("/api/tasks", requireRole("TEACHER"), tasksRouter);
app.use("/api/generate", requireRole("TEACHER"), generateRouter);
app.use("/api/evaluate", requireRole("TEACHER"), evaluateRouter);
app.use("/api/engine", requireRole("TEACHER"), engineRouter);
// The syntax checker runs user-provided code through the sandbox parser and
// carries no task data, so both faces use it (the student Monaco editor's
// live diagnostics call it).
app.use("/api/code", requireAuth, codeRouter);
// Settings are read by both faces (appearance affects the shared shell), but
// only a teacher may change them: students get 403 on writes.
app.use("/api/settings", settingsRouter);
app.use("/api/data", requireRole("TEACHER"), dataRouter);
app.use("/api/solvers", requireRole("TEACHER"), solversRouter);
app.use("/api/benchmarks", requireRole("TEACHER"), benchmarksRouter);
app.use("/api/evals", requireRole("TEACHER"), evaluateApiRouter);

app.get("/api/stats", async (_req, res) => {
  const all = await repository.list();
  const verified = all.filter((t) => t.validation.status === "Verified");
  const failed = all.filter((t) => t.validation.status !== "Verified");
  const total = all.length;
  const passRate = total === 0 ? 0 : Math.round((verified.length / total) * 1000) / 10;

  const byTopic: Record<string, number> = {};
  const byDifficulty: Record<string, number> = {};
  for (const t of all) {
    byTopic[t.topic] = (byTopic[t.topic] ?? 0) + 1;
    byDifficulty[t.difficulty] = (byDifficulty[t.difficulty] ?? 0) + 1;
  }

  const diffOrder = ["Easy", "Medium", "Hard"];
  const avgIdx = all.length
    ? all.reduce((acc, t) => acc + diffOrder.indexOf(t.difficulty), 0) / all.length
    : 0;
  const avgDifficulty = diffOrder[Math.round(avgIdx)] ?? "Easy";

  const recent = all
    .slice(0, 8)
    .map(({ reference_solution: _omit, ...rest }) => rest);

  // C.6(e): two real dashboard stats computed from stored evaluations.
  const evalRuns = evalStore.listRuns();
  const results = evalStore.allResults();
  let bestPassAt1: { solver_name: string; percent: number } | null = null;
  for (const solver of solverStore.list()) {
    const runIds = new Set(evalRuns.filter((r) => r.solverId === solver.id).map((r) => r.id));
    const solverResults = results.filter((r) => runIds.has(r.runId));
    if (solverResults.length === 0) continue;
    const passed = solverResults.filter((r) => r.status === "passed").length;
    const pct = Math.round((passed / solverResults.length) * 100);
    if (!bestPassAt1 || pct > bestPassAt1.percent) {
      bestPassAt1 = { solver_name: solver.name, percent: pct };
    }
  }

  // Section 8.3: real student activity counts for the teacher dashboard.
  const { attempts } = attemptStore.all();
  const avgHumanScore =
    attempts.length === 0
      ? null
      : Math.round(attempts.reduce((s, a) => s + a.score, 0) / attempts.length);

  res.json({
    total_generated: total,
    total_verified: verified.length,
    pass_rate_percent: passRate,
    average_difficulty: avgDifficulty,
    by_topic: byTopic,
    by_difficulty: byDifficulty,
    benchmark_runs: evalRuns.length,
    best_pass_at_1: bestPassAt1,
    student_attempts: attempts.length,
    average_human_score: avgHumanScore,
    recent,
  });
});

// ---- production: serve the built client with an SPA fallback ----
// One command (npm run build && npm start) runs the whole product on one port.
const clientDist = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  "client",
  "dist"
);
if (process.env.NODE_ENV === "production") {
  if (fs.existsSync(path.join(clientDist, "index.html"))) {
    app.use(express.static(clientDist));
    app.get("*", (req, res, next) => {
      if (req.path.startsWith("/api")) return next();
      res.sendFile(path.join(clientDist, "index.html"));
    });
  } else {
    // API-only deployment (client hosted separately): no static bundle to
    // serve, so skip the SPA fallback instead of answering with ENOENT.
    logger.info(
      `No client build at ${clientDist}. Running in API-only mode; the client is served elsewhere.`
    );
  }
}

// ---- error handler: never leak internals ----
app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  logger.error("Unhandled API error", err);
  if (err instanceof SyntaxError) {
    res.status(400).json({ error: "Malformed JSON body" });
    return;
  }
  res.status(500).json({ error: "Internal server error" });
});

const server = app.listen(config.PORT, () => {
  logger.info(`Prova server listening on http://localhost:${config.PORT} (${config.NODE_ENV})`);
  requireJwtSecret();
  ready()
    .then(async () => {
      await ensureDemoUser();
      await ensureNaiveSolver();
      logger.info("Store ready");
      if (!config.OPENROUTER_API_KEY && !config.GEMINI_API_KEY) {
        logger.warn(
          "No LLM provider key configured (OPENROUTER_API_KEY / GEMINI_API_KEY). Generation and LLM solvers will be unavailable; everything else works."
        );
      }
    })
    .catch((e) => logger.error("Store init failed", e));
});

export default server;

// G.6: graceful shutdown - stop accepting connections and let in-flight
// requests (and their atomic store writes) finish before exiting.
let shuttingDown = false;
function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info(`${signal} received, shutting down`);
  server.close(() => {
    logger.info("Shutdown complete");
    process.exit(0);
  });
  // Hard exit if connections do not drain in time.
  setTimeout(() => process.exit(0), 10_000).unref();
}
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
