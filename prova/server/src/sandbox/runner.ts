import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export interface RunResult {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  timedOut: boolean;
  durationMs: number;
}

const MAX_CODE_BYTES = 50 * 1024;
const MAX_OUTPUT_BYTES = 64 * 1024;
const DEFAULT_TIMEOUT_MS = 5000;

let cachedInterpreter: string | null = null;

export function detectInterpreter(): string {
  if (cachedInterpreter) return cachedInterpreter;
  for (const candidate of ["python3", "python"]) {
    try {
      const res = spawnSync(candidate, ["--version"], {
        encoding: "utf8",
        timeout: 5000,
        windowsHide: true,
      });
      if (!res.error && res.status === 0) {
        cachedInterpreter = candidate;
        return candidate;
      }
    } catch {
      /* try next */
    }
  }
  throw new Error("No Python interpreter found (tried python3 and python)");
}

function capOutput(buf: Buffer): string {
  if (buf.length <= MAX_OUTPUT_BYTES) return buf.toString("utf8");
  return buf.subarray(0, MAX_OUTPUT_BYTES).toString("utf8") + "\n...[output truncated]";
}

export async function runPython(
  code: string,
  input: string,
  timeoutMs: number = DEFAULT_TIMEOUT_MS
): Promise<RunResult> {
  const codeBytes = Buffer.byteLength(code, "utf8");
  if (codeBytes > MAX_CODE_BYTES) {
    throw new Error(`Code exceeds ${MAX_CODE_BYTES} byte limit`);
  }

  const interpreter = detectInterpreter();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "prova-run-"));
  const codePath = path.join(dir, "solution.py");
  const started = Date.now();

  try {
    fs.writeFileSync(codePath, code, "utf8");

    return await new Promise<RunResult>((resolve) => {
      const child = spawn(interpreter, [codePath], {
        cwd: dir,
        env: { PATH: process.env.PATH ?? "", LANG: "C.UTF-8" },
        windowsHide: true,
        stdio: ["pipe", "pipe", "pipe"],
      });

      const outChunks: Buffer[] = [];
      const errChunks: Buffer[] = [];
      let outBytes = 0;
      let errBytes = 0;
      let timedOut = false;

      const killTimer = setTimeout(() => {
        timedOut = true;
        try {
          child.kill("SIGKILL");
        } catch {
          /* already dead */
        }
      }, timeoutMs);

      child.stdout.on("data", (chunk: Buffer) => {
        if (outBytes < MAX_OUTPUT_BYTES) {
          outChunks.push(chunk);
          outBytes += chunk.length;
        }
      });
      child.stderr.on("data", (chunk: Buffer) => {
        if (errBytes < MAX_OUTPUT_BYTES) {
          errChunks.push(chunk);
          errBytes += chunk.length;
        }
      });

      child.on("error", (err) => {
        clearTimeout(killTimer);
        resolve({
          stdout: "",
          stderr: String(err),
          exitCode: null,
          timedOut,
          durationMs: Date.now() - started,
        });
      });

      child.on("close", (codeExit) => {
        clearTimeout(killTimer);
        resolve({
          stdout: capOutput(Buffer.concat(outChunks)),
          stderr: capOutput(Buffer.concat(errChunks)),
          exitCode: codeExit,
          timedOut,
          durationMs: Date.now() - started,
        });
      });

      child.stdin.on("error", () => {
        /* process may exit early; ignore EPIPE */
      });
      child.stdin.write(input);
      child.stdin.end();
    });
  } finally {
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {
      /* best effort cleanup */
    }
  }
}
