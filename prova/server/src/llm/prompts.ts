// All prompt templates demand strict JSON output: no markdown fences, no commentary.

const JSON_RULES = `Respond with ONLY a single JSON object. No markdown code fences, no commentary, no explanation before or after the JSON.`;

export function problemPrompt(topic: string, difficulty: string): string {
  return `You are an expert competitive-programming problem setter.

Invent ONE original coding problem on the topic "${topic}" at "${difficulty}" difficulty.

Rules:
- The problem must be solvable in Python within 2 seconds under the stated constraints.
- Input and output are plain text over stdin and stdout.
- Difficulty must be honest: Easy = a single loop or basic data structure; Medium = hashing, sorting with a custom key, two pointers, or simple recursion; Hard = dynamic programming, graph traversal, or combined techniques.
- The statement must be self-contained and unambiguous, and must specify edge behaviour (empty/minimal input, boundary values, duplicates as relevant).
- Do NOT reuse or closely paraphrase well-known textbook problems (classic two-sum, fizzbuzz variants, etc.); add a twist that makes it original.
- Provide at least 2 worked examples with exact input and output text.
- Constraints list must have 3 to 6 items.

${JSON_RULES}

Return a JSON object with exactly these fields:
{
  "title": string,
  "statement": string (full problem text, plain paragraphs separated by \\n\\n),
  "input_format": string,
  "output_format": string,
  "constraints": string[],
  "examples": [{ "input": string, "output": string }]
}`;
}

export function solutionPrompt(
  draft: {
    title: string;
    statement: string;
    input_format: string;
    output_format: string;
    constraints: string[];
    examples: Array<{ input: string; output: string }>;
  },
  feedback?: string
): string {
  const fb = feedback
    ? `\n\nA previous version of your solution FAILED validation. Fix it. Failure details:\n${feedback}\n`
    : "";
  return `Write the reference solution in Python for this problem.

Title: ${draft.title}

Statement:
${draft.statement}

Input format: ${draft.input_format}
Output format: ${draft.output_format}
Constraints: ${draft.constraints.join("; ")}

Rules:
- Complete program that reads all of stdin and writes only the answer to stdout.
- No prompts, no debug prints, no input() calls.
- Standard library only.
- Efficient enough for the stated constraints (aim well under 2 seconds).
- Match the output format exactly, including whitespace and ordering.${fb}

${JSON_RULES}

Return a JSON object: { "code": string } where code is the full Python source.`;
}

export function testPrompt(
  draft: {
    title: string;
    statement: string;
    input_format: string;
    output_format: string;
    constraints: string[];
  }
): string {
  return `You are writing test INPUTS for a coding problem. You must NOT write expected outputs.

Title: ${draft.title}

Statement:
${draft.statement}

Input format: ${draft.input_format}
Output format: ${draft.output_format}
Constraints: ${draft.constraints.join("; ")}

Rules:
- Propose exactly 10 test inputs.
- At least 3 of them must be edge cases: empty or minimal input, maximum boundary values, duplicates, negative numbers, or single elements - whichever fits this problem.
- Every input must be valid under the input format.
- Vary sizes and shapes: include small cases, medium cases, and at least one large case near the constraint limits.
- Inputs are raw stdin text: use \\n for newlines inside each JSON string.
- Do NOT include expected outputs anywhere.

${JSON_RULES}

Return a JSON object:
{
  "inputs": string[10],
  "edge_case_indices": number[] (indices into inputs, at least 3 entries)
}`;
}

export function naivePrompt(
  draft: {
    title: string;
    statement: string;
    input_format: string;
    output_format: string;
    constraints: string[];
  }
): string {
  return `Write a DELIBERATELY NAIVE Python solution for this problem - the kind a beginner might write.

Title: ${draft.title}

Statement:
${draft.statement}

Input format: ${draft.input_format}
Output format: ${draft.output_format}
Constraints: ${draft.constraints.join("; ")}

Rules:
- It must look plausible and be correct on the most obvious small cases.
- It must be wrong on at least some edge cases or larger inputs: for example brute force with a wrong assumption, ignoring duplicates, off-by-one errors, integer handling mistakes, or overlooking a stated rule.
- Still a complete program reading stdin and writing stdout, standard library only.
- Do not include comments saying it is wrong.

${JSON_RULES}

Return a JSON object: { "code": string }`;
}
