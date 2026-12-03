import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { logger } from "../utils/logger.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function dataDir(): string {
  const candidates = [
    path.resolve(process.cwd(), "data"),
    path.resolve(__dirname, "..", "..", "..", "data"),
    path.resolve(process.cwd(), "..", "data"),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return candidates[1];
}

const DATA_DIR = dataDir();
const RUNS_PATH = path.join(DATA_DIR, "runs.json");

export interface RunSummary {
  run_id: string;
  started_at: string;
  finished_at: string;
  status: "completed" | "cancelled";
  topic: string;
  difficulty: string;
  requested: number;
  verified: number;
  failed: number;
  duplicates: number;
  duration_ms: number;
}

function readAll(): RunSummary[] {
  if (!fs.existsSync(RUNS_PATH)) return [];
  try {
    const raw = JSON.parse(fs.readFileSync(RUNS_PATH, "utf8"));
    return Array.isArray(raw) ? raw : [];
  } catch (err) {
    logger.error("Failed to read runs store", err);
    return [];
  }
}

function writeAll(runs: RunSummary[]): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = RUNS_PATH + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(runs, null, 2), "utf8");
  fs.renameSync(tmp, RUNS_PATH);
}

export function saveRunSummary(summary: RunSummary): void {
  try {
    const all = readAll();
    all.push(summary);
    // keep the most recent 50 on disk; the API serves the last 20
    writeAll(all.slice(-50));
  } catch (err) {
    logger.error("Failed to persist run summary", err);
  }
}

export function listRunSummaries(limit: number): RunSummary[] {
  return readAll().slice(-limit).reverse();
}
