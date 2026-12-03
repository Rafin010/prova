import type { z } from "zod";
import { config } from "../config.js";
import { logger } from "../utils/logger.js";
import { getSettings } from "../store/settings.js";
import { callOpenRouter } from "./openrouter.js";
import { callGemini } from "./gemini.js";

export interface LlmProvider {
  name: string;
  model: string;
  available: () => boolean;
  call: (systemPrompt: string, userPrompt: string) => Promise<string>;
}

export function providers(): LlmProvider[] {
  const list: LlmProvider[] = [];
  const settings = getSettings();
  const selected = settings.engine.primary_model;
  const fallbackEnabled = settings.engine.fallback_enabled;
  if (selected.startsWith("gemini")) {
    if (config.GEMINI_API_KEY) {
      list.push({
        name: "gemini",
        model: selected,
        available: () => true,
        call: (s, u) => callGemini(s, u, config.GEMINI_API_KEY, selected),
      });
    }
    if (fallbackEnabled && config.OPENROUTER_API_KEY) {
      list.push({
        name: "openrouter",
        model: config.LLM_FALLBACK_MODEL,
        available: () => true,
        call: (s, u) => callOpenRouter(s, u, config.OPENROUTER_API_KEY, config.LLM_FALLBACK_MODEL),
      });
    }
  } else {
    if (config.OPENROUTER_API_KEY) {
      list.push({
        name: "openrouter",
        model: selected,
        available: () => true,
        call: (s, u) => callOpenRouter(s, u, config.OPENROUTER_API_KEY, selected),
      });
    }
    if (fallbackEnabled && config.GEMINI_API_KEY) {
      list.push({
        name: "gemini",
        model: config.LLM_FALLBACK_MODEL,
        available: () => true,
        call: (s, u) => callGemini(s, u, config.GEMINI_API_KEY, config.LLM_FALLBACK_MODEL),
      });
    }
  }
  return list;
}

export function missingKeyNames(): string[] {
  const missing: string[] = [];
  if (!config.OPENROUTER_API_KEY) missing.push("OPENROUTER_API_KEY");
  if (!config.GEMINI_API_KEY) missing.push("GEMINI_API_KEY");
  return missing;
}

function extractJson(text: string): unknown {
  // strip markdown fences if the model ignores instructions
  let t = text.trim();
  const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) t = fence[1].trim();
  const start = t.search(/[{[]/);
  if (start === -1) throw new Error("No JSON found in model output");
  return JSON.parse(t.slice(start));
}

async function callWithTimeout<T>(fn: () => Promise<T>, ms: number): Promise<T> {
  return await Promise.race([
    fn(),
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error("LLM request timed out after 30s")), ms)
    ),
  ]);
}

/**
 * Single LLM interface: generateJSON(systemPrompt, userPrompt, zodSchema).
 * Tries primary provider (one retry on same provider), then falls back to the
 * second provider. Output is always parsed as JSON and validated with Zod.
 */
export async function generateJSON<S extends z.ZodTypeAny>(
  systemPrompt: string,
  userPrompt: string,
  schema: S
): Promise<{ data: z.infer<S>; model: string; provider: string }> {
  const all = providers();
  if (all.length === 0) {
    const missing = missingKeyNames().join(" or ");
    throw new Error(
      `No LLM provider configured. Set ${missing} in the server environment.`
    );
  }

  const errors: string[] = [];
  // primary provider first with one retry, then fallback provider(s)
  const ordered = [all[0], ...all.slice(1)];

  for (let pi = 0; pi < ordered.length; pi++) {
    const provider = ordered[pi];
    const attempts = pi === 0 ? 2 : 1;
    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        const raw = await callWithTimeout(
          () => provider.call(systemPrompt, userPrompt),
          30000
        );
        const parsed = schema.safeParse(extractJson(raw));
        if (!parsed.success) {
          throw new Error(`Schema validation failed: ${parsed.error.issues[0]?.message ?? "invalid"}`);
        }
        return { data: parsed.data, model: provider.model, provider: provider.name };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        errors.push(`${provider.name} attempt ${attempt}: ${msg}`);
        logger.warn(`LLM call failed`, { provider: provider.name, attempt, msg });
      }
    }
  }

  throw new Error(`All LLM providers failed. ${errors.join(" | ")}`);
}
