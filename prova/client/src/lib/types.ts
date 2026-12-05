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
export type Topic = (typeof TOPICS)[number];

export const DIFFICULTIES = ["Easy", "Medium", "Hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export type Status = "Verified" | "Failed" | "Duplicate";

export interface Example {
  input: string;
  output: string;
}

export interface TestCase {
  input: string;
  expected: string;
  actual: string | null;
  passed: boolean | null;
  edge_case: boolean;
}

export interface Validation {
  solvable: boolean;
  tests_passed: number;
  tests_total: number;
  deterministic: boolean;
  anti_trivial_passed: boolean | null;
  anti_trivial_check?: "Passed" | "Failed" | "Skipped";
  duplicate_check?: "Passed" | "Rejected" | "Skipped";
  duplicate_threshold?: number;
  duplicate_score: number;
  status: Status;
  failure_reason: string | null;
  attempts: number;
  validated_at: string;
}

export interface Provenance {
  model: string;
  pipeline_version: "1.0";
  generated_at: string;
}

export interface TaskPackage {
  id: string;
  created_by?: string | null;
  title: string;
  topic: Topic;
  difficulty: Difficulty;
  language: "Python";
  statement: string;
  input_format: string;
  output_format: string;
  constraints: string[];
  examples: Example[];
  reference_solution: string;
  tests: TestCase[];
  validation: Validation;
  provenance: Provenance;
}

export type TaskListItem = Omit<TaskPackage, "reference_solution"> & {
  created_by?: string | null;
};

export interface Stats {
  total_generated: number;
  total_verified: number;
  pass_rate_percent: number;
  average_difficulty: string;
  by_topic: Record<string, number>;
  by_difficulty: Record<string, number>;
  benchmark_runs: number;
  best_pass_at_1: { solver_name: string; percent: number } | null;
  student_attempts: number;
  average_human_score: number | null;
  recent: TaskListItem[];
}

export interface PublicStats {
  verified_tasks: number;
  topics: number;
  benchmark_runs: number;
  mean_validation_pass_rate: number;
}

export type Role = "TEACHER" | "STUDENT";

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  institution: string;
  createdAt: string;
}

// ---- student face (Section 9.1) ----

export interface PerTest {
  index: number;
  passed: boolean;
}

// Part 2: student solver profiles. One account can keep several identities;
// attempts, drafts and statistics are scoped per profile.
export interface ProfileEditorPrefs {
  fontSize: number;
  minimap: boolean;
  wordWrap: boolean;
}

export interface ProfileStats {
  attempted: number;
  solved: number;
  averageScore: number | null;
  runs: number;
}

export interface StudentProfile {
  id: string;
  userId: string;
  name: string;
  color: string;
  defaultLanguage: string;
  preferredDifficulty: "Any" | "Easy" | "Medium" | "Hard";
  editorPrefs: ProfileEditorPrefs;
  createdAt: string;
  stats: ProfileStats;
}

export interface ProfileDraft {
  profileId: string;
  taskId: string;
  code: string;
  updatedAt: string;
}

export interface BrowseFacets {
  difficulty: Record<string, number>;
  language: Record<string, number>;
  topic: Record<string, number>;
  status: Record<string, number>;
}

export interface CustomRunResult {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  timedOut: boolean;
  durationMs: number;
}

export interface StudentTask {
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
  myBestScore: number | null;
  // Part 3: real counts and per-profile state, computed server-side
  totalTests?: number;
  status?: "solved" | "attempted" | "not_attempted";
  attemptCount?: number;
  createdAt?: string;
}

export interface StudentAttempt {
  id: string;
  userId: string;
  taskId: string;
  code: string;
  passed: number;
  total: number;
  score: number;
  durationMs: number;
  perTest: PerTest[];
  status: "passed" | "failed";
  createdAt: string;
}

export interface StudentSolverRun {
  id: string;
  taskId: string;
  solverType: "LLM" | "NAIVE";
  code: string;
  provider: string;
  model: string;
  passed: number;
  total: number;
  score: number;
  durationMs: number;
  attempts: number;
  perTest: PerTest[];
  status: "passed" | "failed" | "error";
  triggeredBy: string;
  createdAt: string;
}

export interface StudentDashboard {
  tasksAvailable: number;
  myAttempts: number;
  solverRuns: number;
  myAverageScore: number | null;
  recent: StudentAttempt[];
}

export interface PublicRunSample {
  index: number;
  passed: boolean;
  input: string;
  expected: string;
}

export interface TaskStudentResults {
  items: Array<{
    kind: "attempt" | "solverRun";
    id: string;
    solverType: "HUMAN" | "LLM" | "NAIVE";
    passed: number;
    total: number;
    score: number;
    durationMs: number;
    createdAt: string;
    studentName: string;
  }>;
}

export type SolverType = "llm" | "naive" | "human";

export interface Solver {
  id: string;
  name: string;
  type: SolverType;
  provider?: string;
  model?: string;
  createdAt: string;
  runs?: number;
  attempted?: number;
  passed?: number;
  pass_at_1?: number | null;
}

export interface SolverProvider {
  id: "openrouter" | "gemini";
  configured: boolean;
  default_model: string;
}

export interface EvalResultRecord {
  id: string;
  runId: string;
  taskId: string;
  status: "passed" | "failed" | "error";
  testsPassed: number;
  testsTotal: number;
  score: number;
  durationMs: number;
  solverCode: string;
  firstFailure?: { input: string; expected: string; actualOrError: string } | null;
}

export interface EvalRunRecord {
  id: string;
  createdBy: string;
  solverId: string;
  taskIds: string[];
  status: "queued" | "running" | "completed" | "failed" | "cancelled";
  startedAt: string;
  finishedAt: string | null;
  progress: { done: number; total: number };
  solver: { id: string; name: string; type: SolverType; model?: string } | null;
  authorName?: string | null;
  attempted: number;
  passed: number;
  pass_at_1: number | null;
  mean_score: number | null;
  results: EvalResultRecord[];
}

export interface BenchmarkSolver {
  id: string;
  name: string;
  type: SolverType;
  model: string | null;
  tasks_attempted: number;
  tasks_passed: number;
  pass_at_1: number | null;
  mean_score: number | null;
  mean_duration_ms: number | null;
  runs: number;
  by_topic: Record<string, number>;
}

export interface BenchmarkRunSummary {
  id: string;
  started_at: string;
  status: EvalRunRecord["status"];
  solver_id: string;
  solver_name: string;
  author_name: string | null;
  tasks_total: number;
  tasks_attempted: number;
  tasks_passed: number;
  mean_score: number | null;
}

export interface BenchmarkData {
  solvers: BenchmarkSolver[];
  runs: BenchmarkRunSummary[];
}

export interface GenerateRequest {
  topic: Topic;
  difficulty: Difficulty;
  language: "Python";
  count: number;
  tests_per_task?: number;
  repair_attempts?: number;
  gates?: { anti_trivial: boolean; duplicate: boolean };
}

export interface RunEvent {
  at: string;
  message: string;
}

export interface GenerateRunResult {
  id: string;
  title: string;
  topic: Topic;
  difficulty: Difficulty;
  tests_passed: number;
  tests_total: number;
  duplicate_score: number;
  status: Status;
}

export interface GenerationRun {
  run_id: string;
  requested: number;
  completed: number;
  verified: number;
  failed: number;
  duplicates: number;
  stage: string;
  events: RunEvent[];
  results: GenerateRunResult[];
  cancelled: boolean;
  started_at: string;
}

export interface RunSummary {
  run_id: string;
  started_at: string;
  finished_at: string;
  status: "completed" | "cancelled";
  topic: string;
  difficulty: string;
  requested: number;
  verified: number;
  failed: number;
  duplicates: number;
  duration_ms: number;
}

export interface EngineStatus {
  primary: { provider: string; model: string; key_configured: boolean };
  fallback: { provider: string; model: string; key_configured: boolean };
  fallback_enabled: boolean;
}

export interface AppSettings {
  generation: {
    topic: Topic;
    difficulty: Difficulty;
    count: number;
    tests_per_task: number;
    repair_attempts: number;
  };
  validation: {
    timeout_s: number;
    duplicate_threshold: number;
    anti_trivial_default: boolean;
    duplicate_default: boolean;
  };
  appearance: {
    motion: "full" | "reduced";
    density: "comfortable" | "compact";
  };
  engine: {
    primary_model:
      | "qwen/qwen3-coder:free"
      | "deepseek/deepseek-chat-v3-0324:free"
      | "meta-llama/llama-3.3-70b-instruct:free"
      | "gemini-2.0-flash";
    fallback_enabled: boolean;
  };
}

export interface CodeDiagnostic {
  line: number;
  column: number;
  endLine: number;
  endColumn: number;
  message: string;
  severity: "error" | "warning";
}

export interface EvalLogLine {
  at: string;
  line: string;
  level: "info" | "warn" | "error";
}

export interface EvalTestRecord {
  index: number;
  input: string;
  expected: string;
  actual: string;
  passed: boolean;
  duration_ms: number;
}

export interface EvalLogRecord {
  job_id: string;
  task_id: string;
  status: "running" | "done" | "error";
  log: EvalLogLine[];
  stdout: string;
  stderr: string;
  exit_code: number | null;
  duration_ms: number;
  total: number;
  tests: EvalTestRecord[];
}

export interface EvaluateResult {
  passed: number;
  total: number;
  results: Array<{
    input: string;
    expected: string;
    actual: string;
    passed: boolean;
    durationMs: number;
  }>;
  totalDurationMs: number;
}

export interface ApiError {
  error: string;
}
