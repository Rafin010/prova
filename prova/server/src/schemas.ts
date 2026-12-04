import { z } from "zod";

export const TOPICS = [
  "Arrays",
  "Strings",
  "Hashing",
  "Sorting",
  "Recursion",
  "Dynamic Programming",
  "Graphs",
  "Math",
  "Two Pointers",
  "Sliding Window",
  "Binary Search",
  "Greedy",
  "Bit Manipulation",
  "Stacks & Queues",
  "Trees",
  "Linked Lists",
] as const;

export const DIFFICULTIES = ["Easy", "Medium", "Hard"] as const;

export const topicSchema = z.enum(TOPICS);
export const difficultySchema = z.enum(DIFFICULTIES);

export const exampleSchema = z.object({
  input: z.string().min(1),
  output: z.string().min(1),
});

export const testCaseSchema = z.object({
  input: z.string(),
  expected: z.string(),
  actual: z.string().nullable(),
  passed: z.boolean().nullable(),
  edge_case: z.boolean(),
});

export const validationSchema = z.object({
  solvable: z.boolean(),
  tests_passed: z.number().int().min(0),
  tests_total: z.number().int().min(0),
  deterministic: z.boolean(),
  // null means the check was skipped for this run (gate disabled)
  anti_trivial_passed: z.boolean().nullable(),
  duplicate_score: z.number().min(0).max(1),
  status: z.enum(["Verified", "Failed", "Duplicate"]),
  failure_reason: z.string().nullable(),
  attempts: z.number().int().min(0),
  validated_at: z.string(),
  // granular gate outcomes; older records may not have them
  anti_trivial_check: z.enum(["Passed", "Failed", "Skipped"]).optional(),
  duplicate_check: z.enum(["Passed", "Rejected", "Skipped"]).optional(),
  duplicate_threshold: z.number().min(0).max(1).optional(),
});

export const provenanceSchema = z.object({
  model: z.string(),
  pipeline_version: z.literal("1.0"),
  generated_at: z.string(),
});

export const taskPackageSchema = z.object({
  id: z.string().regex(/^prova_\d{4,}$/),
  title: z.string().min(1),
  topic: topicSchema,
  difficulty: difficultySchema,
  language: z.literal("Python"),
  statement: z.string().min(20),
  input_format: z.string().min(1),
  output_format: z.string().min(1),
  constraints: z.array(z.string().min(1)).min(3).max(6),
  examples: z.array(exampleSchema).min(2),
  reference_solution: z.string().min(10),
  tests: z.array(testCaseSchema).min(8).max(12),
  validation: validationSchema,
  provenance: provenanceSchema,
  // D.6: id of the signed-in user who generated this task; seed tasks have none.
  created_by: z.string().nullable().optional(),
});

export type TaskPackage = z.infer<typeof taskPackageSchema>;
export type Topic = z.infer<typeof topicSchema>;
export type Difficulty = z.infer<typeof difficultySchema>;
export type TestCase = z.infer<typeof testCaseSchema>;
export type Validation = z.infer<typeof validationSchema>;
export type Example = z.infer<typeof exampleSchema>;

// ---- LLM output schemas (Stage 2-4, 6) ----

export const problemDraftSchema = z.object({
  title: z.string().min(3).max(120),
  statement: z.string().min(50),
  input_format: z.string().min(5),
  output_format: z.string().min(5),
  constraints: z.array(z.string().min(3)).min(3).max(6),
  examples: z.array(exampleSchema).min(2).max(4),
});
export type ProblemDraft = z.infer<typeof problemDraftSchema>;

export const solutionDraftSchema = z.object({
  code: z.string().min(10),
});
export type SolutionDraft = z.infer<typeof solutionDraftSchema>;

export const testInputsSchema = z.object({
  inputs: z.array(z.string()).min(8).max(12),
  edge_case_indices: z.array(z.number().int().min(0)).min(2),
});
export type TestInputsDraft = z.infer<typeof testInputsSchema>;

export const repairDraftSchema = z.object({
  code: z.string().min(10),
});

// ---- HTTP request schemas ----

export const gatesSchema = z.object({
  anti_trivial: z.boolean(),
  duplicate: z.boolean(),
});

export const generateRequestSchema = z.object({
  topic: topicSchema,
  difficulty: difficultySchema,
  language: z.literal("Python"),
  count: z.number().int().min(1).max(20),
  tests_per_task: z.number().int().min(8).max(12).optional(),
  repair_attempts: z.number().int().min(0).max(3).optional(),
  gates: gatesSchema.optional(),
});
export type GenerateRequest = z.infer<typeof generateRequestSchema>;

export const generateRunResultSchema = z.object({
  id: z.string(),
  title: z.string(),
  topic: z.string(),
  difficulty: z.string(),
  tests_passed: z.number().int(),
  tests_total: z.number().int(),
  duplicate_score: z.number(),
  status: z.enum(["Verified", "Failed", "Duplicate"]),
});
export type GenerateRunResult = z.infer<typeof generateRunResultSchema>;

export const evaluateRequestSchema = z.object({
  task_id: z.string().regex(/^prova_\d{4,}$/),
  solution_code: z.string().min(1).max(50 * 1024),
});
export type EvaluateRequest = z.infer<typeof evaluateRequestSchema>;

export const listTasksQuerySchema = z.object({
  topic: topicSchema.optional(),
  difficulty: difficultySchema.optional(),
  status: z.enum(["Verified", "Failed", "Duplicate"]).optional(),
  mine: z.enum(["0", "1", "true", "false"]).optional(),
  search: z.string().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});
