import { generateJSON } from "../llm/adapter.js";
import { testPrompt } from "../llm/prompts.js";
import { testInputsSchema, type ProblemDraft } from "../schemas.js";
import type { Generated } from "./problemGenerator.js";

export async function generateTests(
  draft: ProblemDraft
): Promise<Generated<{ inputs: string[]; edge_case_indices: number[] }>> {
  const sys = "You are a test engineer. Output only valid JSON.";
  const res = await generateJSON(sys, testPrompt(draft), testInputsSchema);
  return { data: res.data, model: res.model, provider: res.provider };
}
