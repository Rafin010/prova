import { generateJSON } from "../llm/adapter.js";
import { naivePrompt } from "../llm/prompts.js";
import { solutionDraftSchema, type ProblemDraft } from "../schemas.js";
import type { Generated } from "./problemGenerator.js";

export async function generateNaiveSolution(
  draft: ProblemDraft
): Promise<Generated<{ code: string }>> {
  const sys = "You are a beginner Python programmer. Output only valid JSON.";
  const res = await generateJSON(sys, naivePrompt(draft), solutionDraftSchema);
  return { data: res.data, model: res.model, provider: res.provider };
}
