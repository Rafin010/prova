import { Router } from "express";
import { getSettings, updateSettings, settingsSchema } from "../store/settings.js";
import type { AuthedRequest } from "../auth/middleware.js";

export const settingsRouter = Router();

// Readable by both faces (the shared shell applies appearance settings).
settingsRouter.get("/", (_req, res) => {
  res.json(getSettings());
});

// Writes are teacher-only; a student receives an honest 403.
settingsRouter.put("/", (req: AuthedRequest, res) => {
  if (req.user?.role !== "TEACHER") {
    res.status(403).json({ error: "Only the teacher face can change these settings" });
    return;
  }
  const parsed = settingsSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid settings" });
    return;
  }
  try {
    res.json(updateSettings(parsed.data));
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Could not save settings" });
  }
});
