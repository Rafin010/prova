import type { TaskPackage } from "../schemas.js";

/**
 * C.1 - ANTI-LEAK GUARD.
 * The only sanctioned way for solver-facing code to obtain a task. The
 * returned view strips the reference solution and every test record, so no
 * solver (LLM, naive, or human-facing payload builder) can ever see hidden
 * answers, test inputs, or expected outputs.
 */
export interface SolverTaskView {
  id: string;
  title: string;
  topic: string;
  difficulty: string;
  language: string;
  statement: string;
  input_format: string;
  output_format: string;
  constraints: string[];
  examples: Array<{ input: string; output: string }>;
}

export function strippedTaskView(task: TaskPackage): SolverTaskView {
  return {
    id: task.id,
    title: task.title,
    topic: task.topic,
    difficulty: task.difficulty,
    language: task.language,
    statement: task.statement,
    input_format: task.input_format,
    output_format: task.output_format,
    constraints: [...task.constraints],
    examples: task.examples.map((e) => ({ input: e.input, output: e.output })),
  };
}
