import { Router } from "express";
import { z } from "zod";
import { spawnSync } from "node:child_process";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { rateLimit } from "../utils/rateLimit.js";
import { detectInterpreter } from "../sandbox/runner.js";

export const codeRouter = Router();

const checkSchema = z.object({
  code: z.string().max(50_000, "Code exceeds the 50 KB check limit"),
});

interface RawDiagnostic {
  line: number;
  column: number;
  endLine: number;
  endColumn: number;
  message: string;
  severity: "error" | "warning";
}

// Parses the file with ast.parse and reports syntax errors plus
// unused-import warnings as one JSON document on stdout.
const CHECKER = `import ast, json, sys
src = open(sys.argv[1], encoding="utf-8").read()
out = {"diagnostics": []}
try:
    tree = ast.parse(src)
    imported = {}
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for a in node.names:
                imported[a.asname or a.name.split(".")[0]] = node.lineno
        elif isinstance(node, ast.ImportFrom):
            for a in node.names:
                if a.name != "*":
                    imported[a.asname or a.name] = node.lineno
    used = set()
    for n in ast.walk(tree):
        if isinstance(n, ast.Name):
            used.add(n.id)
        elif isinstance(n, ast.Attribute):
            base = n
            while isinstance(base, ast.Attribute):
                base = base.value
            if isinstance(base, ast.Name):
                used.add(base.id)
    for name, ln in imported.items():
        if name not in used:
            out["diagnostics"].append({
                "line": ln, "column": 1, "endLine": ln, "endColumn": 2,
                "message": "Import '" + name + "' is never used - remove it or use it [unused import]",
                "severity": "warning",
            })
    print(json.dumps(out))
except SyntaxError as e:
    msg = e.msg or "invalid syntax"
    ln = e.lineno or 1
    col = e.offset or 1
    end_ln = e.end_lineno or ln
    end_col = e.end_offset or (col + 1)
    out["diagnostics"].append({
        "line": ln, "column": col, "endLine": end_ln, "endColumn": end_col,
        "message": msg, "severity": "error",
    })
    print(json.dumps(out))
`;

// Rewrites terse interpreter messages into plain, beginner-readable English
// while keeping the original technical term in brackets.
function friendly(message: string): string {
  const m = message.trim();
  if (/invalid syntax/i.test(m)) {
    return "Syntax error - this line cannot be understood. Check brackets, colons, and spelling near here. [SyntaxError: invalid syntax]";
  }
  if (m.includes("expected ':'")) {
    return "Missing colon (:) - lines like if, for, while, def need a colon at the end. [SyntaxError: expected ':']";
  }
  const unmatched = m.match(/unmatched '([)\]}])'/);
  if (unmatched) {
    const open = unmatched[1] === ")" ? "(" : unmatched[1] === "]" ? "[" : "{";
    return `Unmatched closing bracket - this ${unmatched[1]} has no opening ${open} before it. [SyntaxError: ${m}]`;
  }
  if (m.includes("'(' was never closed")) {
    return "This '(' was never closed - add the missing ')'. [SyntaxError: '(' was never closed]";
  }
  if (m.includes("'[' was never closed")) {
    return "This '[' was never closed - add the missing ']'. [SyntaxError: '[' was never closed]";
  }
  if (m.includes("'{' was never closed")) {
    return "This '{' was never closed - add the missing '}'. [SyntaxError: '{' was never closed]";
  }
  if (/indent/i.test(m)) {
    return `Indentation error - this line is not indented correctly. Use 4 spaces per level. [${m}]`;
  }
  if (/invalid character/i.test(m)) {
    return `Invalid character - there is a symbol here that Python does not understand. [${m}]`;
  }
  if (/invalid decimal literal/i.test(m)) {
    return `Invalid number - check the digits and dots in this number. [${m}]`;
  }
  if (/cannot assign to/i.test(m)) {
    return `Invalid assignment - you cannot put a value into this. Check the left side of the equals sign. [${m}]`;
  }
  if (/EOL while scanning/i.test(m)) {
    return "The line ended in the middle of a string - a closing quote is missing. [SyntaxError: EOL while scanning string literal]";
  }
  return `Syntax error - ${m}. [SyntaxError: ${m}]`;
}

codeRouter.post("/check", rateLimit(120, 60_000), (req, res) => {
  const parsed = checkSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" });
    return;
  }
  let dir: string | null = null;
  (async () => {
    try {
      const interpreter = detectInterpreter();
      dir = await mkdtemp(path.join(tmpdir(), "prova-check-"));
      const file = path.join(dir, "solution.py");
      await writeFile(file, parsed.data.code, "utf8");
      const run = spawnSync(interpreter, ["-c", CHECKER, file], {
        encoding: "utf8",
        timeout: 5000,
        windowsHide: true,
        maxBuffer: 1024 * 1024,
      });
      if (run.error || run.status !== 0 || !run.stdout.trim()) {
        res.status(500).json({ error: "Code check failed to run" });
        return;
      }
      const raw = JSON.parse(run.stdout.trim()) as { diagnostics: RawDiagnostic[] };
      const diagnostics = raw.diagnostics.map((d) => ({
        ...d,
        message: d.severity === "error" ? friendly(d.message) : d.message,
      }));
      res.json({ diagnostics });
    } catch {
      res.status(500).json({ error: "Code check failed to run" });
    } finally {
      if (dir) await rm(dir, { recursive: true, force: true });
    }
  })();
});
