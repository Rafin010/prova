import { generateJSON } from "../llm/adapter.js";
import { solutionPrompt } from "../llm/prompts.js";
import { solutionDraftSchema, type ProblemDraft } from "../schemas.js";
import type { Generated } from "./problemGenerator.js";

export async function generateSolution(
  draft: ProblemDraft,
  feedback?: string
): Promise<Generated<{ code: string }>> {
  const sys = "You are an expert Python programmer. Output only valid JSON.";
  const res = await generateJSON(sys, solutionPrompt(draft, feedback), solutionDraftSchema);
  return { data: res.data, model: res.model, provider: res.provider };
}
