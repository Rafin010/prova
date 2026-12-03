import { Router } from "express";
import { getSettings, updateSettings, settingsSchema } from "../store/settings.js";

export const settingsRouter = Router();

settingsRouter.get("/", (_req, res) => {
  res.json(getSettings());
});

settingsRouter.put("/", (req, res) => {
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
