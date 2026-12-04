import type { Solver } from "../store/evals.js";
import type { SolverTaskView } from "./solverView.js";

/**
 * C.2(b) - NAIVE SOLVER (offline baseline).
 * Deterministic, no network, no LLM. Reads stdin and echoes the first token,
 * the most trivial "solution" shape. It exists to prove the benchmark
 * discriminates: it executes through the same sandbox as every other solver
 * and is expected to fail most tests.
 */
export function naiveSolverCode(_view: SolverTaskView): string {
  return [
    "import sys",
    "",
    "def main():",
    "    data = sys.stdin.read().split()",
    "    if not data:",
    "        print(0)",
    "        return",
    "    print(data[0])",
    "",
    "main()",
  ].join("\n");
}

const SOLVER_SYSTEM_PROMPT =
  "You are an expert competitive programmer. Solve the given problem. " +
  'Respond with exactly one fenced code block containing the complete Python program. ' +
  "The program must read all of stdin and write only the answer to stdout. " +
  "Standard library only, no prompts, no debug output, no explanations.";

/**
 * C.2(a) - LLM SOLVER. One attempt per task (pass@1 semantics), temperature
 * 0.2. Uses the existing provider chain (primary with retry, then fallback).
 * Returns null when every provider failed - recorded as a solver error.
 */
export async function llmSolverCode(
  view: SolverTaskView,
  solver: Solver
): Promise<{ code: string; provider: string; model: string } | null> {
  const { providers } = await import("../llm/adapter.js");
  const list = providers().filter(
    (p) => !solver.provider || p.name === solver.provider
  );
  if (list.length === 0) return null;

  const userPrompt = [
    `Problem: ${view.title} (${view.topic}, ${view.difficulty})`,
    "",
    "Statement:",
    view.statement,
    "",
    `Input format: ${view.input_format}`,
    `Output format: ${view.output_format}`,
    `Constraints: ${view.constraints.join("; ")}`,
    "",
    "Examples:",
    ...view.examples.map((e, i) => `Example ${i + 1} - input:\n${e.input}\nexpected output:\n${e.output}`),
    "",
    "Return ONLY the code in one fenced python block.",
  ].join("\n");

  for (const provider of list) {
    try {
      const raw = await provider.call(SOLVER_SYSTEM_PROMPT, userPrompt);
      const code = extractCode(raw);
      if (code.trim().length > 0) {
        return { code, provider: provider.name, model: provider.model };
      }
    } catch {
      // fall through to the next provider; recorded as an error if all fail
    }
  }
  return null;
}

function extractCode(reply: string): string {
  const fence = reply.match(/```(?:python|py)?\s*([\s\S]*?)```/);
  if (fence) return fence[1];
  // No fenced block: treat the whole reply as code (spec C.2a).
  return reply;
}
