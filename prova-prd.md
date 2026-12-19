# Product Requirements Document — Prova

| Field | Detail |
|---|---|
| Product | **Prova** — AI Coding Task Factory |
| Tagline | Verified coding tasks, generated and proven by machine. |
| Document version | 1.0 |
| Date | 3 December 2026 |
| Author | Ifat Ahmed Rafin (Founder, x010.tech) |
| Status | Approved for build |
| Context | Innodata AI Hackathon 2026 (Hack2skill) — Challenge 01: Coding Task Factory |
| Submission deadline | 6 December 2026, evening (hard close: 7 December, 12:25 AM, Asia/Dhaka) |

---

## 1. Executive Summary

Prova is an automated factory for coding-evaluation tasks. Given a topic, a difficulty level and a programming language, Prova generates an original coding problem, writes a reference solution, produces test cases, and then **proves** the task is valid by executing the solution against the tests in a sandbox. Tasks that fail validation are repaired or discarded; tasks that pass are packaged in a standard, exportable format with a full validation report.

The product serves the AI-evaluation industry: organisations that build and benchmark coding agents (such as Claude Code, Codex and similar systems) need a continuous supply of fresh, solvable, non-trivial, non-duplicated tasks. Today these tasks are written by hand — slowly and at high cost. Prova automates the pipeline end-to-end while keeping a hard, execution-based quality gate that pure LLM generation cannot provide.

**Prova = "test / proof" (Italian).** The name states the product's promise: every task it ships carries proof that it works.

## 2. Problem Statement

1. **Benchmarks leak and saturate.** Static, hand-written task sets are memorised by models and lose measuring power.
2. **Manual authoring is slow and expensive.** A single high-quality task (statement + solution + tests) can take an expert hours.
3. **Raw LLM generation is unreliable.** Model-generated problems are frequently unsolvable, ambiguous, trivially easy, or shipped with wrong expected outputs — because nothing ever executes them.
4. **No provenance.** Buyers of task data cannot tell which tasks were actually verified and how.

## 3. Product Goals and Non-Goals

### 3.1 Goals (this build)
- G1. Generate complete coding tasks (statement, reference solution, test suite) from a single input form.
- G2. Verify every task by execution: a task is only "Verified" if its reference solution passes 100% of its tests in the sandbox.
- G3. Reject weak tasks automatically via an anti-triviality check and a duplicate check.
- G4. Present the factory in a clear dashboard: generation pipeline, task library, per-task validation report.
- G5. Export tasks as portable JSON packages (Harbor-compatible structure as a stretch goal).

### 3.2 Non-Goals (explicitly out of scope for this build)
- A coding agent / code editor (Prova creates tasks; it does not compete with Claude Code or Codex).
- Multi-language execution beyond Python (generation may draft other languages; sandbox verification is Python-only in v1).
- User accounts, billing, multi-tenancy.
- Training or fine-tuning models.

## 4. Target Users

| Persona | Description | Core need |
|---|---|---|
| Evaluation Lead | Runs benchmarks for a coding-agent team | Fresh, verified tasks at scale, with difficulty control |
| Data Operations Manager | Buys/produces task datasets (e.g., at an AI data company) | Throughput, low defect rate, audit trail per task |
| Hackathon Judge (this build) | Assesses working implementation, validation rigour, variation, originality, clarity | A live demo that generates and verifies a task end-to-end |

## 5. How Prova Works — The Pipeline

```
Input (topic · difficulty · language · count)
        │
  1. Problem Generation      LLM writes an original problem statement
        │                    (description, I/O format, constraints, examples)
  2. Solution Generation     LLM writes a reference solution
        │
  3. Test Generation         LLM proposes test inputs (normal + edge cases);
        │                    expected outputs are COMPUTED by executing the
        │                    reference solution — never guessed by the LLM
  4. Sandbox Validation      Reference solution runs against all tests;
        │                    100% pass required, else repair loop (max 2) or discard
  5. Anti-Triviality Check    A deliberately naive/wrong solution must FAIL
        │                    the tests; if it passes, the tests are too weak → discard
  6. Duplicate Check         Text-similarity against the existing library;
        │                    near-duplicates are rejected
  7. Packaging               Task + solution + tests + validation report
                             saved as one JSON package; dashboard updated
```

Design principle: **the LLM proposes; execution disposes.** Every quality claim Prova makes is backed by a program that actually ran.

## 6. Functional Requirements

Priority key: **M** = Must (submission), **S** = Should, **C** = Could (stretch).

| ID | Requirement | Priority |
|---|---|---|
| FR-1 | Generation form: topic (Arrays, Strings, Hashing, Sorting, Recursion, Dynamic Programming, Graphs, Math), difficulty (Easy/Medium/Hard), language (Python default), task count (1–20) | M |
| FR-2 | Problem generation via LLM with a strict structured-output prompt (title, statement, I/O format, constraints, ≥2 examples) | M |
| FR-3 | Reference solution generation in the selected language | M |
| FR-4 | Test generation: ≥8 test cases per task, including ≥2 edge cases; expected outputs computed by executing the reference solution | M |
| FR-5 | Sandboxed code execution with timeout (≤5s per run), no network, no filesystem writes outside a temp dir | M |
| FR-6 | Validation engine: pass-rate computation; Verified status only at 100%; repair loop (re-prompt with failure detail) up to 2 attempts, then discard with reason logged | M |
| FR-7 | Anti-triviality check: run a generated naive solution; task is rejected if the naive solution passes all tests | M |
| FR-8 | Duplicate detection: similarity score vs. library (token-based cosine or Jaccard); reject above 0.85 similarity | M |
| FR-9 | Dashboard: live pipeline stepper (5 stages), factory statistics (generated, verified, pass rate, avg. difficulty) | M |
| FR-10 | Task Library: searchable, filterable (topic, difficulty, status) list of all generated tasks | M |
| FR-11 | Task Detail view: statement, reference solution, test table (input / expected / actual / result), validation report (solvable, anti-trivial, duplicate — each Pass/Fail) | M |
| FR-12 | Export: download a single task or the full library as JSON packages | M |
| FR-13 | Seed library: ≥12 pre-generated, pre-verified tasks shipped with the demo so the product is fully populated even if a live API call is slow | M |
| FR-14 | Model failover: primary OpenRouter (Qwen3 Coder, free tier); automatic fallback to Google Gemini (AI Studio free tier) on error/rate-limit | S |
| FR-15 | Agent-evaluation mode: paste any solution for a library task and receive an instant graded report (tests passed x/y) — demonstrates the factory's purpose | S |
| FR-16 | Harbor-format export mapping (task package structured to the Harbor task interface) | C |
| FR-17 | Batch generation queue with per-task progress | C |

## 7. Non-Functional Requirements

- **NFR-1 Performance:** one full task generation + validation cycle ≤ 60 seconds on free-tier APIs; dashboard interactions < 200 ms from local data.
- **NFR-2 Cost:** zero paid services. Free tiers only (OpenRouter free models; Gemini AI Studio free key). All keys in `.env`, never committed.
- **NFR-3 Reliability:** if all LLM providers fail, the app remains fully usable in read-only mode over the seed library, and the failure is shown honestly in the UI.
- **NFR-4 Security:** generated code executes only inside the sandbox runner (subprocess, timeout, resource limits, no network). API keys never reach the frontend.
- **NFR-5 Maintainability:** the LLM provider is behind a single adapter module; swapping models is a one-line config change.
- **NFR-6 Usability:** the complete generate → verify → export flow must be demoable live in under 3 minutes.

## 8. Data Model — Task Package

```json
{
  "id": "prova_0001",
  "title": "Second Largest Distinct Element",
  "topic": "Arrays",
  "difficulty": "Medium",
  "language": "Python",
  "statement": "…",
  "input_format": "…",
  "output_format": "…",
  "constraints": ["…"],
  "examples": [{ "input": "…", "output": "…" }],
  "reference_solution": "def solve(): …",
  "tests": [
    { "input": "…", "expected": "…", "actual": "…", "passed": true, "edge_case": false }
  ],
  "validation": {
    "solvable": true,
    "tests_passed": 10,
    "tests_total": 10,
    "anti_trivial_passed": true,
    "duplicate_score": 0.12,
    "status": "Verified",
    "attempts": 1,
    "validated_at": "2026-12-04T10:30:00+06:00"
  },
  "provenance": { "model": "qwen3-coder:free", "pipeline_version": "1.0" }
}
```

## 9. API Design (internal)

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/generate` | POST | Start a generation run (topic, difficulty, language, count) |
| `/api/tasks` | GET | List tasks (filters: topic, difficulty, status, search) |
| `/api/tasks/:id` | GET | Full task package incl. validation report |
| `/api/tasks/:id/export` | GET | Download task package JSON |
| `/api/evaluate` | POST | Grade a submitted solution against a task's tests (FR-15) |
| `/api/stats` | GET | Factory statistics for the dashboard |

## 10. UI / UX Requirements

Screens: **Dashboard** (stats + pipeline stepper + recent tasks), **Generate Task** (form + live pipeline progress), **Task Detail** (statement / solution / tests / validation report), **Task Library** (filters + export).

Design system (mandatory):
- Glassmorphism cards, subtle borders, soft shadows; **flat solid colours only — no gradients, no glow, no "AI-slop" decoration**
- Primary: deep indigo `#3B3BBF` (matches the Prova logo); success green, warning amber, danger red
- Font: Inter (UI) + a monospace for code; rounded corners 12px; generous whitespace
- Logo: `</>` brackets with a checkmark in the negative space + "Prova" wordmark

## 11. AI / LLM Design

- **Provider order:** OpenRouter `qwen3-coder:free` → fallback Gemini (AI Studio free key). One adapter interface: `generate(prompt, schema) -> JSON`.
- **Structured output only:** every generation prompt demands a strict JSON schema; responses are parsed and schema-validated before entering the pipeline; malformed output triggers one retry, then the task is discarded with the reason logged.
- **Separation of duties:** the LLM never decides expected outputs and never marks its own work valid — execution and deterministic checks do.
- **Prompt assets:** versioned prompt templates for problem, solution, tests and naive-solution generation, stored in `/prompts` in the repo.

## 12. Validation Engine — Specification (core differentiator)

1. **Solvability:** reference solution must pass 100% of tests within the time limit.
2. **Determinism:** each test is run twice; differing outputs invalidate the task (non-deterministic tasks are ungradeable).
3. **Anti-triviality:** a naive solution (generated to be plausible but simplistic) must fail at least one test.
4. **Edge coverage:** at least 2 of the tests must be flagged edge cases (empty/min/max/boundary inputs appropriate to the problem).
5. **Non-duplication:** similarity < 0.85 against every existing Verified task.
6. **Auditability:** every check writes its result into the task's `validation` object — the report a judge sees is the report the engine produced, not a mock.

## 13. Judging-Criteria Mapping (Innodata rubric)

| Criterion (weight) | How Prova answers it |
|---|---|
| Working Implementation (25%) | Live end-to-end pipeline: generate → execute → verify → package, demoable in < 3 minutes |
| Accuracy & Validation (25%) | Execution-based gate: computed expected outputs, 100%-pass rule, determinism re-runs, anti-triviality check |
| Meaningful Variation (20%) | 8 topics × 3 difficulties × edge-case policy; duplicate rejection keeps the library diverse |
| Originality & Engineering (15%) | "LLM proposes, execution disposes" architecture; provenance recorded per task; clean provider-adapter design |
| Practical Impact & Clarity (15%) | Directly serves AI-evaluation data pipelines (Innodata's own domain); dashboard + reports a non-engineer can read |

## 14. Deliverables & Submission Checklist

- [ ] Public GitHub repository: source, README (setup, architecture, how validation works), `/prompts`, seed library
- [ ] Working prototype (local run documented; hosted demo link if available)
- [ ] Demo video (2–3 min): problem → generate a task live → show validation report → export a package → (optional) evaluate a wrong solution and watch it fail
- [ ] Documentation: this PRD + README + architecture diagram
- [ ] Presentation deck (problem, solution, pipeline, validation rigour, variation, impact)
- [ ] Team Formation completed on Hack2skill before 6 Dec, 4:36 PM (Dhaka)
- [ ] Prototype submitted via dashboard before 6 Dec evening (hard close 7 Dec, 12:25 AM Dhaka)

## 15. Build Plan (3 days)

| Day | Focus | Exit criteria |
|---|---|---|
| 4 Dec | Core pipeline: LLM adapter, generation prompts, sandbox runner, validation engine; seed tasks | One task generated and Verified end-to-end from the CLI |
| 5 Dec | Dashboard UI (4 screens), library, task detail, export; failover; seed library completed | Full flow working in the browser |
| 6 Dec | Polish, README + docs, demo video, deck; submit by evening | Submission confirmed on dashboard |

## 16. Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Free-tier rate limits / slow models during judging | Seed library (FR-13) pre-loaded; model failover (FR-14); cached demo path |
| LLM outputs malformed JSON | Strict schema validation + single retry + honest discard logging |
| Generated code hangs or is unsafe | Sandbox: subprocess timeout, no network, temp-dir only (NFR-4) |
| Tasks too easy / tests too weak | Anti-triviality gate (FR-7) and edge-case quota (FR-4) |
| Time overrun | MoSCoW scope: all Must items are the demo path; Should/Could items are cut first |

## 17. Success Metrics (for this build)

- ≥ 20 Verified tasks in the library across ≥ 5 topics and all 3 difficulties
- 100% of Verified tasks carry a complete, engine-produced validation report
- Live generation of one new Verified task demonstrated in the demo video
- Zero paid services used

---
================================================================================================================================
*End of PRD v1.0 — Prova. Companion files: `stitch-ui-prompt.md` (UI generation prompts), `prova-logo-prompt.md` (logo prompt).*
