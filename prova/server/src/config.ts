import fs from "node:fs";
import path from "node:path";
import { z } from "zod";

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(8080),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  OPENROUTER_API_KEY: z.string().optional().default(""),
  GEMINI_API_KEY: z.string().optional().default(""),
  LLM_PRIMARY_MODEL: z.string().default("qwen/qwen3-coder:free"),
  LLM_FALLBACK_MODEL: z.string().default("gemini-2.0-flash"),
  CLIENT_ORIGIN: z.string().optional().default("http://localhost:5173"),
  JWT_SECRET: z.string().optional().default(""),
  SMTP_HOST: z.string().optional().default(""),
  SMTP_USER: z.string().optional().default(""),
  SMTP_PASS: z.string().optional().default(""),
  MAIL_FROM: z.string().optional().default(""),
  DEMO_EMAIL: z.string().optional().default(""),
  DEMO_PASSWORD: z.string().optional().default(""),
  DEMO_STUDENT_EMAIL: z.string().optional().default(""),
  DEMO_STUDENT_PASSWORD: z.string().optional().default(""),
});

export type Config = z.infer<typeof envSchema>;

function loadDotEnv() {
  const candidates = [
    path.resolve(process.cwd(), ".env"),
    path.resolve(process.cwd(), "..", ".env"),
  ];
  for (const envPath of candidates) {
    if (!fs.existsSync(envPath)) continue;
    for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && process.env[m[1]] === undefined) {
        process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
      }
    }
    return;
  }
}

function load(): Config {
  loadDotEnv();
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(`Invalid environment configuration: ${parsed.error.message}`);
  }
  const cfg = parsed.data;
  // Dev convenience: without a configured secret, sign sessions with an
  // ephemeral per-boot key. Production refuses to start (auth/middleware).
  if (!cfg.JWT_SECRET) {
    cfg.JWT_SECRET = `dev_${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
  }
  return cfg;
}

export const config: Config = load();
