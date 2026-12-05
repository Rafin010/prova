import { useEffect, useRef, useState } from "react";
import {
  Rows3,
  Type,
  Hash,
  ArrowDownWideNarrow,
  Repeat,
  Layers,
  Network,
  Sigma,
  MoveHorizontal,
  AppWindow,
  SearchCode,
  Coins,
  Binary,
  SquareStack,
  ListTree,
  Link2,
  Zap,
  Loader2,
  ChevronDown,
  FlaskConical,
  Calculator,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import { DIFFICULTIES, TOPICS, type Difficulty, type GenerateRequest, type Topic } from "../lib/types";
import { cx } from "../lib/utils";
import { Toggle } from "./Toggle";
import { Select } from "./Select";

const TOPIC_ICONS: Record<Topic, LucideIcon> = {
  Arrays: Rows3,
  Strings: Type,
  Hashing: Hash,
  Sorting: ArrowDownWideNarrow,
  Recursion: Repeat,
  "Dynamic Programming": Layers,
  Graphs: Network,
  Math: Sigma,
  "Two Pointers": MoveHorizontal,
  "Sliding Window": AppWindow,
  "Binary Search": SearchCode,
  Greedy: Coins,
  "Bit Manipulation": Binary,
  "Stacks & Queues": SquareStack,
  Trees: ListTree,
  "Linked Lists": Link2,
};

function LangIcon({ src, alt }: { src: string; alt: string }) {
  return <img src={src} alt={alt} className="h-4 w-4 shrink-0 object-contain" draggable={false} />;
}

// Every language shows its official mark in full colour. Only Python reaches
// the sandbox today; the form says so inline instead of tagging rows "Soon".
const LANGUAGES: Array<{ name: string; file: string }> = [
  { name: "Python", file: "python" },
  { name: "JavaScript", file: "javascript" },
  { name: "TypeScript", file: "typescript" },
  { name: "Java", file: "openjdk" },
  { name: "C", file: "c" },
  { name: "C++", file: "cplusplus" },
  { name: "C#", file: "csharp" },
  { name: "Go", file: "go" },
  { name: "Rust", file: "rust" },
  { name: "Kotlin", file: "kotlin" },
  { name: "Swift", file: "swift" },
  { name: "Ruby", file: "ruby" },
  { name: "PHP", file: "php" },
];

const LANGUAGE_OPTIONS = LANGUAGES.map((l) => ({
  value: l.name,
  label: l.name,
  icon: <LangIcon src={`/lang-${l.file}.svg`} alt={`${l.name} logo`} />,
}));

const DIFF_HINT: Record<Difficulty, string> = {
  Easy: "Single loop or basic data structure.",
  Medium: "Hashing, sorting, two pointers, simple recursion.",
  Hard: "Dynamic programming, graphs, combined techniques.",
};

const DIFF_SELECTED: Record<Difficulty, string> = {
  Easy: "bg-success/12 text-success",
  Medium: "bg-warning/12 text-warning",
  Hard: "bg-danger/12 text-danger",
};

export interface GenerateDefaults {
  topic: Topic;
  difficulty: Difficulty;
  count: number;
  tests_per_task: number;
  repair_attempts: number;
  anti_trivial: boolean;
  duplicate: boolean;
}

export function GenerateForm({
  onSubmit,
  onCancel,
  busy,
  defaults,
}: {
  onSubmit: (body: GenerateRequest) => void;
  onCancel: () => void;
  busy: boolean;
  defaults?: GenerateDefaults;
}) {
  const [topic, setTopic] = useState<Topic>(defaults?.topic ?? "Arrays");
  const [topicOpen, setTopicOpen] = useState(false);
  const topicRef = useRef<HTMLDivElement>(null);

  // Close the topic popup on outside click or Escape.
  useEffect(() => {
    if (!topicOpen) return;
    const onDown = (e: MouseEvent) => {
      if (topicRef.current && !topicRef.current.contains(e.target as Node)) setTopicOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setTopicOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [topicOpen]);

  const [language, setLanguage] = useState("Python");
  const [difficulty, setDifficulty] = useState<Difficulty>(defaults?.difficulty ?? "Medium");
  const [count, setCount] = useState(defaults?.count ?? 3);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [testsPerTask, setTestsPerTask] = useState(defaults?.tests_per_task ?? 10);
  const [repairAttempts, setRepairAttempts] = useState(defaults?.repair_attempts ?? 2);
  const [antiTrivial, setAntiTrivial] = useState(defaults?.anti_trivial ?? true);
  const [duplicate, setDuplicate] = useState(defaults?.duplicate ?? true);
  const [errors, setErrors] = useState<{ topic?: string; count?: string; language?: string }>({});

  // Defaults arrive async from the settings store; apply them on arrival.
  // Field edits after that stay untouched because the parent memoizes the object.
  useEffect(() => {
    if (!defaults) return;
    setTopic(defaults.topic);
    setDifficulty(defaults.difficulty);
    setCount(defaults.count);
    setTestsPerTask(defaults.tests_per_task);
    setRepairAttempts(defaults.repair_attempts);
    setAntiTrivial(defaults.anti_trivial);
    setDuplicate(defaults.duplicate);
  }, [defaults]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: { topic?: string; count?: string; language?: string } = {};
    if (!TOPICS.includes(topic)) errs.topic = "Select a topic";
    if (!Number.isInteger(count) || count < 1 || count > 20)
      errs.count = "Task count must be between 1 and 20";
    if (language !== "Python")
      errs.language = "The sandbox proves Python today - select Python to run.";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    onSubmit({
      topic,
      difficulty,
      language: "Python",
      count,
      tests_per_task: testsPerTask,
      repair_attempts: repairAttempts,
      gates: { anti_trivial: antiTrivial, duplicate },
    });
  };

  return (
    <form onSubmit={submit} className="glass relative z-10 p-5">
      <div className="border-b border-line pb-4">
        <h2 className="text-[16px] font-semibold text-ink">Run configuration</h2>
        <p className="mt-1 text-[12.5px] text-muted">
          Each candidate is written, solved, tested, and proven in a sandbox.
        </p>
        <div className="mt-3 space-y-1.5">
          {[
            { icon: FlaskConical, text: "Sandbox executed" },
            { icon: Calculator, text: "Outputs computed by running code" },
            { icon: ShieldCheck, text: "Naive solution must fail" },
          ].map((c) => (
            <div key={c.text} className="flex items-center gap-2">
              <c.icon size={14} className="shrink-0 text-success" />
              <span className="text-[12.5px] text-body">{c.text}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-5 pt-5">
        <div>
          <span className="micro-label mb-2 block">Topic</span>
          <div ref={topicRef} className="relative">
            <button
              type="button"
              aria-haspopup="listbox"
              aria-expanded={topicOpen}
              aria-label="Topic"
              onClick={() => setTopicOpen((v) => !v)}
              className={cx(
                "flex w-full items-center justify-between rounded-control border bg-surface/70 px-3 py-2 text-[14px] font-medium transition-colors duration-[120ms]",
                topicOpen
                  ? "border-primary ring-[3px] ring-primary/15"
                  : "border-line hover:border-primary"
              )}
            >
              <span className="flex items-center gap-2 text-ink">
                {(() => {
                  const Icon = TOPIC_ICONS[topic];
                  return <Icon size={15} className="shrink-0 text-primary" />;
                })()}
                <span className="truncate">{topic}</span>
              </span>
              <ChevronDown
                size={15}
                className={cx("shrink-0 text-muted transition-transform duration-150", topicOpen && "rotate-180")}
              />
            </button>
            {topicOpen && (
              <div
                role="listbox"
                aria-label="Select a topic"
                className="absolute left-0 right-0 top-full z-30 mt-1.5 rounded-control border border-line bg-surface/95 p-2.5 shadow-[0_8px_30px_rgba(23,23,31,0.12)] backdrop-blur-[10px]"
              >
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {TOPICS.map((t) => {
                    const Icon = TOPIC_ICONS[t];
                    const selected = topic === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onClick={() => {
                          setTopic(t);
                          setTopicOpen(false);
                        }}
                        className={cx(
                          "flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12.5px] font-medium transition-colors duration-[120ms]",
                          selected
                            ? "border-primary bg-primary text-white"
                            : "border-line bg-surface text-body hover:border-primary hover:text-ink"
                        )}
                      >
                        <Icon size={13} className="shrink-0" />
                        <span className="truncate">{t}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
          {errors.topic && <p className="mt-1.5 text-[12.5px] text-danger">{errors.topic}</p>}
        </div>

        <div>
          <span className="micro-label mb-2 block">Difficulty</span>
          <div className="grid grid-cols-3 gap-2" role="group" aria-label="Difficulty">
            {DIFFICULTIES.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDifficulty(d)}
                aria-pressed={difficulty === d}
                className={cx(
                  "rounded-control px-3 py-2 text-[14px] font-medium transition-colors duration-[120ms]",
                  difficulty === d
                    ? DIFF_SELECTED[d]
                    : "bg-canvas text-body hover:bg-line/50 hover:text-ink"
                )}
              >
                {d}
              </button>
            ))}
          </div>
          <p className="mt-2 text-[12.5px] text-muted">{DIFF_HINT[difficulty]}</p>
        </div>

        <div>
          <span id="language-label" className="micro-label mb-1.5 block">Language</span>
          <Select
            ariaLabelledBy="language-label"
            value={language}
            options={LANGUAGE_OPTIONS}
            searchable
            onChange={(v) => setLanguage(v)}
          />
          {errors.language && (
            <p className="mt-1.5 text-[12.5px] text-danger">{errors.language}</p>
          )}
        </div>

        <div>
          <label htmlFor="task-count" className="micro-label mb-2 flex justify-between">
            <span>Task count</span>
            <span className="font-mono text-ink">{count}</span>
          </label>
          <div className="flex items-center gap-3">
            <input
              id="task-count"
              type="range"
              min={1}
              max={20}
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              className="w-full accent-primary"
            />
            <input
              type="number"
              min={1}
              max={20}
              value={count}
              onChange={(e) => {
                const v = e.target.value === "" ? NaN : Number(e.target.value);
                setCount(v);
              }}
              aria-label="Task count"
              className="w-16 rounded-control border border-line bg-surface px-2 py-1.5 text-center font-mono text-[13.5px] text-ink focus:border-primary"
            />
          </div>
          <p className="mt-1.5 text-[12.5px] text-muted">
            More tasks take longer on free models.
          </p>
          {errors.count && <p className="mt-1 text-[12.5px] text-danger">{errors.count}</p>}
        </div>

        <div>
          <button
            type="button"
            onClick={() => setAdvancedOpen((o) => !o)}
            aria-expanded={advancedOpen}
            className="flex w-full items-center justify-between rounded-control bg-canvas px-3 py-2 text-[13.5px] font-medium text-body transition-colors duration-[120ms] hover:text-ink"
          >
            Advanced options
            <ChevronDown
              size={15}
              className={cx("text-muted transition-transform duration-150", advancedOpen && "rotate-180")}
            />
          </button>
          {advancedOpen && (
            <div className="mt-3 space-y-4 rounded-control border border-line bg-canvas/50 p-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="tests-per-task" className="micro-label mb-1.5 block">
                    Tests per task
                  </label>
                  <input
                    id="tests-per-task"
                    type="number"
                    min={8}
                    max={12}
                    value={testsPerTask}
                    onChange={(e) => setTestsPerTask(Number(e.target.value))}
                    className="w-full rounded-control border border-line bg-surface px-2 py-1.5 font-mono text-[13.5px] text-ink focus:border-primary"
                  />
                  <p className="mt-1 text-[11.5px] text-muted">8 to 12</p>
                </div>
                <div>
                  <label htmlFor="repair-attempts" className="micro-label mb-1.5 block">
                    Repair attempts
                  </label>
                  <input
                    id="repair-attempts"
                    type="number"
                    min={0}
                    max={3}
                    value={repairAttempts}
                    onChange={(e) => setRepairAttempts(Number(e.target.value))}
                    className="w-full rounded-control border border-line bg-surface px-2 py-1.5 font-mono text-[13.5px] text-ink focus:border-primary"
                  />
                  <p className="mt-1 text-[11.5px] text-muted">0 to 3</p>
                </div>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[13.5px] text-body">Anti-triviality check</span>
                <Toggle checked={antiTrivial} onChange={setAntiTrivial} label="Anti-triviality check" />
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[13.5px] text-body">Duplicate check</span>
                <Toggle checked={duplicate} onChange={setDuplicate} label="Duplicate check" />
              </div>
              {!antiTrivial && (
                <p className="text-[12px] text-warning">
                  Anti-triviality will be reported as Skipped for tasks from this run.
                </p>
              )}
              {!duplicate && (
                <p className="text-[12px] text-warning">
                  Duplicate gate will be reported as Skipped for tasks from this run.
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="mt-5 space-y-2.5">
        <button type="submit" className="btn-primary w-full" disabled={busy}>
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Zap size={16} />}
          {busy ? "Generating..." : "Generate Tasks"}
        </button>
        {busy && (
          <button type="button" onClick={onCancel} className="btn-ghost w-full">
            Cancel Run
          </button>
        )}
        <p className="text-center text-[12px] text-muted">
          Generation uses free AI models. Expected outputs are always computed by running code.
        </p>
      </div>
    </form>
  );
}
