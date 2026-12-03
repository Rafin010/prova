import { generateJSON } from "../llm/adapter.js";
import { problemPrompt } from "../llm/prompts.js";
import { problemDraftSchema, type ProblemDraft } from "../schemas.js";

export interface Generated<T> {
  data: T;
  model: string;
  provider: string;
}

export async function generateProblem(
  topic: string,
  difficulty: string
): Promise<Generated<ProblemDraft>> {
  const sys = "You are a precise JSON generator. Output only valid JSON.";
  const res = await generateJSON(sys, problemPrompt(topic, difficulty), problemDraftSchema);
  return { data: res.data, model: res.model, provider: res.provider };
}
