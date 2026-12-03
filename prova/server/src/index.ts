import express from "express";
import { config } from "./config.js";
import { tasksRouter } from "./routes/tasks.js";
import { generateRouter } from "./routes/generate.js";
import { evaluateRouter } from "./routes/evaluate.js";
import { engineRouter } from "./routes/engine.js";
import { settingsRouter } from "./routes/settings.js";
import { codeRouter } from "./routes/codecheck.js";
import { dataRouter } from "./routes/data.js";
import { repository, ready } from "./store/repository.js";
import { logger } from "./utils/logger.js";
import { rateLimit } from "./utils/rateLimit.js";

const app = express();

// ---- security middleware ----
app.disable("x-powered-by");
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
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
app.use(
  "/api",
  rateLimit(60, 60_000, {
    // evaluate log polling is a live stream feed, not an action
    // evaluate log polling is a live stream feed; code check fires on every debounced edit
    skip: (req) =>
      (req.method === "GET" && req.path.startsWith("/evaluate/log")) ||
      (req.method === "POST" && req.path.startsWith("/code/check")),
  })
);
app.use("/api/generate", rateLimit(10, 60_000));

// ---- body parsing with tight limits ----
app.use(express.json({ limit: "256kb" }));

// ---- routes ----
app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.get("/api/export/library", async (_req, res) => {
  const all = await repository.list();
  const verified = all.filter((t) => t.validation.status === "Verified");
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Content-Disposition", 'attachment; filename="prova-library.json"');
  res.send(JSON.stringify(verified, null, 2));
});
app.use("/api/tasks", tasksRouter);
app.use("/api/generate", generateRouter);
app.use("/api/evaluate", evaluateRouter);
app.use("/api/engine", engineRouter);
app.use("/api/code", codeRouter);
app.use("/api/settings", settingsRouter);
app.use("/api/data", dataRouter);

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

  res.json({
    total_generated: total,
    total_verified: verified.length,
    pass_rate_percent: passRate,
    average_difficulty: avgDifficulty,
    by_topic: byTopic,
    by_difficulty: byDifficulty,
    recent,
  });
});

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
  logger.info(`Prova server listening on http://localhost:${config.PORT}`);
  ready().then(() => logger.info("Store ready")).catch((e) => logger.error("Store init failed", e));
});

export default server;
