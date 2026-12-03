import { Router } from "express";
import { repository, resetToSeed } from "../store/repository.js";

export const dataRouter = Router();

// Removes Failed and Duplicate records, keeps Verified tasks.
dataRouter.post("/clear-failed", async (_req, res) => {
  const removed = await repository.removeWhere((t) => t.validation.status !== "Verified");
  res.json({ removed });
});

// Wipes everything and rebuilds the 12 seed tasks from scratch.
dataRouter.post("/reset-demo", async (_req, res) => {
  const restored = await resetToSeed();
  res.json({ restored });
});
