# Prova - AI Coding Task Factory

Prova automatically generates original coding problems, writes reference
solutions, produces test cases, and **proves** each task is valid by executing
the solution against the tests in a sandbox. It is the examiner for teams that
evaluate AI coding agents: Prova writes the question paper, the answer key, and
the marking scheme, then verifies the paper is fair before anyone sits the exam.

Built for the Innodata AI Hackathon 2026, Challenge 01 - Coding Task Factory.

## Quick start

Requirements: Node.js 20+, npm, and a Python 3 interpreter (`python3` on
Linux/macOS; `python` works on Windows - the runner auto-detects).

```bash
# from the repository root
npm install
npm --prefix server install
npm --prefix client install

# development (server on :8787, client on :5173 with /api proxy)
npm run dev
```

Open http://localhost:5173.

Optional: copy `.env.example` to `.env` (repo root or `server/`) and add an
`OPENROUTER_API_KEY` and/or `GEMINI_API_KEY` to enable live generation. Without
keys the app still works fully over the 12-task seed library; generation returns
a clear error naming the missing key.

## Production build

```bash
npm run build      # compiles server (tsc) and client (vite)
npm run start      # serves the API on PORT (default 8787)
```

Serve the `client/dist` folder with any static file server and route `/api` to
the backend, or keep using the Vite dev proxy in development.

## The pipeline

Every generated task passes through seven stages:

1. **Input** - topic (Arrays, Strings, Hashing, Sorting, Recursion, Dynamic
   Programming, Graphs, Math), difficulty, language (Python), count (1-20).
2. **Problem** - the LLM writes an original problem: statement, formats,
   constraints, examples. Strict JSON, schema-validated.
3. **Solution** - the LLM writes a reference Python program (stdin -> stdout).
4. **Tests** - the LLM proposes 10 test *inputs* only. Expected outputs are
   NEVER written by the model; they are computed by executing the reference
   solution. The LLM proposes, execution disposes.
5. **Sandbox validation** - every test runs in an isolated `python3` child
   process (5s timeout, 64KB output cap, fresh temp dir, minimal env). Each
   input runs twice; disagreement means non-deterministic and the task is
   rejected. Up to 2 repair loops send failures back to the LLM.
6. **Quality gates** - (a) anti-triviality: a deliberately naive LLM solution
   must fail at least one test, proving the suite is strong; (b) duplicate
   check: token-Jaccard similarity against every Verified task, rejected at
   >= 0.85.
7. **Packaging** - survivors are stored as a `TaskPackage` with the full
   validation report and provenance (model, pipeline version, timestamp).

Statuses: **Verified**, **Failed**, **Duplicate** (plus **Generating** while a
run is in flight).

## Architecture

```
client/   React 18 + Vite + TypeScript + Tailwind + Framer Motion + Lucide
server/   Express + TypeScript (tsx dev, tsc build)
  src/pipeline/    orchestrator + stage modules (problem/solution/tests/naive/validator/qualityGates)
  src/llm/         provider adapter (OpenRouter primary, Gemini fallback) + prompts
  src/sandbox/     python child-process runner with timeout and output caps
  src/store/       JSON file repository (atomic writes, write lock) + 12-task seed library
  src/routes/      tasks, generate, evaluate, stats
```

Storage is a single `data/tasks.json` behind a repository module - swap it for
a database later without touching business logic. The seed library is built on
first boot by actually executing each reference solution to compute expected
outputs; every seed ships Verified.

## Security notes

- API keys live only in server env vars; never logged, never sent to the client.
- All request bodies and LLM responses are validated with Zod; unknown fields
  stripped; 256KB body limit (50KB for submitted solutions).
- Code execution spawns `python3`/`python` without a shell, args as an array,
  code+input as files in a fresh temp dir (deleted after), minimal child env
  (PATH, LANG), hard 5s timeout, 64KB stdout/stderr cap, 50KB code cap.
  A production deployment should add container isolation on top of these
  controls.
- Security headers (nosniff, DENY framing, no-referrer), CORS restricted to
  the dev origin, in-memory rate limits (60/min API, 10/min generate+evaluate).
- Errors never leak stack traces; the client receives `{ error: string }`.

## Self check

```bash
npm run selfcheck   # exercises the sandbox runner, validation, determinism, similarity
```

## Demo script (under 3 minutes)

1. `npm run dev`, open http://localhost:5173 - Dashboard shows live stats.
2. Library - browse the 12 verified seed tasks, open one, inspect its
   validation report and test table.
3. Task Detail - paste a wrong Python solution into "Evaluate a solution" and
   watch it fail per-test.
4. Generate - pick a topic, run 1 task, watch the pipeline stepper and event
   log (requires an API key).
5. Export any task or the whole library as JSON.
