import { Router } from "express";
import { config } from "../config.js";
import { getSettings } from "../store/settings.js";

export const engineRouter = Router();

// Reports only whether a key exists - never key material.
engineRouter.get("/status", (_req, res) => {
  const settings = getSettings();
  const selected = settings.engine.primary_model;
  const isGemini = selected.startsWith("gemini");
  res.json({
    primary: {
      provider: isGemini ? "gemini" : "openrouter",
      model: selected,
      key_configured: isGemini
        ? Boolean(config.GEMINI_API_KEY)
        : Boolean(config.OPENROUTER_API_KEY),
    },
    fallback: {
      provider: isGemini ? "openrouter" : "gemini",
      model: config.LLM_FALLBACK_MODEL,
      key_configured: isGemini
        ? Boolean(config.OPENROUTER_API_KEY)
        : Boolean(config.GEMINI_API_KEY),
    },
    fallback_enabled: settings.engine.fallback_enabled,
  });
});
